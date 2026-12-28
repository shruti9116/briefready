import io
import os
import sys
import unittest
import urllib.error
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "api"))
os.environ.pop("GEMINI_API_KEY", None)
import _core  # noqa: E402


def topics(result, status):
    return {p["topic"] for p in result["points"] if p["status"] == status}


class CoreTests(unittest.TestCase):
    def test_vague_request(self):
        r = _core.review("Build a modern website quickly")
        self.assertIn("deliverable", topics(r, "Confirmed"))
        self.assertTrue({"style", "deadline"} <= topics(r, "Unclear"))
        self.assertTrue({"feature", "content", "budget"} <= topics(r, "Missing"))

    def test_invented_quote_is_rejected(self):
        p = _core.make_point("budget", "Confirmed", "₹5000", "₹5000")
        _core.verify(p, [("request", "Build a website")])
        self.assertEqual((p["status"], p["quote"], p["value"]), ("Missing", "", ""))

    def test_quote_must_be_whole_words(self):
        self.assertIsNone(_core.find_quote("app", "I am happy"))
        self.assertEqual(_core.find_quote("contact  FORM", "Add a contact form."), "contact form")

    def test_negation_and_maybe(self):
        r = _core.review("Website with no login, maybe payment")
        self.assertIn("constraint", topics(r, "Confirmed"))
        self.assertIn("feature", topics(r, "Unclear"))

    def test_reply_settles_deadline(self):
        r = _core.review("Build a website quickly", "Please finish it by 15 January 2027")
        self.assertIn("deadline", topics(r, "Confirmed"))
        self.assertNotIn("deadline", topics(r, "Unclear"))

    def test_busy_model_falls_back_to_next(self):
        busy = urllib.error.HTTPError("u", 503, "busy", None, None)
        with mock.patch("urllib.request.urlopen", side_effect=[busy, io.BytesIO(b'{"ok": 1}')]) as call:
            self.assertEqual(_core.call_models(["a", "b"], b"{}", "k"), {"ok": 1})
        self.assertEqual(call.call_count, 2)

    def test_reads_different_reply_shapes(self):
        item = '{"topic":["Budget"],"status":"confirmed","quote":"Rs 500","value":null}'
        for raw in ('[%s]' % item, '{"points":[%s]}' % item, '[{"points":[%s]}]' % item,
                    '```json\n[%s]\n```' % item, item):
            data = {"candidates": [{"content": {"parts": [{"text": raw}]}}]}
            point = _core.read_points(data)[0]
            self.assertEqual((point["topic"], point["status"], point["quote"]), ("budget", "Confirmed", "Rs 500"), raw)

    def test_ruled_out_feature_is_marked_excluded(self):
        p = _core.make_point("feature", "Confirmed", "online payment", "Online payment is not needed.")
        self.assertTrue(p["excluded"])
        self.assertFalse(_core.make_point("feature", "Confirmed", "gallery", "a gallery")["excluded"])

    def test_vague_word_is_flagged_even_if_ai_misses_it(self):
        ai = [_core.make_point("deliverable", "Confirmed", "website", "website")]
        points = _core.add_vague_flags(ai, "I need a simple website")
        self.assertIn(("style", "Unclear", "simple"), [(p["topic"], p["status"], p["quote"]) for p in points])


if __name__ == "__main__":
    unittest.main()
