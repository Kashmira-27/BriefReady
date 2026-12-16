# BriefReady

Turns a pasted client project request into an evidence-backed draft brief, a checklist, clarification questions and an optional client reply flow.

A freelancer or small team pastes one client request. BriefReady separates what was explicitly stated (**Confirmed**) from what is vague (**Unclear**) and what is **Missing**, ties every point to an exact quote in the client's text, lets the user send the open questions to the client as a link, and copies a structured brief and question list.

## Live product

- Live product: https://brief-ready-ns5a.vercel.app
- Backend API (health check at `/health`): https://briefready-backend-kc5t.onrender.com

The backend runs on a free hosting plan, so the first request after a period of inactivity can take up to a minute while the server wakes up.

## How to use it

1. Paste a client request, or click one of the example buttons (English, Hindi, Marathi, Hinglish).
2. Press Review. The original text stays on the left. Each point is labelled Confirmed, Unclear or Missing with the client's exact words quoted. Click a finding to highlight its quote in the original text.
3. Edit the brief and the questions, and copy them.
4. Optional: tick "Also ask AI for extra suggestions" to get extra, clearly marked AI suggestions.
5. Optional: press "Create client link", send the link to the client, and paste the short reply code they send back. The answers are merged into the brief and marked "Client answer".

## Product rules

- **Rules decide, AI only suggests, the client only answers.** The rule-based engine produces every checklist status, brief field, trust count and readiness score. Optional AI suggestions can only add **Unclear** points with a quote that is a literal part of the request, plus separate follow-up questions. They never confirm anything and never change the checklist, brief or readiness. Structured client answers (merged through `POST /api/merge`) become **Confirmed** (`source: "client"`) when concrete, or stay **Unclear** when vague, hedged or "not sure".
- **Verified quote boundary.** Every Confirmed or Unclear rule finding has `start` and `end` offsets such that `requestText.slice(start, end) === quote`. An AI quote that is not found in the request is set aside and counted.
- **Brief from verified data only.** Brief fields come from rule-confirmed items and validated client answers. Anything unknown reads "To be confirmed".
- **When unsure, never confirm.** Negated, hedged, conditional, quoted and conflicting statements are left out or marked Unclear.
- **Nothing is stored.** Requests, client links (`#/reply?d=...`, kept in the URL fragment), reply codes (`BR1.…`) and briefs stay in memory in the browser. There is no database, no `localStorage`, no `sessionStorage`, no cookies, and request text is never logged.
- **Pasted text is data, never instructions.** It is masked during detection where needed and always rendered as plain text.

## Key capabilities

- **Rule-based analysis** (`POST /api/analyze`): checklists for `website`, `logo` and generic requests; deliverables, features, pages, design cues, content responsibility, deadlines, budgets and revisions; negated and excluded items; conflicting values (for example two different deadlines) shown as Unclear.
- **Hindi and Marathi:** English, Hindi and Marathi in Devanagari, Roman-script Hinglish and a small Roman-script Marathi list, with the detected language shown. Quote offsets stay exact in the original text, including zero-width characters and different Unicode forms.
- **Client reply link and merge** (`POST /api/merge`): a stateless client page where the client answers with options, a future date, a rupee amount, plain text or "Not sure yet", and gets a reply code to send back.
- **Optional AI suggestions** (`useAi: true`): Google Gemini with a strict JSON schema, off by default and limited to requests up to 4,000 characters. On `unavailable`, `timeout`, `invalid` or `too_long` the full rule-based result is shown.
- **Interface:** responsive from 360 px phones to desktop, keyboard navigable, text badges next to colours, plain-language error messages.

## Folder guide

| Folder | Contents |
| --- | --- |
| `backend/` | Express API (`server.js`, `routes/`, `controllers/`, `services/`, `data/`, `utils/`, `config/`, `scripts/`, `tests/`), `backend/README.md`, `backend/.env.example` |
| `frontend/` | React + Vite client (`src/components/`, `src/pages/`, `src/lib/`), `frontend/README.md`, `frontend/.env.example` |
| `shared/` | Captured sample request and response files (`health`, `analyze-en-ai-off`, `analyze-en-ai-on` (captured with a mocked AI provider, noted inside), `analyze-hi`, `analyze-mr`, `merge`) |
| `docs/` | Reserved (empty) |

## Getting started

Backend:

```powershell
cd backend
npm install
npm start
```

It runs on `http://localhost:3001` (`GET /health`).

Frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open the address Vite prints (usually `http://localhost:5173`). Build with `npm run build`.

