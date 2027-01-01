#!/usr/bin/env python3
"""Open the site in a real browser at phone and desktop size and check that it works.

Usage:
  python3 tools/check_site.py                          serve site/ locally and check it
  python3 tools/check_site.py --shots DIR              also save a screenshot of each page
  python3 tools/check_site.py --base-url URL           check a deployed copy instead
  python3 tools/check_site.py --only phone             run one part: phone, desktop or widths

Runs the pages a visitor uses: the front page, the catalogue flow and its details,
tracing typed words, looking up a name, Back and Forward, Pause, deep links, old
addresses, broken links, the product mapper, About, the 404 page and the light
theme. Every page must show the draft notice, load without console errors, failed
requests or third-party requests, not scroll sideways, and have no control under
44 px. Every flow must say what its width counts, and no two of its names may
overlap. Each page is also opened either side
of every width at which the layout changes.
Exits 1 if any check fails.

Needs Chrome or Chromium (set CHROME to its path if it is not on PATH) and
websocket-client, which is already in requirements.txt. Run tools/build_site.py
first: this checks the generated site, not the sources.
"""
import argparse, base64, json, os, pathlib, shutil, socket, subprocess, sys, tempfile, time
import urllib.error, urllib.request
from urllib.parse import urlsplit

ROOT = pathlib.Path(__file__).resolve().parent.parent
SIZES = [("phone", 390, 844, True), ("desktop", 1440, 900, False)]
WIDTHS = (320, 599, 600, 839, 840, 1199, 1200, 1599, 1600)  # either side of each layout width in docs/DESIGN-SYSTEM.md
# the first two names in a flow that cover each other, or nothing
OVERLAP = """(() => {
  const names = [...document.querySelectorAll('.st-n .st-l > span')].flatMap(e => [...e.getClientRects()].map(r => [e, r]));
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const [a, p] = names[i], [b, q] = names[j];
    if (a !== b && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2)
      return a.textContent + ' / ' + b.textContent;
  }
  return '';
})()"""
WAIT = 10  # seconds allowed for the page to reach an expected state


def chrome_path():
    names = ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome")
    found = os.environ.get("CHROME") or next((p for p in map(shutil.which, names) if p), None)
    if not found:
        sys.exit("Chrome or Chromium not found. Install it or set CHROME to its path. "
                 "The Validate workflow runs this same check on every pull request.")
    return found


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def wait_http(url, process, what):
    deadline = time.time() + 20
    while time.time() < deadline:
        if process.poll() is not None:
            sys.exit(f"{what} stopped before it was ready (exit {process.returncode})")
        try:
            urllib.request.urlopen(url, timeout=2).close()
            return
        except (urllib.error.URLError, OSError):
            time.sleep(0.2)
    sys.exit(f"{what} did not start")


