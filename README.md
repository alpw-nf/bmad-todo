# bmad-todo

A minimal todo application built as a portable Docker Compose stack.

## Quick Start (Docker)

Prerequisites:

- Docker Engine 25.x+ (Docker Desktop 4.30+, Colima 0.6+, or Rancher Desktop 1.13+)
- `docker compose version` reports v2.x

First-run setup (creates the host-local `.env` Compose loads via `env_file:`):

```bash
cp .env.example .env
```

Run the stack:

```bash
docker compose up
```

Open http://localhost:3001 in your browser.

## Profiles

The stack supports two Compose profiles:

- **`dev`** (default): `NODE_ENV=development`, DB at `/app/data/todos.db`
- **`test`**: `NODE_ENV=test`, isolated DB at `/app/data/test-todos.db`

Bare `docker compose up` activates the `dev` profile via `COMPOSE_PROFILES=dev` in `.env`.

Explicit:

```bash
docker compose --profile dev up
docker compose --profile test up
```

Profiles share the `todo-data` named volume but use different SQLite filenames.

## Common commands

| Goal                                  | Command                       |
| ------------------------------------- | ----------------------------- |
| Start in foreground                   | `docker compose up`           |
| Start in background, wait for healthy | `docker compose up -d --wait` |
| View status + health                  | `docker compose ps`           |
| Tail logs                             | `docker compose logs -f app`  |
| Stop (preserve volume)                | `docker compose down`         |
| Stop and wipe volume                  | `docker compose down -v`      |
| Smoke test the running stack          | `npm run docker:test`         |

## Smoke test

With the stack running and healthy, the Playwright-based smoke test exercises `/api/health`, the static-served React shell, and a CRUD round-trip:

```bash
docker compose up -d --wait
npm run docker:test
docker compose down
```

The smoke config is `playwright.docker.config.ts` — separate from the host-based Playwright suite, which uses `playwright.config.ts` and runs Vite + tsx via `npm run dev`.

## Local development (no Docker)

```bash
npm install
npm run dev   # Vite on :5173 (proxies /api → :3001) + tsx-watch server on :3001
```

Run unit + integration tests:

```bash
npm test            # client (vitest) + server (vitest)
npm run test:e2e    # host-based Playwright (boots Vite + server)
npm run lint
npm run build       # client (Vite) + server (tsc → dist/)
```

## Architecture

See `_bmad-output/planning-artifacts/architecture.md` for the full design. Quick orientation:

- `client/` — Vite + React + TypeScript SPA. State via TanStack Query.
- `server/` — Express 5 + better-sqlite3. Flat layout (`routes.ts`, `db.ts`, `schema.ts`, `app.ts`, `index.ts`).
- `e2e/` — Playwright specs (host-based suite + Docker smoke).
- `Dockerfile` — multi-stage build (client → server → slim alpine runtime).
- `docker-compose.yml` — `app` service + `todo-data` named volume + `todo-network` bridge.

## Storage

SQLite, single file. Path resolves from `DATABASE_PATH`:

- Host: `./data/todos.db`
- Container: `/app/data/todos.db` (or `test-todos.db` for the test profile), backed by the `todo-data` named volume.

## License

Private — internal tooling project.

## AI Integration Log

Used Claude Code v2.1.123, BMAD version 6.2.2

I followed BMAD process for the entire thing - I did not modify any code directly. I used the UX designer flow near the start, and QA review at the end, otherwise it was all the "mandatory" flows.

There was not a lot of specific prompting necessary, outside of inputting the project requirements/steps. I fed it the PRD at the start and most of the interactions were answering questions / responding to its suggestions. I then gave it the docker containerization requirement as a separate step (after the app implementation was done) to see what it's like add new requirements later in the process. Then walked it through QA review at the end.

MCP usage:

- Postman MCP - API smoke testing
- Chrome Devtools MCP - UI smoke testing, performance testing
- Playwright MCP - e2e tests

Testing:

- AI was directed to create tests throughout the whole process (unit tests and e2e). I did not notice any problems with tests generation. - At the end we did a coverage review (following guidance in the project instructions) and it made a few additions to tests

Debugging:

- There was nothing to debug, I never ran into any problems with how the app functioned

Limitations / areas where it struggled:

- Generally extremely time consuming and slow, particularly in proportion to the simplicity of the project. Required frequent input but with lots of waiting between each step, so it worked best if I was multitasking and doing something else at the same time. Which did not feel ideal for me
- It occassionally got stuck on tasks but eventually figured them out. For example when setting up docker it took an extremely long time to validate that docker was running correctly.
- All the initial design prototypes it generated had areas of very low contrast text, which I had to prompt it to fix, which was surprising since that seems like a basic accessibility requirement

General thoughts on the process:

- Lots of repetition in the PRD / planning stages
- I wonder how much of the output would ever be read/used by a human.
  - The way stories are written is so different from how we would write them for a human / in a traditional process. The stories are extremely detailed and verbose and contain implementation (code snippets). They seem only useful as a temporary artifact for the coder agent to process. It does make the separation of stages feel a bit more artificial - why have a separate step for story writing that overlaps so heavily with the implementation step? Particularly when the stories themselves don't seem like useful artifacts to have after implementation is done
- Wondering if / how anyone would use this in a team setting. And at what level of complexity this would start to feel worthwhile.
- At first I was fully reviewing everything it gave me to review, it quickly became clear that would not be possible to do. So part of learning to use BMAD seems to be learning which parts to more closely review and how to skim / prioritize the vast amount of output it produces

Things I would do differently next time:

- Would set some rules early on to reduce the amount of confirmations/inputs I had to give. Since it recommends starting a new session for each step, there ended up being a lot of repetetive questions/permission prompting
- Reduce granularity of stories since there's so much overhead per story. I did that on the last step (docker containerization) and was glad that I did.
