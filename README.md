# BriefReady

Turns a vague client project request into an editable draft brief.

BriefReady is a web app where a freelancer or small team pastes one client request and gets a draft brief. It separates what the client actually said from what is unclear and what is missing, quotes the original wording, and suggests questions to send back. The original text stays next to the review so every labelled point can be checked against the client's exact words.

## Live product

Live product: https://brief-ready-ns5a.vercel.app
Backend API (health check: /health): https://briefready-backend-kc5t.onrender.com
Note: the backend runs on a free hosting plan, so the first request after a period of inactivity can take up to a minute while the server wakes up.

## The problem

Project requests often arrive on chat or email without the pages, features, content, deadline or definition of done. For example, "Build a modern website quickly" does not say how many pages, what the site must do, who provides the content or what "quickly" means. Builders either guess or type clarifying questions by hand, which leads to rework and disagreement about what was agreed.

The design goal is simple: **never present an assumption as a fact.** Anything the client did not state is marked **To be confirmed**.

## What it does

1. The user pastes one request (in English, Hindi, Marathi or Roman-script Hinglish) and presses Review, with an optional AI suggestion toggle.
2. The original text is shown next to the review.
3. Each point is labelled **Confirmed**, **Unclear** or **Missing**, with the exact phrase quoted for Confirmed and Unclear points.
4. Vague terms ("modern", "simple", "ASAP", "jaldi") are flagged.
5. An editable brief and checklist are generated from Confirmed points only.
6. A short, prioritised list of client questions is generated (with optional quote-verified AI questions listed separately).
7. The user can edit everything, copy the brief and questions, or generate a stateless client reply link and apply the client's reply code back onto the review.

No accounts, no integrations, and nothing is stored.

## Key design rules

These rules define the product. Please do not break them when changing the code.

- **Rules decide, AI only suggests, the client only answers.** The rule-based engine gives a complete result on its own.
- **Every Confirmed or Unclear point carries a quote**, and the code checks that the quote appears in the original text (or comes from a validated client reply answer). If a quote is not found, the point is removed or set aside.
- **The label comes from the rule that matched**, not from a model. Only exact dates, quantities and explicit statements are Confirmed. Relative dates and style words (for example "ASAP", "before Diwali", "modern") are always Unclear. A verified quote alone is not enough for Confirmed.
- **The brief is built by code from a fixed template**, using only checked Confirmed points and validated client answers. No AI writes the brief, checklist or readiness score.
- **Optional AI suggestions are off by default.** When enabled, AI suggestions stay Unclear (`source: "ai"`), must pass a literal quote check against the request, and never change Confirmed points, the checklist or the brief.
- **Pasted text is data, never instructions.** All output is escaped. Never insert user text as raw HTML.
- **Nothing is stored and nothing is sent automatically.** The user decides what to copy and send.
- Labels are shown as words as well as colours, and the interface must be usable with a keyboard.
- An emptied brief field returns to exactly "To be confirmed" when it loses focus.

## How the analysis works

```
Pasted text
   -> rules find deliverables, features, responsibilities, dates, quantities, vague words
   -> compare with a standard checklist; absent items become Missing
   -> quote check on every Confirmed/Unclear point
   -> labels assigned from the matching rule
   -> brief, checklist and ordered questions built from checked points
   -> optional AI suggestions (if enabled and quote-verified) appended separately
```

| Pattern group | Examples | Result |
|---|---|---|
| Need / deliverable | "I need a...", "I want a...", "mujhe ... chahiye" | Deliverable, Confirmed |
| Features | "with a...", "should have...", "including...", "online order form", "menu page", "contact form" | Feature, Confirmed |
| Responsibility / content | "I'll send...", "I will provide...", "you will write..." | Responsibility or content owner, Confirmed |
| Dates and quantities | "by 15 March", "in 2 weeks", "5 pages" | Constraint, Confirmed |
| Relative or vague dates | "ASAP", "soon", "before Diwali", "jaldi", "end of January", "next month" | Deadline, Unclear |
| Vague budget | "budget is flexible", "budget not decided yet", "tight budget" | Budget, Unclear |
| Vague style words | "modern", "simple", "nice", "professional", "clean" | Design style, Unclear |

