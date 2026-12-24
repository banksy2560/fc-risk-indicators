#!/usr/bin/env python3
"""Open the site in a real browser at phone and desktop size and check that it works.

Usage:
  python3 tools/check_site.py                          serve site/ locally and check it
  python3 tools/check_site.py --shots DIR              also save a screenshot of each page
  python3 tools/check_site.py --base-url URL           check a deployed copy instead

Runs the pages a visitor uses: the landing page, the linkage view, search, the
detail drawer, deep links, old addresses, broken links, the product mapper,
About, the 404 page and the dark theme. Every page must show the draft notice,
load without console errors, failed requests or third-party requests, not scroll
sideways, and have no control under 44 px. Each page is also opened either side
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
            self.send("Input.dispatchKeyEvent", type=kind, key=key, code=key, windowsVirtualKeyCode=code)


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
          [...document.querySelectorAll('body *')].filter(e => !e.closest('.drawer')).sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)
            .slice(0, 3).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.classList[0] ? '.' + e.classList[0] : '')).join(', ')
          )(%s)""" % (page.width if page.mobile else "document.documentElement.clientWidth"))
        self.expect(where, "does not scroll sideways", not wide, wide)
        small = page.js("""[...document.querySelectorAll('a, button, summary, select, input[type=search], label.opt, label.chk, [role=option]')]
          .filter(e => !e.closest('p:not(.acts), li:not([role]), .banner, .drawer:not(.open), .toast:not(.on), .skip') && !e.matches('.dchip, .fchip, .fclear, .skip'))
          .map(e => [e, e.getBoundingClientRect()]).filter(([e, r]) => r.width && r.height && (r.width < 43.5 || r.height < 43.5))
          .slice(0, 3).map(([e, r]) => e.tagName.toLowerCase() + (e.classList[0] ? '.' + e.classList[0] : '') + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)).join(', ')""")
        self.expect(where, "controls are at least 44 px", not small, small)
        problems = list(dict.fromkeys(page.problems))
        self.expect(where, "loads cleanly", not problems, "; ".join(problems[:4]))
        if self.shots:
            data = page.send("Page.captureScreenshot", format="png")["data"]
            (self.shots / f"{page.name}-{shot}.png").write_bytes(base64.b64decode(data))

    def run(self):
        page = self.page
        diagram = "document.querySelectorAll('#view .node').length > 0"

        page.open("/")
        self.expect("landing", "keeps the drawing or starts the 3D model", page.until(
            "!!document.querySelector('.l-drawing svg') && (!document.querySelector('.is-live') || !!document.querySelector('.is-live canvas'))"))
        self.expect("landing", "figures match the data", page.until("""FC.loadIndex().then(d => {
          const by = Object.fromEntries(d.T.map(t => [t.n, t]));
          return [...document.querySelectorAll('#tabs button')].every(b => +b.dataset.i === by[b.textContent].ni && +b.dataset.c === by[b.textContent].nc)
            && document.querySelectorAll('.l-dots i').length === d.T.length && document.querySelectorAll('.l-rows li').length === d.domains.length;
        })"""))
        self.settled("landing", "landing")
        self.expect("landing", "a typology tab can be pressed", page.press("#tabs button:nth-child(2)"))
        self.expect("landing", "the tab changes the preview", page.until("""(b => b.getAttribute('aria-selected') === 'true'
          && document.querySelector('#hubName').textContent === b.textContent && document.querySelector('#numC').textContent === b.dataset.c
          && document.querySelectorAll('#threads circle').length === +b.dataset.i + +b.dataset.c)(document.querySelector('#tabs button:nth-child(2)'))"""))
        self.expect("landing", "a question can be opened", page.press(".l-qs details:nth-of-type(2) summary") and page.until(
            "document.querySelector('.l-qs details:nth-of-type(2)').open && document.querySelector('.l-qs details:nth-of-type(2) p').getClientRects().length > 0"))
        self.settled("landing question", "landing-question")
        self.expect("landing", "Browse the typologies opens the catalogue", page.press(".l-hero .btn[href='/browse']") and page.until(
            "location.pathname === '/browse' && " + diagram))

        page.open("/browse")
        self.expect("catalogue", "draws the linkage diagram", page.until(diagram))
        shown, held = page.js("""FC.loadIndex().then(d => [
          [...document.querySelectorAll('.stats b')].map(b => Number(b.textContent.replace(/\\D/g, ''))),
          [d.T.length, d.I.length, d.C.length]])""")
        self.expect("catalogue", "catalogue counts match the data", shown == held, f"shows {shown}, data has {held}")
        self.expect("catalogue", "the site name links back to the landing page", page.js(
            "document.querySelector('a.brand')?.getAttribute('href') === '/'"))
        self.settled("catalogue", "catalogue")
        first = page.js("FC.loadIndex().then(d => ({ t: d.T[0], i: d.I[0], c: d.C[0] }))")

        self.expect("catalogue", "an indicator can be pressed", page.press("#view .col-i .node"))
        self.expect("catalogue", "pressing an indicator opens its details", page.until(
            "!!document.querySelector('#drawer.open #dtitle')?.innerText.trim()"))
        self.settled("catalogue with details open", "details")
        page.key("Escape", 27)
        self.expect("catalogue", "Escape closes the details", page.until("!document.querySelector('#drawer.open')"))

        page.js("document.querySelector('#q').focus()")
        page.send("Input.insertText", text="structuring")
        self.expect("search", "finds results", page.until("document.querySelectorAll('#qlist [role=option]').length > 0"))
        self.settled("search", "search")
        before = page.js("location.href")
        page.key("Enter", 13)
        self.expect("search", "Enter opens the best match", page.until(
            f"location.href !== {json.dumps(before)} && {diagram}"))

        for kind, item in (("typology", first["t"]), ("indicator", first["i"])):
            page.open("/browse#" + item["id"])
            self.expect(f"{kind} link", "opens that entry", page.until(
                f"document.title.startsWith({json.dumps(item['n'])}) && {diagram}"), item["id"])
            self.settled(f"{kind} link", kind)
            page.open("/#" + item["id"])
            self.expect(f"old {kind} link", "still opens that entry", page.until(
                f"location.pathname === '/browse' && location.hash === {json.dumps('#' + item['id'])} && document.title.startsWith({json.dumps(item['n'])}) && {diagram}"), item["id"])
            self.settled(f"{kind} link", kind)
        page.open("/controls#" + first["c"]["id"])
        self.expect("old /controls link", "still opens the control", page.until(
            f"location.pathname === '/browse' && document.title.startsWith({json.dumps(first['c']['n'])}) && {diagram}"))
        self.settled("old /controls link", "control")

        page.open("/?shared=1")
        self.expect("old query link", "keeps the query on the catalogue", page.until(
            "location.pathname === '/browse' && location.search === '?shared=1' && " + diagram))
        self.settled("old query link", "query")

        for label, address in (("unknown link", "/#NOPE-123"), ("damaged link", "/#%")):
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
        self.settled("product mapper", "product")
        link = page.js("location.pathname + location.hash")
        page.open(link)
        self.expect("product mapper", "a copied link restores the answers", page.until(
            "document.querySelectorAll('#steps input:checked').length === 2 && document.querySelectorAll('#results .mcard').length > 0"), link)

        page.open("/about")
        self.settled("about", "about")
        page.open("/no-such-page")
        self.expect("missing page", "returns 404", page.statuses.get(page.base + "/no-such-page") == 404)
        self.expect("missing page", "says so", page.js("document.querySelector('h1')?.innerText === 'Page not found'"))
        self.settled("missing page", "404")

        page.js("localStorage.setItem('fc-theme', 'dark')")
        page.open("/")
        self.expect("dark landing", "is applied", page.js(
            "getComputedStyle(document.body).backgroundColor.match(/[\\d.]+/g).slice(0, 3).every(v => v < 80)"))
        self.settled("dark landing", "landing-dark")
        page.open("/browse")
        self.expect("dark theme", "is applied", page.until(diagram) and page.js(
            "getComputedStyle(document.body).backgroundColor.match(/[\\d.]+/g).slice(0, 3).every(v => v < 80)"))
        self.settled("dark theme", "dark")


