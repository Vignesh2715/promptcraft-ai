# PromptCraft AI

Turn plain-English goals into structured, reusable AI prompts. Describe what you want; PromptCraft detects the domain and task, asks a question only if something important is missing, picks suitable prompting techniques, writes the prompt, scores it, and lets you refine, version, test, save and reuse it.

## Features
- **Generator:** natural-language input, domain/task/skill detection, clarifying questions (max 2, skippable), technique selection with reasons, assumptions shown, beginner and advanced modes
- **Editor:** editable prompt, copy, undo, refine in plain English, "explain why it works", one-pass "apply suggestions"
- **Quality score:** 12 criteria scored 0-4; the total is computed in code (an estimate, not a guarantee of AI accuracy)
- **Versions and comparison** with side-by-side highlighting
- **Test playground:** runs the prompt on the real model; saved prompts keep their test history (failures included)
- **Library:** save, search, filter, favorite, edit title/tags/category, duplicate, delete
- **Templates** with `{{variables}}`, History page, Settings (download or delete all your data)
- **Accounts:** email + password, httpOnly cookie sessions; all AI routes require sign-in

## Tech stack
React 18 + TypeScript + Tailwind v4 + Vite | Node 22 + Express | Zod validation | PostgreSQL via Drizzle ORM (Neon/Supabase in production, PGlite locally) | Vitest + React Testing Library

## Folder structure
```
server/   index.ts (start) app.ts (routes, limits, headers) auth.ts library.ts templates.ts
          ai.ts (provider call)  shared.ts  analyze.ts strategy.ts build.ts explain.ts pipeline.ts (AI modules)
          db/schema.ts db/index.ts   *.test.ts
src/      App.tsx (workspace) Auth Library Templates History Settings Versions Playground .tsx  api.ts  App.test.tsx
drizzle/  SQL migrations (generated)   docs/ARCHITECTURE.md
```

## Setup
Prerequisites: Node 22+ and a free Gemini API key from https://aistudio.google.com (or a paid Anthropic key).
```
npm install
cp .env.example .env      # Windows: copy .env.example .env   then edit .env
npm run dev               # open http://localhost:5173
```
| Variable | Purpose |
|---|---|
| `AI_PROVIDER` | `gemini` (free tier) or `anthropic` (paid). Default: gemini when only `GEMINI_API_KEY` is set. |
| `GEMINI_API_KEY` | Free key from Google AI Studio (server only). Without a key, AI routes return a clear 503; nothing is faked. |
| `ANTHROPIC_API_KEY` | Only if you choose the paid Anthropic provider |
| `AI_MODEL` / `AI_FAST_MODEL` | Optional. Defaults: `gemini-3.5-flash-lite` / `claude-sonnet-4-6`. Model names change; check which ones your key can use in Google AI Studio. |
| `JWT_SECRET` | Signs login cookies. Required in production (long random string). |
| `DATABASE_URL` | Postgres connection string. Empty in development = local PGlite database in `./.pglite`. Required in production. |
| `PORT` | API port (default 3001) |

### Hosted database (Neon or Supabase)
1. Create a free project and copy its connection string.
2. Put it in `.env` as `DATABASE_URL` and restart. Tables are created automatically from `drizzle/` on startup.
3. To change tables: edit `server/db/schema.ts`, run `npx drizzle-kit generate`, restart.

## Tests
`npm test` runs 25 tests: server integration tests (real Express + real Postgres engine in memory + a fake AI provider), strategy/clarification rule tests, and UI tests that render the real App with a faked network. Browser end-to-end tests (Playwright) are not included.

## Deployment
Build once, run one Node service that serves both API and website.
- **Render:** connect the repo; `render.yaml` is included. Set `DATABASE_URL` and `ANTHROPIC_API_KEY`.
- **Docker:** `docker build -t promptcraft . && docker run -p 3001:3001 --env-file .env promptcraft`
- Locally, after `npm run build`, `npm start` serves everything on port 3001 (needs `DATABASE_URL`).

## Security notes
Keys stay on the server. Inputs and AI outputs are validated with Zod. User text is passed to the model as data. Every library query is scoped to the signed-in user. Passwords are bcrypt-hashed. Login and AI routes are rate-limited (in memory). Basic security headers are set. AI output is rendered as plain text. This has not had an independent security audit.

## Known limitations
- Rate limiting is in-memory (resets on restart; per server instance).
- Sessions last 7 days and cannot be revoked server-side.
- No email verification or password reset.
- Two AI providers (Gemini, Anthropic); add more in `server/ai.ts`.
- Gemini's free tier has low per-minute limits (about 15 requests/minute when last checked) and each prompt build uses 2 calls. Google's terms may allow free-tier content to be used to improve its products, so do not paste secrets.
- Docker and Render files are provided but were not executed in the build environment.
- Prompt quality scores are model-judged estimates.

## Future improvements
Password reset, streaming responses, prompt sharing, multi-provider selection, Playwright browser tests, Redis-backed limits.
