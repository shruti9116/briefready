"""Run locally:  python dev.py   then open http://localhost:8000"""
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ROOT, "api"))
from review import handler as Api  # noqa: E402

FILES = {"/": "/index.html", "/index.html": "/index.html", "/app.js": "/app.js", "/style.css": "/style.css"}


class Dev(SimpleHTTPRequestHandler):
    send_json = Api.send_json

    def do_GET(self):
        if self.path not in FILES:
            return self.send_error(404)
        self.path = FILES[self.path]
        super().do_GET()

    def do_POST(self):
        if self.path != "/api/review":
            return self.send_error(404)
        Api.do_POST(self)


if __name__ == "__main__":
    os.chdir(ROOT)
    ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", 8000))), Dev).serve_forever()
