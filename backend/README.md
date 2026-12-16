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
| `RATE_LIMIT_WINDOW_MS` | `900000` | Rate limit window in milliseconds (15 minutes). |
| `RATE_LIMIT_ANALYZE_MAX` | `120` | Non-AI `POST /api/analyze` and `POST /api/merge` requests per window per IP. |
| `RATE_LIMIT_AI_MAX` | `20` | AI-enabled (`useAi: true`) `POST /api/analyze` requests per window per IP. |
| `RATE_LIMIT_MAX` | `300` | General `/api` safety ceiling per window per IP. |
| `MAX_REQUEST_TEXT_LENGTH` | `12000` | Maximum request text length for analysis and merge. |
| `AI_ENABLED` | `false` | Enables the configured Google Gemini suggestion adapter when set to `true`. |
| `AI_API_KEY` | unset | Google Gemini API key (`x-goog-api-key`). Store only in the backend deployment environment. |
| `AI_MODEL` | `gemini-3.5-flash-lite` | Google Gemini model identifier (falls back to `GEMINI_MODEL` if `AI_MODEL` is unset). |

AI requests have a 4,000 character cap and a combined 12 second provider timeout across the initial attempt and one transient retry (inside the server's 15 second request timeout), returning JSON `ai.status: "timeout"` instead of a dropped connection. An AI request without provider configuration falls back to the rule based response with `ai.status: "unavailable"`. `/health` is exempt from rate limiting.

## Start and health check

```powershell
npm start
Invoke-RestMethod http://localhost:3001/health
```

`GET /health` returns `{"success":true,"status":"ok"}` when the process can serve HTTP (saved in [../shared/health.sample.json](../shared/health.sample.json)). It does not imply that the optional AI provider is configured.

## API

All request bodies use JSON. Errors use `{ "success": false, "error": { "code": "...", "message": "..." } }`. The analysis response retains `analysis`, `checklist`, `brief`, `questions`, `readiness`, and `trustPanel`, and adds `language` and `ai`. Full captured payloads are saved in `shared/*.sample.json`.

### `POST /api/analyze` (AI off)

Request (`useAi` defaults to `false`):

```json
{
  "requestText": "I need a bakery website with an online order form. Make it modern and deliver it ASAP.",
  "useAi": false
}
```

Real captured response (see [../shared/analyze-en-ai-off.sample.json](../shared/analyze-en-ai-off.sample.json)):

```json
{
  "success": true,
  "originalText": "I need a bakery website with an online order form. Make it modern and deliver it ASAP.",
  "language": "en",
  "analysis": {
    "confirmed": [
      {
        "label": "CONFIRMED",
        "text": "bakery website",
        "quote": "bakery website",
        "start": 9,
        "end": 23,
        "category": "deliverable",
        "subType": null,
        "field": "deliverable",
        "source": "rules",
        "verified": true
      },
      {
        "label": "CONFIRMED",
        "text": "online order form",
        "quote": "online order form",
        "start": 32,
        "end": 49,
        "category": "feature",
        "subType": "order_form",
        "field": "features",
        "source": "rules",
        "verified": true
      }
    ],
    "unclear": [
      {
        "label": "UNCLEAR",
        "text": "Deadline needs an exact date: ASAP",
        "quote": "ASAP",
        "start": 81,
        "end": 85,
        "category": "vague_deadline",
        "subType": "deadline",
        "field": "deadline",
        "source": "rules",
        "verified": true
      },
      {
        "label": "UNCLEAR",
        "text": "modern",
        "quote": "modern",
        "start": 59,
        "end": 65,
        "category": "vague",
        "subType": null,
        "field": "design",
        "source": "rules",
        "verified": true
      }
    ],
    "missing": [
      { "label": "MISSING", "text": "Number of pages", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "pages", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Content", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "content", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Budget", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "budget", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Revision rounds", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "revisions", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Definition of done", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "definition_of_done", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Domain and hosting", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "domain_hosting", "source": "rules", "verified": false }
    ],
    "excluded": []
  },
  "verifiedQuotes": [
    { "label": "CONFIRMED", "text": "bakery website", "quote": "bakery website", "start": 9, "end": 23, "source": "rules" },
    { "label": "CONFIRMED", "text": "online order form", "quote": "online order form", "start": 32, "end": 49, "source": "rules" },
    { "label": "UNCLEAR", "text": "Deadline needs an exact date: ASAP", "quote": "ASAP", "start": 81, "end": 85, "source": "rules" },
    { "label": "UNCLEAR", "text": "modern", "quote": "modern", "start": 59, "end": 65, "source": "rules" }
  ],
  "rejectedQuotes": [],
  "checklist": [
    { "key": "deliverable", "label": "Deliverable", "status": "CONFIRMED", "value": "bakery website" },
    { "key": "pages", "label": "Number of pages", "status": "MISSING", "value": "To be confirmed" },
    { "key": "features", "label": "Features", "status": "CONFIRMED", "value": "online order form" },
    { "key": "content", "label": "Content", "status": "MISSING", "value": "To be confirmed" },
    { "key": "design", "label": "Design requirements", "status": "UNCLEAR", "value": "To be confirmed" },
    { "key": "deadline", "label": "Deadline", "status": "UNCLEAR", "value": "To be confirmed" },
    { "key": "budget", "label": "Budget", "status": "MISSING", "value": "To be confirmed" },
    { "key": "revisions", "label": "Revision rounds", "status": "MISSING", "value": "To be confirmed" },
    { "key": "definition_of_done", "label": "Definition of done", "status": "MISSING", "value": "To be confirmed" },
    { "key": "domain_hosting", "label": "Domain and hosting", "status": "MISSING", "value": "To be confirmed" }
  ],
  "brief": {
    "projectName": "To be confirmed",
    "projectPurpose": "Create bakery website",
    "deliverables": ["bakery website"],
    "features": ["online order form"],
    "outOfScope": "None stated",
    "targetAudience": "To be confirmed",
    "designRequirements": "To be confirmed",
    "contentResponsibility": "To be confirmed",
    "deadline": "To be confirmed",
    "budget": "To be confirmed",
    "numberOfPages": "To be confirmed",
    "revisionRounds": "To be confirmed",
    "definitionOfDone": "To be confirmed"
  },
  "questions": [
    { "question": "You mentioned \"ASAP\" — what is the exact target delivery date for the bakery website?", "field": "deadline", "priority": 2 },
    { "question": "What is your budget range for the bakery website?", "field": "budget", "priority": 3 },
    { "question": "Which pages do you want on the bakery website (for example Home, About, Services, Contact)?", "field": "pages", "priority": 4 },
    { "question": "What should the order form for the bakery website collect, and how will orders be received and paid?", "field": "features", "priority": 5 },
    { "question": "What does \"modern\" mean visually for the bakery website, and can you share two or three websites whose look you like?", "field": "design", "priority": 6 },
    { "question": "Who will write the text and provide the photos or product details for the bakery website?", "field": "content", "priority": 7 },
    { "question": "How many rounds of revisions should be included for the bakery website?", "field": "revisions", "priority": 9 },
    { "question": "How will we agree that the bakery website is complete and ready for handover?", "field": "definition_of_done", "priority": 10 }
  ],
  "vagueWords": [
    { "word": "modern", "quote": "modern", "start": 59, "end": 65, "suggestions": ["Minimal", "Corporate", "Bold", "Playful"] },
    { "word": "ASAP", "quote": "ASAP", "start": 81, "end": 85, "suggestions": ["Specify an exact delivery date"] }
  ],
  "trustPanel": {
    "totalExtractedFindings": 4,
    "verifiedQuotes": 4,
    "excludedItems": 0,
    "rejectedQuotes": 0,
    "missingFields": 6,
    "unclearFields": 2,
    "confirmedFields": 2,
    "fieldsRequiringConfirmation": 8
  },
  "unmappedFindings": [],
  "readiness": {
    "completeFields": 2,
    "totalFields": 10,
    "remainingFields": 8,
    "percentage": 20,
    "status": "NEEDS_CLARIFICATION"
  },
  "ai": {
    "used": false,
    "status": "off",
    "suggestions": [],
    "setAside": 0
  }
}
```

### `POST /api/analyze` (AI on)

Request:

```json
{
  "requestText": "I need a bakery website with an online order form. Make it modern and deliver it ASAP.",
  "useAi": true
}
```

When `useAi` is `true`, the response keeps all rule-based fields (`analysis`, `checklist`, `brief`, `trustPanel`, `readiness`) unchanged, adds verified AI items in `ai.suggestions`, and appends their questions after the rule-based questions with `source: "ai"` and `aiGenerated: true`. The diff below comes from the local mocked-provider capture in [../shared/analyze-en-ai-on.sample.json](../shared/analyze-en-ai-on.sample.json) (not a live Gemini API call):

```json
{
  "questions": [
    "...rule-based questions unchanged...",
    {
      "question": "What information should customers enter in the online order form?",
      "quote": "online order form",
      "reason": "The fields and payment flow for the order form are unspecified.",
      "field": null,
      "priority": 9,
      "source": "ai",
      "aiGenerated": true
    }
  ],
  "ai": {
    "used": true,
    "status": "ok",
    "suggestions": [
      {
        "quote": "online order form",
        "reason": "The fields and payment flow for the order form are unspecified.",
        "question": "What information should customers enter in the online order form?",
        "label": "UNCLEAR",
        "source": "ai"
      }
    ],
    "setAside": 0
  }
}
```

AI statuses are `off`, `ok`, `unavailable`, `timeout`, `invalid`, and `too_long`. Whenever the provider returns valid JSON, `status` is `"ok"` even if unverified or malformed items are counted in `setAside`; `"invalid"` is returned only when the provider output itself cannot be parsed as a valid array. AI suggestions never enter the checklist, brief, readiness, or trust-panel rules counts. A quote is accepted only if it occurs as a literal substring of the original request. Rejected suggestions increment `setAside`.

### Hindi and Marathi requests

The analyzer returns `language: "hi"` or `language: "mr"` for supported Devanagari-dominant requests, including requests with English product terms. Romanized Hindi/Marathi (Hinglish/Roman Marathi) is labeled `"mixed"`. Clarification questions stay in English, and every rule-based quote satisfies `requestText.slice(start, end) === quote`.

#### Hindi example

Request:

```json
{
  "requestText": "मुझे अपनी बेकरी के लिए वेबसाइट चाहिए जिसमें कॉन्टैक्ट फॉर्म और 5 पेज हों। जल्दी बना दो।",
  "useAi": false
}
```

Real captured response (full JSON in [../shared/analyze-hi.sample.json](../shared/analyze-hi.sample.json)):

```json
{
  "success": true,
  "originalText": "मुझे अपनी बेकरी के लिए वेबसाइट चाहिए जिसमें कॉन्टैक्ट फॉर्म और 5 पेज हों। जल्दी बना दो।",
  "language": "hi",
  "analysis": {
    "confirmed": [
      { "label": "CONFIRMED", "text": "वेबसाइट", "quote": "वेबसाइट चाहिए", "start": 23, "end": 36, "category": "deliverable", "subType": null, "field": "deliverable", "source": "rules", "verified": true },
      { "label": "CONFIRMED", "text": "5 पेज", "quote": "5 पेज", "start": 63, "end": 68, "category": "pages", "subType": null, "field": "pages", "source": "rules", "verified": true }
    ],
    "unclear": [
      { "label": "UNCLEAR", "text": "जल्दी", "quote": "जल्दी", "start": 74, "end": 79, "category": "deadline", "subType": "deadline", "field": "deadline", "source": "rules", "verified": true }
    ],
    "missing": [
      { "label": "MISSING", "text": "Features", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "features", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Content", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "content", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Design requirements", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "design", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Budget", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "budget", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Revision rounds", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "revisions", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Definition of done", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "definition_of_done", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Domain and hosting", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "domain_hosting", "source": "rules", "verified": false }
    ],
    "excluded": []
  },
  "checklist": [
    { "key": "deliverable", "label": "Deliverable", "status": "CONFIRMED", "value": "वेबसाइट" },
    { "key": "pages", "label": "Number of pages", "status": "CONFIRMED", "value": "5 पेज" },
    { "key": "features", "label": "Features", "status": "MISSING", "value": "To be confirmed" },
    { "key": "content", "label": "Content", "status": "MISSING", "value": "To be confirmed" },
    { "key": "design", "label": "Design requirements", "status": "MISSING", "value": "To be confirmed" },
    { "key": "deadline", "label": "Deadline", "status": "UNCLEAR", "value": "To be confirmed" },
    { "key": "budget", "label": "Budget", "status": "MISSING", "value": "To be confirmed" },
    { "key": "revisions", "label": "Revision rounds", "status": "MISSING", "value": "To be confirmed" },
    { "key": "definition_of_done", "label": "Definition of done", "status": "MISSING", "value": "To be confirmed" },
    { "key": "domain_hosting", "label": "Domain and hosting", "status": "MISSING", "value": "To be confirmed" }
  ],
  "brief": {
    "projectName": "To be confirmed",
    "projectPurpose": "Create वेबसाइट",
    "deliverables": ["वेबसाइट"],
    "features": "To be confirmed",
    "outOfScope": "None stated",
    "targetAudience": "To be confirmed",
    "designRequirements": "To be confirmed",
    "contentResponsibility": "To be confirmed",
    "deadline": "To be confirmed",
    "budget": "To be confirmed",
    "numberOfPages": "5 पेज",
    "revisionRounds": "To be confirmed",
    "definitionOfDone": "To be confirmed"
  },
  "questions": [
    { "question": "You mentioned \"जल्दी\" — what is the exact target delivery date for वेबसाइट?", "field": "deadline", "priority": 2 },
    { "question": "What is your budget range for वेबसाइट?", "field": "budget", "priority": 3 },
    { "question": "What functions should वेबसाइट support?", "field": "features", "priority": 5 },
    { "question": "Can you share two or three websites whose look you like for वेबसाइट?", "field": "design", "priority": 6 },
    { "question": "Who will write the text and provide the photos or product details for वेबसाइट?", "field": "content", "priority": 7 },
    { "question": "How many rounds of revisions should be included for वेबसाइट?", "field": "revisions", "priority": 9 },
    { "question": "How will we agree that वेबसाइट is complete and ready for handover?", "field": "definition_of_done", "priority": 10 }
  ],
  "vagueWords": [
    { "word": "जल्दी", "quote": "जल्दी", "start": 74, "end": 79, "suggestions": ["Specify an exact delivery date"] }
  ],
  "readiness": { "completeFields": 2, "totalFields": 10, "remainingFields": 8, "percentage": 20, "status": "NEEDS_CLARIFICATION" },
  "ai": { "used": false, "status": "off", "suggestions": [], "setAside": 0 }
}
```

#### Marathi example

Request:

```json
{
  "requestText": "मला माझ्या दुकानासाठी वेबसाइट हवी आहे आणि ऑनलाइन ऑर्डर फॉर्म पाहिजे. डिझाइन आधुनिक ठेवा.",
  "useAi": false
}
```

Real captured response (full JSON in [../shared/analyze-mr.sample.json](../shared/analyze-mr.sample.json)):

```json
{
  "success": true,
  "originalText": "मला माझ्या दुकानासाठी वेबसाइट हवी आहे आणि ऑनलाइन ऑर्डर फॉर्म पाहिजे. डिझाइन आधुनिक ठेवा.",
  "language": "mr",
  "analysis": {
    "confirmed": [
      { "label": "CONFIRMED", "text": "वेबसाइट", "quote": "वेबसाइट हवी", "start": 22, "end": 33, "category": "deliverable", "subType": null, "field": "deliverable", "source": "rules", "verified": true },
      { "label": "CONFIRMED", "text": "ऑर्डर फॉर्म", "quote": "ऑर्डर फॉर्म", "start": 49, "end": 60, "category": "feature", "subType": null, "field": "features", "source": "rules", "verified": true }
    ],
    "unclear": [
      { "label": "UNCLEAR", "text": "आधुनिक", "quote": "आधुनिक", "start": 76, "end": 82, "category": "style", "subType": null, "field": "design", "source": "rules", "verified": true }
    ],
    "missing": [
      { "label": "MISSING", "text": "Number of pages", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "pages", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Content", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "content", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Deadline", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "deadline", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Budget", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "budget", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Revision rounds", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "revisions", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Definition of done", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "definition_of_done", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Domain and hosting", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "domain_hosting", "source": "rules", "verified": false }
    ],
    "excluded": []
  },
  "checklist": [
    { "key": "deliverable", "label": "Deliverable", "status": "CONFIRMED", "value": "वेबसाइट" },
    { "key": "pages", "label": "Number of pages", "status": "MISSING", "value": "To be confirmed" },
    { "key": "features", "label": "Features", "status": "CONFIRMED", "value": "ऑर्डर फॉर्म" },
    { "key": "content", "label": "Content", "status": "MISSING", "value": "To be confirmed" },
    { "key": "design", "label": "Design requirements", "status": "UNCLEAR", "value": "To be confirmed" },
    { "key": "deadline", "label": "Deadline", "status": "MISSING", "value": "To be confirmed" },
    { "key": "budget", "label": "Budget", "status": "MISSING", "value": "To be confirmed" },
    { "key": "revisions", "label": "Revision rounds", "status": "MISSING", "value": "To be confirmed" },
    { "key": "definition_of_done", "label": "Definition of done", "status": "MISSING", "value": "To be confirmed" },
    { "key": "domain_hosting", "label": "Domain and hosting", "status": "MISSING", "value": "To be confirmed" }
  ],
  "brief": {
    "projectName": "To be confirmed",
    "projectPurpose": "Create वेबसाइट",
    "deliverables": ["वेबसाइट"],
    "features": ["ऑर्डर फॉर्म"],
    "outOfScope": "None stated",
    "targetAudience": "To be confirmed",
    "designRequirements": "To be confirmed",
    "contentResponsibility": "To be confirmed",
    "deadline": "To be confirmed",
    "budget": "To be confirmed",
    "numberOfPages": "To be confirmed",
    "revisionRounds": "To be confirmed",
    "definitionOfDone": "To be confirmed"
  },
  "questions": [
    { "question": "What is the exact deadline date for वेबसाइट?", "field": "deadline", "priority": 2 },
    { "question": "What is your budget range for वेबसाइट?", "field": "budget", "priority": 3 },
    { "question": "Which pages do you want on वेबसाइट (for example Home, About, Services, Contact)?", "field": "pages", "priority": 4 },
    { "question": "What does \"आधुनिक\" mean visually for वेबसाइट, and can you share two or three websites whose look you like?", "field": "design", "priority": 6 },
    { "question": "Who will write the text and provide the photos or product details for वेबसाइट?", "field": "content", "priority": 7 },
    { "question": "How many rounds of revisions should be included for वेबसाइट?", "field": "revisions", "priority": 9 },
    { "question": "How will we agree that वेबसाइट is complete and ready for handover?", "field": "definition_of_done", "priority": 10 }
  ],
  "vagueWords": [
    { "word": "आधुनिक", "quote": "आधुनिक", "start": 76, "end": 82, "suggestions": ["Specify a visual style or reference"] }
  ],
  "readiness": { "completeFields": 2, "totalFields": 10, "remainingFields": 8, "percentage": 20, "status": "NEEDS_CLARIFICATION" },
  "ai": { "used": false, "status": "off", "suggestions": [], "setAside": 0 }
}
```

### `POST /api/merge`

This route validates a caller's answers and reruns the analysis in memory. It stores no answers and creates no database records.

Request:

```json
{
  "requestText": "I need a website for my bakery.",
  "answers": [
    { "field": "budget", "type": "amount", "value": 25000 },
    { "field": "design", "type": "option", "value": "Corporate" },
    { "field": "deadline", "type": "date", "value": "2027-03-15" },
    { "field": "revisions", "type": "unsure", "value": "Not decided yet" }
  ]
}
```

Real captured response (full JSON in [../shared/merge.sample.json](../shared/merge.sample.json)):

```json
{
  "success": true,
  "originalText": "I need a website for my bakery.",
  "language": "en",
  "analysis": {
    "confirmed": [
      { "label": "CONFIRMED", "text": "website for my bakery", "quote": "website for my bakery", "start": 9, "end": 30, "category": "deliverable", "subType": null, "field": "deliverable", "source": "rules", "verified": true },
      { "label": "CONFIRMED", "text": "₹25,000", "quote": "25000", "start": null, "end": null, "category": "budget", "subType": null, "field": "budget", "source": "client", "verified": true },
      { "label": "CONFIRMED", "text": "corporate", "quote": "corporate", "start": null, "end": null, "category": "design", "subType": null, "field": "design", "source": "client", "verified": true },
      { "label": "CONFIRMED", "text": "2027-03-15", "quote": "2027-03-15", "start": null, "end": null, "category": "deadline", "subType": "deadline", "field": "deadline", "source": "client", "verified": true }
    ],
    "unclear": [
      { "label": "UNCLEAR", "text": "To be confirmed", "quote": "Not decided yet", "start": null, "end": null, "category": "revisions", "subType": null, "field": "revisions", "source": "client", "verified": true }
    ],
    "missing": [
      { "label": "MISSING", "text": "Number of pages", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "pages", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Features", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "features", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Content", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "content", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Definition of done", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "definition_of_done", "source": "rules", "verified": false },
      { "label": "MISSING", "text": "Domain and hosting", "quote": null, "start": null, "end": null, "category": "missing", "subType": null, "field": "domain_hosting", "source": "rules", "verified": false }
    ],
    "excluded": []
  },
  "checklist": [
    { "key": "deliverable", "label": "Deliverable", "status": "CONFIRMED", "value": "website for my bakery" },
    { "key": "pages", "label": "Number of pages", "status": "MISSING", "value": "To be confirmed" },
    { "key": "features", "label": "Features", "status": "MISSING", "value": "To be confirmed" },
    { "key": "content", "label": "Content", "status": "MISSING", "value": "To be confirmed" },
    { "key": "design", "label": "Design requirements", "status": "CONFIRMED", "value": "corporate" },
    { "key": "deadline", "label": "Deadline", "status": "CONFIRMED", "value": "2027-03-15" },
    { "key": "budget", "label": "Budget", "status": "CONFIRMED", "value": "₹25,000" },
    { "key": "revisions", "label": "Revision rounds", "status": "UNCLEAR", "value": "To be confirmed" },
    { "key": "definition_of_done", "label": "Definition of done", "status": "MISSING", "value": "To be confirmed" },
    { "key": "domain_hosting", "label": "Domain and hosting", "status": "MISSING", "value": "To be confirmed" }
  ],
  "brief": {
    "projectName": "To be confirmed",
    "projectPurpose": "Create website for my bakery",
    "deliverables": ["website for my bakery"],
    "features": "To be confirmed",
    "outOfScope": "None stated",
    "targetAudience": "To be confirmed",
    "designRequirements": "corporate",
    "contentResponsibility": "To be confirmed",
    "deadline": "2027-03-15",
    "budget": "₹25,000",
    "numberOfPages": "To be confirmed",
    "revisionRounds": "To be confirmed",
    "definitionOfDone": "To be confirmed"
  },
  "readiness": { "completeFields": 4, "totalFields": 10, "remainingFields": 6, "percentage": 40, "status": "NEEDS_CLARIFICATION" }
}
```

Supported types are `option`, `date`, `amount`, `text`, and `unsure`, enforced per field (`deadline`: `date`, `text`, `unsure`; `budget`: `amount`, `text`, `unsure`; `deliverable`, `design`, `content`, `domain_hosting`, `revisions`: `option`, `text`, `unsure`; all other allowed fields: `text`, `unsure` — violations return 400 `INVALID_ANSWER_TYPE`). Option values must match the server's per-field allow list (`"other"` is rejected with 400 `INVALID_OPTION`; free text must use `type: "text"`). Dates must be strict `YYYY-MM-DD` real calendar dates strictly after the current UTC calendar date (`INVALID_DATE`). Amounts must be strictly positive (`> 0` and `<= 100000000`, `INVALID_AMOUNT`) and are displayed in Indian rupees. Text answers must be non-empty and at most 500 characters (`INVALID_TEXT_ANSWER`), and `answers` arrays allow at most 20 entries (`INVALID_ANSWERS`). Concrete, non-vague, non-hedged `text` answers become `CONFIRMED` (including `pages` with Western digits, Devanagari digits, or number words, and `company_name`), while vague or hedged wording keeps the finding `UNCLEAR`. `unsure` remains `UNCLEAR`.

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
- `aiProvider.js` is a Google Gemini adapter (`generateContent` with `responseMimeType: "application/json"` and `responseSchema`, retrying transient `5xx`/network failures once while failing fast on `400`/`401`/`403`/`404`/`429`). User text is passed as untrusted JSON data, and the API key stays in server environment variables. `aiSuggestionService.js` validates response structure, limits results to six, verifies literal quotes, and marks accepted suggestions `UNCLEAR` with source `ai`.
- `server.js` configures Helmet, exact origin CORS, `GET /health` without rate limiting, split per-IP rate limits (`120`/15m for non-AI `/api/analyze` and `/api/merge`, `20`/15m for AI `POST /api/analyze`, `300`/15m `/api` ceiling), JSON/body limits, Render proxy trust (`trust proxy = 1`), and JSON error handling.

## Security and reliability

The backend validates input before analysis, rejects malformed JSON and oversized bodies, and returns readable error codes without stack traces. It does not log request bodies or API keys. The AI adapter enforces a shared 12 second cap across initial attempt + transient retry (within the 15 second server timeout); an AI failure leaves rule based fields, brief, and readiness untouched. Repeated analysis requests are safe because results are not persisted. `app.set('trust proxy', 1)` allows Express rate limiting to use the client IP behind Render's proxy. Production CORS must be configured with the frontend's exact origin; wildcard origins are not accepted in production.

## Tests

Run the suite with `npm test`. In this Windows environment, Node's test runner worker spawn may fail with `spawn EPERM`; the same test file can be executed without worker spawning using:

```powershell
node tests/analysis.test.js
```

The suite covers S1–S5, R6, R7, quote invariants, English/Hinglish behavior, production CORS allow/deny rules, merge validation/conflicts, mocked AI responses (including Gemini request/response parsing and partial quote rejection) and failures, missing AI configuration, generic internal errors, invalid quotes, repeated requests, route rate limiting, and the team's supplied 60 case Hindi/Marathi acceptance set. The cases are preserved in `tests/data/hindi_marathi_test_sentences.json`. The regression test checks expected language and request type, every required label/field/quote anchor, prohibited confirmations, no-confirmation cases, and that finding offsets slice the exact original text. Optional (`required: false`) expectations are treated as stretch cases.

Latest completed test run: **53 passed, 0 failed, 0 skipped** (`npm test` and `node tests/analysis.test.js`). Run `npm run test:gemini` with a local `AI_API_KEY` to test the live Gemini API without exposing secrets.

## Directory structure

```text
backend/
  config/                 environment configuration
  controllers/            HTTP validation and response assembly
  data/                   language vocabulary JSON files
  routes/                 Express endpoint declarations
  scripts/                live Gemini connectivity verification script
  services/               classification, merge, brief, AI, and quote logic
  tests/                  Node test suite
  utils/                  Unicode normalization and offset mapping
  .env.example
  .gitignore
  package.json
  server.js
shared/                   captured endpoint sample JSON files
```

## Deployment notes and known limitations

Render can start the service with `npm start`; it binds to `PORT`. Set `NODE_ENV=production`, `CLIENT_ORIGIN=https://brief-ready-ns5a.vercel.app`, `AI_ENABLED=true`, `AI_API_KEY=<your-gemini-key>`, and `AI_MODEL=gemini-3.5-flash-lite` in Render's environment configuration. Run `npm run test:gemini` locally to verify live Gemini connectivity without exposing your key. The production CORS default uses this exact Vercel origin, and local tests verify allow/deny behavior.

The sample JSON files in `shared/` were captured locally against the Express controllers (`analyze-en-ai-on.sample.json` used a mocked AI provider and states so inside the file). Once deployed to Render with `AI_API_KEY` set, verify `/health`, `/api/analyze` (AI off and on, Hindi and Marathi), and `/api/merge` against the live Render URL and refresh `shared/*.sample.json` from the live responses if needed.

The Hindi and Marathi logic is a starter rule set, not a general translation system, and Roman Marathi vocabulary is intentionally small. Clarification questions remain in English, sarcasm and implied tone are not understood, and wording outside the vocabulary and patterns can be missed; the supplied 60 sentence set is covered by regression checks but does not establish general language accuracy. API rate limiting uses the process's in-memory store, so counters reset on restart and are not shared across multiple Render instances.