class Page:
    """One browser tab, driven over the Chrome DevTools Protocol."""

    def __init__(self, port, base, size):
        import websocket
        request = urllib.request.Request(f"http://127.0.0.1:{port}/json/new?about:blank", method="PUT")
        with urllib.request.urlopen(request, timeout=10) as response:
            target = json.load(response)
        self.ws = websocket.create_connection(target["webSocketDebuggerUrl"], timeout=30, suppress_origin=True)
        self.base = base
        self.name, self.width, height, self.mobile = size
        self.last_id = 0
        self.reset()
        for domain in ("Page", "Runtime", "Log", "Network"):
            self.send(domain + ".enable")
        self.send("Network.setCacheDisabled", cacheDisabled=True)
        self.send("Storage.clearDataForOrigin", origin=base, storageTypes="all")
        self.send("Emulation.setDeviceMetricsOverride", width=self.width, height=height,
                  deviceScaleFactor=1, mobile=self.mobile)
        if self.mobile:
            self.send("Emulation.setTouchEmulationEnabled", enabled=True)

    def reset(self):
        self.problems, self.statuses, self.urls = [], {}, {}

    def send(self, method, **params):
        self.last_id += 1
        self.ws.send(json.dumps({"id": self.last_id, "method": method, "params": params}))
        while True:
            message = json.loads(self.ws.recv())
            if message.get("id") == self.last_id:
                if "error" in message:
                    raise RuntimeError(f"{method}: {message['error'].get('message')}")
                return message["result"]
            self.note(message.get("method"), message.get("params") or {})

    def note(self, event, data):
        """Record what the browser reports while a page is open."""
        if event == "Runtime.exceptionThrown":
            detail = data["exceptionDetails"]
            text = (detail.get("exception") or {}).get("description") or detail.get("text")
            self.problems.append("uncaught error: " + text.splitlines()[0])
        elif event == "Runtime.consoleAPICalled" and data["type"] in ("error", "assert"):
            self.problems.append("console error: " + " ".join(str(a.get("value", a.get("description"))) for a in data["args"]))
        elif event == "Log.entryAdded" and data["entry"]["level"] == "error" and data["entry"]["source"] != "network":
            self.problems.append("browser error: " + data["entry"]["text"])
        elif event == "Network.requestWillBeSent":
            url = data["request"]["url"]
            self.urls[data["requestId"]] = url
            if urlsplit(url).scheme in ("http", "https") and not url.startswith(self.base + "/"):
                self.problems.append("third-party request: " + url)
        elif event == "Network.responseReceived":
            response = data["response"]
            self.statuses[response["url"]] = response["status"]
            if response["status"] >= 400 and data["type"] != "Document":
                self.problems.append(f"HTTP {response['status']}: {response['url']}")
        elif event == "Network.loadingFailed" and not data.get("canceled"):
            self.problems.append(f"request failed: {self.urls.get(data['requestId'])} ({data.get('errorText')})")

    def js(self, expression):
        result = self.send("Runtime.evaluate", expression=expression, returnByValue=True, awaitPromise=True)
        if "exceptionDetails" in result:
            raise RuntimeError(f"could not evaluate {expression!r}")
        return result["result"].get("value")

    def until(self, expression):
        """Wait for a JavaScript expression to become true; return its last value."""
        deadline = time.time() + WAIT
        while True:
            try:
                value = self.js(expression)
            except RuntimeError:  # the page is still changing under us
                value = None
            if value or time.time() > deadline:
                return value
            time.sleep(0.1)

    def open(self, path):
        # A blank page first, so that a change of #hash alone is still a full load.
        self.send("Page.navigate", url="about:blank")
        self.until("location.href === 'about:blank'")
        self.reset()
        self.send("Page.navigate", url=self.base + path)
        self.until("location.href !== 'about:blank' && document.readyState === 'complete'")

    def press(self, selector):
        """Tap or click the first match. Returns False if it is missing or something covers it."""
        point = self.js("""(() => {
          const el = document.querySelector(%s); if (!el) return null;
          el.scrollIntoView({ block: 'center', behavior: 'instant' });
          const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
          const top = document.elementFromPoint(x, y);
          return top && (el.contains(top) || top.contains(el)) ? [x, y] : null;
        })()""" % json.dumps(selector))
        if not point:
            return False
        x, y = point
        if self.mobile:
            self.send("Input.dispatchTouchEvent", type="touchStart", touchPoints=[{"x": x, "y": y}])
            self.send("Input.dispatchTouchEvent", type="touchEnd", touchPoints=[])
        else:
            for kind in ("mousePressed", "mouseReleased"):
                self.send("Input.dispatchMouseEvent", type=kind, x=x, y=y, button="left", clickCount=1)
        return True

    def key(self, key, code):
        for kind in ("keyDown", "keyUp"):
            text = {"text": "\r"} if key == "Enter" and kind == "keyDown" else {}  # without it Enter does not submit a form
            self.send("Input.dispatchKeyEvent", type=kind, key=key, code=key, windowsVirtualKeyCode=code, **text)


