# BriefReady

Turns a vague client project request into an editable draft brief.

BriefReady is a web app where a freelancer or small team pastes one client request and gets a draft brief. It separates what the client actually said from what is unclear and what is missing, quotes the original wording, and suggests questions to send back. The original text stays next to the review so every labelled point can be checked against the client's exact words.

## The problem

Project requests often arrive on chat or email without the pages, features, content, deadline or definition of done. For example, "Build a modern website quickly" does not say how many pages, what the site must do, who provides the content or what "quickly" means. Builders either guess or type clarifying questions by hand, which leads to rework and disagreement about what was agreed.

The design goal is simple: **never present an assumption as a fact.** Anything the client did not state is marked **To be confirmed**.

## What it does

1. The user pastes one request and presses Review.
2. The original text is shown next to the review.
3. Each point is labelled **Confirmed**, **Unclear** or **Missing**, with the exact phrase quoted for Confirmed and Unclear points.
4. Vague terms ("modern", "simple", "ASAP", "jaldi") are flagged.
5. An editable brief and checklist are generated from Confirmed points only.
6. A short, prioritised list of client questions is generated.
7. The user can edit everything and copy the brief and questions.

No accounts, no integrations, and nothing is stored.

## Key design rules

These rules define the product. Please do not break them when changing the code.

- **Every Confirmed or Unclear point carries a quote**, and the code checks that the quote appears in the original text. If it does not, the point is removed or moved to Missing.
- **The label comes from the rule that matched**, not from a model. Only exact dates, quantities and explicit statements are Confirmed. Relative dates and style words (for example "ASAP", "before Diwali", "modern") are always Unclear. A verified quote alone is not enough for Confirmed.
- **The brief is built by code from a fixed template**, using only checked Confirmed points. No AI writes the brief.
- **Rules first, no active AI layer.** The rules engine gives a complete result on its own.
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
2. Compare it with the original text, ignoring differences in spaces and capital letters.
3. Found: keep the finding and store its position in the original text (used for highlighting).
4. Not found: remove it or move it to Missing, and count it as set aside.

## Data format

The interface and the engine share one record format. Each finding contains:

| Field | Meaning |
|---|---|
| `label` | `CONFIRMED`, `UNCLEAR` or `MISSING` |
| `text` | The point in plain words |
| `quote` | The exact phrase from the request (null for Missing) |
| `start`, `end` | Position of the quote in the original text, used for highlighting |
| `source` | `rules` |

The checklist array lists one item per field for the detected project type: `{ key, label, status, value }`, where `status` is `CONFIRMED`, `UNCLEAR` or `MISSING`, and `value` is the confirmed value text or exactly `"To be confirmed"`.

## Project structure

| Folder | Contents |
|---|---|
| `frontend/` | React + Vite web interface: paste screen, side-by-side review, editable brief, copyable questions |
| `backend/` | Rule-based analysis API (plain JavaScript, Express) and tests |
| `shared/` | Reserved; currently empty |
| `docs/` | Reserved; currently empty |

Keep work inside the folder it belongs to. `shared/` and `docs/` hold no contract and should not be treated as a shared specification.

## Technology

- **Frontend:** React with Vite (plain JavaScript, no new libraries)
- **Backend:** Node.js with Express rule-based analysis engine (English and a small Hinglish word list)
- **Storage:** none; analyses are processed in memory and are not saved

## Getting started

### Backend

```powershell
cd backend
npm install
npm start
npm test
```

The API listens on `http://localhost:3001` by default.

### Frontend

```powershell
cd frontend
npm install
npm run dev
npm run build
```

Open the Vite URL (usually `http://localhost:5173`).

## Environment variables

Frontend (`frontend/.env.local`):

| Variable | Default | Description |
|---|---|---|
| `VITE_API_URL` | http://localhost:3001 | Base URL of the BriefReady API |

Backend (`backend/.env`):

| Variable | Default | Description |
|---|---|---|
| `PORT` | 3001 | HTTP listen port |
| `NODE_ENV` | development | Set to `production` to disable the dev-only CORS allowance for localhost:5173 |
| `CLIENT_ORIGIN` | http://localhost:5173 | Comma-separated list of allowed CORS origins |
| `RATE_LIMIT_WINDOW_MS` | 900000 | Rate limit window in milliseconds (15 minutes) |
| `RATE_LIMIT_MAX` | 300 | Max requests per window per IP |
| `MAX_REQUEST_TEXT_LENGTH` | 12000 | Maximum requestText length in characters |

## API

`POST /api/analyze` with `Content-Type: application/json`:

Request:

```json
{
  "requestText": "I need a bakery website with an online order form. Make it modern and deliver it ASAP."
}
```

Response fields:

- `analysis.confirmed` / `analysis.unclear` / `analysis.missing` — labelled findings; every Confirmed or Unclear item has a quote with `requestText.slice(start, end) === quote`
- `checklist` — `{ key, label, status, value }` per field for the detected project type
- `brief` — editable draft brief
- `questions` — clarification questions
- `trustPanel` — counts of findings, verified quotes, rejected quotes and per-field Confirmed/Unclear/Missing
- `readiness` — percentage complete and remaining-fields count; readiness is never claimed while fields remain incomplete
- `verifiedQuotes` / `rejectedQuotes` — accepted and set-aside quote candidates

## Live link

(add deployed link)

## Known limitations

- The analysis is rule-based, so unusual phrasing can be missed. When unsure, the engine prefers Unclear or Missing over Confirmed.
- Language support is English and a small Hinglish word list.
- Checklists cover websites and logos, with a generic fallback for other work.

## Contributing

- Work in your own folder and keep changes focused.
- Do not change the design rules above without discussing it.
- Add or update a sample request and a test when you change how the engine labels something.
- Record any library, template, external service or AI tool you add, and what it is used for.

## Maintainers

- Kashmira Naik: `frontend/`
- Kartiki Rasane: `backend/`
