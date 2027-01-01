import json
import os
import sys
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "api"))
os.environ.pop("GEMINI_API_KEY", None)
import _core  # noqa: E402
import review  # noqa: E402

# (request, topics that must be Confirmed, topics that must be Unclear)
SAMPLES = [
    ("Build a modern website quickly", {"deliverable"}, {"style", "deadline"}),
    ("I need a logo for my cafe. Budget Rs 2000.", {"deliverable", "budget"}, set()),
    ("Make an app with login and search, by 15 March", {"deliverable", "feature", "deadline"}, set()),
    ("We need a landing page ASAP", {"deliverable"}, {"deadline"}),
    ("A simple portfolio site with a gallery, maybe a blog", {"deliverable", "feature"}, {"style", "feature"}),
    ("Poster for our college fest within 5 days", {"deliverable", "deadline"}, set()),
    ("Online store with cart and payment. We will send the photos.", {"deliverable", "feature", "content"}, set()),
    ("Dashboard for sales, no login", {"deliverable", "constraint"}, set()),
    ("Website of 4 pages, done when I approve it", {"deliverable", "feature", "acceptance"}, set()),
    ("Need a cheap brochure soon", {"deliverable"}, {"budget", "deadline"}),
]


class SampleRequests(unittest.TestCase):
    def test_ten_samples(self):
        for text, confirmed, unclear in SAMPLES:
            with self.subTest(text=text):
                points = _core.review(text)["points"]
                got = lambda status: {p["topic"] for p in points if p["status"] == status}
                self.assertLessEqual(confirmed, got("Confirmed"))
                self.assertLessEqual(unclear, got("Unclear"))
                for p in points:
                    if p["status"] != "Missing":
                        self.assertIn(p["quote"], text)


class BadInput(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        review.handler.log_message = lambda *args: None
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), review.handler)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        review.HITS.clear()

    def post(self, body):
        url = f"http://127.0.0.1:{self.server.server_port}/api/review"
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=body), timeout=5) as r:
                return r.status, json.load(r)
        except urllib.error.HTTPError as error:
            with error:
                return error.code, json.load(error)

    def test_bad_bodies_get_a_message(self):
        for body, code in ((b"not json", 400), (b"[]", 400), (b'"text"', 400), (b'{"request":"  "}', 400),
                           (json.dumps({"request": "a" * 5001}).encode(), 413)):
            status, data = self.post(body)
            self.assertEqual(status, code, body[:30])
            self.assertTrue(data["error"])

    def test_same_request_twice(self):
        body = b'{"request":"Build a website"}'
        self.assertEqual(self.post(body), self.post(body))

    def test_rate_limit(self):
        codes = [self.post(b'{"request":"Build a website"}')[0] for _ in range(16)]
        self.assertEqual(codes[-1], 429)


if __name__ == "__main__":
    unittest.main()