A partly stated item is Confirmed as stated, and its open details are listed as To be confirmed (for example, an online order form is Confirmed, but what it collects is not).

### Quote check

1. Take the quote attached to a finding.
2. Compare it with the original text, ignoring differences in spaces and capital letters (and checking literal substrings for optional AI suggestions).
3. Found: keep the finding and store its position in the original text (used for highlighting).
4. Not found: remove it or move it to Missing, and count it as set aside.

## Data format

The interface and the engine share one record format. Each finding contains:

| Field | Meaning |
|---|---|
| `label` | `CONFIRMED`, `UNCLEAR`, `MISSING` or `EXCLUDED` |
| `text` | The point in plain words |
| `quote` | The exact phrase from the request or client answer (null for Missing) |
| `start`, `end` | Position of the quote in the original text, used for highlighting (null for Missing and client answers) |
| `source` | `rules`, `client` or `ai` |

The checklist array lists one item per field for the detected project type: `{ key, label, status, value }`, where `status` is `CONFIRMED`, `UNCLEAR` or `MISSING`, and `value` is the confirmed value text or exactly `"To be confirmed"`.

## Project structure

| Folder | Contents |
|---|---|
| `frontend/` | React + Vite web interface: paste screen, side-by-side review, Hindi and Marathi UI, optional AI panel, client reply link/code flow, editable brief and copyable questions |
| `backend/` | Express API: rule-based analysis engine, Hindi and Marathi language engine and data files, stateless `/api/merge`, optional Google Gemini adapter, security middleware and tests |
| `shared/` | Sample JSON request and response payloads for the backend endpoints |
| `docs/` | Reserved for project documentation |

## Technology

- **Frontend:** React with Vite (plain JavaScript, no new UI libraries)
- **Backend:** Node.js with Express (English, Hindi and Marathi rule-based engine, stateless client merge endpoint, and optional Google Gemini suggestion adapter)
- **Storage:** none; analyses and merged replies are processed in memory and are not saved

## Getting started

### Backend

```powershell
cd backend
npm install
npm start
```

The API listens on `http://localhost:3001` by default.

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL printed in the terminal.

## Environment variables

Only variable names are listed below (set their values locally or in your hosting dashboard; never commit `.env` files or secret values).

Frontend (`frontend/.env.local`):

- `VITE_API_URL` — Base URL of the BriefReady backend API

Backend (`backend/.env`):

- `PORT` — HTTP listen port
- `NODE_ENV` — Runtime mode (disables local dev CORS allowance in production)
- `CLIENT_ORIGIN` — Comma-separated list of allowed CORS origins
- `RATE_LIMIT_WINDOW_MS` — Rate limit window in milliseconds
- `RATE_LIMIT_MAX` — Max requests per window per IP for general API routes
- `RATE_LIMIT_ANALYZE_MAX` — Max requests per window per IP for `/api/analyze` (rule-based) and `/api/merge`
- `RATE_LIMIT_AI_MAX` — Max requests per window per IP for AI-enabled `/api/analyze` calls
- `MAX_REQUEST_TEXT_LENGTH` — Maximum `requestText` length in characters
- `AI_ENABLED` — Enables the optional Google Gemini suggestion adapter when true
- `AI_API_KEY` — Google Gemini API key (server-side only)
- `GEMINI_MODEL` — Google Gemini model identifier
- `AI_MODEL` — Optional model identifier override

## API

### `POST /api/analyze`

Request (`Content-Type: application/json`):

```json
{
  "requestText": "I need a bakery website with an online order form. Make it modern and deliver it ASAP.",
  "useAi": false
}
```

Response fields:

- `language` — detected request language (`en`, `hi`, `mr`, or `mixed`)
- `analysis.confirmed` / `analysis.unclear` / `analysis.missing` / `analysis.excluded` — labelled findings; every rule-based Confirmed or Unclear item has a quote with `requestText.slice(start, end) === quote`
- `checklist` — `{ key, label, status, value }` per field for the detected project type
- `brief` — editable draft brief
- `questions` — clarification questions (with any quote-verified AI questions appended after rule-based questions)
- `trustPanel` — counts of findings, verified quotes, rejected quotes, excluded items and per-field Confirmed/Unclear/Missing
- `readiness` — percentage complete and remaining-fields count; readiness is never claimed while fields remain incomplete
- `verifiedQuotes` / `rejectedQuotes` — accepted and set-aside quote candidates
- `ai` — `{ used, status, suggestions, setAside }`