class Checks:
    def __init__(self, page, shots):
        self.page, self.shots = page, shots
        self.passed, self.failed = 0, []

    def expect(self, where, what, ok, detail=""):
        if ok:
            self.passed += 1
        else:
            self.failed.append(f"{self.page.name} {where}: {what}" + (f" ({detail})" if detail else ""))

    def settled(self, where, shot):
        """What must hold on every page, whatever it shows."""
        page = self.page
        page.js("new Promise(done => setTimeout(done, 500))")  # late errors and the entrance fade
        self.expect(where, "shows the draft notice", page.js(
            "(e => !!e && e.getClientRects().length > 0 && /unreviewed/i.test(e.innerText))(document.querySelector('.banner'))"))
        self.expect(where, "has a main heading", page.js("!!document.querySelector('h1')?.innerText.trim()"))
        self.expect(where, "finished loading", page.js("!document.querySelector('#main .loading')"))
        wide = page.js("""(limit => document.documentElement.scrollWidth <= limit + 1 ? '' :
          document.documentElement.scrollWidth + 'px wide in ' + limit + 'px, widest: ' +
          [...document.querySelectorAll('body *')].filter(e => !e.closest('.sheet, .tries')).sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)
            .slice(0, 3).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.classList[0] ? '.' + e.classList[0] : '')).join(', ')
          )(%s)""" % (page.width if page.mobile else "document.documentElement.clientWidth"))
        self.expect(where, "does not scroll sideways", not wide, wide)
        small = page.js("""[...document.querySelectorAll('a, button, summary, select, input[type=search], label.opt, label.chk, [role=option]')]
          .filter(e => !e.closest('p:not(.acts), .prose li, .home p, .banner, .toast:not(.on), .skip'))
          .map(e => [e, e.getBoundingClientRect()]).filter(([e, r]) => r.width && r.height && (r.width < 43.5 || r.height < 43.5))
          .slice(0, 3).map(([e, r]) => e.tagName.toLowerCase() + (e.classList[0] ? '.' + e.classList[0] : '') + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)).join(', ')""")
        self.expect(where, "controls are at least 44 px", not small, small)
        overlap = page.js(OVERLAP)
        self.expect(where, "no two names in the flow overlap", not overlap, overlap)
        self.expect(where, "the flow says what its width counts", page.js("""[...document.querySelectorAll('.stream')].filter(e => e.getClientRects().length)
          .every(e => /Width counts .*does not show risk/.test(e.parentNode.querySelector('.stagefoot .caption')?.innerText || ''))"""))
        problems = list(dict.fromkeys(page.problems))
        self.expect(where, "loads cleanly", not problems, "; ".join(problems[:4]))
        if self.shots:
            page.js("document.documentElement.dataset.motion = 'off'")  # a still flow: Chrome can stall on a picture of a moving one
            data = page.send("Page.captureScreenshot", format="png")["data"]
            page.js("delete document.documentElement.dataset.motion; document.dispatchEvent(new Event('visibilitychange'))")  # wake the flow again
            (self.shots / f"{page.name}-{shot}.png").write_bytes(base64.b64decode(data))

    def run(self):
        page = self.page
        drawn = "window.FC_READY && document.querySelectorAll('#stage .st-n, #cards .card, #under li').length > 0 && !document.querySelector('#stage').hidden"
        title = lambda name: f"document.title.startsWith({json.dumps(name)}) && {drawn}"

        page.open("/")
        self.expect("front page", "draws the whole catalogue", page.until(drawn))
        shown, held = page.js("""FC.loadIndex().then(d => [
          [...document.querySelector('.panel .lede').textContent.matchAll(/[\\d,]+(?= (typ|red|con))/g)].map(m => Number(m[0].replace(',', ''))),
          [d.T.length, d.I.length, d.C.length]])""")
        self.expect("front page", "figures match the data", shown == held, f"shows {shown}, data has {held}")
        self.expect("front page", "every typology is listed with a real link", page.js("""FC.loadIndex().then(d => {
          const ids = [...document.querySelectorAll('#index a')].map(a => a.getAttribute('href').split('#')[1]);
          return ids.length === d.T.length && d.T.every(t => ids.includes(t.id)); })"""))
        self.expect("front page", "every domain is in the flow", page.js(
            "FC.loadIndex().then(d => document.querySelectorAll('#stage a.st-n').length === d.domains.length)"))
        self.settled("front page", "home")
        self.expect("front page", "a question can be opened", page.press(".qs details:nth-of-type(2) summary") and page.until(
            "document.querySelector('.qs details:nth-of-type(2)').open && document.querySelector('.qs details:nth-of-type(2) p').getClientRects().length > 0"))

        moving = """(() => { const c = document.querySelectorAll('.st-box canvas')[1], look = () => c.toDataURL();
          c.scrollIntoView({ block: 'center', behavior: 'instant' });
          return new Promise(done => setTimeout(() => { const a = look(); setTimeout(() => done(a !== look()), 400); }, 1500)); })()"""
        self.expect("motion", "the flow moves", page.js(moving))
        self.expect("motion", "Pause stops it", page.press("[data-motionbtn]") and not page.js(moving))
        self.expect("motion", "and stays off on the next page", page.js("localStorage.getItem('fc-motion') === 'off'"))
        page.js("localStorage.removeItem('fc-motion')")

        page.open("/")
        page.until(drawn)
        self.expect("front page", "a domain can be pressed", page.press("#stage a.st-n") and page.until(
            f"location.pathname === '/browse' && location.hash.startsWith('#d=') && {drawn}"))
        self.expect("front page", "its own sections step aside", page.js("!document.querySelector('.home').getClientRects().length"))
        self.settled("domain", "domain")
        self.expect("domain", "a typology can be pressed", page.press("#stage a.st-n") and page.until(
            f"/^#[A-Z]+-/.test(location.hash) && {drawn}"))
        page.js("history.back()")
        self.expect("back", "returns to the domain", page.until(f"location.hash.startsWith('#d=') && {drawn}"))
        page.js("history.back()")
        self.expect("back", "returns to the front page", page.until(
            "location.pathname === '/' && !location.hash && document.querySelector('.home').getClientRects().length > 0"))
        page.js("history.forward()")
        self.expect("forward", "goes to the domain again", page.until(f"location.hash.startsWith('#d=') && {drawn}"))

        page.js("history.back()")
        page.until("location.pathname === '/'")
        page.js("history.forward()")
        page.until(f"location.hash.startsWith('#d=') && {drawn}")
        page.js("location.reload()")
        page.until(f"performance.getEntriesByType('navigation')[0].type === 'reload' && {drawn}")
        page.js("history.back()")
        self.expect("back after a reload", "still has the whole front page", page.until(
            "location.pathname === '/' && !!document.querySelector('.home')?.getClientRects().length"))

        page.open("/#questions")
        page.until(drawn)
        self.expect("section link", "scrolls to its section", page.until(
            "(r => r.top >= 0 && r.top < innerHeight)(document.querySelector('#questions').getBoundingClientRect())"))
        page.send("Emulation.setScriptExecutionDisabled", value=True)
        page.open("/")
        self.expect("no script", "keeps the words and the list of typologies", page.js(
            "document.querySelector('#status').getClientRects().length > 0 && document.querySelectorAll('#index a').length > 100"))
        page.send("Emulation.setScriptExecutionDisabled", value=False)

        page.open("/browse")
        self.expect("catalogue", "draws the flow", page.until(drawn))
        self.expect("catalogue", "the site name links back to the front page", page.js(
            "document.querySelector('a.brand')?.getAttribute('href') === '/'"))
        self.settled("catalogue", "catalogue")
        first = page.js("FC.loadIndex().then(d => ({ t: d.T[0], i: d.I[0], c: d.C[0], cb: Object.keys(d.labels.cp)[0] + '~' + Object.keys(d.labels.cc)[0] }))")
        self.expect("catalogue", "the consumer bank view can be turned on", page.press(".bank .chk") and page.until(
            "location.hash === '#cb=any' && !!document.querySelector('#cbp')"))
        self.settled("consumer bank view", "bank")

        page.open("/browse#" + first["t"]["id"])
        page.until(drawn)
        if page.mobile:
            self.expect("typology", "every red flag has a card", page.js(
                f"FC.loadIndex().then(d => document.querySelectorAll('#cards .card').length === d.TM['{first['t']['id']}'].ni)"))
            self.expect("typology", "a control can be pressed", page.press(".card .ctl"))
            self.expect("typology", "pressing it opens its details", page.until("!!document.querySelector('#sheet[open] h2')?.innerText.trim()"))
            self.settled("typology with details open", "details")
            page.key("Escape", 27)
            self.expect("typology", "Escape closes the details", page.until("!document.querySelector('#sheet[open]')"))
        else:
            self.expect("typology", "every red flag is in the flow", page.js(
                f"FC.loadIndex().then(d => document.querySelectorAll('.st-n[data-c=\"1\"]').length === d.TM['{first['t']['id']}'].ni)"))
            self.expect("typology", "a red flag can be pressed", page.press(".st-n[data-c='1']"))
            self.expect("typology", "pressing it opens its details", page.until("!!document.querySelector('#read h2')?.innerText.trim() && /&sel=IND-/.test(location.hash)"))
            self.settled("typology with details open", "details")
            kept = page.js("location.pathname + location.hash")
            page.open(kept)
            self.expect("copied link", "restores the selection", page.until("!!document.querySelector('#read h2') && !!document.querySelector('.st-n[aria-pressed=true]')"), kept)
            page.key("Escape", 27)
            self.expect("typology", "Escape clears the selection", page.until("!document.querySelector('#read h2') && !/sel=/.test(location.hash)"))
        page.js("document.querySelector('.skip').click()")
        self.expect("typology", "the skip link keeps the entry", page.js("document.activeElement.id === 'main' && /^#[A-Z]+-/.test(location.hash) && !document.querySelector('.hashmiss')"))
        self.expect("typology", "shows its sources with their tags", page.js("document.querySelectorAll('#under .src .cite').length > 0"))

        page.open("/browse")
        page.until(drawn)
        page.js("document.querySelector('#q').focus()")
        page.send("Input.insertText", text="structuring")
        self.expect("search", "finds entries", page.until("document.querySelectorAll('#qlist [role=option]').length > 0"))
        self.expect("search", "nothing is chosen until it is picked", page.js("!document.querySelector('#qlist [aria-selected=true]')"))
        self.settled("search", "search")
        page.key("ArrowDown", 40)
        page.key("Enter", 13)
        self.expect("search", "an arrow and Enter open that entry", page.until(f"/^#[A-Z]+-/.test(location.hash) && {drawn}"))
        page.open("/browse")
        page.until(drawn)
        page.js("document.querySelector('#q').focus()")
        page.send("Input.insertText", text="cash deposits just under a limit")
        page.key("Enter", 13)
        self.expect("tracing", "Enter traces the words", page.until(f"location.hash.startsWith('#q=') && !!document.querySelector('.found') && {drawn}"))
        self.expect("tracing", "says that no AI runs and a match is not a finding", page.js(
            "/No AI model runs here, and a match is not a finding/.test(document.querySelector('.found').innerText)"))
        self.expect("tracing", "lists the similar words it used", page.js("/under as below/.test(document.querySelector('.found').innerText)"))
        self.settled("tracing", "trace")
        page.open("/browse#q=zzzz%20qqqq")
        self.expect("tracing nothing", "says so", page.until("!!document.querySelector('#nohit')"))
        self.settled("tracing nothing", "trace-none")

        for kind, item in (("typology", first["t"]), ("red flag", first["i"]), ("control", first["c"])):
            page.open("/browse#" + item["id"])
            self.expect(f"{kind} link", "opens that entry", page.until(title(item["n"])), item["id"])
            self.settled(f"{kind} link", kind.replace(" ", "-"))
            page.open("/#" + item["id"])
            self.expect(f"old {kind} link", "still opens that entry", page.until(
                f"location.pathname === '/browse' && location.hash === {json.dumps('#' + item['id'])} && {title(item['n'])}"), item["id"])
        page.open("/controls#" + first["c"]["id"])
        self.expect("old /controls link", "still opens the control", page.until(f"location.pathname === '/browse' && {title(first['c']['n'])}"))
        page.open("/browse#cb=" + first["cb"])
        self.expect("product and channel link", "opens the filtered catalogue", page.until(
            f"document.querySelector('#cbon')?.checked && document.querySelector('#cbp').value + '~' + document.querySelector('#cbc').value === {json.dumps(first['cb'])} && {drawn}"))
        page.open("/?shared=1")
        self.expect("old query link", "keeps the query on the catalogue", page.until(
            f"location.pathname === '/browse' && location.search === '?shared=1' && {drawn}"))

        for label, address in (("unknown link", "/#NOPE-123"), ("built-in name", "/#constructor"), ("damaged link", "/#%")):
            page.open(address)
            self.expect(label, "shows the not-found notice", page.until(
                "location.pathname === '/browse' && !!document.querySelector('.hashmiss')"))
            self.settled(label, label.replace(" ", "-"))

        page.open("/product")
        self.expect("product mapper", "a product can be picked",
                    page.until("!!document.querySelector('#steps input[name=Q01]')") and page.press("#steps input[name=Q01]"))
        page.until("!!document.querySelector('#steps input[name=Q01]:checked')")
        self.expect("product mapper", "a channel can be picked", page.press("#steps input[name=Q02]"))
        self.expect("product mapper", "asks questions and lists typologies", page.until(
            "document.querySelectorAll('#steps fieldset.q').length > 0 && document.querySelectorAll('#results .mcard').length > 0"))
        total = """[...document.querySelectorAll('#pmstage .st-n[data-k^="d-"] .sr')].reduce((n, e) => n + parseInt(e.textContent.slice(2), 10), 0)"""
        self.expect("product mapper", "the flow adds up to the pack", page.until(f"{total} === window.FC_PM.included.length"),
                    f"flow {page.js(total)}, pack {page.js('window.FC_PM.included.length')}")
        self.settled("product mapper", "product")
        link = page.js("location.pathname + location.hash")
        page.open(link)
        self.expect("product mapper", "a copied link restores the answers", page.until(
            "document.querySelectorAll('#steps input:checked').length === 2 && document.querySelectorAll('#results .mcard').length > 0"), link)
        self.expect("product mapper", "opens a typology in the catalogue", page.press("#results .mcard a") and page.until(f"location.pathname === '/browse' && {drawn}"))

        page.open("/about")
        self.settled("about", "about")
        page.open("/fines")
        self.expect("fines", "lists 15 ranked cases", page.until("document.querySelectorAll('.fn-card').length === 15"))
        self.expect("fines", "shows the draft notice on the page", page.js("/Draft and unverified/.test(document.querySelector('.fn-page')?.innerText || '')"))
        self.expect("fines", "states the exchange-rate method", page.js("/Reserve Bank of Australia/.test(document.querySelector('#method')?.innerText || '')"))
        self.settled("fines", "fines")
        for path, name in (("/login", "sign in"), ("/signup", "sign up"), ("/verify", "email code"), ("/reset", "password reset")):
            page.open(path)
            self.settled(name, path[1:])
            self.expect(name, "leads only to pages open to someone signed out", page.js("""[...document.querySelectorAll('a[href^="/"]')]
              .filter(a => a.getClientRects().length).every(a => ['/', '/login', '/signup', '/reset'].includes(a.getAttribute('href')))"""))
        page.open("/no-such-page")
        self.expect("missing page", "returns 404", page.statuses.get(page.base + "/no-such-page") == 404)
        self.expect("missing page", "says so", page.js("document.querySelector('h1')?.innerText === 'Page not found'"))
        self.settled("missing page", "404")

        tone = "getComputedStyle(document.body).backgroundColor.match(/[\\d.]+/g).slice(0, 3).every(v => v %s)"
        page.open("/")
        self.expect("theme", "is dark until another is chosen", page.until(drawn) and page.js(tone % "< 80"))
        page.js("localStorage.setItem('fc-theme', 'light')")
        for path, name in (("/", "home"), ("/browse#" + first["t"]["id"], "typology"), ("/product", "product"), ("/about", "about"), ("/fines", "fines")):
            page.open(path)
            page.until("document.querySelector('#stage') ? %s : true" % drawn)
            self.expect(f"light {name}", "is applied", page.js(tone % "> 200"))
            self.settled(f"light {name}", f"light-{name}")
        page.js("localStorage.removeItem('fc-theme')")
        page.send("Emulation.setEmulatedMedia", features=[{"name": "prefers-reduced-motion", "value": "reduce"}])
        page.open("/")
        self.expect("reduced motion", "the flow is drawn and still", page.until(drawn) and not page.js(moving))
        self.expect("reduced motion", "offers no Pause", page.js("document.querySelector('[data-motionbtn]').hidden"))


