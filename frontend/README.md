# BriefReady Frontend

BriefReady turns a vague client project request into a trusted draft brief. You paste a client request and press **Review**; the original text stays on the left while confirmed, unclear, excluded, and missing points appear on the right with exact quotes. An editable brief, deliverables checklist, client questions, trust panel, and readiness indicator are shown, and everything can be edited and copied. Nothing is stored and nothing is sent automatically.

## Requirements

- Node.js 22.5 or newer (tested on Node v24.11.0)
- BriefReady backend running (see `backend/`), on `http://localhost:3001` by default

## Run, build, and test

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local   # optional: only needed if API is not at localhost:3001
npm run dev                         # http://localhost:5173
```

Production build and preview:

```powershell
npm run build
npm run preview
```

Run the frontend unit tests:

```powershell
node --test "src/lib/*.test.js"
```

## Environment variable

- `VITE_API_URL` — Base URL of the BriefReady backend API. Defaults to `http://localhost:3001`. When deployed, set it to your deployed backend URL (e.g. `https://api.example.com`) and make sure the backend `CLIENT_ORIGIN` allows the frontend origin.

## Hindi and Marathi support

- Built-in example chips include Hindi (`हमारा बजट ₹50,000 है...`, `मुझे वेबसाइट नहीं चाहिए...`), Marathi (`कृपया १५ मार्चपर्यंत...`, `मला वेबसाइट नको...`), and Hinglish (`Mujhe apni dukaan ke liye...`).
- When the API returns `language` as `"hi"`, `"mr"`, or `"mixed"`, the page displays a `"Detected language: ..."` note, highlights Devanagari and UTF-16 offsets accurately in the original text, and keeps clarification questions in English.

## AI option and dev-only mock URLs

- The input card includes an optional checkbox: **"Also ask AI for extra suggestions (optional)"** (off by default, never stored).
- When checked, `POST /api/analyze` sends `useAi: true`. Above 4,000 characters the checkbox unchecks and disables itself (`"AI works on requests up to 4,000 characters"`).
- AI suggestions never enter the checklist, brief, summary strip, or readiness; accepted suggestions appear in `"AI suggestions (not part of the checklist)"` and in a separate `"Suggested by AI, check before sending"` sub-list with its own copy buttons. If AI is off/unavailable/times out, the rule-based review still renders with a plain-language status note.
- **Dev-only mock URLs** (Vite dev server only; excluded from `dist/` builds): append `?mockAi=<mode>` to `http://localhost:5173/`, tick the AI checkbox, select **Bakery website**, and press **Review**. Modes in `src/dev/mockAi.js`: `ok`, `empty`, `unavailable`, `timeout`, `invalid`, `invalidkept`, `toolong`, `setaside`.

## Client reply flow

1. **Create a link** — Below the questions, the **"Ask the client"** card encodes open checklist fields (max 8, rule-question order, no request text) into a `#/reply?d=...` URL hash (`v: 1`, base64url JSON, max 2,000 chars) and offers **Copy link**, **Open the client page in a new tab**, and **Copy message**.
2. **Client answers offline** — Opening `#/reply?d=...` renders `ClientReply.jsx` with zero network calls and zero storage, letting the client pick dates, amounts, options, text, or `"Not sure yet"`, and generate a `BR1.` reply code.
3. **Apply reply** — Pasting the `BR1.` code back into the main page and clicking **Apply reply** validates it locally, merges with any prior answers, and calls `POST /api/merge` using the original reviewed text. Badges (`Client answer` / `Client answer, still unclear`) and a summary banner show what changed; **Clear client answers** restores the original review.
- **Refresh note**: Nothing is persisted. *If you refresh this page the review is cleared. Paste the same request again, review it, then paste the code.*

## What is stored

**Nothing.** Request text, AI toggle, results, and client answers stay strictly in React state in memory. Nothing is written to `localStorage`, `sessionStorage`, or cookies.

## Files (`src/`)

