# Deferred Work

## Deferred from: code review of 1-1-project-foundation-and-app-shell (2026-04-22)

- `req.params.id` not validated as UUID format in PATCH/DELETE route handlers (`server/src/routes.ts`) — CRUD routes were implemented ahead of schedule; validate when those stories are formally developed
- DELETE route has a TOCTOU race condition — `getTodoById` check then `deleteTodo` is not atomic; `deleteTodo` return value should be used instead (`server/src/routes.ts:55-66`) — address when Story 3.1 (Delete Tasks) is developed
- `DATABASE_PATH` pointing to non-writable location crashes with raw better-sqlite3 error instead of a clear startup message (`server/src/db.ts`) — env validation is a future hardening concern
- Missing `@media (hover: hover)` pattern in CSS — can't add hover until we have the elements it would apply to; implement when interactive elements are introduced
