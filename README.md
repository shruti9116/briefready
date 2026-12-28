# BriefReady

Paste a vague project request and get a draft brief that separates what is confirmed from what is unclear or missing.

## Features
- Original wording shown beside the review, with source highlighting
- Confirmed / Unclear / Missing labels with quotes
- Quote verification: a claim whose quote is not in the text is marked Missing
- Vague-word flags and prioritised client questions
- Editable points, brief and deliverables checklist, with copy buttons
- Client reply merge
- Ready-to-start check
- Rule-based fallback when the AI is unavailable

## Run locally
    python dev.py            # open http://localhost:8000
    python tests/test_core.py

Python 3.9+, no packages needed. For AI review set GEMINI_API_KEY (and optionally GEMINI_MODEL, default gemini-3.5-flash-lite).

## Deploy (Vercel)
Import this repository, add the GEMINI_API_KEY environment variable, and deploy.

## Privacy and limits
Requests are not stored on the server; the current brief is saved in your browser. Text is sent to Google's Gemini API when a key is set; free-tier data may be used by Google, so remove personal details. Quote checks prove the words exist, not that the label is correct. The rule-based fallback handles common English wording only. The rate limit is best-effort.
