# BriefReady 

BriefReady turns a raw pasted client project request into a structured draft brief separating confirmed requirements, unclear wording, and missing decisions. It never invents details—it only quotes, flags, and templates.

## Engine

The core engine lives in `src/engine/` as pure, zero-dependency vanilla JavaScript ES modules. It is 100% deterministic, has no DOM, network, `fs`, or `process` dependencies, and runs unchanged in both Node.js (ESM) and browser `<script type="module">` environments.

### Files

- `index.html` — BriefReady frontend wired directly to `src/engine/analyzeBrief.js` via ES modules.
- `server.js` — Optional zero-dependency Node HTTP backend serving `index.html`, `/src/engine/*`, `GET /api/health`, and `POST /api/analyze` (CORS enabled).
- `src/engine/lexicon.js` — `VAGUE_TERMS` map of underspecified words and phrases to `{ why, question }`.
- `src/engine/categories.js` — `CATEGORIES` audit definitions and `CATEGORY_PRIORITY`.
- `src/engine/extractors.js` — `DELIVERABLE_PATTERNS`, `NEGATION_HINTS`, and `matchWithNegation(text, pattern)`.
- `src/engine/questions.js` — `buildQuestions({ unclear, missing, priority })`.
- `src/engine/adapter.js` — `toUiBrief(result, elapsedMs)` mapping `BriefResult` to the `index.html` view-model.
- `src/engine/analyzeBrief.js` — `analyzeBrief(rawText)` (named and default export) implementing the 6-stage pipeline.
- `src/engine/analyzeBrief.test.js` — Built-in `node:test` test suite.

### Result Shape

```json
{
  "empty": false,
  "original": "Build a modern website quickly.",
  "confirmed": [
    {
      "text": "website",
      "quote": "Build a modern website",
      "span": [0, 22],
      "source": "deliverable"
    }
  ],
  "unclear": [
    {
      "term": "modern",
      "why": "...",
      "question": "...",
      "quote": "modern",
      "span": [8, 14]
    }
  ],
  "missing": [
    {
      "id": "pages",
      "label": "Pages / Screens",
      "toConfirmText": "To be confirmed: page count and which pages",
      "question": "..."
    }
  ],
  "quotes": [
    { "text": "Build a modern website", "span": [0, 22], "kind": "confirmed" },
    { "text": "modern", "span": [8, 14], "kind": "unclear" }
  ],
  "checklist": [
    { "text": "website", "status": "confirmed" },
    { "text": "To be confirmed: page count and which pages", "status": "to_confirm" }
  ],
  "questions": ["..."]
}
```

### Usage

```js
import { analyzeBrief } from "./src/engine/analyzeBrief.js";

const result = analyzeBrief("Build a modern website quickly.");
console.log(JSON.stringify(result, null, 2));
```

### Running Tests

```sh
node --test
```

### Running the App & Optional API Backend

```sh
npm start
# Opens on http://localhost:3000
```

Endpoints exposed by `server.js`:
- `GET /api/health` — engine metadata and status.
- `POST /api/analyze` — accepts `{ "text": "..." }`, returns canonical `BriefResult` JSON.
- `POST /api/analyze?format=ui` — returns the `index.html` view-model from `toUiBrief`.
