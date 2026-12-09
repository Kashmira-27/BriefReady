# BriefReady Frontend

BriefReady turns a vague client project request into a trusted draft brief. The user pastes the client's request and presses Review. The original text stays on the left; on the right, each point is labelled Confirmed, Unclear or Missing with the client's exact words quoted. An editable brief, a deliverables checklist, a short list of client questions, a trust panel and a readiness indicator are shown. Everything can be edited and copied. Nothing is stored and nothing is sent automatically.

## Requirements

- Node.js 22.5 or newer
- The BriefReady backend running (see the `backend/` folder), on `http://localhost:3001` by default

## Run locally

Install dependencies:

```powershell
cd frontend
npm install
```

Create a local environment file from the example:

```powershell
Copy-Item .env.example .env.local
```

Start the frontend:

```powershell
npm run dev
```

Open the Vite URL (usually `http://localhost:5173`). The client sends requests to `VITE_API_URL`, which defaults to `http://localhost:3001`. If the backend runs elsewhere, update `frontend/.env.local` and restart Vite.

## Build

```powershell
npm run build
npm run preview
```

## Environment variable

`VITE_API_URL` — base URL of the BriefReady API. Defaults to `http://localhost:3001`. When deployed, set this to your deployed backend URL (for example `https://api.example.com`). The backend's `CLIENT_ORIGIN` must include the frontend origin.

## Components

- `App.jsx` — orchestrates the review flow: header, 3-step guide, input card, summary strip (readiness progress bar and Confirmed/Unclear/Missing pills), two-column results (sticky original request on the left, findings on the right), editable brief, deliverables checklist, questions and trust panel; manages loading, errors, example selection and finding highlighting.
- `RequestInput.jsx` — example chips, request textarea, Review button with loading spinner, and the "nothing is stored" note.
- `OriginalPanel.jsx` — shows the original client text, with the selected finding's quote highlighted in `<mark>` and scrolled into view.
- `ReviewList.jsx` — findings: Confirmed and Unclear as compact selectable cards; Missing as a compact list under "Missing (N): not mentioned in the request".
- `FindingCard.jsx` — a single finding: status word pill, quote, character range; focusable and selectable by click, Enter or Space; clear selected state (2px outline in the status colour, tinted background, check mark).
- `TrustPanel.jsx` — findings extracted, verified quotes and rejected quotes, then a "Checklist fields" group with Confirmed, Unclear and Missing counts per checklist field.
- `ReadinessIndicator.jsx` — readiness percentage and remaining-fields count (kept as a fallback; the summary strip is the primary readout).
- `BriefEditor.jsx` — builds one editable row per checklist item from the API `checklist` array (label + value), or falls back to the legacy brief object; unresolved values read "To be confirmed"; copy button for plain-text brief.
- `ChecklistPanel.jsx` — one status word (Confirmed, Unclear or Missing) per field. Renders the API `checklist` array (`[{ key, label, status, value }]`) when present, otherwise derives status from `analysis.confirmed`/`analysis.unclear`; copy button for plain-text checklist.
- `QuestionsList.jsx` — client questions labelled "Question 1", "Question 2", … by position; each editable with its own copy button plus a "copy all" button; numbered plain text.
- `CopyButton.jsx` — copies text via `navigator.clipboard.writeText` with an `execCommand` fallback; shows a "Copied" confirmation and announces it to screen readers.
- `ErrorBoundary.jsx` — catches render errors and shows "Something went wrong. Please reload the page." instead of a blank screen.

## Rules

- Plain JavaScript only, no new libraries.
- User text is never inserted as HTML; no `dangerouslySetInnerHTML`.
- Status labels are shown as words (Confirmed, Unclear, Missing) as well as colour.
- Unresolved brief fields read exactly "To be confirmed"; assumptions are never presented as facts.
- Only API-verified quotes are shown as findings; rejected quotes are never shown.
- Readiness is never claimed while `readiness.remainingFields` is above zero.
- No history, AI, login, accounts, extra languages or client reply links.
