#!/usr/bin/env python3
"""Local static server for site/ that mimics Vercel cleanUrls (/about -> about.html), the redirects in site/vercel.json
and the 404 page (site/404.html) for unknown paths.
Usage: python3 tools/serve_site.py [port]   (default 8000)"""
import http.server, os, sys, functools, json
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site')
try:
    REDIRECTS = {r['source']: r['destination'] for r in json.load(open(os.path.join(ROOT, 'vercel.json'))).get('redirects', [])}
except Exception:
    REDIRECTS = {}

class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        path, _, query = self.path.partition('?')
        path = path.rstrip('/') or '/'
        if path in REDIRECTS:
            dest = REDIRECTS[path] + ('?' + query if query else '')
            self.send_response(308); self.send_header('Location', dest); self.end_headers(); return
        super().do_GET()
    def translate_path(self, path):
        p = super().translate_path(path)
        if not os.path.exists(p) and os.path.exists(p + '.html'):
            return p + '.html'
        return p
    def send_error(self, code, message=None, explain=None):
        # like Vercel: a miss gets site/404.html with status 404
        page = os.path.join(ROOT, '404.html')
        if code != 404 or not os.path.exists(page):
            return super().send_error(code, message, explain)
        body = open(page, 'rb').read()
        self.send_response(404)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        self.send_header('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'")
        super().end_headers()
    def log_message(self, *a):
        pass

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=ROOT)).serve_forever()
