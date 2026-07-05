# PolicySense — the 5-stage progression

Same app, five times, each stage adding exactly one layer on top of the last:

| # | Stage | Folder | Adds |
|---|-------|--------|------|
| 1 | HTML — structure | `01-html/` | Plain semantic markup, 4 pages, zero CSS/JS |
| 2 | CSS — style | `02-css/` | `style.css`, same markup |
| 3 | JavaScript — behaviour | `03-js/` | Client-side interactivity, mock AI chat, `localStorage` feedback loop |
| 4 | Backend — Python | `04-backend/` | Flask server owns the data + logic, renders HTML per request (no AJAX) |
| 5 | API — connect it | `05-api/` | JSON REST API + `fetch()`; optional real Claude API call with local fallback |

Do them in order — each one only makes sense once the previous piece works.

## The app

PolicySense is a toy insurance-review assistant: upload a few policies, see
duplicate/gap coverage across categories (life, critical illness, IPD,
accident, room, OPD), record real-world decisions (claim / buy more /
no action), and log the actual outcome so the assistant's advice can note
what happened last time — a small feedback loop, not just a one-shot Q&A.

## Running each stage

**Stages 1–3** are static files — open any `.html` directly in a browser,
or serve the folder (`python3 -m http.server` inside it) and start at
`login.html`.

**Stage 4 and 5** are Flask apps:

```bash
cd 04-backend   # or 05-api
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python app.py
```

Then open `http://127.0.0.1:5000`.

For Stage 5's real Claude API connector, set `ANTHROPIC_API_KEY` before
starting the server; without it, `/api/chat` automatically falls back to
the same offline mock logic used since Stage 3.

## Presentation tiers

- **Presentation tier (1–3):** everything the browser can do alone.
- **Application (4):** a real backend owns state and logic.
- **Connector (5):** frontend and backend fully decoupled over a JSON API,
  with an optional real external API call.
