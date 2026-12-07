# BriefReady Backend

Rule based REST API that turns a client request into verified findings, a draft brief, clarification questions, and a readiness summary. Successful analyses are saved to a local SQLite database so the frontend can show history. AI integration is intentionally not enabled; the rule based path works on its own.

## Requirements and setup

- Node.js 22.5 or newer (uses Node's built-in SQLite module)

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

The response includes `analysis.confirmed`, `analysis.unclear`, and `analysis.missing`. Every confirmed or unclear item has a quote verified against the original text, plus half-open JavaScript string offsets (`start` inclusive, `end` exclusive). `verifiedQuotes` contains the accepted quote list; invalid quote candidates appear in `rejectedQuotes` and are not placed in confirmed or unclear findings. Missing findings have null quote and offsets. The response includes `analysisId` and `savedAt` after persisting the result.

### Saved analysis history

- `GET /api/history?limit=20&offset=0` lists saved request snippets and timestamps.
- `GET /api/history/:id` returns the saved analysis.
- `DELETE /api/history/:id` permanently deletes that saved request and analysis.

By default, SQLite creates `backend/data/briefready.sqlite`. Override the location with `DATABASE_PATH`. Since client text is now persisted, protect access to this local backend and delete records when they are no longer needed. The project is a single-user local hackathon setup and does not include account-level access control.

Brief fields only use verified confirmed findings. All other values are `To be confirmed`. Questions are sorted by impact priority (1 highest). Readiness counts all extracted fields and never implies readiness while fields remain incomplete.

`GET /health` returns a small health response. Invalid JSON and bad inputs use a consistent `{ success: false, error: { code, message } }` shape. The analysis API uses Helmet, a configurable rate limit, configurable CORS, and a configurable text limit. Successful analyses are persisted for history; the backend does not log client request bodies. Do not put secrets in frontend code.

## Backend file guide

- `server.js`: middleware, API mounting, health route, and safe errors.
- `db/database.js`: SQLite schema and prepared statements for saved analyses/history.
- `config/index.js`: environment-backed settings and defaults.
- `routes/analysisRoutes.js`: endpoint declaration.
- `controllers/analysisController.js`: request validation and HTTP response.
- `services/classificationEngine.js`: rule patterns and missing-field checks.
- `services/quoteVerifier.js`: normalized quote lookup and source offsets.
- `services/textAnalyzer.js`: assembles findings and the complete API response.
- `services/briefGenerator.js`: builds the editable brief from confirmed verified items only.
- `services/questionGenerator.js`: prioritized clarification questions.
- `services/vagueWordDetector.js`: vague English/Hinglish words and alternatives.
- `services/aiSuggestionService.js`: disabled-by-default provider hook; verifies suggestions and never feeds the brief.
- `utils/normalizer.js`: whitespace/case normalization with original offset mapping.
- `utils/sentenceSplitter.js`: sentence boundary helper for future extractor refinement.
- `tests/analysis.test.js`: 25 request cases, quote invariants, concrete requirement examples, API validation, and SQLite history lifecycle checks.

## Phases completed

1. Express project setup and security middleware.
2. `/api/analyze` and request validation.
3. Text normalization and sentence splitting utilities, with pattern based extraction.
4. Confirmed/unclear/missing classification.
5. Exact quote verification and source offsets.
6. Confirmed-only brief generation.
7. Prioritized question generation.
8. Vague term detection and alternatives.
9. Trust panel and conservative readiness indicator.
10. Automated tests for 25 sample requests, quote invariants, and SQLite history lifecycle.
11. SQLite persistence and history API.
12. Setup/API documentation.

Pattern coverage is deliberately conservative and English-first, with a small starter set of Hinglish words. Review extraction patterns as domain vocabulary expands. Optional hosted AI can later be supplied to `getVerifiedAiSuggestions`; it is disabled unless `AI_ENABLED=true`, requires a provider function, and candidates must pass `verifyFindings` before use. AI output is not merged into the brief.
