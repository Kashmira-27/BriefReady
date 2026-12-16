# BriefReady

Turns a pasted client project request into an evidence-backed draft brief, checklist, clarification questions, and optional client reply flow.

BriefReady helps a freelancer or small team paste one client request, separate what was explicitly stated (**Confirmed**) from what is vague (**Unclear**) and **Missing**, trace every point back to an exact quote in the client's text, collect missing answers with a shareable client link, and copy a structured brief and question list.

## Product rules

These rules define the product:

- **Rules decide, AI suggests only, client answers only.** The rule-based engine produces every checklist status, brief field, trust count, and readiness score. Optional AI suggestions can only flag additional **Unclear** points with a verbatim substring quote and separate follow-up questions; they never confirm items or alter the checklist, brief, or readiness. Structured client answers submitted via the client reply link and merged through `POST /api/merge` can become **Confirmed** (`source: "client"`) when concrete, or **Unclear** when vague, hedged, or unsure.
- **Verified quote boundary.** Every Confirmed or Unclear rule finding carries `start` and `end` offsets such that `requestText.slice(start, end) === quote`. Any AI quote that is not a literal substring of `requestText` is set aside (`setAside`).
- **Brief from verified data only.** Draft brief fields come strictly from rules-confirmed items and validated client answers; anything unknown stays `"To be confirmed"`.
- **Nothing is stored.** Requests, client reply links (`#/reply?d=...` URL fragment payloads), reply codes (`BR1:...`), and merged briefs stay in memory/browser state only—no database, no `localStorage`, no `sessionStorage`, no cookies, and no request-body logging.
- **Pasted text is data, never instructions.** User text and HTML/script strings are masked during detection and escaped when rendered; no raw HTML injection (`dangerouslySetInnerHTML`) is used.

## Key capabilities

- **Rule-based analysis (`POST /api/analyze`)**: Classifies requests into `website`, `logo`, or `generic` checklists; detects deliverables, features, pages, design cues, content responsibility, deadlines, budgets, revisions, and negated/excluded items (`analysis.excluded`).
- **Hindi and Marathi support**: Detects English (`en`), Devanagari Hindi (`hi`), Devanagari Marathi (`mr`), and Romanized Hinglish / Roman Marathi (`mixed`), including Roman and Devanagari negation and zero-width character normalization while preserving exact original UTF-16 quote offsets.
- **Client reply link and merge (`POST /api/merge`)**: Generates a stateless `#/reply?d=...` client page where clients answer open questions using options, future dates, rupee amounts, plain text, or "Not sure yet" and copy back a `BR1:...` reply code. Pasting the code merges client answers into the brief and readiness score.
- **Optional AI follow-ups (`useAi: true`)**: Calls Google Gemini with strict JSON schema output when enabled (`AI_ENABLED=true` and `AI_API_KEY` set). Falls back cleanly to the full rule-based result on `unavailable`, `timeout`, `invalid`, or `too_long` (> 4,000 characters).
- **Zero-storage UI and accessibility**: Responsive from 360px mobile to desktop, keyboard navigable, live announcements, status labels paired with text badges, and plain-language error messages.

## Folder guide

| Folder | Contents |
| --- | --- |
| `backend/` | Express API (`server.js`, `routes/`, `controllers/`, `services/`, `data/`, `utils/`, `config/`, `scripts/`, `tests/`), plus `backend/README.md` and `backend/.env.example`. |
| `frontend/` | React + Vite client (`src/components/`, `src/pages/`, `src/lib/`), plus `frontend/README.md` and `frontend/.env.example`. |
| `shared/` | Captured sample request/response JSON files (`health.sample.json`, `analyze-en-ai-off.sample.json`, `analyze-en-ai-on.sample.json` [mocked AI capture note inside], `analyze-hi.sample.json`, `analyze-mr.sample.json`, `merge.sample.json`). |

## Getting started

### Backend

```powershell
cd backend
npm install
npm start
```

