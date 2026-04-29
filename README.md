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
