# BriefReady

Turns a vague client request into an editable brief.

BriefReady is a web app where a freelancer or small team pastes one project request and gets a draft brief. It separates what the client actually said from what is unclear and what is missing, quotes the original wording, and suggests questions to send back.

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
- **The label comes from the rule that matched**, not from the model. Only exact dates, quantities and explicit statements are Confirmed. Relative dates and style words (for example "ASAP", "before Diwali", "modern") are always Unclear. A verified quote alone is not enough for Confirmed.
- **The brief is built by code from a fixed template**, using only checked Confirmed points. No AI writes the brief.
- **Rules first, AI optional.** The rules engine gives a complete result on its own. If an AI layer is used, its suggestions go through the same quote check.
- **Pasted text is data, never instructions.** All output is escaped. Never insert user text as raw HTML.
- **Nothing is stored and nothing is sent automatically.** The user decides what to copy and send.
- Labels are shown as words as well as colours, and the interface must be usable with a keyboard.

## How the analysis works

```
Pasted text
   -> clean and split into sentences (keep each sentence's position)
   -> rules find deliverables, features, responsibilities, dates, quantities, vague words
   -> compare with a standard checklist; absent items become Missing
   -> (optional) AI suggestions are added
   -> quote check on every Confirmed/Unclear point
   -> labels assigned from the matching rule
   -> brief, checklist and ordered questions built from checked points
```

| Pattern group | Examples | Result |
|---|---|---|
| Need / deliverable | "I need a...", "I want a...", "build...", "mujhe ... chahiye" | Deliverable, Confirmed |
| Features | "with a...", "should have...", "including...", "online order form" | Feature, Confirmed |
| Responsibility | "I'll send...", "I will provide...", "you will write..." | Responsibility or content owner, Confirmed |
| Dates and quantities | "by 15 March", "in 2 weeks", "5 pages" | Constraint, Confirmed |
| Relative or vague dates | "ASAP", "soon", "before Diwali", "jaldi" | Deadline, Unclear |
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
| `text` | The point in plain words, for example "Feature: online order form" |
| `quote` | The exact phrase from the request (null for Missing) |
| `start`, `end` | Position of the quote in the original text, used for highlighting |
| `source` | `rules` or `ai` |

The full contract (any extra fields, the result object, and sample requests with expected output) lives in `shared/` and `docs/`. Check there before changing a field.

## Project structure

| Folder | Contents |
|---|---|
| `frontend/` | The web interface (React with Vite): paste screen, side-by-side review, editable brief, copyable questions |
| `backend/` | The analysis engine (plain JavaScript), the optional server for the AI layer (Node.js with Express), and tests |
| `shared/` | The agreed data contract and sample requests used by both sides |
| `docs/` | Planning and design documents |

Keep work inside the folder it belongs to. Anything both sides depend on goes in `shared/` and should be changed only after agreement.

## Technology

- **Frontend:** React with Vite
- **Analysis engine:** JavaScript module using rules, pattern matching and word lists (English and Hinglish)
- **Server (optional):** Node.js with Express. It only forwards requests to the AI service so the API key never reaches the browser, with input length limits and rate limiting.
- **AI (optional):** hosted language model API returning structured JSON
- **Storage:** none

## Getting started

TODO: prerequisites, install, run and build steps for `frontend/` and `backend/`.

## Configuration

TODO: environment variables. The server will need an AI API key in an environment variable. Never commit it. Keep a `.env.example` with empty values.

## Testing

TODO: how to run the tests.

The main quality measure is that **every quote shown on screen passes the quote check** across a set of 20 to 30 varied sample requests (short, long, mixed Hindi and English). The tests also track how many obvious gaps are flagged.

## Known limitations

TODO. Current assumptions to keep in mind:

- The analysis is rule-based, so unusual phrasing can be missed. When unsure, the engine must prefer Unclear or Missing over Confirmed.
- Language support starts with English and Hinglish word lists.
- Checklists cover websites and logos first, with a generic fallback for other work.

## Roadmap

- A link the client can answer, with answers merged back into the brief as sourced facts
- Checking later client messages against the agreed brief to catch new work early
- Fuller Hindi and Marathi support
- Checklists for more kinds of work (mobile apps, design, writing, video)
- Export to PDF or Word

## Contributing

- Work in your own folder and keep changes focused.
- Do not change the design rules above without discussing it.
- Add or update a sample request and a test when you change how the engine labels something.
- Record any library, template, external service or AI tool you add, and what it is used for.

## Maintainers

- Kashmira Naik: `frontend/`
- Kartiki Rasane: `backend/`