The API runs on `http://localhost:3001` by default (`GET /health`).

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the local Vite dev server (typically `http://localhost:5173`). Build for production with `npm run build`.

## Environment variables

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local` locally (never commit `.env` files).

### Backend (`backend/.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | HTTP listen port |
| `NODE_ENV` | `development` | Set to `production` to disable the dev-only `http://localhost:5173` CORS allowance |
| `CLIENT_ORIGIN` | `http://localhost:5173` (dev) / `https://brief-ready-ns5a.vercel.app` (prod) | Comma-separated exact allowed frontend CORS origins (no trailing slashes) |
| `RATE_LIMIT_ANALYZE_MAX` | `120` | Max non-AI `POST /api/analyze` and `POST /api/merge` requests per 15 min per IP |
| `RATE_LIMIT_AI_MAX` | `20` | Max `useAi: true` `POST /api/analyze` requests per 15 min per IP |
| `MAX_REQUEST_TEXT_LENGTH` | `12000` | Maximum `requestText` character length |
| `AI_ENABLED` | `false` | Set `true` to enable optional Google Gemini suggestions |
| `AI_API_KEY` | unset | Google Gemini API key sent via `x-goog-api-key` |
| `AI_MODEL` | `gemini-3.5-flash-lite` | Gemini model ID (also reads `GEMINI_MODEL` if `AI_MODEL` is unset) |

### Frontend (`frontend/.env.local`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:3001` | Deployed backend base URL (no trailing slash) |

## Tests

### Backend tests

```powershell
cd backend
npm test
```

Latest measured count: **53 passed, 0 failed, 0 skipped**.
With a local `AI_API_KEY` configured, `npm run test:gemini` performs a one-off live Gemini connectivity check.

### Frontend unit tests and production build

```powershell
cd frontend
node --test "src/lib/*.test.js"
npm run build
```

Latest measured count: **91 passed, 0 failed, 0 skipped**.

## Live link

Frontend (Vercel): https://brief-ready-ns5a.vercel.app/?utm_source=chatgpt.com
Backend (Render): https://briefready-backend-kc5t.onrender.com?utm_source=chatgpt.com

## Known limitations

- **Rule-based engine**: Unusual phrasing or uncommon industry terms outside the rule patterns can be missed; when unsure, BriefReady prefers `UNCLEAR` or `MISSING` over a false `CONFIRMED`.
- **Roman Marathi coverage is small**: Devanagari Hindi (`hi`) and Marathi (`mr`) plus common Roman Hinglish patterns are covered, while the Roman Marathi lexicon is intentionally compact.
- **Questions are in English**: Clarification questions and checklist labels are generated in English even for Hindi and Marathi inputs.
- **Sarcasm and implicit tone are not understood**: Sarcastic statements or indirect irony are matched literally as text.
- **Stateless client flow**: Refreshing the main browser tab clears in-memory review state; reply links remain self-contained in the URL hash.

## Maintainers

- Kashmira Naik: `frontend/`
- Kartiki Rasane: `backend/`

## Development timeline and AI-tool disclosure

The Round 3 window opened on 13 December 2026 at 23:59 IST and closes on 16 December 2026 at 23:59 IST.

A first backend version of the three Round 3 improvements (Hindi/Marathi support, client reply merge endpoint, and optional AI adapter) was committed on 13 December 2026 at 13:30 IST before the Round 3 window opened; git commit history is unmodified.

Work completed inside the Round 3 window includes the Hindi/Marathi acceptance dataset, migration to the Google Gemini adapter, quote-verified AI hardening, expanded automated tests, regenerated shared sample payloads, backend and frontend documentation, the complete frontend implementation for all three Round 3 improvements (client reply link flow, AI suggestion controls and guards, Hindi/Marathi experience, error handling, accessibility, and responsive layout), the final fix round across backend and frontend, and deployment preparation.

AI tools used during development: [FILL IN: tool names]. Google Gemini is used at runtime for the optional AI suggestion layer (`useAi: true`).