def check_widths(page):
    """Open each page either side of every layout width; return (passed, failures)."""
    passed, failed = 0, []
    for width in WIDTHS:
        page.send("Emulation.setDeviceMetricsOverride", width=width, height=900, deviceScaleFactor=1, mobile=False)
        for path, ready in (("/", "!!document.querySelector('#threads circle')"), ("/browse", "!!document.querySelector('#view .node')"), ("/product", "!!document.querySelector('#steps input')"),
                            ("/about", "true"), ("/no-such-page", "true")):
            page.open(path)
            page.until(ready)
            over = page.js("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            if over > 1:
                failed.append(f"{width}px {path}: scrolls sideways by {over}px")
            else:
                passed += 1
    return passed, failed


def main():
    parser = argparse.ArgumentParser(description="Check the built site in a real browser.")
    parser.add_argument("--base-url", help="check a deployed copy at this address instead of site/")
    parser.add_argument("--shots", type=pathlib.Path, metavar="DIR", help="save a screenshot of each page here")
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
            running.append(subprocess.Popen([sys.executable, str(ROOT / "tools" / "serve_site.py"), str(port)]))
            wait_http(base + "/", running[-1], "the local server")
        port = free_port()
        command = [chrome_path(), "--headless=new", f"--remote-debugging-port={port}",
                   f"--user-data-dir={profile.name}", "--no-first-run", "--no-default-browser-check", "--hide-scrollbars",
                   "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
        if hasattr(os, "geteuid") and os.geteuid() == 0:
            command.append("--no-sandbox")  # Chrome refuses to start as root without it (containers)
        running.append(subprocess.Popen(command + ["about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        wait_http(f"http://127.0.0.1:{port}/json/version", running[-1], "Chrome")
        for size in SIZES:
            checks = Checks(Page(port, base, size), args.shots)
            try:
                checks.run()
            except RuntimeError as exc:
                checks.failed.append(f"{size[0]}: stopped early: {exc}")
            failed += checks.failed
            print(f"{size[0]} {size[1]}x{size[2]}: {checks.passed} passed, {len(checks.failed)} failed")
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
