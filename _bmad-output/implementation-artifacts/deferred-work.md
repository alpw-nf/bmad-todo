# Deferred Work

## Deferred from: code review of 1-1-project-foundation-and-app-shell (2026-04-22)

- `req.params.id` not validated as UUID format in PATCH/DELETE route handlers (`server/src/routes.ts`) — CRUD routes were implemented ahead of schedule; validate when those stories are formally developed
- DELETE route has a TOCTOU race condition — `getTodoById` check then `deleteTodo` is not atomic; `deleteTodo` return value should be used instead (`server/src/routes.ts:55-66`) — address when Story 3.1 (Delete Tasks) is developed
- `DATABASE_PATH` pointing to non-writable location crashes with raw better-sqlite3 error instead of a clear startup message (`server/src/db.ts`) — env validation is a future hardening concern
- Missing `@media (hover: hover)` pattern in CSS — can't add hover until we have the elements it would apply to; implement when interactive elements are introduced

## Deferred from: code review of 1-3-create-and-view-tasks-end-to-end (2026-04-22)

- No user-visible error feedback when an `addTodo` mutation fails (`client/src/hooks/useTodos.ts:14-38`, `client/src/components/TaskInput.tsx:16-22`) — Story 3.3 owns inline error messaging and retry UX; current silent-rollback is explicitly allowed by the spec.
- Concurrent-mutation rollback snapshot discards sibling in-flight optimistic rows (`client/src/hooks/useTodos.ts:23-35`) — will matter once 2.1 toggle + 3.1 delete introduce more concurrent mutations; fix requires moving from snapshot rollback to targeted optimistic-row removal.
- DST boundary can flip `formatDate` `dayDiff` by one, mislabelling "Today"/"Yesterday" across spring-forward and fall-back (`client/src/utils/formatDate.ts:27`) — spec explicitly said "exact DST/midnight edge left to follow-up if complex — do not over-engineer."
- `formatDate` renders the literal string "Invalid Date" for malformed ISO input with no guard (`client/src/utils/formatDate.ts:22`) — server guarantees ISO format today; add a guard when client-side resilience becomes a broader concern.
- `TaskRow` entrance animation replays on mount whenever an optimistic key is swapped for a server id, and for all rows on a full page reload (`client/src/components/TaskRow.tsx:10`, `client/src/index.css:51`) — UX tuning; revisit alongside empty-state/entry animations in Story 3.2.
- `TaskInput` has no `maxLength` cap on the text input (`client/src/components/TaskInput.tsx:30-42`) — client-side length UX is Story 3.3; server Zod validation is the backstop today.

## Deferred from: code review of 1-2-backend-api-and-database-for-task-management (2026-04-22)

- `beforeEach` `DELETE FROM todos` does not reset sequences or future tables (`server/src/app.test.ts:19-21`) — works today; revisit when schema grows
- Ordering is nondeterministic for equal `created_at` values — needs secondary sort key in `getAllTodos` (`server/src/db.ts`); out of scope for 1.2
- No duplicate-id (PK collision) test for `createTodo` (`server/src/db.test.ts`) — add alongside proper error-mapping work
- No non-object root-body tests (array / null / string) on `POST /api/todos` (`server/src/app.test.ts`) — extra coverage beyond AC #5
- No assertion that trimmed description is persisted trimmed (`'  hi  '` → `'hi'`) (`server/src/app.test.ts`)
- No explicit `description: null` test on POST (`server/src/app.test.ts`)
- No missing-`Content-Type` test on POST (`server/src/app.test.ts`)
- No oversized-payload / 413 path test on POST (`server/src/app.test.ts`) — Express default body limit behavior
- No empty-string `id` or `description` test for direct `createTodo` (`server/src/db.test.ts`) — production always goes through Zod
- Windows WAL/SHM file-lock cleanup flake (`server/src/db.test.ts`, `server/src/app.test.ts`) — platform-specific, pre-existing since Story 1.1
