# Story 1.2: Backend API & Database for Task Management

Status: done

## Story

As a user,
I want my tasks stored reliably on the server,
so that my data persists and is validated before being saved.

## Acceptance Criteria

1. **Given** the server starts **When** the database file does not exist **Then** it creates the SQLite database with a `todos` table (`id TEXT PRIMARY KEY, description TEXT NOT NULL, completed INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL`).

2. **Given** a valid POST request to `/api/todos` with `{ "description": "Buy groceries" }` **When** the server processes the request **Then** it returns `201` with a JSON todo object containing `id` (UUID), `description`, `completed` (`false`), and `createdAt` (ISO 8601), with `id` generated via `crypto.randomUUID()` and `createdAt` auto-generated server-side, and DB `snake_case` columns transformed to `camelCase` in the response.

3. **Given** a POST request with empty or whitespace-only `description` **When** the server validates via Zod **Then** it returns `400` with `{ "error": { "code": "VALIDATION_ERROR", "message": "Description must not be empty" } }`.

4. **Given** a GET request to `/api/todos` **When** todos exist in the database **Then** it returns `200` with a JSON array of all todos in `camelCase` format.

5. **Given** any malformed request to POST (invalid JSON, missing `description` field, non-string `description`, `description` > 500 chars) **When** the server processes it **Then** it returns `400` with `VALIDATION_ERROR` code.

6. **Given** the API endpoints are implemented **When** the test suite runs **Then** API integration tests (supertest) verify all success and error paths for **POST and GET**, and `db.ts` unit tests verify database initialization and query functions.

## Tasks / Subtasks

> ⚠️ **Scope note:** The production code for POST, GET, PATCH, DELETE, `db.ts`, and `schema.ts` was implemented ahead of schedule in Story 1.1. **This story is primarily about verifying and adding missing test coverage**, plus confirming the existing implementation fully satisfies the AC above. **Do not re-implement what exists.** **Do not add tests for PATCH or DELETE routes** — those belong to Stories 2.1 and 3.1.