### Components & pages
- `App.jsx` — Main review workflow, state management, summary strip, language note, merge handling, and applied banner.
- `pages/ClientReply.jsx` — Serverless `#/reply?d=...` client questionnaire that generates `BR1.` reply codes with no network requests.
- `components/RequestInput.jsx` — Example chips, request textarea, optional AI toggle, and Review button.
- `components/OriginalPanel.jsx` — Sticky original client request panel with `<mark>` quote highlighting and auto-scroll.
- `components/ReviewList.jsx` — Deduplicated Confirmed, Unclear, Excluded, and Missing finding lists.
- `components/FindingCard.jsx` — Selectable finding card with status/client/AI pills, quote, and character range.
- `components/AiSuggestions.jsx` — Separate AI suggestions panel with status message and quote-highlight selection.
- `components/BriefEditor.jsx` — Editable draft brief synced with checklist items, out-of-scope list, and client-answer badges.
- `components/ChecklistPanel.jsx` — Deliverables checklist displaying Confirmed/Unclear/Missing statuses, client badges, and copy button.
- `components/QuestionsList.jsx` — Editable rule-based questions and separate `"Suggested by AI"` sub-list with individual and bulk copy buttons.
- `components/ClientLink.jsx` — `"Ask the client"` card to create/open `#/reply` links, paste/validate `BR1.` codes, and clear client answers.
- `components/TrustPanel.jsx` — Counts of extracted points, verified/set-aside quotes, excluded items, checklist totals, and AI kept/set-aside line.
- `components/ReadinessIndicator.jsx` — Standalone readiness indicator component (fallback; summary strip is the primary readout).
- `components/CopyButton.jsx` — Clipboard copy button (`navigator.clipboard` with `execCommand` fallback) and screen-reader live announcement.
- `components/ErrorBoundary.jsx` — Top-level React error boundary showing a plain-language reload message.

### Libraries, data & dev helpers
- `lib/api.js` — `POST /api/analyze` and `POST /api/merge` fetch client with plain-language error mapping and dev-only `?mockAi=` hook.
- `lib/aiView.js` — AI status/set-aside message formatter, rule-vs-AI question splitter, and UTF-16 quote offset lookup.
- `lib/clientFlow.js` — Pure helpers for request-type detection, link field ordering, answer merging, readiness deltas, client badges, field labels, and applied banner formatting.
- `lib/highlight.js` — Safe UTF-16 offset bounds checker and text splitter (`before`, `match`, `after`) for highlighting.
- `lib/replyLink.js` — Base64url UTF-8 encoder/decoder and strict validator for `#/reply?d=` links and `BR1.` reply codes.
- `data/examples.js` — Built-in English, Hinglish, Hindi, and Marathi sample requests.
- `dev/mockAi.js` — Vite dev-only AI response mocks (`?mockAi=<mode>`), tree-shaken out of production builds.

## Test suite (`node --test "src/lib/*.test.js"`)

- `src/lib/aiView.test.js` — Tests `aiStatusMessage` (all statuses, singular/plural `setAside`, malformed inputs), `splitQuestions`, and `findQuoteOffset` (English, Devanagari, emoji UTF-16 offsets).
- `src/lib/clientFlow.test.js` — Tests `detectRequestType`, `buildLinkFields`, `combineAnswers`, `answersMatchChecklist`, `readinessChange`, `keepPreviousAi`, `clientBadgeInfo`, `fieldLabel`, and `buildAppliedBanner` against `shared/*.sample.json`.
- `src/lib/highlight.test.js` — Tests `splitHighlight` on English, Hindi, Marathi, emoji surrogate pairs, boundary offsets, and invalid/null inputs.
- `src/lib/replyLink.test.js` — Tests `ALLOWED_FIELDS`/`ALLOWED_TYPES`, `encodeLink`/`decodeLink`, `encodeReply`/`decodeReply`, `validateAnswers`, Unicode/emoji round-trips, whitespace/line-break normalization, and rejection of malformed/oversized/out-of-range inputs.
