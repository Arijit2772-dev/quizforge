# QuizForge

Turn study notes into a multiple-choice quiz. Paste a chapter (or name a topic), and Claude writes
questions grounded in your text; every quiz is validated before you see it. Then take the quiz with
instant feedback, review your mistakes and retry only the questions you got wrong.

**Stack:** React 19 + TypeScript + Vite (client), Express + TypeScript (API), Claude API
(`@anthropic-ai/sdk`), Zod, Vitest + Testing Library + Supertest.

## How the AI part works

- **Structured outputs.** One Zod schema (`shared/schema.ts`) is sent to Claude as the output format
  (`betaZodOutputFormat`), so responses come back as typed JSON, not text to be scraped.
- **Validate, then retry with feedback.** `auditQuiz` checks what JSON Schema can't express:
  exactly four distinct options, a valid answer index, no duplicate questions, the requested count.
  If a check fails, the server retries once and tells the model exactly what to fix.
- **Grounding.** In notes mode every question must cite a supporting quote from the source,
  shown to the student after answering.
- **Safe by default.** The API key lives only on the server; the browser never sees it.
  Requests are schema-validated (unknown fields rejected), capped at 20,000 characters and
  rate-limited per IP. Refusals, rate limits, auth and network errors map to clear messages.
  Server-side refusal fallbacks are enabled.
- **Defence in depth.** The client validates the server's response with the same schema.

## Features

- Notes mode and topic mode; 3–15 questions; easy / medium / hard / mixed
- One question at a time, keyboard play (1–4 to answer, Enter / → to continue)
- Explanations and source quotes after each answer
- Results with an SVG score ring, full review, "retry wrong only", restart, JSON export
- Recent quizzes and best scores saved in `localStorage`
- Cancel an in-flight generation (AbortController), loading skeletons
- Works on the hosted site with no server: three generation modes, picked automatically
  - **AI server** (local `npm run dev`): the API key stays on the server
  - **Your own key** (hosted site): the browser calls Claude directly with the visitor's key, using the same
    generate-audit-retry code as the server (`shared/generate.ts`); the SDK is lazy-loaded and the key is kept in
    sessionStorage unless the visitor opts to remember it
  - **Offline** (no key): fill-in-the-blank questions built from the notes, with no AI: sentence splitting, key-term
    extraction (numbers, names, recurring two-word terms, key words) and distractors of the same kind and word form
- Built-in demo quizzes and "Use sample notes" for a one-click try
- Accessible: ARIA tabs, live regions, progress bar, focus rings, reduced-motion and dark mode

## Run locally

```bash
npm install
export ANTHROPIC_API_KEY=...   # server-side only
npm run dev                    # API on :8787, web on :5173 (Vite proxies /api)
npm test                       # 26 tests: schema audit, reducer, API (mocked Claude), offline generator, UI flows
```

## Structure

```
shared/schema.ts        Zod schemas + quiz audit, shared by server and client
shared/generate.ts      Claude call: structured output, audit, retry with feedback (server + browser)
src/lib/offline.ts      No-AI fill-in-the-blank generator
src/lib/engine.ts       Picks server / your key / offline
server/app.ts           Express routes, validation, rate limiting, error mapping
src/lib/quizState.ts    Pure reducer for quiz play (unit tested)
src/components/         QuizForm, QuizPlayer, Results, ScoreRing
test/                   Vitest suites
```