- [x] Task 1: Verify existing production implementation meets AC (AC: #1, #2, #3, #4, #5)
  - [x] Read `server/src/db.ts` and confirm `initDb()` creates the `todos` table with the exact schema in AC #1
  - [x] Read `server/src/routes.ts` and confirm POST returns 201 with camelCase body (AC #2) and 400 VALIDATION_ERROR on empty/whitespace (AC #3) and other malformed inputs (AC #5)
  - [x] Read `server/src/routes.ts` and confirm GET returns 200 with a camelCase array (AC #4)
  - [x] Read `server/src/schema.ts` and confirm `createTodoSchema` uses `z.string().trim().min(1).max(500)` with the exact error message "Description must not be empty"
  - [x] Confirm `db.ts` is the only module touching SQLite and performs `snake_case` → `camelCase` transformation (`created_at` → `createdAt`, `completed` 0/1 → boolean)
  - [x] If any gap is found, patch minimally — do NOT rewrite existing working code
- [x] Task 2: Extend `server/src/db.test.ts` with query-function unit tests (AC: #6)
  - [x] Add test: `createTodo` inserts a row and returns a Todo with `completed: false`
  - [x] Add test: `getTodoById` returns the created Todo (and `undefined` for an unknown ID)
  - [x] Add test: `getAllTodos` returns multiple inserted Todos in `created_at DESC` order
  - [x] Add test: stored row returns `completed: false` for integer `0` and `true` for integer `1` after toggling via SQL (verifies the `toTodo` transformation — do **not** call `updateTodoCompleted` since PATCH belongs to Story 2.1)
  - [x] Keep existing `beforeEach` / `afterEach` temp-db cleanup pattern — do not change it
- [x] Task 3: Extend `server/src/app.test.ts` supertest coverage for POST + GET (AC: #6)
  - [x] Add describe block `POST /api/todos`:
    - [x] Test: valid body → `201`, body shape = `{ id: string, description: string, completed: false, createdAt: string }`, `id` matches UUID regex, `createdAt` parses via `new Date().toISOString()` round-trip
    - [x] Test: empty `description` → `400` with `error.code === 'VALIDATION_ERROR'` and `error.message === 'Description must not be empty'`
    - [x] Test: whitespace-only `description` (e.g., `"   "`) → `400` VALIDATION_ERROR (Zod `.trim().min(1)` handles this)
    - [x] Test: missing `description` field → `400` VALIDATION_ERROR
    - [x] Test: `description` as non-string (e.g., number) → `400` VALIDATION_ERROR
    - [x] Test: `description` > 500 chars → `400` VALIDATION_ERROR
    - [x] Test: malformed JSON body → error response (Express JSON middleware triggers the global error handler; assert a `4xx` or `5xx` error response — do not require a specific code since this is handled by the middleware, not the route)
  - [x] Extend `GET /api/todos`:
    - [x] Add test: with 2-3 seeded todos (insert via `createTodo` from `db.ts`) → `200` returns array with camelCase fields (`createdAt`, not `created_at`), items ordered by `created_at DESC`
  - [x] Reuse the existing `beforeAll` temp-db setup; add a `beforeEach` that clears the `todos` table between tests (`getDb().prepare('DELETE FROM todos').run()`) to keep tests isolated
- [x] Task 4: Validate quality gates (AC: #6)
  - [x] Run `npm test -w server` — all tests pass
  - [x] Run `npm run lint` at root — zero errors
  - [x] Run `npm run format` at root — no diff
  - [x] Manually hit the running server to smoke-test (optional but recommended): `npm run dev` then `curl -X POST localhost:3001/api/todos -H 'Content-Type: application/json' -d '{"description":"test"}'` → 201; `curl localhost:3001/api/todos` → 200 array; `curl -X POST localhost:3001/api/todos -H 'Content-Type: application/json' -d '{"description":""}'` → 400

### Review Findings

Code review run 2026-04-22 (Blind Hunter + Edge Case Hunter + Acceptance Auditor).

- [x] [Review][Decision] ESLint `no-unused-vars` rule scope — resolved 2026-04-22: keep the global `^_` ignore pattern as the project-wide convention. Blast radius accepted.
- [x] [Review][Patch] `dbPath` is not uniquified — parallel Vitest workers can collide on the same tmp file [`server/src/app.test.ts:15`, `server/src/db.test.ts:11`]. **Fixed:** switched both files to `fs.mkdtempSync` with a per-suite prefix (`todos-app-test-`, `todos-db-test-`); cleanup now `fs.rmSync(tmpDir, { recursive: true, force: true })` so WAL/SHM vanish with the directory.
- [x] [Review][Patch] POST happy-path does not verify persistence [`server/src/app.test.ts`]. **Fixed:** the valid-body test now follows the 201 with a `GET /api/todos` and asserts the returned `id` is present in the list.
- [x] [Review][Patch] No exact-500-char boundary test [`server/src/app.test.ts`]. **Fixed:** added a 201 test for `'x'.repeat(500)` that also asserts the persisted description equals the input.
- [x] [Review][Patch] Route should reject client-supplied `id` / `completed` in the body [`server/src/app.test.ts`, `server/src/schema.ts`]. **Fixed:** per user preference for strict API validation (recorded in memory), changed `createTodoSchema` and `updateTodoSchema` to `.strict()` so unknown fields raise 400 VALIDATION_ERROR rather than being silently stripped. New test asserts 400 + VALIDATION_ERROR when `id`/`completed` are present in the body.
- [x] [Review][Defer] `beforeEach` `DELETE FROM todos` does not reset sequences or future tables [`server/src/app.test.ts:19-21`] — deferred, works today; revisit when schema grows beyond the `todos` table.
- [x] [Review][Defer] Ordering is nondeterministic for equal `created_at` values [`server/src/db.ts` query, tests at `db.test.ts` / `app.test.ts`] — deferred, requires a secondary sort key change in production code which is out of scope for Story 1.2.
- [x] [Review][Defer] No duplicate-id (PK collision) test for `createTodo` [`server/src/db.test.ts`] — deferred, pre-existing concern; add alongside proper error-mapping work.
- [x] [Review][Defer] No non-object root-body tests (array / null / string) [`server/src/app.test.ts`] — deferred, extra coverage beyond AC #5.
- [x] [Review][Defer] No test that trimmed description is actually persisted trimmed (`'  hi  '` → stored as `'hi'`) [`server/src/app.test.ts`] — deferred, AC #3 only requires 400 on whitespace-only.
- [x] [Review][Defer] No explicit `description: null` test [`server/src/app.test.ts`] — deferred, covered implicitly by "non-string" and "missing field" cases.
- [x] [Review][Defer] No missing-`Content-Type` test on POST [`server/src/app.test.ts`] — deferred, extra coverage.
- [x] [Review][Defer] No oversized-payload / 413 path test [`server/src/app.test.ts`] — deferred, Express default body limit makes this a separate concern.
- [x] [Review][Defer] No empty-string `id` or `description` test for direct `createTodo` [`server/src/db.test.ts`] — deferred, production callers always go through Zod in the route.
- [x] [Review][Defer] Windows WAL/SHM file-lock cleanup flake [`server/src/db.test.ts`, `server/src/app.test.ts` cleanup] — deferred, platform-specific; pre-existing since Story 1.1.

## Dev Notes

### Scope Reality Check — READ FIRST

**Most of this story's production code already exists.** Story 1.1 implemented the full CRUD route surface ahead of schedule. Your job is to:

1. **Verify** the existing code matches the AC (Task 1).
2. **Add missing tests** that the existing app.test.ts and db.test.ts do not cover (Tasks 2–3).
3. **Run the quality gates** (Task 4).

**Do NOT:**

- Rewrite `db.ts`, `routes.ts`, `schema.ts`, or `app.ts` unless Task 1 uncovers a genuine gap against the AC.
- Add tests for PATCH or DELETE routes. Those belong to Stories 2.1 and 3.1. Out of scope here.
- Add UUID format validation on `req.params.id`, fix the DELETE TOCTOU, or add DATABASE_PATH hardening. All three are on the deferred list for their proper stories (2.1, 3.1, future hardening) — see `_bmad-output/implementation-artifacts/deferred-work.md`.

### Current Implementation State (verified 2026-04-22)

**`server/src/db.ts`:**

- `initDb(dbPath)` creates the dir if missing, enables WAL, runs `CREATE TABLE IF NOT EXISTS todos (...)` with the exact AC schema
- Exports: `getAllTodos` (ordered `created_at DESC`), `getTodoById`, `createTodo(id, description, createdAt)`, `updateTodoCompleted`, `deleteTodo`, `getDb`
- `toTodo(row)` transforms `snake_case` → `camelCase` and `0/1` → `boolean`
- Uses `getDbOrThrow()` guard (added in 1.1 review)

**`server/src/schema.ts`:**

- `createTodoSchema`: `z.string().trim().min(1, 'Description must not be empty').max(500, 'Description too long')`
- `updateTodoSchema`: `z.boolean()` for `completed`
- `Todo` interface and `ApiError` interface
- `ERROR_CODES` constant with `VALIDATION_ERROR`, `NOT_FOUND`, `INTERNAL_ERROR`

**`server/src/routes.ts`:**

- POST `/api/todos`: Zod parse → 400 VALIDATION_ERROR on failure, else `crypto.randomUUID()` + `new Date().toISOString()` → `createTodo(...)` → 201 JSON
- GET `/api/todos`: returns `getAllTodos()` as JSON
- PATCH and DELETE also present — ignore for this story

**`server/src/app.ts`:**

- `express.json()` middleware, router mounted, global error handler returns 500 `INTERNAL_ERROR`

**Existing tests (what's already green):**

- `db.test.ts`: table exists, columns correct, empty `getAllTodos()`
- `app.test.ts`: `GET /api/todos` returns 200 with `[]` on empty DB
- **Nothing covers POST or seeded GET.** That's what this story adds.

### Architecture Compliance (enforce these, don't change them)

- **`db.ts` is the ONLY module touching SQLite.** Don't import `better-sqlite3` from routes or tests that aren't db.test.ts or app.test.ts bootstrap.
- **camelCase transformation happens in `db.ts`** via `toTodo(row)`. Routes return `db.ts` output directly — no transformation at the API boundary.
- **Error response format:** always `{ error: { code, message } }`. Use `ERROR_CODES` constants, never inline strings.
- **Success response format:** direct resource — `GET` returns `Todo[]`, `POST` returns `Todo`. No `{ data: ... }` wrapping.
- **Dates:** ISO 8601 strings (`new Date().toISOString()`). Client formats for display; server stores as TEXT.
- **UUIDs:** `crypto.randomUUID()` — already imported in `routes.ts`.
- **Booleans in SQLite:** `0`/`1` integers; converted to `true`/`false` only at the `toTodo` boundary.
- **Route handlers:** try/catch not needed for synchronous errors — Express 5's async support + the global error handler catch throws. Current handlers are correct as-is.

### Test Strategy & Patterns

**Test file locations (co-located):**

- `server/src/db.test.ts` — extend existing file
- `server/src/app.test.ts` — extend existing file

**Supertest pattern (already established in app.test.ts):**

```ts
const response = await request(app).post('/api/todos').send({ description: 'Buy groceries' });
expect(response.status).toBe(201);
expect(response.body).toMatchObject({
  description: 'Buy groceries',
  completed: false,
});
expect(response.body.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
expect(new Date(response.body.createdAt).toISOString()).toBe(response.body.createdAt);
```

**DB setup pattern (already established in existing tests):**

- `path.join(os.tmpdir(), \`test-${Date.now()}.db\`)` for isolated temp DB
- `initDb(dbPath)` in `beforeAll` or `beforeEach`
- `getDb().close()` + `fs.rmSync` cleanup for `.db`, `-wal`, `-shm` files — **keep this**, do not drop WAL/SHM cleanup
- Import `app` from `./app.ts` (NOT `./index.ts`) for supertest so you don't start a listener

**Isolation between tests:**

- `db.test.ts` already uses `beforeEach`/`afterEach` (per-test fresh DB) — keep as-is
- `app.test.ts` uses `beforeAll`/`afterAll` (shared DB across tests) — **add a `beforeEach` that wipes the todos table** so POST tests don't bleed into GET tests and vice versa:
  ```ts
  beforeEach(() => {
    getDb().prepare('DELETE FROM todos').run();
  });
  ```

**Import extension convention:**

- The existing code uses explicit `.ts` extensions in imports (`import ... from './schema.ts'`). Match this — do not drop extensions or switch to `.js`.

**UUID regex for assertions:**

```
/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
```

### Technical Stack (locked — do not change)

- Node.js 18+, Express 5.2.x, better-sqlite3 12.8.x, Zod 3.25.x, Vitest 4.1.x, supertest 7.1.x
- TypeScript strict mode via `tsconfig.base.json`
- `"type": "module"` — ESM imports with explicit `.ts` extensions
- `tsx watch` for dev, `tsc` for build

### Anti-Patterns to Avoid

- Do NOT add a `services/` or `repositories/` layer — server stays flat.
- Do NOT wrap success responses in `{ data: ... }`.
- Do NOT add try/catch in route handlers for synchronous code — Express 5 + global error handler covers it.
- Do NOT add CORS middleware — Vite proxy handles dev, same-origin in prod.
- Do NOT use `@tailwindcss/postcss`, add auth, rate limiting, or session management.
- Do NOT validate `req.params.id` as a UUID in this story (deferred to 2.1/3.1).
- Do NOT fix the DELETE TOCTOU in this story (deferred to 3.1).
- Do NOT add a migration library — `CREATE TABLE IF NOT EXISTS` is sufficient.
- Do NOT add `utils/` or `helpers/` grab-bags.
- Do NOT introduce a logging library — `console.error` in the global handler is fine for MVP.

### Previous Story Intelligence (from 1.1)

Patterns established in Story 1.1 that carry forward:

- **DB init guard:** `getDbOrThrow()` — call-ordering protection; respect it.
- **Zod description bounds:** `.max(500)` cap — already in place.
- **Test file cleanup:** WAL + SHM files must be removed or subsequent runs can leak state.
- **Global Express error handler:** returns `500 INTERNAL_ERROR` — do not override per-route.
- **`PORT` parsing:** `Number(process.env.PORT) || 3001` — not string.
- **Directory auto-create in `initDb`:** honors arbitrary `DATABASE_PATH` values.
- **Deferred (do not pull into this story):** UUID format validation, DELETE TOCTOU, DATABASE_PATH error UX.

### MCP / Tooling Hints

- **Validate API contracts during implementation:** per user memory, use Postman MCP or `curl` to hit endpoints while the server is running (`npm run dev`). The smoke-test commands in Task 4 are good starting points.
- QA (tests) is integrated into this story — there is no separate testing phase.

### Project Structure Notes

- All work is in `server/src/`. No client changes.
- No new files are expected — you are extending `db.test.ts` and `app.test.ts`.
- If Task 1 reveals a gap and you must patch a production file, call it out in the Completion Notes with a minimal, surgical change.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 1.2]
- [Source: _bmad-output/planning-artifacts/architecture.md#API & Communication Patterns]
- [Source: _bmad-output/planning-artifacts/architecture.md#Data Architecture]
- [Source: _bmad-output/planning-artifacts/architecture.md#Implementation Patterns & Consistency Rules]
- [Source: _bmad-output/planning-artifacts/prd.md — FR17, FR18, FR10, FR12, NFR5, NFR7]
- [Source: _bmad-output/implementation-artifacts/1-1-project-foundation-and-app-shell.md — Review Findings, Completion Notes]
- [Source: _bmad-output/implementation-artifacts/deferred-work.md]

## Dev Agent Record

### Agent Model Used

claude-opus-4-7 (1M context)

### Debug Log References

- Baseline test run (pre-change): 4 tests passing across 2 files.
- Final test run: 17 tests passing across 2 files. Client workspace: 6 tests still passing (no regressions).
- Smoke test (DATABASE_PATH pointed at a tmp file):
  - `POST /api/todos` with `{"description":"smoke test"}` → `201`, body contained UUID `id`, `completed:false`, ISO `createdAt`.
  - `GET /api/todos` → `200` with the seeded todo in camelCase.
  - `POST /api/todos` with `{"description":""}` → `400` and `{"error":{"code":"VALIDATION_ERROR","message":"Description must not be empty"}}`.

### Completion Notes List

- **Task 1 verification:** All production code (`db.ts`, `routes.ts`, `schema.ts`, `app.ts`) already satisfied AC #1–#5 exactly as documented in the Dev Notes. No production rewrites needed.
- **Task 2 (`db.test.ts`):** Added unit tests for `createTodo`, `getTodoById` (hit + miss), `getAllTodos` DESC ordering, and the `toTodo` boolean transformation verified by flipping `completed` with a raw SQL UPDATE (per story guidance, not via `updateTodoCompleted` — that's Story 2.1). Kept the existing per-test temp-db `beforeEach`/`afterEach` cleanup unchanged.
- **Task 3 (`app.test.ts`):** Added POST describe block covering valid body, empty/whitespace/missing/non-string/over-500-char descriptions, and malformed JSON. Extended GET block with seeded-todos test asserting camelCase fields and `created_at DESC` ordering. Added the `beforeEach` table wipe called out in the story so tests are isolated. UUID regex lifted verbatim from Dev Notes.
- **Quality-gate gaps patched (minimal, surgical):**
  - `eslint.config.js`: `@typescript-eslint/no-unused-vars` was firing on the `_next` parameter of Express's 4-arg error handler in `app.ts`. Express requires the 4th parameter to be declared to recognize the middleware as an error handler, and the codebase already uses the `_`-prefix convention for intentionally-unused args. Configured the rule with `argsIgnorePattern: '^_'` / `varsIgnorePattern: '^_'` to honor the convention. This was needed to satisfy the Task 4 "zero lint errors" gate.
  - Prettier formatting drift in `server/src/db.ts`, `server/src/schema.ts`, and `client/src/App.tsx` (all carried over from Story 1.1) was cosmetic only — ran `prettier --write` on the four source files I touched or that `prettier --check` flagged. No behavior change.
- **Scope discipline:** No PATCH/DELETE tests added; no UUID-param validation, TOCTOU fix, or `DATABASE_PATH` hardening — all remain deferred per `deferred-work.md`.

### File List

- Modified: `server/src/db.test.ts` — added 5 new tests (`createTodo`, `getTodoById` hit, `getTodoById` miss, `getAllTodos` ordering, boolean transformation).
- Modified: `server/src/app.test.ts` — added POST describe block (7 tests), extended GET with seeded-ordering test, added `beforeEach` table wipe.
- Modified: `server/src/db.ts` — prettier auto-format only (no logic change).
- Modified: `server/src/schema.ts` — prettier auto-format only (no logic change).
- Modified: `client/src/App.tsx` — prettier auto-format only (no logic change).
- Modified: `eslint.config.js` — added `no-unused-vars` `_`-prefix ignore pattern so Express 4-arg error-handler signature lints clean.
- Modified: `_bmad-output/implementation-artifacts/sprint-status.yaml` — story status `ready-for-dev` → `in-progress` → `review`.

## Change Log

| Date       | Description                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------ |
| 2026-04-22 | Verified Story 1.1 production code satisfies AC #1–#5; no production rewrites needed.                        |
| 2026-04-22 | Extended `db.test.ts` and `app.test.ts` to cover POST, seeded GET, and `db.ts` query functions (AC #6).      |
| 2026-04-22 | Configured `@typescript-eslint/no-unused-vars` to allow `_`-prefixed args; applied Prettier to source files. |
| 2026-04-22 | All gates green: 17 server tests, 6 client tests, zero lint errors, clean Prettier, smoke test pass.         |
