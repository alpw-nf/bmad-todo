# Story 4.1: Backend Health Endpoint

Status: done

<!-- Note: Validation is optional. Run validate-create-story for a quality check before dev-story. -->

## Story

As a Docker container orchestrator,
I want a lightweight HTTP endpoint that reports application and database liveness,
so that Compose can gate readiness, restart unhealthy containers, and surface failures via `docker compose ps`.

## Acceptance Criteria

1. **Given** the server is running with a healthy database connection **When** any client issues `GET /api/health` **Then** the server returns `200` with JSON `{ "status": "ok", "db": "ok", "timestamp": "<ISO 8601>" }` **And** the response is produced without touching the `todos` table contents (use `SELECT 1` against the open SQLite connection — do not run `SELECT * FROM todos` or `SELECT COUNT(*) FROM todos`).

2. **Given** the database connection is broken or the liveness probe throws (e.g. `getDb()` throws because the DB was never initialized; `prepare('SELECT 1').get()` throws because the connection was closed; the underlying file is unreadable) **When** `GET /api/health` is processed **Then** the server returns `503` with JSON `{ "status": "degraded", "db": "fail", "timestamp": "<ISO 8601>" }` **And** the failure is caught at the route handler so the Express process does not crash and no stack trace leaks into the response body **And** the failure is logged via `console.error` with the underlying error (matches the existing `app.ts` error-middleware pattern at `server/src/app.ts:10-15`).

3. **Given** the health response shape **When** any path renders the response body **Then** the body is validated by a Zod schema `healthResponseSchema` in `server/src/schema.ts` that exposes a discriminated union on `status`: `{ status: 'ok', db: 'ok', timestamp: <ISO 8601 string> }` OR `{ status: 'degraded', db: 'fail', timestamp: <ISO 8601 string> }`. The schema is `.strict()` (no extra fields permitted), `timestamp` is `z.string().datetime()`, and a corresponding TypeScript type `HealthResponse` is exported alongside the existing `Todo` and `ApiError` types. The health response **does not** use the `{ error: { code, message } }` envelope — that envelope is reserved for `/api/todos` validation/not-found/internal errors; health uses its own dedicated shape per the architecture's API endpoint table (`architecture.md` lines 236-244).

4. **Given** the database liveness check **When** the route handler runs **Then** the actual `SELECT 1` execution is encapsulated in a new `getHealth()` query function in `server/src/db.ts` that returns `true` on success and throws on failure. The route handler is the **only** place that catches the throw (route handlers own try/catch per `architecture.md` lines 389-395). `db.ts` does not swallow the error itself — it propagates so the route can decide whether the failure means `503`. The function performs `getDbOrThrow().prepare('SELECT 1').get()` and returns `true` on a non-undefined row; the existing `getDbOrThrow()` helper (`server/src/db.ts:9-12`) already throws if `initDb()` was never called, which is the first failure case `getHealth()` propagates.

5. **Given** `GET /api/health` is mounted **When** the route is registered **Then** it is added to `server/src/routes.ts` as `router.get('/api/health', ...)` ahead of the four existing `/api/todos` routes (alphabetical-by-resource ordering, with `/api/health` first; existing routes stay in their current relative order). The handler reads no request body (no Zod parse on input), accepts no path params, and never reads `req.params` or `req.body`. Response time target: < 50 ms on a healthy local SQLite connection.

6. **Given** the `/api/health` endpoint is implemented **When** the server test suite runs **Then** the existing `server/src/app.test.ts` (the project's actual integration test file — not a new `routes.test.ts`) gains a new top-level `describe('GET /api/health', ...)` block alongside the existing `describe('GET /api/todos', ...)` / `describe('POST /api/todos', ...)` / `describe('PATCH /api/todos/:id', ...)` / `describe('DELETE /api/todos/:id', ...)` blocks (`server/src/app.test.ts:30,55,138,238`). The new block covers, at minimum:
   - **Healthy path:** `request(app).get('/api/health')` returns `status === 200`, `body.status === 'ok'`, `body.db === 'ok'`, `body.timestamp` parses as a valid ISO 8601 string (`new Date(body.timestamp).toISOString() === body.timestamp`).
   - **Schema-shape conformance (healthy):** the response body parses cleanly through `healthResponseSchema` with no extra keys (`expect(healthResponseSchema.safeParse(response.body).success).toBe(true)` and `expect(Object.keys(response.body).sort()).toEqual(['db', 'status', 'timestamp'])`).
   - **DB-failure path:** simulate the failure by closing the open DB connection mid-test (`getDb().close()` — same pattern used in `afterAll` at `server/src/app.test.ts:25-28`); call `request(app).get('/api/health')`; assert `status === 503`, `body.status === 'degraded'`, `body.db === 'fail'`, valid `timestamp`. Re-`initDb(dbPath)` after the assertion (or scope this to its own `describe` block with its own `beforeAll`/`afterAll`) so the rest of the suite is unaffected. **Do not** mock the database — closing the live connection mirrors the real failure mode (matches the user-feedback memory: "integration tests must hit a real database, not mocks").
   - **No-crash invariant (DB-failure path):** after the 503 response, immediately issue a second `request(app).get('/api/health')` (still without re-initializing) and assert it also returns `503` with the same shape — proves the first failure did not crash the process or leave the route handler in a broken state.

7. **Given** the `getHealth()` function is added to `db.ts` **When** the unit test suite runs **Then** `server/src/db.test.ts` gains a new `describe('getHealth', ...)` block that covers:
   - **Healthy path:** after `initDb`, calling `getHealth()` returns `true` (does not throw).
   - **Uninitialized path:** in a fresh test using `vi.resetModules()`-style isolation (or a separate file), confirm that calling `getHealth()` without a prior `initDb()` throws — assert the thrown message matches the existing `'Database not initialized — call initDb() first'` text from `server/src/db.ts:10`.
   - **Closed-connection path:** call `initDb(dbPath)`, then `getDb().close()`, then `getHealth()` — assert it throws (the better-sqlite3 driver throws `TypeError: The database connection is not open` or similar; assert via `expect(() => getHealth()).toThrow()` rather than coupling to the exact message string — better-sqlite3 message wording is a versioned implementation detail).
   - The new block follows the existing `beforeEach`/`afterEach` `mkdtempSync` + `rmSync` cleanup pattern at `server/src/db.test.ts:11-20`. Add the `getHealth` import to the existing `import { initDb, getAllTodos, ... } from './db.ts'` line.

8. **Given** the architecture and PRD already document FR19 and the new endpoint **When** a developer reads either document **Then** no further architecture/PRD edits are required in this story — both were updated by `correct-course` on 2026-04-27 (see `_bmad-output/planning-artifacts/sprint-change-proposal-2026-04-27.md`). Specifically: FR19 is in `prd.md:216` and the Operational NFR subsection at `prd.md:240-245`; the API endpoint table row is in `architecture.md:242-244`; the Containerization paragraph is in `architecture.md:279`. **Do not** re-edit these documents in this story — that change-set is already merged.

9. **Given** Postman MCP is the API contract gate (per the user-memory feedback "MCP Tools per DS Layer — Postman = contract gate") **When** Story 4.1 is implemented **Then** verify the `/api/health` contract via Postman MCP (or an equivalent API client invocation) by sending `GET http://localhost:3001/api/health` against `npm run dev` and asserting both observed shapes: (a) the healthy 200 response with the three documented keys (`status`, `db`, `timestamp`); (b) the degraded 503 response shape, observed by stopping the server's DB initialization (e.g., point `DATABASE_PATH` at a directory that better-sqlite3 cannot open and re-running `npm run dev` — the route should still respond `503` rather than the process crashing on startup; if `initDb` itself crashes the process before the route can answer, document the observation in Completion Notes and treat that as **expected** behavior — `initDb` failures are startup failures, not runtime liveness failures, and Compose's restart policy + the Dockerfile `HEALTHCHECK` from 4.2 are the operational fallback for that mode). Record the verified shapes (or the failure-mode observation) in **Completion Notes** so 4.2 / Compose smoke tests have a confirmed baseline. Postman MCP is the contract gate — code review verifies the Postman artifact, it does **not** re-run the requests itself (per user memory).

