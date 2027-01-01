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

## Run it
Needs Python 3.9 or newer. No packages to install.

    git clone https://github.com/shruti9116/briefready
    cd briefready
    python dev.py

Open http://localhost:8000. Without an API key the rule-based review is used.

## Environment variables
| Name | Needed | Purpose |
| --- | --- | --- |
| GEMINI_API_KEY | For AI review | Key from Google AI Studio |
| GEMINI_MODEL | No | Default gemini-3.5-flash-lite |
| PORT | No | Local port, default 8000 |

macOS or Linux: `GEMINI_API_KEY=your-key python dev.py`
Windows PowerShell: `$env:GEMINI_API_KEY="your-key"; python dev.py`

## Test
    python -m unittest discover tests

## Deploy (Vercel)
Import the repository, add GEMINI_API_KEY under Environment Variables, and deploy.

## Architecture
- `index.html`, `style.css`, `app.js`: the page, editing, reply merge and browser storage
- `api/review.py`: checks input, limits request rate, returns JSON
- `api/_core.py`: Gemini call with backup models, quote verification, rule-based fallback
- `dev.py`: local server
- `tests/`: unit tests, API bad-input tests and 10 sample requests

## Privacy and limits
Requests are not stored on the server; the current brief is saved in your browser. Text is sent to Google's Gemini API when a key is set; free-tier data may be used by Google, so remove personal details. Quote checks prove the words exist, not that the label is correct. The rule-based fallback handles common English wording only. The rate limit is best-effort.

## Roadmap
1. Client answer link, so the client can answer open questions directly.
2. Version history that flags requirements added after agreement.
3. Hindi, Marathi and Hinglish requests.