def check_widths(page):
    """Open each page either side of every layout width; return (passed, failures)."""
    passed, failed = 0, []
    for width in WIDTHS:
        page.send("Emulation.setDeviceMetricsOverride", width=width, height=900, deviceScaleFactor=1, mobile=False)
        for path, ready in (("/", "window.FC_READY"), ("/browse#d=fraud", "window.FC_READY"), ("/browse#ML-MULE", "window.FC_READY"), ("/browse#q=cash%20deposits", "window.FC_READY"),
                            ("/product", "!!document.querySelector('#steps input')"), ("/about", "true"), ("/fines", "document.querySelectorAll('.fn-card').length === 15"), ("/login", "true"), ("/signup", "true"), ("/account", "true"), ("/no-such-page", "true")):
            page.open(path)
            if not page.until(ready):
                failed.append(f"{width}px {path}: did not finish loading")
                continue
            over = page.js("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            if over > 1:
                failed.append(f"{width}px {path}: scrolls sideways by {over}px")
            elif page.js(OVERLAP):
                failed.append(f"{width}px {path}: names overlap in the flow: {page.js(OVERLAP)}")
            else:
                passed += 1
    return passed, failed


def main():
    parser = argparse.ArgumentParser(description="Check the built site in a real browser.")
    parser.add_argument("--base-url", help="check a deployed copy at this address instead of site/; one behind the sign-in gate shows only the sign-in pages")
    parser.add_argument("--shots", type=pathlib.Path, metavar="DIR", help="save a screenshot of each page here")
    parser.add_argument("--only", choices=("phone", "desktop", "widths"), help="run one part, so the parts can run side by side")
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)

    running, failed = [], []
    profile = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
    try:
        base = (args.base_url or "").rstrip("/")
        if not base:
            port = free_port()
            base = f"http://127.0.0.1:{port}"
            running.append(subprocess.Popen([sys.executable, str(ROOT / "tools" / "serve_site.py"), str(port)],
                                            stderr=subprocess.DEVNULL))
            wait_http(base + "/", running[-1], "the local server")
        port = free_port()
        command = [chrome_path(), "--headless=new", f"--remote-debugging-port={port}",
                   f"--user-data-dir={profile.name}", "--no-first-run", "--no-default-browser-check", "--hide-scrollbars"]
        if hasattr(os, "geteuid") and os.geteuid() == 0:
            command.append("--no-sandbox")  # Chrome refuses to start as root without it (containers)
        running.append(subprocess.Popen(command + ["about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        wait_http(f"http://127.0.0.1:{port}/json/version", running[-1], "Chrome")
        for size in (size for size in SIZES if args.only in (None, size[0])):
            checks = Checks(Page(port, base, size), args.shots)
            try:
                checks.run()
            except (RuntimeError, OSError) as exc:
                checks.failed.append(f"{size[0]}: stopped early: {exc}")
            failed += checks.failed
            print(f"{size[0]} {size[1]}x{size[2]}: {checks.passed} passed, {len(checks.failed)} failed")
        if args.only in (None, "widths"):
            passed, wide = check_widths(Page(port, base, SIZES[1]))
            failed += wide
            print(f"layout widths: {passed} passed, {len(wide)} failed")
    finally:
        for process in reversed(running):
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()
        profile.cleanup()
    for line in failed:
        print("FAIL", line)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