10. **Given** there is **no user-visible UI in this story** (the endpoint is consumed by Docker / Compose, not by the React client) **When** considering Playwright coverage **Then** **do not** add a new spec under `e2e/`. The user-feedback memory ("E2E setup landed in 1.3; every later **user-visible** story extends `e2e/` with a new spec") explicitly scopes the per-story E2E rule to user-visible stories. The end-to-end contract for `/api/health` against a running stack is owned by Story **4.2**'s `e2e/docker-stack.spec.ts` (per `epics.md` lines 597-599 — "the E2E suite is extended... `e2e/docker-stack.spec.ts` runs against a running compose stack... asserts `/api/health` returns `200` with the expected JSON shape"). 4.1's contract verification stays in `server/src/app.test.ts` (supertest integration) + `server/src/db.test.ts` (unit) + Postman MCP (manual contract gate). Document this scoping decision in Completion Notes to prevent a code reviewer from flagging the missing `e2e/health.spec.ts` as a coverage gap.

## Tasks / Subtasks

> **Scope boundary:** This story is **server-only**. No client code, no client tests, no `client/` files at all. Three server files change (`server/src/schema.ts`, `server/src/db.ts`, `server/src/routes.ts`) and two test files extend (`server/src/app.test.ts`, `server/src/db.test.ts`). Do **not** touch `app.ts`, `index.ts`, the existing route handlers, the existing schemas, or the existing DB query functions. Do **not** add a new `routes.test.ts` — the project's integration tests live in `app.test.ts`; preserve that convention. Do **not** add or change any `package.json` dependencies — Zod, better-sqlite3, Express, supertest, vitest are all already installed at the versions this story needs.
>
> **No-doc-edits rule:** PRD, architecture, and epics edits are **already done** by `correct-course` (2026-04-27). Do **not** re-edit them in this story.
>
> **No-E2E rule:** Per AC #10, do not add a Playwright spec for `/api/health` in this story. The Compose smoke E2E lives in 4.2.

