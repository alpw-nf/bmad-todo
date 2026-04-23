# End-to-End Tests

Playwright specs that drive a real browser through the full app (client + server + database).

## Running

```bash
npm run test:e2e          # headless, list reporter
npm run test:e2e:ui       # Playwright UI mode
npm run test:e2e:headed   # visible browser window
```

The config auto-boots `npm run dev` (client on :5173, server on :3001) against an isolated
SQLite database at `e2e/.tmp/e2e-todos.db` via the `DATABASE_PATH` env var, so CI and local
runs do not clobber the dev database. In CI, `reuseExistingServer: false` forces a fresh boot.

On a fresh clone, install the browser binary once:

```bash
npx playwright install chromium
```

## Per-story convention

Every story that introduces new user-visible behavior adds or extends a `.spec.ts` here.
Name specs after the primary user flow, e.g.:

- `create-task.spec.ts` — Story 1.3
- `toggle-completion.spec.ts` — Story 2.1
- `delete-task.spec.ts` — Story 3.1

Keep specs lean. E2E covers integration seams — the component and hook tests own the
fine-grained validation branches. A spec should read like a user story, not a unit test.

## Test isolation

Each test resets DB state via the public API (`DELETE /api/todos/:id` for every todo
returned by `GET /api/todos`) in a `beforeEach` fixture. This keeps tests coupled to the
API contract, not SQLite internals.
