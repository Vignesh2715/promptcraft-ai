# Architecture

## Components
Browser (React) -> Express API -> AI provider (Anthropic) and PostgreSQL. The browser never talks to the provider or database directly.

## Tracing one click: "Build my prompt"
1. `App.tsx generate()` POSTs `{input, extras, skipClarification}` to `/api/generate` (cookie attached automatically).
2. `app.ts`: security headers -> `requireAuth` (verifies the signed cookie, sets `req.userId`) -> per-user rate limit -> Zod validates the body.
3. `pipeline.generate()` runs modules in order:
   - `analyze.ts` (fast model): classification + extracted context + missing details. `decideClarification` (plain code) returns up to 2 questions. If needed, stop here and return them (no expensive call made).
   - `strategy.ts` (plain rules, no AI): picks techniques with reasons.
   - `build.ts` (main model): writes the prompt following those techniques.
4. Each AI reply is parsed and checked against a Zod schema (`lib/shared.ts parse`); bad output becomes a friendly 502.
5. The UI shows the prompt, detected niche/task, techniques and assumptions.

## AI modules
Analyze, Strategy, Build, Evaluate (rubric; total computed in code), Refine, Explain, Test. All provider calls go through `ai/provider.ts complete()` (timeout, error mapping, model from env).

## Data model
`users` 1-N `prompts` 1-N `prompt_versions`; `prompts` 1-N `prompt_tests` (optionally linked to a version); `users` 1-N `prompt_templates` (user_id null = built-in). All foreign keys cascade on delete except test->version (set null). Index on prompts(user_id, updated_at); unique (prompt_id, version_number).

## API (all JSON; * = requires sign-in)
- Auth: POST /api/auth/register, /login, /logout; GET /api/auth/me*, /export*; DELETE /api/auth/me*
- AI*: POST /api/generate, /evaluate, /refine, /explain, /test
- Library*: GET/POST /api/prompts; GET/PUT/DELETE /api/prompts/:id; POST /:id/duplicate, /:id/test; GET /:id/tests
- Templates*: GET/POST /api/templates; DELETE /api/templates/:id
- History*: GET /api/history; Health: GET /api/health

## Decisions and trade-offs
- Express over Next.js: simpler to learn and reason about; cost is manual wiring.
- Drizzle over Prisma: no binary engines; migrations are plain SQL.
- Rules for technique selection: free, deterministic, testable; less flexible than asking the model.
- Cookie + JWT sessions: simple; cannot be revoked before expiry.
- PGlite for local dev: same Postgres engine without an account; not for production.
- In-memory rate limits: fine for one instance; use Redis for several.