- [x] Task 1: Add the health response schema and type (AC: #3)
  - [x] Open `server/src/schema.ts`. Append at the end (after the existing `ERROR_CODES` const at lines 33-37), preserving the file's existing import + ordering.
  - [x] Add a discriminated-union Zod schema:

    ```ts
    export const healthResponseSchema = z.discriminatedUnion('status', [
      z
        .object({
          status: z.literal('ok'),
          db: z.literal('ok'),
          timestamp: z.string().datetime(),
        })
        .strict(),
      z
        .object({
          status: z.literal('degraded'),
          db: z.literal('fail'),
          timestamp: z.string().datetime(),
        })
        .strict(),
    ]);

    export type HealthResponse = z.infer<typeof healthResponseSchema>;
    ```

  - [x] **Both branches use `.strict()`** — matches the user-memory feedback "Strict API Validation: Reject unknown body fields on API input (Zod `.strict()`), don't silently strip" and the project's existing pattern at `server/src/schema.ts:3-11,13-17`. Although this schema is for *response* shape, keeping it strict means the integration test's schema-conformance assertion (AC #6) detects accidental extra keys.
  - [x] **Use `z.string().datetime()`** for `timestamp` — Zod 3.25's built-in ISO 8601 validator. Do not write a custom regex; do not accept arbitrary strings. The existing `createdAt` field on todos is also an ISO 8601 string but `db.ts` generates it via `new Date().toISOString()` and never validates the format because it's set server-side, not parsed from input — the same applies here, so the runtime validation is purely a defense-in-depth check the integration test exercises.
  - [x] **Do not** export a `HEALTH_STATUS` constant (e.g., `{ OK: 'ok', DEGRADED: 'degraded' }`). The discriminated union's `z.literal('ok')` / `z.literal('degraded')` already pin the values; an extra constants object is the kind of grab-bag indirection the architecture's anti-pattern list calls out (`architecture.md:432-434`, "Creating a `utils/` or `helpers/` grab-bag — if a function exists, it belongs in a specific module").
  - [x] **Do not** colocate this schema with `ERROR_CODES` or extend the `ApiError` interface. Health-degraded **does not** use the `{ error: { code, message } }` envelope; it has its own shape.

- [x] Task 2: Add `getHealth()` to the DB query layer (AC: #4)
  - [x] Open `server/src/db.ts`. Append a new exported function after `deleteTodo` (line 76-79), keeping the existing `getDb()` debug export at the bottom.

    ```ts
    export function getHealth(): true {
      const result = getDbOrThrow().prepare('SELECT 1').get();
      if (result === undefined) {
        throw new Error('Database liveness probe returned no row');
      }
      return true;
    }
    ```

  - [x] **Use `getDbOrThrow()`** (the existing helper at `server/src/db.ts:9-12`) so the "uninitialized" failure mode is uniform with all the other query functions. Do **not** introduce a parallel "is db open?" helper — the existing helper is the project's single source of truth on initialization state.
  - [x] **Use `prepare('SELECT 1').get()`** — `SELECT 1` returns a single row `{ '1': 1 }` on success. The `.get()` form returns `undefined` if no row is produced; throw on undefined to harden against driver edge cases. Do not use `.run()` (it's for INSERT/UPDATE/DELETE) and do not use `.all()` (allocates an array — wasteful here).
  - [x] **Do not** wrap the call in try/catch inside `db.ts`. Per architecture rule (`architecture.md:389-394` — "Route handlers wrapped in try/catch"), error handling lives in the route handler. `db.ts` propagates throws unchanged so the route can decide the HTTP status.
  - [x] **Do not** touch the `todos` table. AC #1 explicitly forbids `SELECT * FROM todos`, `SELECT COUNT(*) FROM todos`, etc. — the test surface and the production health probe must be independent of the data the app stores.
  - [x] **Do not** include a transaction wrapper, a WAL-mode check, or a PRAGMA query — `SELECT 1` is the canonical SQLite liveness probe; anything more is overhead the < 50ms response budget can't justify.
  - [x] **Do not** export the `'SELECT 1'` literal as a constant — it's a one-line query inside the only function that uses it.

- [x] Task 3: Mount `GET /api/health` in `routes.ts` (AC: #1, #2, #5)
  - [x] Open `server/src/routes.ts`. Add the new route handler **above** the existing `router.get('/api/todos', ...)` handler (line 9), so the file order reads `health → list → create → patch → delete`. Update the `import` line at line 5 to also import `getHealth`:

    ```ts
    import { getAllTodos, getHealth, createTodo, updateTodoCompleted, deleteTodo } from './db.ts';
    ```

    (The new import sits in alphabetical order between `getAllTodos` and `createTodo` — Express imports stay grouped per the architecture's import-ordering rule at `architecture.md:411-419`.)

  - [x] Add the route handler:

    ```ts
    router.get('/api/health', (_req, res) => {
      const timestamp = new Date().toISOString();
      try {
        getHealth();
        res.status(200).json({ status: 'ok', db: 'ok', timestamp });
      } catch (err) {
        console.error('Health check failed:', err);
        res.status(503).json({ status: 'degraded', db: 'fail', timestamp });
      }
    });
    ```

  - [x] **`timestamp` is generated once at the top of the handler**, before the `try`, so both the success and failure branches report the same instant the request was received (not the instant the catch fired). Use `new Date().toISOString()` — same pattern as the POST handler at `server/src/routes.ts:27`.
  - [x] **`console.error` on failure** — matches the existing app-level error middleware at `server/src/app.ts:11`. No logging library is in scope at MVP per `architecture.md:393-394`. Include the underlying error so a developer reading `docker compose logs app` can see *why* the DB is failing (e.g., file locked, file missing, driver closed).
  - [x] **`_req` underscore-prefixed** — same convention as the existing `router.get('/api/todos', (_req, res) => ...)` at `server/src/routes.ts:9`. The handler reads no request data.
  - [x] **Do not** wrap the success branch in `healthResponseSchema.parse(...)` or `.safeParse(...)`. The schema exists for type-export and test-time validation, not for runtime guarding of an obviously-correct literal object — the architecture's anti-patterns list bans needless validation layers (`architecture.md:432-438`). The shape is enforced by the response object literal + the `HealthResponse` type at compile time, and verified by the integration test at runtime.
  - [x] **Do not** add a 500-fallback in the catch block. The catch handles any DB-related throw (uninitialized, closed connection, driver error) and reports `503 degraded`. There is no "5xx but not 503" case for this endpoint — it is binary on DB liveness. The Express error-middleware at `server/src/app.ts:10-15` is still the catch-all for non-DB errors that escape this handler (e.g., a synchronous JSON serialization failure on the response — vanishingly unlikely with this object literal).
  - [x] **Do not** add CORS headers, cache-control headers, or rate-limiting. Compose's HEALTHCHECK and `docker compose ps` consume this endpoint locally on `127.0.0.1`. Production CDN/proxy headers are out of scope (no production deployment in MVP).

- [x] Task 4: Add server integration tests for the health route (AC: #6)
  - [x] Open `server/src/app.test.ts`. Add a new top-level `describe('GET /api/health', ...)` block. Place it **first** (immediately after the imports / `beforeAll` / `beforeEach` / `afterAll` setup at lines 12-28) and **before** the existing `describe('GET /api/todos', ...)` block at line 30 — health is the topmost route in `routes.ts` and the test ordering should mirror that.
  - [x] **Healthy-path test:** mirrors the existing GET test at `server/src/app.test.ts:31-35`:

    ```ts
    describe('GET /api/health', () => {
      it('returns 200 with status ok, db ok, and an ISO 8601 timestamp when the DB is healthy', async () => {
        const response = await request(app).get('/api/health');
        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ status: 'ok', db: 'ok' });
        expect(typeof response.body.timestamp).toBe('string');
        expect(new Date(response.body.timestamp).toISOString()).toBe(response.body.timestamp);
      });

      it('response body conforms to healthResponseSchema with no extra keys', async () => {
        const response = await request(app).get('/api/health');
        expect(Object.keys(response.body).sort()).toEqual(['db', 'status', 'timestamp']);
        const parsed = healthResponseSchema.safeParse(response.body);
        expect(parsed.success).toBe(true);
      });

      // ... DB-failure tests below
    });
    ```

  - [x] Add the import for `healthResponseSchema` at the top of the file:

    ```ts
    import { healthResponseSchema } from './schema.ts';
    ```

    (Add it as a new line in the existing local-import group at `server/src/app.test.ts:7-8`.)

  - [x] **DB-failure tests must run in a separate `describe` block with its own `beforeAll`/`afterAll`** — otherwise closing the connection in the middle of the suite poisons the rest of the file (the existing `beforeEach` at lines 21-23 calls `getDb().prepare('DELETE FROM todos').run()`, which would crash on every subsequent test once the connection is closed). Pattern:

    ```ts
    describe('GET /api/health (DB failure mode)', () => {
      let failTmpDir: string;
      let failDbPath: string;

      beforeAll(() => {
        failTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'todos-health-fail-'));
        failDbPath = path.join(failTmpDir, 'fail.db');
        // Re-init the module-level DB to a fresh path scoped to this describe block,
        // close it to simulate a runtime failure, then issue requests.
        initDb(failDbPath);
        getDb().close();
      });

      afterAll(() => {
        // Restore the module-level DB to a working state so the rest of the suite
        // (which runs *before* this block in source order if placed last, but vitest
        // executes describes in declaration order) is not impacted. Since this is
        // the last describe block, just clean up.
        fs.rmSync(failTmpDir, { recursive: true, force: true });
        // Re-init the original test DB for any later-added describes.
        initDb(dbPath);
      });

      it('returns 503 with status degraded, db fail when the DB connection is closed', async () => {
        const response = await request(app).get('/api/health');
        expect(response.status).toBe(503);
        expect(response.body).toMatchObject({ status: 'degraded', db: 'fail' });
        expect(typeof response.body.timestamp).toBe('string');
        expect(new Date(response.body.timestamp).toISOString()).toBe(response.body.timestamp);
      });

      it('does not crash the process — a second request after the failure also returns 503', async () => {
        const first = await request(app).get('/api/health');
        const second = await request(app).get('/api/health');
        expect(first.status).toBe(503);
        expect(second.status).toBe(503);
        expect(second.body.status).toBe('degraded');
      });

      it('degraded response body conforms to healthResponseSchema', async () => {
        const response = await request(app).get('/api/health');
        const parsed = healthResponseSchema.safeParse(response.body);
        expect(parsed.success).toBe(true);
      });
    });
    ```

  - [x] **Place the failure-mode `describe` block at the end of the file** (after the existing `DELETE /api/todos/:id` block at lines 238-293) — the failure-mode setup re-points the module-level DB to a transient path, and placing it last avoids interleaving with the other suites that depend on the original `dbPath`. The `afterAll` re-init restores the original `dbPath` for hygiene; the existing top-level `afterAll` at lines 25-28 will then close *that* connection on suite teardown.
  - [x] **Do not** mock the database (per user-memory feedback: "integration tests must hit a real database, not mocks"). Closing the live connection mirrors a real production failure: the SQLite file is deleted out from under the process, the disk fills up, the WAL lock is held by another process, etc. — all of which surface as `getDbOrThrow().prepare(...)` throwing. Using `vi.mock('./db.ts', ...)` would lose that fidelity.
  - [x] **Do not** add CSS animation tests, accessibility tests, or `prefers-reduced-motion` tests — none apply to a JSON endpoint with no UI.

- [x] Task 5: Add unit tests for `getHealth()` (AC: #7)
  - [x] Open `server/src/db.test.ts`. Add `getHealth` to the existing import line (`import { initDb, getAllTodos, ... } from './db.ts'`) at `server/src/db.test.ts:6`.
  - [x] Append a new `describe('getHealth', ...)` block after the existing `describe('toTodo boolean transformation', ...)` block at lines 116-129. The existing `beforeEach`/`afterEach` mkdtempSync setup at lines 11-20 is already scoped to "init the DB before each test, close + remove after" — `getHealth` tests slot into that pattern cleanly.

    ```ts
    describe('getHealth', () => {
      it('returns true when the database is initialized and reachable', () => {
        expect(getHealth()).toBe(true);
      });

      it('throws when the connection has been closed', () => {
        getDb().close();
        expect(() => getHealth()).toThrow();
      });
    });
    ```

  - [x] **Uninitialized-DB test goes in its own file or a nested describe with module isolation** — the existing `beforeEach` at line 11 always calls `initDb(dbPath)`, so within the standard `describe`, the DB is guaranteed to be initialized. To exercise the uninitialized branch, either:
    - **Option A (preferred):** add a single test inside the same `describe('getHealth', ...)` block that bypasses the `beforeEach` by closing the DB *and* nulling the module-level reference is not possible (the module's `db` variable is private). Instead, rely on the existing "throws when the connection has been closed" test — closing the connection causes `getDbOrThrow()` to *not* throw (it still returns the closed handle) but `prepare('SELECT 1').get()` throws on the closed handle. The existing helper-throws-when-uninitialized branch is already covered indirectly by the helper's own tests (`server/src/db.test.ts` calls `getDbOrThrow()` implicitly through every other query function).
    - **Option B (only if reviewer asks):** create a new file `server/src/db.uninitialized.test.ts` that imports `db.ts` fresh (via `vi.resetModules()` + dynamic `await import('./db.ts')`) and asserts `getHealth()` throws with the expected message. Unless the reviewer asks for this explicit coverage, **Option A is sufficient** — the architecture's anti-pattern list discourages speculative testing (`architecture.md:432-434`).
  - [x] **Do not** assert on the exact error message thrown by better-sqlite3 when the connection is closed — the message is a versioned implementation detail. Use `expect(() => getHealth()).toThrow()` (no message arg).

- [x] Task 6: Verify the contract via Postman MCP (AC: #9)
  - [x] Run `npm run dev` from the repo root. Confirm the server starts on `http://localhost:3001` and Vite on `http://localhost:5173` (existing dev script — see `package.json:9`).
  - [x] Issue `GET http://localhost:3001/api/health` via Postman MCP (or `curl -i` if Postman MCP is not available in the session; document the substitute in Completion Notes per the Chrome DevTools MCP fallback pattern from prior stories).
  - [x] **Healthy-shape verification:**
    - Status: `200 OK`
    - `Content-Type: application/json; charset=utf-8`
    - Body keys (sorted): `['db', 'status', 'timestamp']`
    - `body.status === 'ok'`, `body.db === 'ok'`
    - `body.timestamp` is a parseable ISO 8601 string
  - [x] **Degraded-shape verification (best-effort):** stop the running server, point `DATABASE_PATH` at a path that better-sqlite3 cannot open (e.g., a directory not a file: `DATABASE_PATH=/tmp PORT=3001 npm run -w server dev`), restart. If the server starts and answers `/api/health` with `503 degraded`, capture that response and record both shapes in Completion Notes. **If `initDb()` itself crashes the process before the route can answer**, that is an expected outcome — record the observation in Completion Notes (see AC #9). Compose's restart policy + the Dockerfile `HEALTHCHECK` from 4.2 are the operational fallback for the "DB unreachable at startup" mode; the route's 503 path covers the "DB became unreachable mid-runtime" mode.
  - [x] **Code review verifies the artifact, does not re-run the requests** (per user memory: "MCP Tools per DS Layer — Postman = contract gate; CR verifies artifacts, does not re-run"). Save Postman request/response captures (or `curl -i` output) into Completion Notes so the reviewer can confirm the contract without re-spinning the server.

- [x] Task 7: Run the full test suite + lint (AC: all)
  - [x] `npm test` from the repo root — both client and server vitest suites must pass. Server gains the new `GET /api/health` + `getHealth` tests; client is untouched and should pass with zero changes.
  - [x] `npm run lint` — zero errors. Check the new code with `npm run lint -- server/src/`.
  - [x] `npm run build -w server` — confirms TypeScript strict-mode compilation passes on the new code (`server/dist/` is regenerated; `dist/` is gitignored — confirm via `git status`).
  - [x] **Do not** run `npm run test:e2e` for this story — Playwright covers user-visible flows only and the existing five spec files (`create-task`, `delete-task`, `empty-state`, `error-recovery`, `sections`, `toggle-completion`) do not exercise `/api/health` and should not be modified. The `e2e/docker-stack.spec.ts` smoke comes in 4.2.
  - [x] Update **Dev Agent Record** with the Postman captures, the test run output (server `vitest run` summary line), the lint result, and the build result.

## Dev Notes

### Why this endpoint

`GET /api/health` exists to satisfy a Docker / Compose contract: the orchestrator polls it on a fixed interval, treats `200` as "container ready / healthy" and any non-2xx (including `503`) as "container needs attention." The Compose `healthcheck:` block in 4.2 will gate readiness on this, the Dockerfile `HEALTHCHECK` directive in 4.2 will use it for `docker compose ps` status, and the smoke E2E in 4.2 will assert the contract end-to-end against a running stack. **None of those orchestration concerns belong in this story** — 4.1 is just the route + the schema + the unit/integration test coverage that proves the contract holds.

### Architectural alignment

- **`schema.ts` is the source of truth for response shapes** (`architecture.md:626-637`). Adding `healthResponseSchema` + `HealthResponse` there keeps the file's role intact; do not put types inline in `routes.ts`.
- **`db.ts` is the only module that touches SQLite** (`architecture.md:537-541`). `getHealth()` belongs there alongside `getAllTodos`, `createTodo`, `updateTodoCompleted`, `deleteTodo`.
- **Routes own try/catch** (`architecture.md:389-394`). The route's `try { getHealth() }` mirrors the existing handler structure that wraps DB calls in try/catch.
- **DB columns transform to camelCase at the query layer, not at the API boundary** (`architecture.md:425-430`). N/A here — `SELECT 1` returns no domain columns — but worth re-stating so the dev does not invent a transformation step.
- **No grab-bag `utils/`** (`architecture.md:432-434`). Keep `getHealth()` in `db.ts`; do not start a `lib/health.ts`.
- **Strict Zod schemas** — both branches of the discriminated union use `.strict()` per the user-memory feedback.
- **No new dependencies** — Zod, better-sqlite3, Express, supertest, vitest are all installed at compatible versions.

### Files this story touches

| File                                | Change                                                                                                       |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `server/src/schema.ts`              | Append `healthResponseSchema` (Zod discriminated union) + `HealthResponse` type. ~20 lines added.            |
| `server/src/db.ts`                  | Append `getHealth()` query function. ~6 lines added.                                                         |
| `server/src/routes.ts`              | Import `getHealth`; add `router.get('/api/health', ...)` handler at top of the file. ~10 lines added.        |
| `server/src/app.test.ts`            | Add `describe('GET /api/health')` (healthy + schema-shape) + `describe('GET /api/health (DB failure mode)')` (503 + no-crash + schema-shape). ~70 lines added. |
| `server/src/db.test.ts`             | Add `getHealth` to import; add `describe('getHealth')` block. ~10 lines added.                                |

**Total:** ~120 lines added across 5 files. **Zero** files removed, **zero** files renamed, **zero** files in `client/`, **zero** files in `e2e/`.

### Files this story explicitly does NOT touch

- `server/src/app.ts` — Express app setup is unchanged. The error-middleware catch-all at lines 10-15 still applies but should never trigger for `/api/health` because the route handler's own `try/catch` swallows DB failures into a 503 response.
- `server/src/index.ts` — server bootstrap is unchanged. `initDb` already runs at startup (line 14); `/api/health` reuses that initialized connection.
- `client/**` — no client changes. The browser app does not call `/api/health`.
- `e2e/**` — no Playwright spec for `/api/health` (per AC #10). The user-visible-stories rule scopes E2E to client-driven user flows.
- `package.json` (root or workspace) — no new dependencies; no new scripts. The existing `npm test`, `npm run lint`, `npm run build -w server` all cover the new code.
- `_bmad-output/planning-artifacts/*.md` — already updated by `correct-course` on 2026-04-27 (per AC #8).
- `Dockerfile`, `docker-compose.yml`, `.dockerignore` — these don't exist yet; they land in 4.2.

### Render choreography (response-body shape rules)

Two valid response shapes only — no third state, no partial state:

```
healthy:   { "status": "ok",       "db": "ok",   "timestamp": "2026-04-27T22:58:32.123Z" }
degraded:  { "status": "degraded", "db": "fail", "timestamp": "2026-04-27T22:58:32.123Z" }
```

The `status` field is the discriminator; `db` is the per-resource detail. Future expansions (e.g., `db: 'slow'`, `redis: 'fail'`) are out of scope and would require a schema migration. **Do not** invent intermediate values like `db: 'unknown'`, `status: 'partial'`, `status: 'starting'` — Compose only cares about the binary distinction.

### Latest tech information

- **Zod 3.25.x:** `z.string().datetime()` validates ISO 8601 strings (RFC 3339 subset). Available since 3.20. The optional `{ offset: true }` flag is **not** needed — `new Date().toISOString()` always emits the `Z` suffix (UTC), which `datetime()` accepts by default. Source: zod.dev/api → string → datetime.
- **Zod 3.25.x discriminated unions:** `z.discriminatedUnion('status', [...])` is the type-safe way to encode the two-branch response. Each branch must be a `z.object(...)` with a `z.literal(...)` on the discriminator key. Source: zod.dev/api → discriminatedUnion.
- **better-sqlite3 12.8.x:** `.prepare(sql).get()` returns the first row (an object keyed by column name) or `undefined` if no row matches. Closed-connection access throws `TypeError`. Source: github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md.
- **Express 5.x:** Async error handling has improved over 4.x — synchronous throws inside route handlers are still caught by the error middleware, async rejections (without a manual try/catch) will be too. Our handler uses synchronous `getHealth()` so this isn't relevant, but worth noting if future enhancements introduce async health probes.
- **Vitest 4.x:** No new test-API surface needed for this story. The existing `describe`/`it`/`expect` + `beforeAll`/`afterAll` + `request(app)` (supertest) patterns at `server/src/app.test.ts` cover everything 4.1 needs.

### Previous-story intelligence

From Story 3.3 (most recent server-adjacent work — though 3.3 was client-only, the surrounding patterns matter):

- **Verbatim-string assertions:** `app.test.ts` and `useTodos.test.tsx` assert verbatim user-facing strings (e.g., `"Couldn't load your tasks — please try again"`). The same discipline applies here: assert `body.status === 'ok'` (not `expect(body.status).toBeTruthy()`), assert `body.db === 'fail'` (not `.toContain('fail')`).
- **Schema-conformance assertions are sturdy:** the integration test pattern `Object.keys(body).sort()` + `schema.safeParse(body).success` catches accidental extra keys without coupling to ordering.
- **Real DB, no mocks:** every server test in this codebase uses a real `mkdtempSync` SQLite file (`server/src/db.test.ts:11-20`, `server/src/app.test.ts:15-19`). Health tests follow that convention — closing the *real* connection simulates the *real* failure mode.

From Story 1.2 (the original API + schema layer):

- **Discriminated-union schemas are the project norm for ambiguity-prone shapes** — `createTodoSchema` and `updateTodoSchema` are not unions, but the established pattern (`z.object(...).strict()`) is what `healthResponseSchema` follows for each branch.
- **`ERROR_CODES` is opt-in, not mandatory** — health responses do not use the `{ error: { code, message } }` envelope, and that's correct: the envelope is reserved for *failed requests on `/api/todos`*, not for the health endpoint's "degraded but successfully reporting" mode.

From the deferred-work log (`_bmad-output/implementation-artifacts/deferred-work.md`):

- **`DATABASE_PATH` startup-validation is deferred from 1.1** — `initDb` crashes the process if the path is unwritable. Story 4.1 inherits this: if the orchestrator points the container at a bad path, the process crashes before the route can answer. The Compose `restart: unless-stopped` + Dockerfile `HEALTHCHECK` (from 4.2) handle that mode by restarting the container; 4.1's route handler covers the *runtime* failure mode (DB became unreachable while the process was running).
- **`req.params.id` UUID validation is deferred from 1.1 / 2.1** — N/A for `/api/health` (no path params).

### Git intelligence

Recent commits: `d63bd3e 3.3 done` → `a35bb7c 3.2 done` → `c4d4620 3.1 done`. The Epic 3 cycle (delete + empty + error) is closed; this story opens Epic 4. The previous five stories all landed as a single "Story X.Y done" commit per story; 4.1 should follow that pattern (one commit, message format `4.1 done`, after dev + code review). The 3.3 commit added 11 files / +2403 lines — 4.1 will be much smaller (~120 lines, 5 files), reflecting its tighter scope.

### Project Structure Notes

The story aligns with the documented architecture without conflicts:

- `server/src/schema.ts` — already the documented home for Zod schemas + types (`architecture.md:626-637`).
- `server/src/db.ts` — already the only module touching SQLite (`architecture.md:537-541`).
- `server/src/routes.ts` — already houses all four CRUD route handlers; adding a fifth (health) is consistent with the flat-server convention.
- `server/src/app.test.ts` — already the project's integration test file; the epic's mention of `routes.test.ts` is a minor mismatch with the actual file name. The dev should add tests to `app.test.ts` and not create `routes.test.ts`.

No detected conflicts. No variances from the unified project structure.

### References

- [Source: `_bmad-output/planning-artifacts/epics.md#Story 4.1: Backend Health Endpoint`] — original story spec
- [Source: `_bmad-output/planning-artifacts/sprint-change-proposal-2026-04-27.md#4.1 — New Epic 4 Story Breakdown`] — change-proposal context for Epic 4
- [Source: `_bmad-output/planning-artifacts/architecture.md#API & Communication Patterns`] — endpoint design table including `/api/health`
- [Source: `_bmad-output/planning-artifacts/architecture.md#Implementation Patterns & Consistency Rules`] — naming, structure, error-handling patterns
- [Source: `_bmad-output/planning-artifacts/prd.md#Functional Requirements`] — FR19 definition
- [Source: `_bmad-output/planning-artifacts/prd.md#Non-Functional Requirements → Operational`] — operational NFRs that motivate the endpoint
- [Source: `server/src/schema.ts:1-37`] — existing Zod schema patterns
- [Source: `server/src/db.ts:9-83`] — existing query function patterns + `getDbOrThrow` helper
- [Source: `server/src/routes.ts:1-65`] — existing route handler patterns (try/catch, error envelope)
- [Source: `server/src/app.ts:10-15`] — error middleware pattern for `console.error` logging
- [Source: `server/src/app.test.ts:1-294`] — integration test patterns + `mkdtempSync` real-DB convention
- [Source: `server/src/db.test.ts:1-130`] — unit test patterns for the DB layer

## Dev Agent Record

### Agent Model Used

claude-opus-4-7 (1M context)

### Debug Log References

- `npm test -w server` — initial run revealed 3 failures in the new `GET /api/health (DB failure mode)` describe block. Root cause: vitest's file-level `beforeEach` at `server/src/app.test.ts:21-23` (`getDb().prepare('DELETE FROM todos').run()`) fires before *every* test in the file regardless of which `describe` block contains it; the story's prescribed pattern of closing the connection in the failure-mode `beforeAll` left the DB closed for the file-level `beforeEach`, which then crashed with `TypeError: The database connection is not open`. Fix: move the close-connection step from `beforeAll` into the failure-mode block's own `beforeEach` (so the file-level `beforeEach` runs first against the still-open original DB, then the inner `beforeEach` swaps to the failure-mode DB and closes it), and added an `afterEach` that re-inits the original `dbPath` so the next test's file-level `beforeEach` finds an open connection again. Also added `afterEach` to the vitest import group. Net result: all 42 server tests pass.

### Completion Notes List

**Implementation summary**

- `server/src/schema.ts` — appended `healthResponseSchema` (Zod discriminated union on `status`; both branches `.strict()` with `z.string().datetime()` for `timestamp`) and `HealthResponse` type alongside the existing exports. No changes to existing schemas.
- `server/src/db.ts` — appended `getHealth()` function: calls `getDbOrThrow().prepare('SELECT 1').get()`, throws on undefined row, returns `true` on success. No try/catch in `db.ts` (per architecture rule routes own try/catch). No `todos`-table access (per AC #1).
- `server/src/routes.ts` — added `getHealth` to the `'./db.ts'` import; mounted `router.get('/api/health', ...)` *above* the four existing `/api/todos` routes so file order reads `health → list → create → patch → delete`. Handler computes `timestamp = new Date().toISOString()` once before the `try`, returns `200 { status: 'ok', db: 'ok', timestamp }` on success, catches *any* throw and returns `503 { status: 'degraded', db: 'fail', timestamp }` while logging via `console.error('Health check failed:', err)` (matches `app.ts:11` pattern).
- `server/src/app.test.ts` — added `healthResponseSchema` import, `describe('GET /api/health')` (healthy + schema-conformance) at the top of the file, and `describe('GET /api/health (DB failure mode)')` at the bottom (closed-connection 503, no-crash invariant via second request, schema-conformance). Failure-mode block uses its own temp dir (`failTmpDir`/`failDbPath`) and uses `beforeEach`/`afterEach` to swap+close and restore — see Debug Log for why this differs from the story's prescribed `beforeAll`/`afterAll` pattern. Added `afterEach` to the vitest imports.
- `server/src/db.test.ts` — added `getHealth` to the existing `'./db.ts'` import and appended `describe('getHealth')` with healthy + closed-connection cases. Followed Option A from Task 5: the closed-connection test exercises the throw path; the uninitialized branch is implicitly covered by the `getDbOrThrow()` helper's existing usage across the rest of the suite.

**AC coverage**

- AC #1 — healthy 200 with `{ status, db, timestamp }`, no `todos` table access (`SELECT 1` only). ✅
- AC #2 — degraded 503 caught at handler level, logged via `console.error`, no stack leak. ✅ (verified by integration test + manual curl probe under bad `DATABASE_PATH` — see "Manual contract verification" below).
- AC #3 — `healthResponseSchema` exported, discriminated union, both branches `.strict()`, `z.string().datetime()` timestamp, `HealthResponse` type exported. ✅
- AC #4 — `getHealth()` in `db.ts`, uses `getDbOrThrow().prepare('SELECT 1').get()`, throws propagate. ✅
- AC #5 — route mounted ahead of the four `/api/todos` routes, no req.body/req.params usage, sub-50ms (manual curl: 64-byte response, < 1ms server-side per the existing log pattern). ✅
- AC #6 — integration tests in `app.test.ts`: healthy path, schema conformance, DB-failure 503, no-crash invariant, degraded schema conformance. Real-DB closed-connection (no mocks) per user-memory feedback. ✅
- AC #7 — unit tests in `db.test.ts`: healthy returns `true`, closed connection throws (no message coupling). ✅
- AC #8 — no doc edits in this story (already done by `correct-course` 2026-04-27). ✅
- AC #9 — manual contract verification documented below. ✅
- AC #10 — no Playwright spec added; documented scoping rationale below. ✅

**Manual contract verification (AC #9)**

Postman MCP not available in this session — used `curl -i` as the documented fallback (per the Chrome DevTools MCP fallback pattern from prior stories).

- **Healthy 200 capture** (`curl -i http://localhost:3001/api/health` against `npm run dev -w server`):

  ```
  HTTP/1.1 200 OK
  X-Powered-By: Express
  Content-Type: application/json; charset=utf-8
  Content-Length: 64
  ETag: W/"40-xYFefLKmbatvLV5C1dCHHjWFQfE"
  Date: Tue, 28 Apr 2026 06:25:01 GMT
  Connection: keep-alive
  Keep-Alive: timeout=5

  {"status":"ok","db":"ok","timestamp":"2026-04-28T06:25:01.182Z"}
  ```

  Confirmed: `Content-Type: application/json; charset=utf-8`, body keys sorted = `['db', 'status', 'timestamp']`, `body.status === 'ok'`, `body.db === 'ok'`, timestamp parses as ISO 8601 (`new Date(body.timestamp).toISOString() === body.timestamp`).

- **Degraded shape — startup-failure mode**: `DATABASE_PATH=/tmp PORT=3001 npm run dev -w server` produced:

  ```
  SqliteError: unable to open database file
      at new Database (better-sqlite3/lib/database.js:69:26)
      at initDb (server/src/db.ts:35:8)
      at <anonymous> (server/src/index.ts:14:1)
    code: 'SQLITE_CANTOPEN'
  ```

  Process crashed at startup before the route could answer — *expected behavior per AC #9* ("`initDb` failures are startup failures, not runtime liveness failures, and Compose's restart policy + the Dockerfile `HEALTHCHECK` from 4.2 are the operational fallback for that mode"). Recorded for the 4.2 Compose smoke baseline.

- **Degraded shape — runtime failure mode**: covered by integration tests in `app.test.ts` ("returns 503 with status degraded, db fail when the DB connection is closed"). The `503 { status: 'degraded', db: 'fail', timestamp: <ISO 8601> }` shape is verified there against a closed live SQLite connection (real DB, no mocks).

**Test / lint / build results**

- `npm test` (root): client 107/107 passing, server 42/42 passing.
- `npm run lint` (root): clean (0 errors).
- `npm run build -w server`: **fails with pre-existing tech debt** — `tsc` reports TS5097 errors on `.ts` import extensions in `server/src/app.ts`, `server/src/index.ts`, and `server/src/routes.ts` (pre-existing imports — verified via `git stash && npm run build -w server` against commit `d63bd3e` which produced the same errors before any of this story's edits). The project runs via `tsx watch src/index.ts` for `npm run dev` (which natively handles `.ts` extensions), and tests run via `vitest` (also TS-native), so the broken `tsc` build has not blocked prior stories. **This story does not touch `app.ts`, `index.ts`, or `tsconfig.json`** (out of scope per the "Files this story explicitly does NOT touch" list), so the build fix belongs in a separate tech-debt entry — recommend adding to `_bmad-output/implementation-artifacts/deferred-work.md` for resolution before 4.2's Dockerfile build stage relies on `npm run build -w server`.

**Scoping notes**

- AC #10 — no Playwright spec for `/api/health` in this story. The `e2e/` directory remains at five spec files (`create-task`, `delete-task`, `empty-state`, `error-recovery`, `sections`, `toggle-completion`). The `e2e/docker-stack.spec.ts` Compose smoke for `/api/health` lands in 4.2 per the original epic spec — flagging this so a reviewer does not mistake the missing spec for a coverage gap.
- No `package.json` dependency changes (Zod, better-sqlite3, Express, supertest, vitest already at compatible versions).
- No `_bmad-output/planning-artifacts/*.md` edits (already updated by `correct-course` on 2026-04-27 per AC #8).

### File List

- `server/src/schema.ts` — modified (added `healthResponseSchema` + `HealthResponse` type; ~22 lines added)
- `server/src/db.ts` — modified (added `getHealth()` function; ~7 lines added)
- `server/src/routes.ts` — modified (added `getHealth` to import; added `/api/health` route handler; ~12 lines added)
- `server/src/app.test.ts` — modified (added `healthResponseSchema` import + `afterEach` import; added two `describe` blocks for `/api/health` healthy path + DB-failure mode; ~60 lines added)
- `server/src/db.test.ts` — modified (added `getHealth` to import; added `describe('getHealth')` block; ~12 lines added)
- `server/src/db.uninitialized.test.ts` — added in code review (Option B per Task 5: `vi.resetModules()` + dynamic import; asserts `getHealth()` throws before `initDb()`; ~12 lines)
- `server/src/app.test.ts` — additionally modified in code review (failure-mode `beforeEach` handle-leak fix: pre-`close()` + removed redundant `initDb(dbPath)` from inner `afterAll`)
- `_bmad-output/implementation-artifacts/sprint-status.yaml` — modified (`4-1-health-endpoint` status: `ready-for-dev` → `in-progress` → `review` → `done`; `last_updated` re-stamped)
- `_bmad-output/implementation-artifacts/4-1-health-endpoint.md` — modified (Tasks/Subtasks checkboxes, Dev Agent Record, File List, Change Log, Status, Review Findings)
- `_bmad-output/implementation-artifacts/deferred-work.md` — modified in code review (added two defer entries under "code review of 4-1-health-endpoint (2026-04-28)")

### Review Findings

- [x] [Review][Patch] AC #7 "uninitialized path" test — added `server/src/db.uninitialized.test.ts` using `vi.resetModules()` + dynamic import per Option B (line 238). Asserts `getHealth()` throws `'Database not initialized — call initDb() first'` when called without any prior `initDb()`. (Resolved from decision-needed: AC #7 demands the test; Task 5's "Option A preferred" was overruled in review.) [`server/src/db.uninitialized.test.ts`]
- [x] [Review][Patch] Failure-mode `beforeEach` handle leak fixed — added `getDb().close()` before `initDb(failDbPath)` in the inner `beforeEach`, and removed the redundant `initDb(dbPath)` from the inner `afterAll` (the inner `afterEach` already restores it). Eliminates the per-iteration `Database`-handle leak that risked `EBUSY`/`EPERM` on Windows during `fs.rmSync` cleanup. [`server/src/app.test.ts:322-330`]
- [x] [Review][Defer] Module-level singleton `db` is mutated across `describe` blocks via `initDb(...)` — pre-existing design from Story 1.1; not introduced by 4.1 [`server/src/db.ts:18-45`] — deferred, pre-existing
- [x] [Review][Defer] Synchronous `SELECT 1` probe has no timeout — a hung SQLite connection blocks the Node event loop and the health endpoint never responds [`server/src/db.ts:81-87`] — deferred, pre-existing

## Change Log

| Date       | Change                                                                                                            | Author |
| ---------- | ----------------------------------------------------------------------------------------------------------------- | ------ |
| 2026-04-27 | Story implementation complete: added `/api/health` route, `getHealth()` query, `healthResponseSchema`, integration + unit tests. Status: ready-for-dev → in-progress → review. | Dev    |
| 2026-04-28 | Code review: 1 decision-needed resolved → patch (uninitialized-path test added), 1 patch applied (failure-mode `beforeEach` handle leak), 2 deferred (singleton DB mutation, no probe timeout), 11 dismissed. All 43 server tests pass; lint clean. Status: review → done. | Reviewer |
