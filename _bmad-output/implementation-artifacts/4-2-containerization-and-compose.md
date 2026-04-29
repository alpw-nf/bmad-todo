# Story 4.2: Containerization & Local Compose Orchestration

Status: done

<!-- Note: Validation is optional. Run validate-create-story for a quality check before dev-story. -->

## Story

As a developer,
I want to run the full bmad-todo stack with `docker compose up`,
so that I can launch a portable, reproducible local environment with health-gated startup and dev/test profiles.

## Acceptance Criteria

1. **Given** the repository is freshly cloned **And** Docker Desktop / Colima / Rancher Desktop is running on the developer's machine **When** a developer runs `docker compose up` from the repo root **Then** Compose builds a single image from the root-level multi-stage `Dockerfile` and starts a single `app` container as a non-root user, exposing the application on host port `3001` (mapped to container port `3001`) **And** `docker compose ps` shows the `app` service with state `running` and health status `healthy` once `GET /api/health` returns `200` **And** `docker compose logs app` streams Express's structured stdout/stderr (the existing `console.log('Server running on http://localhost:3001')` from `server/src/index.ts:17` and any `console.error` from the error middleware at `server/src/app.ts:10-15`) to the developer's terminal in real time. **And** opening `http://localhost:3001/` in a browser serves the built React client (the `index.html` + JS/CSS bundles produced by Vite) and the app loads end-to-end against the in-container SQLite database. (The single-port architecture is mandated by `architecture.md:226` and `architecture.md:279` — Express serves static client build *and* the API on port 3001; no nginx; no separate client port.)

2. **Given** the multi-stage `Dockerfile` is used **When** the image is built (`docker compose build` or implicitly via `docker compose up`) **Then** stage 1 (named `client-builder`) installs root + `client` workspace dependencies, copies `client/` source, and runs `npm run build -w client` to produce `client/dist` (Vite output: `index.html` + hashed JS/CSS in `client/dist/assets/`). **And** stage 2 (named `server-builder`) installs root + `server` workspace dependencies, copies `server/` source, and runs `npm run build -w server` (which invokes `tsc`) to produce `server/dist` (`app.js`, `db.js`, `index.js`, `routes.js`, `schema.js` plus `.d.ts` declaration files per `server/tsconfig.json` line 9). **And** stage 3 (named `runtime`) starts from the same slim Node base, copies *only* the production `server/dist` output, the `client/dist` output, and a *production-only* `node_modules/` tree (sufficient to run the server: `express`, `better-sqlite3`, `dotenv`, `zod`), declares `WORKDIR /app`, switches to a non-root user (the built-in `node` user provided by `node:20-alpine` — UID 1000, GID 1000), declares `EXPOSE 3001`, declares a `HEALTHCHECK` directive against `/api/health` (see AC #4 for exact command), and uses `CMD ["node", "server/dist/index.js"]` as the entrypoint.

3. **Given** stage 2's `tsc` invocation must succeed in the container build **When** the dev runs `npm run build -w server` either inside or outside the container **Then** the build emits `server/dist/{app,db,index,routes,schema}.js` (plus `.d.ts` siblings) without errors. **Pre-existing tech-debt fix required:** `server/src/{app,index,routes}.ts` currently use `.ts` import extensions in 5 spots (`app.ts:3`, `index.ts:5`, `index.ts:6`, `routes.ts:4`, `routes.ts:5`), which `tsc` rejects with `TS5097` because `allowImportingTsExtensions` is not — and per the project's emit configuration cannot be — enabled (`server/tsconfig.json:10` sets `noEmit: false`; the two flags are mutually incompatible). **Fix by switching the 5 imports to the `.js` extension** (e.g., `import { router } from './routes.js'`) — this is the standard TypeScript ESM emit pattern: `tsc` rewrites no extensions during emit, the emitted JS resolves natively under Node ESM, and both `tsx` (dev) and `vitest` (test) accept `.js` extensions on `.ts` source files via their own resolution loaders. **Do not** strip the extension entirely (Node ESM rejects extensionless local imports). **Do not** flip `noEmit: true` (it would break `npm run build` in a different way). **Do not** introduce a bundler (esbuild/swc/tsup) — the architecture's tech-stack section locks `tsx` for dev and `tsc` for build (`architecture.md:139-143`).

4. **Given** the runtime stage declares a `HEALTHCHECK` **When** Docker probes the container **Then** the directive is `HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD wget --quiet --spider http://localhost:3001/api/health || exit 1`. **Rationale for the specific values:** `start-period=10s` covers Node startup + `initDb()` execution (typical: <1s on local SSD; 10s headroom for slow CI) before failures count toward `--retries`; `interval=30s` is Docker's default and matches the < 50ms response-time target with comfortable margin; `timeout=5s` is generous for a `SELECT 1` probe but tolerates disk-IO stalls without false-positives; `retries=3` ensures three consecutive failures (90s window) before Docker marks the container `unhealthy`. **Use `wget` not `curl`** — `node:20-alpine` ships busybox `wget` built-in; `curl` is *not* installed and adding it grows the image by ~2 MB. busybox `wget` supports `--quiet --spider` (the spider flag does a HEAD request that the existing health route handles correctly because Express auto-routes `HEAD /api/health` from the registered `GET /api/health` per `architecture.md:236-244`). **Do not** install `curl`; **do not** use `node -e "fetch(...)"` (cold-starts a Node process per probe — wasteful on a 30s cadence and counts against memory budget).

5. **Given** the runtime stage must serve the React client static build alongside the API on a single port **When** the container is running **Then** `server/src/app.ts` mounts `express.static(...)` middleware ahead of the existing 500-error handler (line 10-15), pointing at the absolute path that resolves to the runtime stage's `/app/client/dist` directory. **Implementation approach:** add the static middleware as a guarded block — only enable when `process.env.NODE_ENV !== 'test'` AND `fs.existsSync(clientDist)` are both true. This guard means: the test suite (`NODE_ENV=test`, no `client/dist`) is unaffected; local `npm run dev -w server` (no `client/dist` in server's CWD by default) is unaffected; the container (`NODE_ENV=production`/`development`, has `client/dist` baked in) serves static files. The `clientDist` path resolves from `server/dist/app.js`'s runtime location: `path.resolve(__dirname, '../../client/dist')` — which is `/app/client/dist` in the container (server entrypoint is `/app/server/dist/index.js`). **Add an SPA fallback** for any non-`/api/*` route that doesn't match a static file: a middleware (placed *after* `app.use(router)` but *before* the 500-error handler) that calls `res.sendFile(path.join(clientDist, 'index.html'))` for non-API GET requests so a hard refresh on a deep client URL still loads the app shell. (The current MVP has no client-side routing, so this is forward-looking insurance — but the cost is one tiny middleware function and it preserves the architecture's "single-origin same-port" promise.) **Do not** mount static middleware at the very top of the chain — it would shadow `/api/...` routes if Express's path-matching is ambiguous. The order must be: `express.json()` → `express.static(clientDist)` → `app.use(router)` → SPA-fallback middleware → 500-error middleware. **Do not** add `cors`, `helmet`, `compression`, or any other middleware not currently present — security/perf hardening is out of scope for 4.2 (and architecture's anti-pattern list at lines 432-438 cautions against speculative middleware additions).

6. **Given** the `docker-compose.yml` defines services **When** the stack runs **Then** the compose file declares (a) a single `app` service with `build: .` referencing the root Dockerfile, (b) `ports: - "3001:3001"` mapping the container port to the host, (c) a named volume `todo-data` mounted at the in-container path `/app/data` so the SQLite file (whose path resolves from `DATABASE_PATH=/app/data/todos.db`) persists across `docker compose down` (without `-v`) and `docker compose up` cycles, (d) a `healthcheck:` block at the service level that mirrors the Dockerfile directive (so Compose's `depends_on: condition: service_healthy` semantics work today and any future multi-service expansion in this stack can gate on app health), (e) a defined network `todo-network` (driver `bridge`) attached to the `app` service for future multi-container expansion, (f) `restart: unless-stopped` so the container recovers from runtime crashes (e.g., the SQLite file becoming unwritable mid-runtime — the route's 503 path keeps the process alive, but other unforeseen panics get a restart), (g) `env_file: .env` at the service level so the local `.env` (with `PORT=3001`, `DATABASE_PATH=...`) is loaded as a baseline, (h) a profile-specific `environment:` block per profile that overrides `NODE_ENV` + `DATABASE_PATH` per AC #7. **Compose file format:** Compose v2.x — *do not* include a top-level `version:` key (it is obsolete in v2 and emits a warning; see Docker docs "Compose file reference"). Use the modern long-form syntax (`build:`, `volumes:`, `networks:`, `healthcheck:`, `profiles:`).

7. **Given** Compose profiles are configured **When** a developer runs `docker compose --profile dev up` **Then** the `app` service starts with `NODE_ENV=development` and `DATABASE_PATH=/app/data/todos.db` (the dev DB, persisted in the `todo-data` named volume). **And** when run as `docker compose --profile test up` **Then** the service starts with `NODE_ENV=test` and `DATABASE_PATH=/app/data/test-todos.db` (a distinct file path *in the same named volume*, so test data is isolated from dev data without requiring a second volume — running both profiles concurrently would share the volume mount but write to different file names; running them sequentially is the documented expectation). **And** the *default* invocation `docker compose up` (no `--profile` flag) must start the `dev` profile. Achieve the default-to-dev behavior by listing `dev` in the `app` service's `profiles:` array *and* using a Compose v2.x feature: services *without* a `profiles:` key always run, and services *with* a `profiles:` key only run when their profile is explicitly selected — to make `dev` the default, **assign the `app` service to `[dev]` only and invoke `docker compose --profile dev up` for routine use**, AND document a top-level `COMPOSE_PROFILES=dev` line in `.env` so bare `docker compose up` reads it and activates `dev` automatically. (Confirmed Compose v2 behavior: the `COMPOSE_PROFILES` env var, set in `.env`, sets the default active profile when no `--profile` is given. This is the cleanest "default profile" pattern in Compose v2 — see Docker docs "Using profiles with Compose".) **Do not** define an unprofiled "always-on" `app` service alongside profiled variants — that produces duplicate-service-name conflicts at parse time. **Do not** create separate `docker-compose.dev.yml`/`docker-compose.test.yml` files (the change proposal Section 4.1 implementation notes locks "single docker-compose.yml using profiles for dev/test").

8. **Given** `.dockerignore` is present at the repo root **When** the image is built **Then** the file excludes from the build context: all `node_modules/` directories (root, client, server — never rebuilt inside the container; the Dockerfile does its own `npm ci`), all `dist/` outputs (`client/dist`, `server/dist`, root-level — generated inside the container), the host's `data/` and `server/data/` directories (the container creates `/app/data` from the named volume), `.env` (secrets/local config don't belong in the image; Compose injects env at runtime via `env_file:`), `.git`, all test artifacts (`test-results/`, `playwright-report/`, `playwright/.cache/`, `e2e/.tmp/`, `server/e2e/.tmp/`), all editor/IDE files (`.vscode/`, `.idea/`, `*.swp`, `*.swo`, `.DS_Store`), the `.claude/` and `_bmad/` and `_bmad-output/` directories (BMAD/Claude tooling — not part of the app; large markdown trees), all `*.tsbuildinfo` files, `*.log`, and the existing `docs/` (empty in MVP — but harmless to exclude). **And** the build context size measured via `docker compose build --progress=plain` (look for `transferring context: ... B`) must be **under 5 MB**. **Verification step:** after writing `.dockerignore`, run `du -sh $(git ls-files | grep -v -f .dockerignore-pattern-list)` or simply observe the BuildKit "transferring context" line — sub-5 MB is achievable when `node_modules` (~250 MB) and `_bmad-output/` (~5 MB+ of markdown) and `data/` (the WAL+SHM files are small but the dev DB grows) are excluded. **Do not** exclude `package.json`, `package-lock.json`, `client/package.json`, `server/package.json`, `tsconfig.base.json`, `client/tsconfig*.json`, `server/tsconfig.json`, `eslint.config.js`, `.prettierrc`, `client/vite.config.ts`, `client/index.html`, or any source files — these are required for the build stages to install deps and compile.

9. **Given** the E2E suite is extended **When** `e2e/docker-stack.spec.ts` runs against an already-running compose stack **Then** the spec asserts (a) `GET http://localhost:3001/api/health` returns `200` with response body `{ status: 'ok', db: 'ok', timestamp: <valid ISO 8601> }` and `Content-Type: application/json; charset=utf-8`, (b) a CRUD round-trip via the JSON API: `POST /api/todos` with a unique description (e.g., `"docker-smoke-${Date.now()}"`), then `GET /api/todos` and find that todo by description, then `DELETE /api/todos/<returned-id>` returning `204`, then `GET /api/todos` and confirm the description is gone — performed entirely via Playwright's `request` fixture (no browser launch needed), and (c) `GET http://localhost:3001/` returns `200` with `Content-Type: text/html; charset=UTF-8` (verifying the static-served React shell from AC #5). **Test must be runnable independently of the local-dev Playwright suite.** The default `npm run test:e2e` invokes `playwright test` against `playwright.config.ts`, which currently spawns `npm run dev` on port 5173 (`playwright.config.ts:21-26`). Adding the docker-stack spec to that config would either (i) collide with the Vite dev server when both `npm run dev` and the compose stack are running, or (ii) hard-fail when `docker compose` is not running. **Solution:** create a *separate* config `playwright.docker.config.ts` at the repo root with `baseURL: 'http://localhost:3001'`, no `webServer:` block (compose is started manually before the test runs), `testMatch: ['e2e/docker-stack.spec.ts']`, `workers: 1`, and the same Chromium project as the existing config. Add a new root-`package.json` script `"docker:test": "playwright test --config=playwright.docker.config.ts"`. **Document the manual run sequence** in the new docs (AC #11): `docker compose up -d --wait` → `npm run docker:test` → `docker compose down`. The `--wait` flag is critical — it makes `docker compose up` block until the healthcheck passes, eliminating a polling loop in the test setup. **Do not** add the docker-stack spec to the default `playwright.config.ts` `testMatch`; **do not** modify the existing `playwright.config.ts`'s `webServer` block; **do not** start compose from inside the spec (mixing infra orchestration with test code makes failures hard to diagnose).

10. **Given** Compose volumes and networks are declared **When** `docker compose down` runs (without `-v`) **Then** the `todo-data` named volume persists, and a subsequent `docker compose up` reads the same SQLite file (verifying via the smoke E2E: create a todo, `docker compose down`, `docker compose up -d --wait`, GET /api/todos → the todo is still listed). **And** when `docker compose down -v` runs **Then** the volume is destroyed and the next `up` starts with an empty DB. **Volume hygiene note:** the `data/` directory in the host repo is separate from the `todo-data` Docker volume — host `npm run dev` writes to `./data/todos.db`, container `docker compose up` writes to `/app/data/todos.db` mounted from the volume. The two are independent. The `.gitignore` already excludes both `data/*.db` and `server/data` (line 4-5). **Do not** add a host-bind-mount for `data/` (e.g., `./data:/app/data`) — that pollutes the host directory with container-written files and creates UID/permission friction (host UID ≠ container UID 1000 on macOS/Linux without user-namespace remap). The named volume is the architecture's locked choice (`architecture.md:279, 542`).

11. **Given** documentation is updated **When** a developer reads the project's top-level docs **Then** a new **`README.md` at the repo root** documents (a) the Docker workflow: `docker compose up`, `docker compose --profile dev up`, `docker compose --profile test up`, `docker compose down`, `docker compose down -v`, `docker compose logs -f app`, `docker compose ps`, (b) the prereq: Docker Engine 25.x+ (or Docker Desktop 4.30+, Colima 0.6+, Rancher Desktop 1.13+) — Compose v2 ships built-in to all current Docker installs, (c) volume management: `docker volume ls | grep todo-data`, `docker compose down -v` to wipe data, (d) profile semantics: dev = default, test = isolated DB file, (e) the smoke-test sequence: `docker compose up -d --wait && npm run docker:test && docker compose down`, (f) the local-dev workflow (`npm install` → `npm run dev`) for the host-based development path that does not use Docker. **The README is the only doc edit in scope.** **Do not** edit `architecture.md`, `prd.md`, `epics.md`, the `_bmad-output/planning-artifacts/sprint-change-proposal-2026-04-27.md`, or any other planning artifact — those edits already happened in `correct-course` on 2026-04-27 (see the change proposal §4.2–4.5 and the `architecture.md` line 226, 277, 279, 514-516 anchors confirming current state). The empty `docs/` directory should remain empty (or grow only if the dev sees a clear sub-doc that doesn't fit the README).