## Environment variables

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local` (never commit them). Names only are listed here.

Backend:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | Listen port |
| `NODE_ENV` | `development` | `production` disables the development-only `http://localhost:5173` CORS allowance |
| `CLIENT_ORIGIN` | `http://localhost:5173` (dev), `https://brief-ready-ns5a.vercel.app` (prod) | Comma-separated allowed frontend origins, no trailing slash |
| `RATE_LIMIT_ANALYZE_MAX` | `120` | Requests per 15 minutes per IP for `POST /api/analyze` without AI (merge uses the same limit) |
| `RATE_LIMIT_AI_MAX` | `20` | Requests per 15 minutes per IP for `POST /api/analyze` with `useAi: true` |
| `MAX_REQUEST_TEXT_LENGTH` | `12000` | Maximum request length in characters |
| `AI_ENABLED` | `false` | `true` turns on the optional Gemini suggestions |
| `AI_API_KEY` | unset | Gemini API key, kept only on the server |
| `AI_MODEL` | `gemini-3.5-flash-lite` | Gemini model name (`GEMINI_MODEL` is also read) |

Frontend:

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:3001` | Backend base URL, no trailing slash (set at build time) |

## Tests

Backend, 60 automated tests (sample requests, the 60-sentence Hindi and Marathi dataset, merge rules, a mocked AI provider, CORS, rate limits, conflicting values, robustness cases):

```powershell
cd backend
npm test
```

Frontend, 91 unit tests (highlighting, AI display logic, client flow, link and reply-code codec) and the production build:

```powershell
cd frontend
node --test "src/lib/*.test.js"
npm run build
```

Manual testing in a browser covered the main flows and the client reply link, including damaged links and codes, empty and oversized input, double clicks, a stopped backend, phone width and keyboard-only use.

`npm run test:gemini` (backend, needs a local `AI_API_KEY`) makes one live Gemini connectivity check.

## Known limitations

- The analysis is rule-based. Unusual phrasing can be missed, and when unsure the engine prefers Unclear or Missing over Confirmed.
- Supported input: English, Hindi and Marathi in Devanagari, and Roman-script Hinglish. The Roman-script Marathi list is small.
- Questions, labels and the client page are in English, even for Hindi and Marathi requests.
- Sarcasm, quoted or forwarded text and implied context are not understood.
- The optional AI layer is off by default, works on requests up to 4,000 characters, depends on the provider being available, and its suggestions never change the checklist or brief.
- The free hosting plan makes the first request after inactivity slow.
- Nothing is stored: refreshing clears the review, and a client reply code must be applied to a review of the same request.
- The 60-sentence Hindi and Marathi dataset was written by the team (with AI assistance). It checks the rules, but it does not prove accuracy on all real messages.

## Team and contributions

| Member | Contribution |
| --- | --- |
| Kartiki Rasane | Backend: the rule-based analysis engine and labelling, quote verification, the Hindi and Marathi language engine and word lists, the client merge endpoint, the optional Google Gemini layer, security (rate limiting, CORS, request limits), the automated backend tests, API documentation and backend deployment on Render. |
| Kashmira Naik (team leader) | Frontend and product: the whole interface (review, click-to-highlight, checklist, editable brief and questions, error handling, accessibility, responsive layout), the Hindi and Marathi interface, the optional AI interface, the client reply link (link format, client page, reply code, applying client answers), frontend tests, documentation, frontend deployment on Vercel and the submission. Also specified and ran the Round 3 backend accuracy and validation fix round with AI assistance, which Kartiki then checked and deployed. |

Both members can explain the whole product.

## Development timeline and AI-tool disclosure

The Round 3 window opened on 13 December 2026 at 23:59 IST and closes on 16 December 2026 at 23:59 IST.

A first backend version of the three Round 3 improvements (the Hindi and Marathi engine, the client merge endpoint and the AI adapter) was committed on 13 December 2026 at 13:30 IST (commit 350c0fe), before the Round 3 window opened. The commit history is unmodified.

Work completed inside the Round 3 window includes the Hindi and Marathi acceptance dataset, the move to Google Gemini, quote-verified AI behaviour, backend hardening (rate limits, CORS, timeouts), the expanded automated tests, the sample payloads and documentation, the whole frontend for the three improvements, a backend accuracy and validation fix round (false-confirmation cases, merge validation, conflicting values), testing and deployment.

AI tools used during development: Kilo Code and Antigravity (AI coding agents), and Claude and ChatGPT / OpenAI Codex (planning, prompt drafting, code assistance and documentation). Google Gemini is used at runtime for the optional AI layer. All code was run, tested and reviewed by the team.
