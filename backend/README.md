# BriefReady Backend

Rule based REST API that turns a client request into verified findings, a draft brief, clarification questions, and a readiness summary. Analyses are processed in memory and are not saved. AI integration is intentionally not enabled; the rule based path works on its own.

## Requirements and setup

- Node.js 20 or newer

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm test
npm start
```

The API listens on `http://localhost:3001` by default. Set `CLIENT_ORIGIN` to the Vite origin. Multiple allowed origins can be comma separated. For local development, `http://localhost:5173` is allowed by default.

## API

`POST /api/analyze` with `Content-Type: application/json`:

```json
{
  "requestText": "I need a bakery website with an online order form. Make it modern and deliver it ASAP."
}
```

The response includes `analysis.confirmed`, `analysis.unclear`, and `analysis.missing`. Every confirmed or unclear item has a quote verified against the original text, plus half-open JavaScript string offsets (`start` inclusive, `end` exclusive) so that `requestText.slice(start, end) === quote`. `verifiedQuotes` contains the accepted quote list; invalid quote candidates appear in `rejectedQuotes` and are not placed in confirmed or unclear findings. Missing findings have null quote and offsets.

A new `checklist` array lists every field for the detected project type in order: `{ key, label, status, value }`. `status` is `CONFIRMED` when the field has a confirmed finding, `UNCLEAR` when it has an unclear finding, otherwise `MISSING`. `value` is the confirmed value text, or exactly `"To be confirmed"`.

Results are returned directly and are not persisted. There are no history routes.

The response also includes `brief` (editable draft), `questions` (top 5 clarification questions in priority order), `vagueWords`, `trustPanel`, and `readiness`. Readiness and trustPanel are computed from the same checklist fields, so they always agree with it. Readiness is never claimed while `readiness.remainingFields` is above zero.

`GET /health` returns a small health response. Invalid JSON and bad inputs use a consistent `{ success: false, error: { code, message } }` shape. The analysis API uses Helmet, a configurable rate limit (with `trust proxy` for real IPs behind Render), configurable CORS, and a configurable text limit. The backend does not log client request bodies. Do not put secrets in frontend code.

## Environment variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | 3001 | HTTP listen port |
| `NODE_ENV` | development | Set to `production` to disable dev-only CORS allowance for localhost:5173 |
| `CLIENT_ORIGIN` | http://localhost:5173 | Comma-separated list of allowed CORS origins; trailing slashes are trimmed |
| `RATE_LIMIT_WINDOW_MS` | 900000 | Rate limit window in milliseconds (15 minutes) |
| `RATE_LIMIT_MAX` | 300 | Max requests per window per IP |
| `MAX_REQUEST_TEXT_LENGTH` | 12000 | Maximum requestText length in characters |
| `AI_ENABLED` | false | AI suggestion hook (disabled by default, makes no network calls unless enabled with a provider) |

## Backend file guide

- `server.js`: middleware, API mounting, health route, trust proxy, and safe errors.
- `config/index.js`: environment-backed settings and defaults.
- `routes/analysisRoutes.js`: endpoint declaration (`/api/analyze` only).
- `controllers/analysisController.js`: request validation and HTTP response.
- `services/classificationEngine.js`: project type detection, rule-based extraction, and missing-field derivation.
- `services/quoteVerifier.js`: normalized quote lookup and source offsets.
- `services/textAnalyzer.js`: assembles findings, checklist, brief, questions, trust panel, and readiness.
- `services/briefGenerator.js`: builds the editable brief from confirmed verified items, reading constraints from finding subTypes.
- `services/questionGenerator.js`: prioritized clarification questions (top 5), type-aware wording.
- `services/vagueWordDetector.js`: vague English/Hinglish words and alternatives.
- `services/aiSuggestionService.js`: disabled-by-default provider hook; verifies suggestions and never feeds the brief.
- `utils/normalizer.js`: whitespace/case normalization with original offset mapping.
- `tests/analysis.test.js`: request cases, quote invariants, S1–S5 expected results, API validation.

Pattern coverage is deliberately conservative and English-first, with a small starter set of Hinglish words. Review extraction patterns as domain vocabulary expands. Optional hosted AI can later be supplied to `getVerifiedAiSuggestions`; it is disabled unless `AI_ENABLED=true`, requires a provider function, and candidates must pass `verifyFindings` before use. AI output is not merged into the brief.