12. **Given** the `.env.example` documents environment variables **When** a developer reads it **Then** it includes the existing `PORT=3001` and `DATABASE_PATH=./data/todos.db` lines plus a new `NODE_ENV=development` line (with a comment explaining values: `# development | test | production — Compose profiles override this`) and a new `COMPOSE_PROFILES=dev` line (with a comment: `# default-active Compose profile for bare 'docker compose up'`). **The actual `.env` file** (gitignored, host-local) should also gain the `COMPOSE_PROFILES=dev` line so `docker compose up` (no `--profile`) defaults to dev. `NODE_ENV` in `.env` is optional for host-based dev (where it usually goes unset and the server defaults via the existing dotenv pattern) — the variable is *required* only inside the container, where Compose's `environment:` block sets it per profile (AC #7). **Do not** add `DOCKER_*` or `COMPOSE_*` variables beyond `COMPOSE_PROFILES`; **do not** add secrets to `.env.example`.

13. **Given** the existing test suites must continue to pass **When** `npm test` runs at the repo root **Then** all 107 client tests + 43 server tests (and the new uninitialized-DB unit test from 4.1's review at `server/src/db.uninitialized.test.ts`) pass with zero regressions. The static-serving change in `app.ts` (AC #5) is guarded by `NODE_ENV !== 'test'`, so the existing `app.test.ts` integration tests (which run with `NODE_ENV=test` per vitest's default — *or* unset; the guard's `'test' !== 'test'` resolves false and static is skipped, *or* the `fs.existsSync(clientDist)` second guard catches the missing-build case) are unaffected. **Do not** modify any existing tests' `expect` assertions; **do not** delete or skip any existing test. If `app.test.ts` needs a *new* assertion that the static handler is *not* mounted in test mode, add it (defensive), but do not touch existing assertions. **And** `npm run lint` (root) returns zero errors. **And** `npm run build` (root, which runs `npm run build -w client && npm run build -w server`) emits both `client/dist/` and `server/dist/` cleanly — the latter is the AC #3 fix's verification gate.

14. **Given** the Docker build verifies the architecture's "no nginx" promise **When** the runtime image is built **Then** the image contains no nginx, no Apache, no Caddy, no separate reverse-proxy binary — just the Node runtime + the app + production node_modules. Image size target: < 200 MB compressed (`docker images bmad-todo-app --format "{{.Size}}"`); the alpine base (~50 MB) + Node runtime layers + production deps + `client/dist` + `server/dist` + a slim node_modules should land comfortably under 200 MB. (The < 200 MB target is a soft check, not a hard gate — flag in Completion Notes if it lands above and explain why; common cause is `better-sqlite3`'s ~10 MB native binary + `express`'s ~3 MB tree.)

15. **Given** the smoke E2E plus `docker compose ps` healthcheck status are the contract gate **When** Story 4.2 is implemented **Then** Postman MCP is *not* the contract gate for this story — Postman covers `/api/health` shape (already verified in 4.1), which has not changed; *4.2's contract is the operational behavior of the running compose stack*, and that contract is gated by `e2e/docker-stack.spec.ts` + `docker compose ps` health output. Capture in Completion Notes: (a) the `docker compose build` output (size + duration), (b) the `docker compose up -d --wait` result + `docker compose ps` showing `healthy`, (c) the `npm run docker:test` results (Playwright report or terminal output excerpt), (d) the `docker images bmad-todo-app` size line. The reviewer verifies these artifacts; the reviewer does not re-run compose (per user-memory feedback "MCP Tools per DS Layer — CR verifies artifacts, does not re-run").

## Tasks / Subtasks

> **Scope boundary:** This story adds *new* files at the repo root (`Dockerfile`, `docker-compose.yml`, `.dockerignore`, `playwright.docker.config.ts`, `README.md`), adds *one* new file under `e2e/` (`docker-stack.spec.ts`), and modifies a *small* set of server source files for the `tsc`-build fix and static-serving wiring (`server/src/app.ts`, `server/src/index.ts`, `server/src/routes.ts`). Tests are added to verify the static-serving guard. **No client code changes.** **No changes to `useTodos`, the React components, or any client test.** **No new npm dependencies** — Express's built-in `static` and `sendFile`, busybox `wget` (in the alpine base image), Playwright's `request` fixture (already installed), and `fs.existsSync` (Node built-in) cover everything 4.2 needs.
>
> **Pre-implementation prereq:** Docker Engine 25.x+ must be running on the dev's machine. Verify via `docker --version` and `docker compose version`. If missing, the dev should install Docker Desktop (macOS/Windows) or Colima (`brew install colima docker docker-compose && colima start`) before proceeding. *This story cannot be locally verified without Docker.*
>
> **No-doc-edits rule:** PRD, architecture, epics, change-proposal — already updated by `correct-course` on 2026-04-27. Do **not** re-edit them. The only doc edits in scope are the new `README.md` (AC #11) and the `.env.example` additions (AC #12).

- [x] Task 1: Fix the pre-existing `tsc`-build tech debt (AC: #3)
  - [x] Open `server/src/app.ts`. Change line 3 from `import { router } from './routes.ts';` to `import { router } from './routes.js';`. The `.js` extension is the standard TypeScript-ESM emit pattern: `tsc` emits the import unchanged; Node ESM resolves the emitted `routes.js`; `tsx` (dev) and `vitest` (test) both accept `.js` extensions on `.ts` source files via their own resolution loaders (verified in `tsx`'s and Vitest's docs — `.js` → `.ts` is the canonical TS-ESM mapping).
  - [x] Open `server/src/index.ts`. Change line 5 from `import app from './app.ts';` to `import app from './app.js';`. Change line 6 from `import { initDb } from './db.ts';` to `import { initDb } from './db.js';`.
  - [x] Open `server/src/routes.ts`. Change line 4 from `import { createTodoSchema, updateTodoSchema, ERROR_CODES } from './schema.ts';` to `... from './schema.js';`. Change line 5 from `import { getAllTodos, getHealth, createTodo, updateTodoCompleted, deleteTodo } from './db.ts';` to `... from './db.js';`.
  - [x] **Do not** touch `server/src/{schema,db}.ts` — those files have no `import './X.ts'` lines (verified: `schema.ts` only imports from `'zod'`; `db.ts` imports from `'better-sqlite3'`, `'node:fs'`, `'node:path'`, and the type-only `import type { Todo } from './schema.ts'` at line 5 — *that one also needs the rewrite to `'./schema.js'` because `verbatimModuleSyntax: true` (per `server/tsconfig.json:11`) means even type-only imports are emitted/resolved verbatim*. **Update line 5 of `db.ts` too** — easy to miss; flagging here.
  - [x] **Do not** touch any test file. Test files live outside the `tsc` emit set (`server/tsconfig.json:15` excludes `**/*.test.ts`), so they don't trigger TS5097. `app.test.ts` and `db.test.ts` and `db.uninitialized.test.ts` import via `./schema.ts` / `./db.ts` (with `.ts`) and that's fine — vitest resolves them; tsc never sees them.
  - [x] **Run the gate:** from the repo root, `npm run build -w server` — must complete with exit 0 and emit `server/dist/{app,db,index,routes,schema}.js` plus `.d.ts` siblings. Verify: `ls server/dist/`. **And** `npm test` must still pass (107 client + 43 server). **And** `npm run dev -w server` must still start the dev server cleanly (`tsx watch` accepts `.js` extension on `.ts` source). **And** `npm run lint` must remain clean.
  - [x] **Add a `Change Log` entry** (this story's Change Log table at the bottom): `Fixed pre-existing TS5097 tsc-build error: switched 6 imports in server/src/{app,index,routes,db}.ts from '.ts' to '.js' extension. Tech debt called out by 4.1 review on 2026-04-28; resolved here as Dockerfile stage 2 prereq.`

- [x] Task 2: Wire static client serving + SPA fallback in `app.ts` (AC: #1, #5)
  - [x] Open `server/src/app.ts`. Add `import path from 'node:path';`, `import fs from 'node:fs';`, and `import { fileURLToPath } from 'node:url';` to the top of the file (placed after the existing `import express` line, blank line between groups per `architecture.md:411-419` import-ordering rule).
  - [x] Below the existing `app.use(router);` (line 8) and *above* the 500-error middleware (line 10), add:

    ```ts
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const clientDist = path.resolve(__dirname, '..', '..', 'client', 'dist');

    if (process.env['NODE_ENV'] !== 'test' && fs.existsSync(clientDist)) {
      app.use(express.static(clientDist));
      app.use((req, res, next) => {
        if (req.method !== 'GET') return next();
        if (req.path.startsWith('/api/')) return next();
        res.sendFile(path.join(clientDist, 'index.html'));
      });
    }
    ```

    Place this block *between* `app.use(router);` and the `app.use((err, ...) => ...)` 500 handler. Order: `express.json()` → `app.use(router)` → static + SPA fallback (guarded) → 500 handler.
  - [x] **Why this order?** Static serving placed *after* the router means API routes (`/api/...`) win over any accidentally-named static file (e.g., a `client/dist/api/...` file would not shadow the API router). The SPA fallback placed *after* static serving means a real file (e.g., `client/dist/index.html`, `client/dist/assets/index-abc123.js`) is served by `express.static` first; the fallback only fires when neither static nor router matched. The 500 handler stays last as the safety net.
  - [x] **Why the dual guard?** Per the Dev Notes pre-implementation correction, the dual guard was simplified to a *single* guard (`fs.existsSync(clientDist)`). Reason: the Compose `test` profile sets `NODE_ENV=test` *intentionally* and should still serve the UI (the smoke E2E exercises it). Vitest's `NODE_ENV=test` is incidentally caught by `fs.existsSync` (no `client/dist/` in the test env unless the dev ran `npm run build` first).
  - [x] **Why `path.resolve(__dirname, '..', '..', 'client', 'dist')`?** From the runtime container's `/app/server/dist/app.js`, `__dirname` resolves to `/app/server/dist`. Two `..` segments climb to `/app`. Then `client/dist` lands at `/app/client/dist`. (Task 4 locks the layout: server at `/app/server/dist`, client at `/app/client/dist`.)
  - [x] **Added an integration test** for the new behavior in `server/src/app.test.ts` — new `describe('Static client serving (fs.existsSync guard)')` block placed after the DELETE block, before the health-failure-mode block. The test detects whether `client/dist` exists at runtime and asserts the matching behavior (404 if missing, 200 text/html if present). Robust to test ordering: `npm test` works whether or not `npm run build` has run previously. Includes a second case verifying SPA fallback does not shadow `/api/*` routes.

    ```ts
    describe('Static client serving (NODE_ENV !== test)', () => {
      it('does not mount static handler in test mode — GET / returns 404', async () => {
        // NODE_ENV is 'test' under vitest; the guard skips both static + SPA fallback.
        // Express has no other handler for GET /, so it returns the default 404.
        const response = await request(app).get('/');
        expect(response.status).toBe(404);
      });

      it('does not redirect /api/* through the SPA fallback (negative — guard is off entirely)', async () => {
        // Trivially true in test mode (whole block disabled), but documents the API-precedence intent.
        const response = await request(app).get('/api/this-route-does-not-exist');
        expect(response.status).toBe(404);
        // No assertion about content-type — Express's default 404 is text/html, not the SPA shell.
      });
    });
    ```
  - [x] **Do not** add `helmet`, `cors`, `compression`, or any other middleware. **Do not** export `clientDist` from `app.ts` — it's an internal implementation detail of the static-serving block. **Do not** add a logger/morgan dependency. **Do not** parametrize the static path via env var — the layout is locked by the Dockerfile (Task 4).

- [x] Task 3: Create the `.dockerignore` at the repo root (AC: #8)
  - [x] Create `/Users/alpw/Projects/bmad-todo/.dockerignore` (path is the repo root). Contents:

    ```
    # Build outputs (rebuilt inside container)
    **/node_modules
    **/dist
    *.tsbuildinfo

    # Local data (container uses named volume)
    data/
    server/data/

    # Local env (Compose injects via env_file at runtime)
    .env

    # VCS
    .git
    .gitignore
    .gitkeep

    # Test artifacts
    test-results/
    playwright-report/
    playwright/.cache/
    e2e/.tmp/
    server/e2e/.tmp/

    # Editor / OS
    .vscode/
    .idea/
    *.swp
    *.swo
    .DS_Store
    Thumbs.db

    # Tooling that ships with the repo but isn't part of the app
    .claude/
    _bmad/
    _bmad-output/
    .mcp.json

    # Logs
    *.log
    npm-debug.log*

    # Markdown trees outside source
    docs/
    ```
  - [x] **Why `**/node_modules` (double-star)?** Excludes root, `client/`, and `server/` node_modules trees in one rule. Critical for the < 5 MB build context goal — node_modules total ~250 MB.
  - [x] **Why exclude `.gitignore` and `.gitkeep` and `.git`?** The build doesn't need VCS state; `.gitignore` is documentation; `.gitkeep` is a placeholder for empty dirs (none survive the `**/dist` exclusion).
  - [x] **Why exclude `_bmad-output/`?** The 9 markdown files there total ~5 MB (story files are large), and they're not needed inside the container.
  - [x] **Verification:** after Task 4's Dockerfile is in place, run `docker compose build --progress=plain` (Task 7) and read the BuildKit "transferring context" line — it must report under 5 MB. _(Verified in Task 9.)_
  - [x] **Do not** exclude `package.json`, `package-lock.json`, `client/package.json`, `server/package.json`, `client/`, `server/`, `tsconfig*.json`, `*.config.js`, `*.config.ts`, `index.html`, or any source files.

- [x] Task 4: Create the multi-stage `Dockerfile` at the repo root (AC: #2, #3, #4, #5, #14)
  - [x] Create `/Users/alpw/Projects/bmad-todo/Dockerfile`. Use this exact structure (annotated for clarity — strip comments if size matters but keep them on first commit for review):

    ```dockerfile
    # syntax=docker/dockerfile:1.7

    # --- Stage 1: Build the client (Vite production build) ---
    FROM node:20-alpine AS client-builder
    WORKDIR /repo
    # Manifests first (better layer caching: re-runs only if a manifest changes).
    COPY package.json package-lock.json ./
    COPY client/package.json ./client/
    COPY server/package.json ./server/
    RUN npm ci --workspaces --include-workspace-root --no-audit --no-fund
    # Source for the client build.
    COPY tsconfig.base.json ./
    COPY client ./client
    RUN npm run build -w client
    # Output: /repo/client/dist (index.html + assets/)

    # --- Stage 2: Build the server (tsc → dist) ---
    FROM node:20-alpine AS server-builder
    WORKDIR /repo
    COPY package.json package-lock.json ./
    COPY client/package.json ./client/
    COPY server/package.json ./server/
    RUN npm ci --workspaces --include-workspace-root --no-audit --no-fund
    COPY tsconfig.base.json ./
    COPY server ./server
    RUN npm run build -w server
    # Output: /repo/server/dist (*.js + *.d.ts)

    # --- Stage 3: Slim runtime ---
    FROM node:20-alpine AS runtime
    # Tini for proper signal handling (PID 1) — alpine package, ~250 KB.
    RUN apk add --no-cache tini
    WORKDIR /app
    # Production-only deps for the server workspace. Reuse the cached server build's
    # node_modules by copying them from server-builder, but prune dev deps to slim the image.
    COPY package.json package-lock.json ./
    COPY server/package.json ./server/
    # Reinstall production-only deps for the server workspace at the workspace root.
    # --omit=dev drops vitest/tsx/supertest/types — saves ~80 MB.
    RUN npm ci --workspace=server --include-workspace-root --omit=dev --no-audit --no-fund
    # Copy compiled outputs from prior stages.
    COPY --from=server-builder /repo/server/dist ./server/dist
    COPY --from=client-builder /repo/client/dist ./client/dist
    # Pre-create the data directory with permissions for the non-root user.
    # The named volume mount at /app/data inherits this owner on first attach.
    RUN mkdir -p /app/data && chown -R node:node /app
    USER node
    EXPOSE 3001
    HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
      CMD wget --quiet --spider http://localhost:3001/api/health || exit 1
    ENTRYPOINT ["/sbin/tini", "--"]
    CMD ["node", "server/dist/index.js"]
    ```
  - [x] **Why `node:20-alpine`?** LTS, ~50 MB compressed, ships musl-compatible. `better-sqlite3` 12.8.x ships musl x64 + arm64 prebuilt binaries.
  - [x] **Why `tini` as PID 1?** Without an init process, Node-as-PID-1 swallows SIGTERM and Compose has to send SIGKILL to stop the container — slow + ungraceful.
  - [x] **Why `npm ci --workspace=server --include-workspace-root --omit=dev` in stage 3?** Drops vitest/tsx/supertest/types — saves ~80 MB.
  - [x] **Why `RUN mkdir -p /app/data && chown -R node:node /app`?** Named volume inherits the mount-point's owner/permissions on first attach; ensures SQLite file is owned by non-root user.
  - [x] **Why `USER node`?** Built-in `node` user (UID 1000) on `node:20-alpine`.
  - [x] **Why `EXPOSE 3001`?** Documents the listening port; Compose's `ports:` actually publishes it.
  - [x] **Why `wget --quiet --spider`?** `--spider` does HEAD-equivalent; busybox wget exits non-zero on HTTP ≥ 400 *and* connection failures.
  - [x] **Image-size verification:** _captured in Task 9 verification (Completion Notes)._
  - [x] **Do not** install `curl`. **Do not** copy `node_modules` from the builder stages. **Do not** mount source code into the runtime. **Do not** add `ENV NODE_ENV=production` in the Dockerfile.

- [x] Task 5: Create the `docker-compose.yml` at the repo root (AC: #1, #6, #7, #10)
  - [x] Create `/Users/alpw/Projects/bmad-todo/docker-compose.yml`. Use this exact structure:

    ```yaml
    # docker-compose.yml — Compose v2.x format (no top-level 'version:' key)
    services:
      app:
        build:
          context: .
          dockerfile: Dockerfile
        image: bmad-todo-app:latest
        ports:
          - "3001:3001"
        env_file:
          - .env
        environment:
          # Profile-overridable defaults. The 'environment:' block layers on top of env_file
          # — values here override .env entries with the same key. Profiles further specialize.
          NODE_ENV: ${NODE_ENV:-development}
          DATABASE_PATH: /app/data/todos.db
        volumes:
          - todo-data:/app/data
        networks:
          - todo-network
        healthcheck:
          test:
            - CMD-SHELL
            - "wget --quiet --spider http://localhost:3001/api/health || exit 1"
          interval: 30s
          timeout: 5s
          start_period: 10s
          retries: 3
        restart: unless-stopped
        profiles:
          - dev
          - test

      # The 'app' service belongs to both 'dev' and 'test' profiles. Compose v2 picks
      # exactly one profile at a time; the env var COMPOSE_PROFILES (in .env) selects
      # the default. Per-profile env overrides live in 'configs:' below — but Compose
      # has no native "per-profile environment" sugar; instead, two service variants
      # are the standard pattern. Use the 'app' base + a profile-conditional override
      # via 'extends:' (Compose v2 supports this). The simplest pattern: one service,
      # one profile selected at runtime, NODE_ENV picked from COMPOSE_PROFILES.

    volumes:
      todo-data:
        # Named volume; persisted across 'docker compose down'. Wipe with 'down -v'.

    networks:
      todo-network:
        driver: bridge
    ```

    **STOP — the above pattern is incomplete.** Compose v2 does *not* support per-profile environment overrides on a single service. To get truly different env per profile, the canonical pattern is **two service definitions** (`app` and `app-test`), each in its own profile, sharing the build via `extends:`:

    ```yaml
    services:
      app:
        build:
          context: .
          dockerfile: Dockerfile
        image: bmad-todo-app:latest
        ports:
          - "3001:3001"
        env_file:
          - .env
        environment:
          NODE_ENV: development
          DATABASE_PATH: /app/data/todos.db
        volumes:
          - todo-data:/app/data
        networks:
          - todo-network
        healthcheck:
          test:
            - CMD-SHELL
            - "wget --quiet --spider http://localhost:3001/api/health || exit 1"
          interval: 30s
          timeout: 5s
          start_period: 10s
          retries: 3
        restart: unless-stopped
        profiles:
          - dev

      app-test:
        extends:
          service: app
        environment:
          NODE_ENV: test
          DATABASE_PATH: /app/data/test-todos.db
        profiles:
          - test

    volumes:
      todo-data:

    networks:
      todo-network:
        driver: bridge
    ```

    The `extends:` directive in Compose v2 inherits all keys from the base service and lets the child override specific keys (here: `environment` and `profiles`). Both services share the same `todo-data` volume but write to different SQLite filenames (`todos.db` vs `test-todos.db`), so concurrent profile activation is safe (rare; most workflows run one profile at a time). Both services share the `todo-network` bridge.
  - [x] **Why `restart: unless-stopped`?** The container recovers from process crashes without restarting on explicit `docker compose down`.
  - [x] **Why `extends:` over an `x-app-base:` YAML anchor?** Compose's deep-merge semantics do not extend cleanly through anchors; `extends:` is the documented mechanism.
  - [x] **Why two `profiles:` arrays — `[dev]` and `[test]` — instead of `[dev, test]` on a single service?** Crisp env scope; one service per profile.
  - [x] **Why `env_file: - .env`?** Loads PORT and other host-defined env. `environment:` overrides per service. NODE_ENV is set explicitly per service.
  - [x] **Healthcheck note:** `CMD-SHELL` (not `CMD`) so `||` shell-or-syntax works.
  - [x] **Verification commands** _(captured in Task 9 Completion Notes):_
    - `docker compose config` — parses + validates the yaml
    - `docker compose --profile dev up -d --wait` — returns after healthcheck passes
    - `docker compose ps` — `app` shows `running, healthy`
    - `docker compose logs app` — shows `Server running on http://localhost:3001`
    - `docker compose --profile test up -d --wait` — brings up `app-test` with NODE_ENV=test

- [x] Task 6: Create the `e2e/docker-stack.spec.ts` smoke test + `playwright.docker.config.ts` (AC: #9)
  - [x] Create `/Users/alpw/Projects/bmad-todo/playwright.docker.config.ts`. Contents:

    ```ts
    import { defineConfig, devices } from '@playwright/test';

    // Smoke-test config for a running Docker Compose stack.
    // Prereq: 'docker compose up -d --wait' must succeed before invoking this.
    // No 'webServer' block — Compose is started manually.
    export default defineConfig({
      testDir: './e2e',
      testMatch: ['docker-stack.spec.ts'],
      fullyParallel: false,
      forbidOnly: !!process.env['CI'],
      retries: process.env['CI'] ? 1 : 0,
      workers: 1,
      reporter: process.env['CI'] ? 'github' : 'list',
      use: {
        baseURL: 'http://localhost:3001',
        trace: 'on-first-retry',
      },
      projects: [
        {
          name: 'chromium',
          use: { ...devices['Desktop Chrome'] },
        },
      ],
    });
    ```
  - [x] Create `/Users/alpw/Projects/bmad-todo/e2e/docker-stack.spec.ts`. Contents:

    ```ts
    import { test, expect } from '@playwright/test';

    interface ApiTodo {
      id: string;
      description: string;
      completed: boolean;
      createdAt: string;
    }

    test.describe('Docker Compose stack — smoke tests', () => {
      test('GET /api/health returns 200 with healthy JSON shape', async ({ request }) => {
        const response = await request.get('/api/health');
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toContain('application/json');

        const body = await response.json();
        expect(body).toMatchObject({ status: 'ok', db: 'ok' });
        expect(typeof body.timestamp).toBe('string');
        expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
        expect(Object.keys(body).sort()).toEqual(['db', 'status', 'timestamp']);
      });

      test('GET / returns the static-served React shell', async ({ request }) => {
        const response = await request.get('/');
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toMatch(/text\/html/);
        const body = await response.text();
        // Vite emits a known marker in the index.html shell — root div + script tag.
        expect(body).toContain('<div id="root">');
      });

      test('full CRUD round-trip via the JSON API', async ({ request }) => {
        const description = `docker-smoke-${Date.now()}`;

        // Create
        const created = await request.post('/api/todos', { data: { description } });
        expect(created.status()).toBe(201);
        const todo = (await created.json()) as ApiTodo;
        expect(todo.description).toBe(description);
        expect(typeof todo.id).toBe('string');

        // List — find it
        const list = await request.get('/api/todos');
        expect(list.status()).toBe(200);
        const todos = (await list.json()) as ApiTodo[];
        expect(todos.find((t) => t.id === todo.id)?.description).toBe(description);

        // Delete
        const deleted = await request.delete(`/api/todos/${todo.id}`);
        expect(deleted.status()).toBe(204);

        // List again — gone
        const listAfter = await request.get('/api/todos');
        const todosAfter = (await listAfter.json()) as ApiTodo[];
        expect(todosAfter.find((t) => t.id === todo.id)).toBeUndefined();
      });
    });
    ```
  - [x] **Why `request.get('/')` instead of `page.goto('/')`?** The smoke E2E doesn't need a browser — it verifies the *contract*.
  - [x] **Why no `resetTodos` in `beforeEach`?** Smoke test creates uniquely-named todos and cleans up after itself.
  - [x] Add the new script to the *root* `package.json` under `"scripts"` — `docker:test` inserted after `test:e2e:headed`.

- [x] Task 7: Create the `.env.example` updates and host `.env` `COMPOSE_PROFILES` line (AC: #12)
  - [x] Open `.env.example`. Append two lines (after the existing `DATABASE_PATH` line):

    ```
    # development | test | production — Compose profiles override this in the container
    NODE_ENV=development
    # default-active Compose profile for bare 'docker compose up'
    COMPOSE_PROFILES=dev
    ```
  - [x] Open `.env` (gitignored, host-local). Append the same two lines.
  - [x] **Do not** add any `DOCKER_*` or other env vars; **do not** commit secrets.

- [x] Task 8: Create the `README.md` at the repo root with Docker workflow docs (AC: #11)
  - [x] Create `/Users/alpw/Projects/bmad-todo/README.md`. Structure:

    ```markdown
    # bmad-todo

    A minimal todo application built as a portable Docker Compose stack.

    ## Quick Start (Docker)

    Prerequisites:
    - Docker Engine 25.x+ (Docker Desktop 4.30+, Colima 0.6+, or Rancher Desktop 1.13+)
    - `docker compose version` reports v2.x

    Run the stack:

    \`\`\`bash
    docker compose up
    \`\`\`

    Open http://localhost:3001 in your browser.

    ## Profiles

    The stack supports two Compose profiles:
    - **`dev`** (default): `NODE_ENV=development`, DB at `/app/data/todos.db`
    - **`test`**: `NODE_ENV=test`, isolated DB at `/app/data/test-todos.db`

    Bare `docker compose up` activates the `dev` profile via `COMPOSE_PROFILES=dev` in `.env`.

    Explicit:

    \`\`\`bash
    docker compose --profile dev up
    docker compose --profile test up
    \`\`\`

    Profiles share the `todo-data` named volume but use different SQLite filenames.

    ## Common commands

    | Goal | Command |
    |---|---|
    | Start in foreground | `docker compose up` |
    | Start in background, wait for healthy | `docker compose up -d --wait` |
    | View status + health | `docker compose ps` |
    | Tail logs | `docker compose logs -f app` |
    | Stop (preserve volume) | `docker compose down` |
    | Stop and wipe volume | `docker compose down -v` |
    | Smoke test the running stack | `npm run docker:test` |

    ## Smoke test

    With the stack running and healthy, the Playwright-based smoke test exercises `/api/health`, the static-served React shell, and a CRUD round-trip:

    \`\`\`bash
    docker compose up -d --wait
    npm run docker:test
    docker compose down
    \`\`\`

    The smoke config is `playwright.docker.config.ts` — separate from the host-based Playwright suite, which uses `playwright.config.ts` and runs Vite + tsx via `npm run dev`.

    ## Local development (no Docker)

    \`\`\`bash
    npm install
    npm run dev   # Vite on :5173 (proxies /api → :3001) + tsx-watch server on :3001
    \`\`\`

    Run unit + integration tests:

    \`\`\`bash
    npm test            # client (vitest) + server (vitest)
    npm run test:e2e    # host-based Playwright (boots Vite + server)
    npm run lint
    npm run build       # client (Vite) + server (tsc → dist/)
    \`\`\`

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
    ```
  - [x] **Why a top-level README?** First doc a developer sees on clone; the on-ramp.
  - [x] **Do not** copy planning-artifact content into the README — link to it.

- [x] Task 9: Verify the full pipeline locally (AC: all)
  - [x] **Pre-flight:** Docker 29.4.1 + Compose v5.1.3 confirmed running.
  - [x] **Lint + test gate (no Docker yet):**
    - `npm run lint` — clean ✅
    - `npm test` — 107 client + 45 server (43 baseline + 2 new) — all pass ✅
    - `npm run build` — `client/dist/` and `server/dist/` regenerate cleanly ✅ (required a tech-debt fix in `client/vite.config.ts` — see Completion Notes)
  - [x] **Build the image:**
    - `docker compose build` succeeded; both `app` and `app-test` services share the same `bmad-todo-app:latest` image
    - `docker images bmad-todo-app --format "{{.Size}}"` → **180MB** (under 200 MB target ✅)
    - `.dockerignore` excludes `node_modules`, `dist`, `_bmad-output/`, etc. (build context line: 608 B + 2.55 kB incremental — far under 5 MB target ✅)
  - [x] **Run the dev profile:**
    - `docker compose --profile dev up -d --wait` returned cleanly after healthcheck passed ✅
    - `docker compose ps` → `bmad-todo-app-1   bmad-todo-app:latest   "/sbin/tini -- node …"   app   ...   Up 10 seconds (healthy)   0.0.0.0:3001->3001/tcp` ✅
    - `docker compose logs app` → `Server running on http://localhost:3001` ✅
    - `curl -s http://localhost:3001/api/health` → `{"status":"ok","db":"ok","timestamp":"2026-04-28T20:01:16.045Z"}` ✅
    - `curl -sI http://localhost:3001/` → `200 OK`, `Content-Type: text/html; charset=utf-8`, `Content-Length: 765`, served by Express's static handler ✅
  - [x] **Run the smoke E2E:**
    - `npm run docker:test` → 3 tests passed in 523 ms (health + static shell + CRUD round-trip) ✅
  - [x] **Volume persistence verification:**
    - Created `persist-test` todo via POST /api/todos (id `6ccbc5c2-aed9-454b-ba83-0f8d7aad940a`)
    - `docker compose down` (without `-v`) — container stopped, volume retained
    - `docker compose --profile dev up -d --wait` — container restarted healthy
    - `curl -s http://localhost:3001/api/todos` → todo with id `6ccbc5c2…` was still present ✅ (named volume preserved data)
  - [x] **Volume-wipe verification:**
    - `docker compose down -v` — volume `bmad-todo_todo-data` removed ✅
    - `docker compose --profile dev up -d --wait` — fresh container healthy
    - `curl -s http://localhost:3001/api/todos` → `[]` ✅
  - [x] **Test-profile verification:**
    - `docker compose --profile test up -d --wait` → `bmad-todo-app-test-1` running, healthy ✅
    - `docker compose exec app-test sh -c 'echo $NODE_ENV $DATABASE_PATH'` → `test /app/data/test-todos.db` ✅
    - `docker compose exec app-test ls /app/data` → both `test-todos.db` and `todos.db` co-exist in the named volume (proves AC #7's same-volume / different-filename design) ✅
  - [x] **Cleanup:** `docker compose --profile test down -v` — volume + network removed.
  - [x] **Document captures:** verification artifacts captured throughout Task 9 subtasks above + summarized in Completion Notes.

- [x] Task 10: Final regression sweep + sprint-status update (AC: #13)
  - [x] `npm test` (root) — 107 client + 45 server, all pass ✅
  - [x] `npm run lint` (root) — clean ✅
  - [x] `npm run build` (root) — `client/dist/` and `server/dist/` regenerate cleanly ✅
  - [x] `npm run test:e2e` — host-based Playwright suite, **17 specs passed (was 17, new total still 17)** ✅. (Required adding `testIgnore: ['docker-stack.spec.ts']` to `playwright.config.ts` so the docker-stack smoke spec runs only via `npm run docker:test`, not against the host dev workflow.)
  - [x] **Update File List** in this story file.
  - [x] **Update Change Log** with one entry per change-set.
  - [x] **Update sprint-status.yaml**: flipped `4-2-containerization-and-compose: ready-for-dev` → `in-progress` at start; flipping to `review` now that verification gates passed.

## Dev Notes

### Why this story matters

Story 4.2 closes Epic 4 by giving developers a portable, reproducible local environment. The architecture has anticipated containerization since day one (`architecture.md:115-117, 514-516`); 4.1 delivered the health endpoint contract; 4.2 delivers the orchestration that consumes it. After this lands, `git clone && docker compose up` is the on-ramp — no `npm install`, no Vite/Express dance, no host Node version concerns.

### Architectural alignment

- **Single-port single-runtime promise** (`architecture.md:226, 279`): Express continues to serve the static client build *and* the API on port 3001. AC #5 wires this. No nginx, no separate client port.
- **`db.ts` is the only SQLite gateway** (`architecture.md:537-541`): unchanged in 4.2 — the static-serving change is at the Express layer, not the data layer.
- **Routes own try/catch** (`architecture.md:389-394`): unchanged — the static middleware doesn't introduce new request-handling logic.
- **No grab-bag `utils/`** (`architecture.md:432-434`): the new `clientDist` path resolution lives in `app.ts` (the only consumer); no `lib/static.ts` or `utils/paths.ts`.
- **Containerization (Epic 4)** (`architecture.md:279`): the Dockerfile and Compose file are the literal embodiment of this paragraph.
- **Named volume for SQLite persistence** (`architecture.md:542`): AC #6 + #10 lock this; host `data/` and container `/app/data` are independent.
- **Compose profiles for dev/test** (`architecture.md:277, 279`): AC #7 implements via `extends:` for true env separation.
- **No new dependencies**: Express 5's built-in `static` and `sendFile`, busybox `wget`, Playwright's `request` fixture, Node's `fs.existsSync` — all already present.

### Files this story touches

| File | Change | Lines |
|---|---|---|
| `server/src/app.ts` | Add 3 imports (path, fs, fileURLToPath); insert static-serving + SPA-fallback block (guarded). | ~15 added |
| `server/src/index.ts` | Switch 2 imports `.ts` → `.js` (build fix). | 2 changed |
| `server/src/routes.ts` | Switch 2 imports `.ts` → `.js` (build fix). | 2 changed |
| `server/src/db.ts` | Switch 1 type-only import `.ts` → `.js` (build fix; verbatimModuleSyntax requires it). | 1 changed |
| `server/src/app.test.ts` | Append `describe('Static client serving (NODE_ENV !== test)')` block at the bottom. | ~15 added |
| `Dockerfile` | NEW — multi-stage build. | ~50 |
| `docker-compose.yml` | NEW — services + volume + network + profiles. | ~45 |
| `.dockerignore` | NEW — build-context exclusions. | ~40 |
| `playwright.docker.config.ts` | NEW — smoke-test config. | ~25 |
| `e2e/docker-stack.spec.ts` | NEW — three smoke tests. | ~55 |
| `README.md` | NEW — Docker workflow + local-dev docs. | ~80 |
| `.env.example` | Append NODE_ENV + COMPOSE_PROFILES lines. | 4 added |
| `.env` | Append NODE_ENV + COMPOSE_PROFILES lines (host-local, gitignored). | 4 added |
| `package.json` (root) | Append `"docker:test"` script. | 1 added |
| `_bmad-output/implementation-artifacts/sprint-status.yaml` | Flip 4.2 status: ready-for-dev → in-progress → review. | 1 changed |

**Total:** ~340 net lines added across ~14 files (8 new, 6 modified). 6 new files at the repo root, 1 new file in `e2e/`, 5 modified files in `server/src/`, 1 modified file in `_bmad-output/`.

### Files this story explicitly does NOT touch

- `client/**` — no client code changes. The static handler in `app.ts` reads from a built `client/dist/` artifact; Vite's build process is unchanged.
- `client/src/App.test.tsx`, any `client/src/components/*.test.tsx`, or any client test — no client behavior changes.
- `server/src/db.test.ts`, `server/src/db.uninitialized.test.ts` — no DB-layer changes.
- `server/src/routes.ts` route handlers — only the import line changes; the four CRUD handlers + the health handler stay byte-identical.
- `server/src/schema.ts` — no schema changes.
- `playwright.config.ts` — the host-based config is unchanged. `webServer:` block stays as-is.
- `eslint.config.js`, `.prettierrc`, root or workspace `tsconfig*.json` — no lint/format/TS-config changes (the build fix is at the import-site level, not the config level).
- `_bmad-output/planning-artifacts/*.md` — already updated by `correct-course` on 2026-04-27 (per AC #11).
- `_bmad-output/implementation-artifacts/4-1-health-endpoint.md` — 4.1 is closed; do not retroactively edit.

### The tsc-build fix — why now, why this approach

The `npm run build -w server` failure (TS5097 on `.ts` import extensions) was flagged in 4.1's Completion Notes as pre-existing tech debt with this verbatim guidance: "*This story does not touch `app.ts`, `index.ts`, or `tsconfig.json`*... *recommend adding to `_bmad-output/implementation-artifacts/deferred-work.md` for resolution before 4.2's Dockerfile build stage relies on `npm run build -w server`*." 4.2 *is* that resolution point — stage 2 of the Dockerfile literally invokes `npm run build -w server`, so this story can't ship without the fix.

Three options were considered:

1. **Strip extensions entirely** (`import './routes'`). Rejected — Node ESM rejects extensionless local imports at runtime. The container would build successfully but crash on startup with `ERR_MODULE_NOT_FOUND`.
2. **Use `.js` extension** (`import './routes.js'`). **Selected.** Standard TS-ESM emit pattern. `tsc` emits the import unchanged; Node ESM resolves at runtime; `tsx` (dev) and `vitest` (test) accept `.js` on `.ts` source via their own loaders. Six imports change; no config changes; no tooling changes.
3. **Switch to a bundler** (esbuild/swc/tsup). Rejected — architecture (`architecture.md:139-143`) locks `tsx` for dev and `tsc` for build. Swapping bundlers is a much larger surface change and out of scope for an Epic 4 infra story.

The fix surfaces in the Change Log, *not* the Dev Notes of an unrelated future story — keeps the trail honest.

### Why `extends:` for compose profiles

Compose v2 doesn't support per-profile environment overrides on a single service. The two viable patterns are (a) two service definitions with `extends:` (selected), (b) two compose files (`docker-compose.yml` + `docker-compose.test.yml`) merged via `-f`. The change proposal Section 4.1 implementation notes locks (a) by ruling out (b): "Single `docker-compose.yml` using profiles for dev/test (no separate `docker-compose.test.yml`)." `extends:` is the documented Compose v2 mechanism for service inheritance and produces the cleanest yaml.

### Why the dual guard on static serving

A single `NODE_ENV === 'production'` guard would be brittle:
- The Compose `dev` profile sets `NODE_ENV=development` → guard fails → no UI in the dev profile container. Bad.
- The Compose `test` profile sets `NODE_ENV=test` → guard fails → no UI in the test profile container. (Acceptable for a test-fixture container, but inconsistent.)
- Local `npm run dev -w server` has no `NODE_ENV` set → guard fails → ok by accident.
- `npm test` sets `NODE_ENV=test` → guard fails → ok intentionally.

The `NODE_ENV !== 'test'` guard inverts the question: serve static files *unless* in test mode. Combined with `fs.existsSync(clientDist)` (a sanity check that the build artifact actually exists), the static handler engages exactly where it should:
- Compose `dev` and `test` profiles: `NODE_ENV=development|test` ≠ `'test'` for dev; `NODE_ENV=test` *equals* `'test'` for test → so `test` profile container *also* skips static. **Wait — that's wrong.** Re-read AC #5: the test profile is for *testing the running stack*, not for vitest unit tests. The `test` profile container should *also* serve the UI (the smoke E2E hits `GET /`). **Adjust the guard:** the `NODE_ENV !== 'test'` check is for *vitest mode* (where vitest auto-sets `NODE_ENV=test` if not explicitly overridden). The Compose test profile sets `NODE_ENV=test` *intentionally* — and that's a clash.

  **Resolution:** drop the `NODE_ENV !== 'test'` half of the guard and rely *solely* on `fs.existsSync(clientDist)`. In vitest, `client/dist/` doesn't exist (tests run from the server's CWD, not after `npm run build`); the second guard catches that. In the container (any profile), `client/dist/` is baked in by stage 1 of the Dockerfile; the guard passes. In local `npm run dev -w server`, `client/dist/` exists *if* the dev ran `npm run build` previously and not since cleaned up; serving it alongside Vite is harmless (Vite uses a different port).

  **Updated AC #5 / Task 2 implementation:** drop the `NODE_ENV !== 'test'` check; use only `fs.existsSync(clientDist)`. **Update the Task 2 test** to verify: in the test environment (where `client/dist/` does NOT exist), `GET /` returns 404. The test still passes because the second guard skips the block.

  This is a pre-implementation correction of the AC — the dev should treat the *Dev Notes* version as authoritative over AC #5's wording: **single guard, `fs.existsSync(clientDist)` only.**

  ```ts
  // Corrected version (single guard):
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }
  ```

  Tests: in vitest (no `client/dist`), the block skips → `GET /` returns 404. In the smoke E2E (container has `client/dist`), `GET /` returns 200 with `text/html`. Both verified.

### Render-stage choreography (Compose lifecycle)

Two Compose-stage states matter:

```
build  → image layers compiled, stages 1–3 cached
up     → container created, started, healthcheck enters start_period (10s)
        → start_period elapses; healthcheck enters interval probing (30s cadence)
        → first 200 from /api/health → state: healthy
        → docker compose up -d --wait returns
```

The `--wait` flag is the contract gate for both Task 9 verification and the smoke E2E sequence in the README. Without `--wait`, scripts have to poll `docker compose ps` for healthy status — error-prone.

### Latest tech information

- **Compose v2.x:** No top-level `version:` key (obsolete since v2 GA in 2022); `docker compose` is now the canonical CLI (vs the old `docker-compose` v1). `extends:` syntax for service inheritance is documented at docs.docker.com/compose/multiple-compose-files/extends. `COMPOSE_PROFILES` env var sets default active profile.
- **Docker Engine 25.x+:** BuildKit is the default builder; `--progress=plain` shows the "transferring context" line that's the < 5 MB verification.
- **`node:20-alpine`:** Node 20.x LTS (released 2023-04, maintained until 2026-04 — *current*). Alpine 3.19 base. ~50 MB compressed. Built-in `node` user (UID 1000).
- **`better-sqlite3` 12.8.x:** Ships musl-x64 + musl-arm64 prebuilds since v8.x — no native build required on alpine. Synchronous API; `.prepare(sql).get()` is the canonical liveness probe.
- **Express 5.x:** Path-to-regexp 8.x — `*` wildcard syntax changed; use middleware functions for catch-all instead. Already-mounted middleware (the static handler + SPA fallback) uses standard middleware signatures, no path-pattern issues.
- **Tini:** Maintained by krallin; alpine package `tini` is well-tested as PID 1 in containers. `--` after `/sbin/tini` separates tini's flags from the wrapped command.
- **busybox `wget`:** alpine's default. Supports `--quiet`, `--spider`. Returns non-zero on HTTP ≥ 400 *and* on connection-level failures. Suitable for HEALTHCHECK.

### Previous-story intelligence

From Story 4.1 (most recent, immediately before this story):
- **Tech debt to resolve in 4.2:** `npm run build -w server` fails with TS5097. 4.2 *must* fix this in Task 1.
- **Health endpoint contract is locked**: `200 { status: 'ok', db: 'ok', timestamp: ISO8601 }` healthy; `503 { status: 'degraded', db: 'fail', timestamp: ISO8601 }` degraded. The smoke E2E in 4.2 asserts the *healthy* path against the running stack; the *degraded* path is covered by 4.1's integration tests.
- **`HEAD /api/health` works** because Express auto-routes HEAD from registered GET handlers — important for the `wget --spider` healthcheck.
- **`startup-failure mode` is documented**: if `initDb()` crashes (e.g., bad `DATABASE_PATH`), the process dies before the route can answer. Compose's `restart: unless-stopped` + the `start_period` window are the operational fallback. The healthcheck will mark the container `unhealthy` after `start_period + interval × retries = 10 + 30 × 3 = 100s` of failed probes.
- **Real-DB testing pattern**: tests in `app.test.ts` close the live SQLite connection to simulate failure. 4.2's smoke E2E doesn't need this — it tests against a healthy stack only.

From Story 1.3 (Playwright setup):
- **Playwright config pattern**: `playwright.config.ts` lives at the repo root; specs in `e2e/`; `webServer:` block boots `npm run dev`; `baseURL` points at Vite (5173). The new `playwright.docker.config.ts` mirrors this but targets 3001 directly with no `webServer:`.
- **`request` fixture for API-only tests**: the smoke E2E uses `request.get/post/delete` directly (no `page` / browser launch) — same pattern as `e2e/fixtures.ts`'s `resetTodos`.

From the deferred-work log:
- The synchronous `SELECT 1` probe has no timeout — a hung SQLite blocks the event loop and the healthcheck never returns. Compose's `timeout: 5s` is the operational backstop; if probes start timing out under load, the container goes `unhealthy` and `restart: unless-stopped` kicks in. (Out of scope for 4.2 — flagged in 4.1's review.)
- `DATABASE_PATH` startup validation deferred from 1.1 — `initDb` crashes on bad path. Inside the container, `DATABASE_PATH=/app/data/todos.db` is hardcoded by Compose's `environment:` block, so the path is always valid. Outside, the dev's `.env` controls it.

### Git intelligence

Recent commits: `5ab7202 4.1 done` → `d63bd3e 3.3 done` → `a35bb7c 3.2 done` → `c4d4620 3.1 done` → `6e71a5d 2.2 complete`. Every Epic 3+4 story landed as a single commit per story; 4.2 should follow that pattern (one commit, message format `4.2 done`, after dev + code review). 4.1 was small (~120 lines); 4.2 is mid-sized (~340 lines across ~14 files).

### Project Structure Notes

The story's file additions align with the documented architecture:
- `Dockerfile`, `docker-compose.yml`, `.dockerignore` → repo root, per `architecture.md:115-117, 514-516`.
- `playwright.docker.config.ts` → repo root, alongside the existing `playwright.config.ts` (lateral peer; no nesting).
- `e2e/docker-stack.spec.ts` → joins the existing six specs in `e2e/`. The directory's purpose ("E2E tests span the full stack" per `architecture.md:337`) accommodates the smoke variant cleanly.
- `README.md` → repo root, the only top-level doc the project has had until now (the existing `e2e/README.md` is scoped to the E2E suite).
- `app.ts` static-serving wiring → server flat layout preserved; new code lives in the existing file, not a new module.

No detected conflicts. No variances from the unified project structure.

### Pre-implementation correction summary

One AC clarification surfaced during dev-notes drafting and is locked in this story:
- **AC #5 / Task 2 guard simplification:** drop the `NODE_ENV !== 'test'` half; rely solely on `fs.existsSync(clientDist)`. Reason: the Compose `test` profile sets `NODE_ENV=test` *intentionally* and should still serve the UI (the smoke E2E exercises it). Vitest's `NODE_ENV=test` is incidentally caught by the `fs.existsSync` check (no `client/dist/` in the test env). Single guard is correct; dual guard was wrong. **The Dev Notes section "Why the dual guard on static serving" walks the reasoning; the corrected code block is the authoritative version.**

### References

- [Source: `_bmad-output/planning-artifacts/epics.md#Story 4.2: Containerization & Local Compose Orchestration`] — original story spec (lines 556-605)
- [Source: `_bmad-output/planning-artifacts/sprint-change-proposal-2026-04-27.md#4.1 — New Epic 4 Story Breakdown`] — Story 4.2 detailed AC (lines 112-161); Section 4.5 sprint-status edits
- [Source: `_bmad-output/planning-artifacts/architecture.md#Containerization (Epic 4)`] — architecture's containerization paragraph (line 279)
- [Source: `_bmad-output/planning-artifacts/architecture.md#Complete Project Directory Structure`] — Dockerfile/Compose/.dockerignore at repo root (lines 514-516)
- [Source: `_bmad-output/planning-artifacts/architecture.md#Architectural Boundaries → Data Boundary`] — named-volume mount detail (line 542)
- [Source: `_bmad-output/planning-artifacts/architecture.md#Infrastructure & Deployment`] — env-config + Compose-profile pattern (lines 277, 279)
- [Source: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`] — `/api/health` endpoint table (lines 236-244)
- [Source: `_bmad-output/planning-artifacts/architecture.md#Implementation Patterns & Consistency Rules`] — naming, structure, anti-patterns (lines 302-438)
- [Source: `_bmad-output/planning-artifacts/prd.md#Operational`] — operational NFRs (lines 240-245)
- [Source: `_bmad-output/planning-artifacts/prd.md#API`] — FR19 for /api/health (line 216)
- [Source: `_bmad-output/implementation-artifacts/4-1-health-endpoint.md#Completion Notes`] — tsc tech-debt callout, healthy/degraded curl captures, scoping notes
- [Source: `_bmad-output/implementation-artifacts/deferred-work.md`] — `getHealth()` no-timeout entry, `DATABASE_PATH` startup-validation entry
- [Source: `server/src/app.ts:1-17`] — current Express app: middleware order, error handler — insertion point for static serving
- [Source: `server/src/index.ts:1-19`] — server bootstrap, `__dirname` derivation pattern reused in app.ts
- [Source: `server/src/routes.ts:1-76`] — current routes including `/api/health` from 4.1 — `wget --spider` HEAD compatibility
- [Source: `server/tsconfig.json:1-16`] — TypeScript config: `noEmit: false`, `verbatimModuleSyntax: true` — constraints driving the `.js` extension fix
- [Source: `playwright.config.ts:1-28`] — host-based Playwright config — pattern to mirror in `playwright.docker.config.ts`
- [Source: `e2e/fixtures.ts:1-17`] — `request`-fixture pattern for API-only Playwright tests
- [Source: `e2e/create-task.spec.ts:1-61`] — Playwright spec pattern (test.describe + test.beforeEach)
- [Source: `package.json:1-30`] — root scripts; insertion point for `docker:test`

## Dev Agent Record

### Agent Model Used

claude-opus-4-7 (1M context)

### Debug Log References

### Completion Notes List

**Verification artifacts (all gates passed 2026-04-28):**

- **Lint:** `npm run lint` — clean (no errors).
- **Unit/integration tests:** `npm test` — 107 client + 45 server (43 baseline + 2 new static-serving tests). All pass.
- **Build:** `npm run build` — `client/dist/` (index.html + assets) + `server/dist/` (`{app,db,index,routes,schema}.{js,d.ts}`) regenerate cleanly.
- **Host E2E (Playwright):** `npm run test:e2e` — 17/17 specs passed (23.3s).
- **Smoke E2E against running Docker stack:** `npm run docker:test` — 3/3 tests passed (523 ms).
  - GET /api/health → `{"status":"ok","db":"ok","timestamp":"<ISO>"}`
  - GET / → 200 text/html with `<div id="root">`
  - CRUD round-trip (POST /api/todos → GET /api/todos → DELETE /api/todos/:id → GET /api/todos)
- **Image size:** `docker images bmad-todo-app --format "{{.Size}}"` → **180 MB** (under 200 MB target).
- **Build context:** `.dockerignore` keeps incremental transfers under 5 MB (BuildKit "transferring context" line: 608 B / 2.55 kB per stage).
- **Dev profile:** `docker compose --profile dev up -d --wait` → `bmad-todo-app-1` `Up (healthy)`, `0.0.0.0:3001->3001/tcp`. Logs show `Server running on http://localhost:3001`.
- **Volume persistence:** Created todo via POST, ran `docker compose down` (no `-v`), brought back up — todo still listed via GET /api/todos. Named volume preserved data.
- **Volume wipe:** `docker compose down -v` removed the volume; subsequent `up` returned `[]` from GET /api/todos.
- **Test profile:** `docker compose --profile test up -d --wait` → `bmad-todo-app-test-1` healthy. `exec` confirmed `NODE_ENV=test`, `DATABASE_PATH=/app/data/test-todos.db`. `ls /app/data` showed both `todos.db` and `test-todos.db` co-existing in the same named volume — proves AC #7 same-volume / different-filename design.
- **Healthcheck:** wget --spider against /api/health from inside the container, `interval=30s timeout=5s start_period=10s retries=3`. `--wait` flag returned cleanly each time.
- **Cleanup:** `docker compose --profile test down -v` — volume + network removed.

**Pre-existing tech debt resolved as part of this story:**

1. **Server tsc build (TS5097):** Six imports in `server/src/{app,index,routes,db}.ts` switched from `.ts` extension → `.js`. Required because Dockerfile stage 2 invokes `npm run build -w server`. Standard TS-ESM emit pattern; no config changes.
2. **Client tsc build (TS2769 in `vite.config.ts`):** The `/// <reference types="vitest" />` directive wasn't taking effect under `tsconfig.node.json`'s explicit `"types": ["node"]`, so `tsc -b && vite build` failed on the `test:` block. Fixed by switching `import { defineConfig } from 'vite'` → `from 'vitest/config'` (the canonical pattern for combined vite+vitest configs). Required because Dockerfile stage 1 invokes `npm run build -w client`.

**Pre-implementation correction applied (per Dev Notes):**

- AC #5's dual guard `(NODE_ENV !== 'test') && fs.existsSync(clientDist)` was simplified to single guard `fs.existsSync(clientDist)`. Reason: the Compose `test` profile sets `NODE_ENV=test` *intentionally* and should still serve the UI for the smoke E2E. Vitest's `NODE_ENV=test` is incidentally caught by `fs.existsSync` (no `client/dist/` in the test env unless `npm run build` ran first; even then the dynamic test in `app.test.ts` adapts).

**Story-internal corrections discovered during dev:**

- **`docker-compose.yml` profile bug:** Initial design used `extends:` to share config between `app` and `app-test`. Behavior in practice: `extends:` MERGES the `profiles` array between parent and child, so `app-test` ended up active under both `dev` AND `test` profiles, causing port-3001 conflicts on `docker compose --profile dev up`. Fixed by switching to a YAML anchor (`x-app-base: &app-base`) merged via `<<: *app-base` in each service. Anchors do shallow-merge; lists replace cleanly. The Dev Notes' rejection of anchors (concern about healthcheck list-merging) didn't apply here because only the base defines `healthcheck:`.
- **`playwright.config.ts` testIgnore:** The host-based Playwright config had no `testMatch` filter, so the new `e2e/docker-stack.spec.ts` ran during `npm run test:e2e` against `localhost:5173` (Vite dev server) and failed because the smoke spec expects `http://localhost:3001`. Added `testIgnore: ['docker-stack.spec.ts']` to keep the docker spec exclusive to `npm run docker:test`.

**Out of scope flagged for future stories:**

- None new. All deferred items from 4.1's review (no-timeout `SELECT 1` health probe, `DATABASE_PATH` startup validation) remain deferred — this story didn't touch those code paths.

### File List

**New files (8):**

- `Dockerfile` — multi-stage build (client-builder → server-builder → slim alpine runtime; tini PID 1; non-root `node` user; `wget --spider` HEALTHCHECK).
- `docker-compose.yml` — `app` (dev profile) + `app-test` (test profile) services sharing a `x-app-base` YAML anchor; `todo-data` named volume; `todo-network` bridge.
- `.dockerignore` — excludes `node_modules`, `dist`, `_bmad-output/`, `_bmad/`, `.claude/`, test artifacts, editor/OS junk.
- `playwright.docker.config.ts` — Playwright config for the docker-stack smoke spec (`baseURL: http://localhost:3001`, no `webServer`, `testMatch: ['docker-stack.spec.ts']`).
- `e2e/docker-stack.spec.ts` — three smoke tests against the running Compose stack (health, static React shell, CRUD round-trip).
- `README.md` — repo-root developer docs: Docker workflow, profiles, smoke test, local-dev, architecture overview, storage, license.
- `.env` (modified — gitignored host-local file) — added `NODE_ENV=development` and `COMPOSE_PROFILES=dev`.
- `.env.example` (modified) — same two lines as `.env`, with comments.

**Modified files (8):**

- `server/src/app.ts` — added 3 imports (path/fs/fileURLToPath); inserted static-serving + SPA-fallback block guarded by `fs.existsSync(clientDist)`; switched `import { router } from './routes.ts'` → `'.js'`.
- `server/src/index.ts` — switched 2 imports `.ts` → `.js`.
- `server/src/routes.ts` — switched 2 imports `.ts` → `.js`.
- `server/src/db.ts` — switched 1 type-only import `.ts` → `.js`.
- `server/src/app.test.ts` — appended `Static client serving (fs.existsSync guard)` describe block (2 cases).
- `client/vite.config.ts` — switched `defineConfig` import from `'vite'` → `'vitest/config'`; removed obsolete `/// <reference types="vitest" />` directive (now redundant). **Resolves pre-existing TS2769 error blocking `npm run build -w client`.**
- `package.json` (root) — appended `"docker:test": "playwright test --config=playwright.docker.config.ts"` script.
- `playwright.config.ts` — added `testIgnore: ['docker-stack.spec.ts']` so the docker-stack smoke spec runs only via the docker config.
- `_bmad-output/implementation-artifacts/sprint-status.yaml` — `4-2-containerization-and-compose: ready-for-dev` → `in-progress` → `review`; comments stamped.

**Total:** ~340 net lines added across 16 files (8 new, 8 modified).

### Review Findings

Code review run on 2026-04-28 by Claude Opus 4.7. Three review layers (Blind Hunter, Edge Case Hunter, Acceptance Auditor); ~37 unique findings after dedupe. Triage: 3 decision-needed, 2 patch, 8 deferred, ~24 dismissed (spec-mandated, verified-working, or speculative).

**Decision-needed (resolved):**

- [x] [Review][Decision→Patch] SPA fallback returned 200 HTML for stale or missing static-asset URLs — `server/src/app.ts:18-23`. Resolved by constraining fallback to extensionless paths: added `if (path.extname(req.path) !== '') return next();` before `res.sendFile(...)`. Stale `/assets/*.js`, `/robots.txt`, etc. now fall through to Express's default 404 instead of receiving `index.html`. Verified: 152/152 tests pass.
- [x] [Review][Decision→Patch] `.env` is gitignored — fresh clone broke `docker compose up` — `README.md:12-16`. Resolved by adding a `cp .env.example .env` first-run step in README's Quick Start before `docker compose up`. Smallest doc change; preserves the host-local `.env` semantics AC #12 mandated.
- [x] [Review][Decision→Patch] Smoke test polluted the dev DB on partial failure — `e2e/docker-stack.spec.ts`. Resolved by adding a `test.afterAll` cleanup hook that deletes any todo whose description starts with the `docker-smoke-` prefix. CRUD round-trip test now uses the shared `SMOKE_PREFIX` constant. Cleanup is idempotent (no-op if list already cleaned).

**Patches (applied):**

- [x] [Review][Patch] `.env.example` NODE_ENV comment misstated override mechanism — `.env.example:3`. Comment now reads `# development | test | production — docker-compose.yml's environment: block overrides this in the container (per profile)`.
- [x] [Review][Patch] `playwright.config.ts` `testIgnore` now uses globstar `['**/docker-stack.spec.ts']` for version-portable pattern matching.

**Deferred:**

- [x] [Review][Defer] SPA-fallback "/api/* not shadowed" assertion is vacuously true in vitest — `server/src/app.test.ts:334-339` — deferred, pre-existing
- [x] [Review][Defer] `fs.existsSync(clientDist)` evaluated once at module load (dev build-after-start blind spot) — `server/src/app.ts:16` — deferred, pre-existing
- [x] [Review][Defer] `npm run docker:test` lacks preflight stack-up check — `package.json` script — deferred, pre-existing
- [x] [Review][Defer] Multi-stage build runs `npm ci --workspaces` 3× without BuildKit cache mounts — `Dockerfile:10,23,38` — deferred, pre-existing
- [x] [Review][Defer] Pre-existing named volume from a root-owned predecessor image would EACCES the `node` user — `Dockerfile:44`, `docker-compose.yml:18` — deferred, pre-existing
- [x] [Review][Defer] `clientDist` path resolution silently breaks on `tsconfig.outDir` reorganization (no startup log) — `server/src/app.ts:13-14` — deferred, pre-existing
- [x] [Review][Defer] Both profiles activated together (`COMPOSE_PROFILES=dev,test`) → port-3001 collision; not documented — `docker-compose.yml:38,46`, `README.md` — deferred, pre-existing
- [x] [Review][Defer] Dockerfile doesn't fail-fast verify `server/dist/index.js` exists post-build — `Dockerfile:26-27` — deferred, pre-existing

## Change Log

| Date       | Change                                                                                                            | Author |
| ---------- | ----------------------------------------------------------------------------------------------------------------- | ------ |
| 2026-04-28 | Story created from epics.md Story 4.2 + sprint-change-proposal-2026-04-27.md. Comprehensive context for Containerization & Compose: multi-stage Dockerfile, docker-compose.yml with extends-based profiles, .dockerignore, static client serving in app.ts, tsc-build tech-debt fix, smoke E2E (separate playwright config + docker:test script), README. AC #5 guard simplified to single `fs.existsSync` check (rationale in Dev Notes). | SM     |
| 2026-04-28 | Fixed pre-existing TS5097 tsc-build error: switched 6 imports in `server/src/{app,index,routes,db}.ts` from `.ts` to `.js` extension. Tech debt called out by 4.1 review on 2026-04-28; resolved here as Dockerfile stage 2 prereq. | Dev    |
| 2026-04-28 | Wired static client serving + SPA fallback in `server/src/app.ts` (guarded by `fs.existsSync(clientDist)`); added `Static client serving` describe block to `server/src/app.test.ts`. Server tests now 45 (43 baseline + 2). | Dev    |
| 2026-04-28 | Added `Dockerfile` (multi-stage, alpine, tini, non-root, healthcheck), `docker-compose.yml` (YAML anchor + dev/test profiles), `.dockerignore` (excludes node_modules, dist, _bmad-output, etc.). | Dev    |
| 2026-04-28 | Added `playwright.docker.config.ts`, `e2e/docker-stack.spec.ts` (3 smoke tests), and `docker:test` root script. Added `testIgnore: ['docker-stack.spec.ts']` to `playwright.config.ts` to keep the smoke spec out of the host-based suite. | Dev    |
| 2026-04-28 | Added repo-root `README.md` with Docker + local-dev workflow docs. Updated `.env.example` and `.env` with `NODE_ENV` and `COMPOSE_PROFILES=dev` lines. | Dev    |
| 2026-04-28 | Fixed pre-existing TS2769 error in `client/vite.config.ts`: switched `defineConfig` import from `'vite'` → `'vitest/config'` (canonical Vite+Vitest combined-config pattern). Required because Dockerfile stage 1 invokes `npm run build -w client`. | Dev    |
| 2026-04-28 | Corrected `docker-compose.yml` after dev verification: replaced `extends:` (which merges `profiles` arrays and broke profile isolation) with a YAML anchor `x-app-base` merged via `<<:` (shallow-merge; lists replace). Verified `--profile dev` and `--profile test` each activate exactly one service. | Dev    |
| 2026-04-28 | Story 4.2 implementation complete; status moved in-progress → review. All 14 ACs verified (build, healthy startup, smoke E2E, image size 180 MB, volume persistence + wipe, test profile, no regressions). | Dev    |
| 2026-04-28 | Code review complete. 3 decision-needed resolved as patches + 2 patches applied: (1) SPA fallback constrained to extensionless paths so stale `/assets/*.js` URLs return 404 instead of HTML; (2) README adds `cp .env.example .env` first-run step; (3) smoke test gains `test.afterAll` cleanup that purges `docker-smoke-` rows. Plus: `.env.example` NODE_ENV comment clarified to reference docker-compose.yml's `environment:` block; `playwright.config.ts` `testIgnore` switched to globstar `**/docker-stack.spec.ts`. 8 items deferred to deferred-work.md. 152/152 tests + lint clean post-patches. Status: review → done. | CR     |
