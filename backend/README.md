# BriefReady backend

BriefReady is an Express API that turns a client's project request into evidence backed findings, a draft brief, clarification questions, and a readiness summary. The rule based engine is authoritative. Requests and merge answers are processed in memory and are not persisted.

## Technology and requirements

- Node.js 20 or newer
- Express 4
- `express-rate-limit`, Helmet, CORS, and dotenv
- Node's built-in `Intl.Segmenter`, `fetch`, and test runner
- No database driver or AI SDK dependency is required

## Install and run

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm test
npm start
```

The API listens on `http://localhost:3001` by default. `npm run dev` starts it with nodemon. Keep `.env` local; `.gitignore` excludes it, dependencies, and SQLite files.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | HTTP listen port; Render supplies its own value. |
| `NODE_ENV` | `development` | Enables local Vite CORS convenience only outside production. |
| `CLIENT_ORIGIN` | Development: `http://localhost:5173`; production: `https://brief-ready-ns5a.vercel.app` | Comma separated exact frontend origins allowed by CORS. Wildcard CORS is rejected in production. Set explicitly in Render if the frontend origin changes. |
| `RATE_LIMIT_WINDOW_MS` | `900000` | General API rate limit window in milliseconds. |
| `RATE_LIMIT_MAX` | `300` | General API requests per window and client IP. |
| `MAX_REQUEST_TEXT_LENGTH` | `12000` | Maximum request text length for analysis and merge. |
| `AI_ENABLED` | `false` | Enables the configured OpenAI suggestion adapter when set to `true`. |
| `AI_API_KEY` | unset | OpenAI API key. Store only in the backend deployment environment. |
| `OPENAI_MODEL` | unset | OpenAI model identifier selected by the project owner. There is deliberately no default model. |

AI requests have a 4,000 character cap and a 12 second provider timeout. An AI request without provider configuration falls back to the rule based response with `ai.status: "unavailable"`.

## Start and health check

```powershell
npm start
Invoke-RestMethod http://localhost:3001/health
```

`GET /health` returns `{"success":true,"status":"ok"}` when the process can serve HTTP. It does not imply that the optional AI provider is configured.

## API

All request bodies use JSON. Errors use `{ "success": false, "error": { "code": "...", "message": "..." } }`. The analysis response retains the existing `analysis`, `checklist`, `brief`, `questions`, `readiness`, and `trustPanel` properties and adds `language` and `ai`.

### `POST /api/analyze`

Request:

```json
{
  "requestText": "I need a bakery website with an online order form. Make it modern and deliver it ASAP.",
  "useAi": false
}
```

`useAi` defaults to `false`. The following is an illustrative, abbreviated contract example; it is not a full response capture. The full response includes every checklist field and trust metric.

```json
{
  "success": true,
  "language": "en",
  "analysis": { "confirmed": [], "unclear": [], "missing": [], "excluded": [] },
  "checklist": [{ "key": "deliverable", "label": "Deliverable", "status": "CONFIRMED", "value": "website for my bakery" }],
  "brief": { "projectPurpose": "Create website for my bakery" },
  "questions": [],
  "readiness": { "completeFields": 1, "totalFields": 10, "remainingFields": 9, "percentage": 10, "status": "NEEDS_CLARIFICATION" },
  "ai": { "used": false, "status": "off", "suggestions": [], "setAside": 0 }
}
```

When `useAi` is true, the response keeps the rule based data unchanged and adds suggestions after the rule based questions. This illustrative suggestion matches a locally tested mocked-provider case; it is not evidence of a successful live OpenAI call:

```json
{
  "ai": {
    "used": true,
    "status": "ok",
    "suggestions": [{
      "quote": "online order form",
      "reason": "The form details are unspecified.",
      "question": "What should customers provide when ordering?",
      "label": "UNCLEAR",
      "source": "ai"
    }],
    "setAside": 0
  }
}
```

AI statuses are `off`, `ok`, `unavailable`, `timeout`, `invalid`, and `too_long`. AI suggestions never enter the checklist or brief. A quote is accepted only if it occurs as a literal substring of the original request. Rejected suggestions increment `setAside`.

### Hindi and Marathi requests

The analyzer returns `language: "hi"` or `language: "mr"` for supported Devanagari-dominant requests, including requests with English product terms. Romanized Hindi/Marathi (Hinglish/Roman Marathi) is labeled `"mixed"`. Clarification questions stay in English.

```json
{ "requestText": "मुझे वेबसाइट चाहिए", "useAi": false }
```

```json
{ "requestText": "मला वेबसाइट हवी", "useAi": false }
```

Both are analyzed with the same response structure as `/api/analyze`. Every finding quote carries half-open JavaScript string offsets where the offsets refer to the original request. For rule based quotes, `requestText.slice(start, end) === quote`.

### `POST /api/merge`

This route validates a caller's answers and reruns the analysis in memory. It stores no answers and creates no database records.

```json
{
  "requestText": "I need a website for my bakery.",
  "answers": [
    { "field": "budget", "type": "amount", "value": 25000 },
    { "field": "design", "type": "option", "value": "Corporate" }
  ]
}
```

Supported types are `option`, `date`, `amount`, `text`, and `unsure`. Option values must match the server's per-field allow list. Dates must parse and be after the current UTC calendar date. Amounts must be positive numbers and are displayed in Indian rupees. Text is run through the rule based analyzer; unrecognized or vague text remains `UNCLEAR`. `company_name` text is treated as the explicit name supplied by the client. `unsure` remains `UNCLEAR`.

