#!/usr/bin/env python3
"""Check typology source URLs.

Usage:
  python3 tools/check_links.py [root]

Collects every <https://...> URL in typologies/**/*.yaml sources, and every
https URL in fines/largest.yaml, and requests each one. HTTP 404 and 410 fail
the run. Timeouts, connection errors, HTTP 403, 429 and 5xx are reported as
warnings so a regulator bot-wall or a brief outage does not make CI flake.
Other 4xx statuses fail.

Needs only the Python standard library.
"""
import argparse
import concurrent.futures
import pathlib
import re
import ssl
import sys
import urllib.error
import urllib.request

URL_RE = re.compile(r"<(https?://[^>\s]+)>")
UA = (
    "Mozilla/5.0 (compatible; fc-risk-indicators-linkcheck/1.0; "
    "+https://github.com/banksy2560/fc-risk-indicators)"
)
TIMEOUT = 20
WORKERS = 8
HARD_MISS = {404, 410}
SOFT = {401, 403, 408, 425, 429, 500, 502, 503, 504}


def collect(root):
    found = {}
    for path in sorted(pathlib.Path(root).glob("typologies/**/*.yaml")):
        text = path.read_text(encoding="utf-8")
        for url in URL_RE.findall(text):
            found.setdefault(url, []).append(str(path.relative_to(root)))
    fines = pathlib.Path(root) / "fines" / "largest.yaml"
    if fines.exists():
        for url in re.findall(r"https://[^\s\"']+", fines.read_text(encoding="utf-8")):
            found.setdefault(url.rstrip(".,)"), []).append("fines/largest.yaml")
    return found


def request(url, method):
    req = urllib.request.Request(url, method=method, headers={
        "User-Agent": UA,
        "Accept": "text/html,application/pdf,application/xhtml+xml,*/*;q=0.8",
        "Accept-Language": "en",
    })
    ctx = ssl.create_default_context()
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT, context=ctx) as response:
            body = response.read(16) if method == "GET" else b""
            return response.status, response.geturl(), body, None
    except urllib.error.HTTPError as exc:
        body = b""
        try:
            body = exc.read(16)
        except Exception:
            pass
        return exc.code, getattr(exc, "url", url) or url, body, None
    except Exception as exc:
        return None, url, b"", f"{type(exc).__name__}: {exc}"


def check_one(url):
    status, final, body, error = request(url, "HEAD")
    if status in (405, 403, 400, 501) or status is None or (status is not None and status >= 400):
        status, final, body, error = request(url, "GET")
    return url, status, final, body, error


def main(argv):
    parser = argparse.ArgumentParser(description="Check typology source URLs for dead links.")
    parser.add_argument("root", nargs="?", default=".", help="repository root")
    args = parser.parse_args(argv)
    root = pathlib.Path(args.root)
    sources = collect(root)
    if not sources:
        print("no typology source URLs found")
        return 1

    failures, warnings, ok = [], [], 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=WORKERS) as pool:
        results = list(pool.map(check_one, sorted(sources)))

    for url, status, final, body, error in results:
        where = ", ".join(sources[url][:3])
        extra = f" -> {final}" if final and final != url else ""
        if error:
            warnings.append(f"WARN {url} ({where}): {error}")
            continue
        if status in HARD_MISS or (status is not None and 400 <= status < 500 and status not in SOFT):
            failures.append(f"FAIL {status} {url}{extra} ({where})")
            continue
        if status in SOFT or status is None or status >= 500:
            warnings.append(f"WARN {status} {url}{extra} ({where})")
            continue
        if status < 200 or status >= 400:
            failures.append(f"FAIL {status} {url}{extra} ({where})")
            continue
        ok += 1

    print(f"checked {len(sources)} source URLs: {ok} ok, {len(warnings)} warnings, {len(failures)} dead")
    for line in warnings:
        print(line)
    for line in failures:
        print(line)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
