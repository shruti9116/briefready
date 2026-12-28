"""POST /api/review  {"request": str, "reply": str (optional)}"""
import json
import os
import sys
import time
from http.server import BaseHTTPRequestHandler

sys.path.insert(0, os.path.dirname(__file__))
from _core import MAX_CHARS, review  # noqa: E402

HITS = {}  # best-effort rate limit, per running instance


class handler(BaseHTTPRequestHandler):
    def send_json(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        ip = self.headers.get("x-forwarded-for", self.client_address[0]).split(",")[0]
        now = time.time()
        recent = [t for t in HITS.get(ip, []) if now - t < 60]
        if len(recent) >= 15:
            return self.send_json(429, {"error": "Too many requests. Wait a minute and try again."})
        HITS[ip] = recent + [now]
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= 50000:
                return self.send_json(413, {"error": "The text is too long."})
            body = json.loads(self.rfile.read(length))
            text = str(body.get("request", "")).strip()
            reply = str(body.get("reply", "")).strip()
        except (ValueError, AttributeError):
            return self.send_json(400, {"error": "The request could not be read."})
        if not text:
            return self.send_json(400, {"error": "Paste a project request first."})
        if len(text) > MAX_CHARS or len(reply) > MAX_CHARS:
            return self.send_json(413, {"error": f"Keep each text under {MAX_CHARS} characters."})
        self.send_json(200, review(text, reply))