Client findings use `source: "client"`, quote the submitted answer, and have `start: null` and `end: null`. If an answer differs from a confirmed value in the request, the field stays `UNCLEAR` with text/value `"Conflicting values"`. An empty `answers` array returns the ordinary analysis response. Unknown or inapplicable fields, duplicate answers, invalid values, and malformed request structures return HTTP 400.

Example error response:

```json
{
  "success": false,
  "error": { "code": "INVALID_OPTION", "message": "Option answers must be one of the allowed choices for that field." }
}
```

## Architecture

```text
server.js
  -> routes/analysisRoutes.js
    -> controllers/analysisController.js
      -> services/classificationEngine.js
      -> services/textAnalyzer.js
      -> services/mergeService.js
      -> services/aiSuggestionService.js -> services/aiProvider.js
```

- `classificationEngine.js` extracts deliverables, features, content, design, deadlines, budgets, and other fields using conservative patterns, then adds missing checklist findings.
- `data/hindi.json`, `data/marathi.json`, `data/hinglish.json`, and `data/romanMarathi.json` hold starter vocabulary for requirements, vagueness, deadlines, negation, hedging, and uncertainty.
- `languageProcessor.js` detects response language, matches localized vocabulary without JavaScript `\b` boundaries, and creates English-language clarification metadata.
- `utils/normalizer.js` normalizes one grapheme at a time and keeps source spans for every normalized UTF-16 code unit. `Intl.Segmenter` keeps combining marks with their source grapheme; equivalent Unicode forms are matched while returned offsets still refer to the original request. Devanagari digits are converted only in the rule engine's matching copy; they occupy the same UTF-16 width, so original offsets remain usable.
- `textAnalyzer.js` assembles findings, the checklist, brief, questions, trust counts, and readiness. Only verified rule findings and explicitly validated client answers feed the brief.
- `mergeService.js` validates each answer and calls the analysis pipeline with field replacements. It has no database calls.
- `aiProvider.js` is an OpenAI specific adapter. User text is passed as untrusted JSON data, and provider credentials stay in server environment variables. `aiSuggestionService.js` validates response structure, limits results to six, verifies literal quotes, and marks accepted suggestions `UNCLEAR` with source `ai`.
- `server.js` configures Helmet, exact origin CORS, a general rate limit, a stricter analysis route limit, JSON/body limits, Render proxy trust, health checks, and JSON error handling.

## Security and reliability

The backend validates input before analysis, rejects malformed JSON and oversized bodies, and returns readable error codes without stack traces. It does not log request bodies or API keys. The AI adapter has a 12 second timeout; an AI failure leaves rule based fields, brief, and readiness untouched. Repeated analysis requests are safe because results are not persisted. `app.set('trust proxy', 1)` allows Express rate limiting to use the client IP behind Render's proxy. Production CORS must be configured with the frontend's exact origin; wildcard origins are not accepted in production.

## Tests

Run the suite with `npm test`. In this Windows environment, Node's test runner worker spawn may fail with `spawn EPERM`; the same test file can be executed without worker spawning using:

```powershell
node tests/analysis.test.js
```

The suite covers S1–S5, R6, R7, quote invariants, English/Hinglish behavior, production CORS allow/deny rules, merge validation/conflicts, mocked AI responses and failures, missing AI configuration, generic internal errors, invalid quotes, repeated requests, route rate limiting, and the team's supplied 60 case Hindi/Marathi acceptance set. The cases are preserved in `tests/data/hindi_marathi_test_sentences.json`. The regression test checks expected language and request type, every required label/field/quote anchor, prohibited confirmations, no-confirmation cases, and that finding offsets slice the exact original text. Optional (`required: false`) expectations are treated as stretch cases.

Latest completed direct test run: **40 passed, 0 failed, 0 skipped** (`node tests/analysis.test.js`).

## Directory structure

```text
backend/
  config/                 environment configuration
  controllers/            HTTP validation and response assembly
  data/                   language vocabulary JSON files
  routes/                 Express endpoint declarations
  services/               classification, merge, brief, AI, and quote logic
  tests/                  Node test suite
  utils/                  Unicode normalization and offset mapping
  .env.example
  .gitignore
  package.json
  server.js
shared/                   reserved for verified live response examples
```

## Deployment notes and known limitations

Render can start the service with `npm start`; it binds to `PORT`. Set `NODE_ENV=production`, `CLIENT_ORIGIN=https://brief-ready-ns5a.vercel.app`, and optional AI settings in Render's environment configuration. The production CORS default uses this exact Vercel origin, and local tests verify allow/deny behavior. The Vercel deployment itself and the live Render service have not been verified; the Render health URL returned a Cloudflare challenge. No live response fixtures are committed. The no-AI response was captured locally, and the enabled-AI excerpt used a mock provider. Neither is a live deployment sample.

The Hindi and Marathi logic is a starter rule set, not a general translation system. Dates and wording outside the vocabulary and patterns can be missed; the supplied 60 sentence set is covered by regression checks but does not establish general language accuracy. The OpenAI adapter requires the team to select and configure `OPENAI_MODEL` and `AI_API_KEY`; the model ID is not finalized, so live AI behavior has not been verified. API rate limiting uses the process's in-memory store, so counters reset on restart and are not shared across multiple Render instances.