### `POST /api/merge`

Stateless endpoint that takes `{ requestText, answers: [{ field, type, value }] }`, validates client reply answers (`option`, `date`, `amount`, `text`, `unsure`), flags conflicts as `"Conflicting values"`, and returns the updated analysis shape without storing anything.

## Testing

- **Backend automated tests:** 60 passing (sample requests, the 60-sentence Hindi and Marathi dataset, merge rules, mocked AI provider, CORS, rate limits, conflicting values, robustness cases)
- **Frontend unit tests:** 91 passing (highlighting, AI display logic, client flow, link and reply-code codec)
- **Production builds:** pass
- **Manual browser testing:** the main flows and the client reply link were also tested by hand in a browser, including damaged links and codes, empty and oversized input, double clicks, a stopped backend, phone width and keyboard-only use.

Commands:

- Backend: `cd backend`, `npm test`
- Frontend: `cd frontend`, `node --test "src/lib/*.test.js"` and `npm run build`

Usability testing: [ADD: number of people, what they tried, what confused them, what was changed, or delete this line]

## Known limitations

- Rule-based analysis that prefers Unclear or Missing when unsure.
- Supported inputs are English, Hindi and Marathi in Devanagari, and Roman-script Hinglish, with only a small Roman-script Marathi list.
- Questions and the client page are in English.
- Sarcasm, quoted or forwarded text and implied context are not understood.
- The optional AI layer is off by default, limited to requests up to 4,000 characters and depends on the provider's availability, and its suggestions never change the checklist or brief.
- A free hosting plan means the first request after inactivity can be slow.
- Nothing is stored, so refreshing clears the review and a client reply code must be applied to a review of the same request.

## Development timeline and AI-tool disclosure

Round 3 clock: opened 13 December 2026 at 23:59 IST and closes 16 December 2026 at 23:59 IST.
A first backend version of the three Round 3 improvements (the Hindi and Marathi language engine, the client merge endpoint and the AI adapter) was committed on 13 December 2026 at 13:30 IST (commit 350c0fe), before the Round 3 window opened. The commit history is unmodified.
Work completed inside the Round 3 window includes: the Hindi and Marathi acceptance dataset, the move to Google Gemini, quote-verified AI behaviour, backend hardening (rate limits, CORS, timeouts), the expanded automated test suite, the sample payloads and backend documentation, the whole frontend for all three improvements (Hindi and Marathi interface, optional AI option, client reply link), a backend accuracy and validation fix round (false-confirmation cases, merge validation, conflicting-value handling), testing, documentation and deployment.
AI tools used during development by the team: Kilo Code and Antigravity (AI coding agents), Claude and ChatGPT / OpenAI Codex (planning, prompt drafting, code assistance and documentation). Google Gemini is used at runtime for the optional AI layer. All AI-generated code was run, tested and reviewed by the team.

## Team and contributions

| Member | Role and contributions |
|---|---|
| Kartiki Rasane | Backend: the rule-based analysis engine and labelling, quote verification, the Hindi and Marathi language engine and word lists, the client merge endpoint, the optional Google Gemini AI layer, security (rate limiting, CORS, request limits), the automated backend tests, API documentation and backend deployment on Render. |
| Kashmira Naik (team leader) | Frontend and product: the whole interface (review, click-to-highlight, checklist, editable brief and questions, error handling, accessibility and responsive layout), the Hindi and Marathi interface, the optional AI interface, the client reply link (link format, client page, reply code, applying client answers), frontend tests, documentation, frontend deployment on Vercel and the submission. Also specified and ran the Round 3 backend accuracy and validation fix round with AI assistance. |

Both members can explain the whole product.

## Contributing

- Work in your own folder and keep changes focused.
- Do not change the design rules above without discussing it.
- Add or update a sample request and a test when you change how the engine labels something.
- Record any library, template, external service or AI tool you add, and what it is used for.
