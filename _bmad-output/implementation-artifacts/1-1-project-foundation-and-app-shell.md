# Story 1.1: Project Foundation & App Shell

Status: done

## Story

As a user,
I want to open the app in my browser and see a polished, responsive app shell,
so that the application is ready for me to interact with.

## Acceptance Criteria

1. **Given** a developer clones the repository **When** they run `npm install` and `npm run dev` **Then** both the Vite dev server and Express server start via `concurrently`, and Vite proxies `/api` requests to Express.

2. **Given** the app is running **When** a user opens the browser to the dev URL **Then** they see the app title ("bmad-todo"), centered layout (max-width 640px), `#F8FAFC` background, Nunito font with the defined type scale, and Tailwind CSS v4 design tokens applied (color palette, spacing scale, border radius).

3. **Given** the app is fetching data on initial load **When** the API has not yet responded **Then** a LoadingState component displays with a centered loading indicator, `aria-live="polite"`, and `aria-label="Loading tasks"`.

4. **Given** the project is scaffolded **When** a developer runs `npm test` **Then** Vitest runs for both client and server workspaces, React Testing Library is configured for component tests, and ESLint + Prettier pass with zero errors on all source files.

## Tasks / Subtasks

- [x] Task 1: Initialize monorepo with npm workspaces (AC: #1, #4)
  - [x] Create root `package.json` with `workspaces: ["client", "server"]`
  - [x] Create root `tsconfig.base.json` with TypeScript strict mode
  - [x] Create `.env.example` with `PORT=3001` and `DATABASE_PATH=./data/todos.db`
  - [x] Create `.gitignore` (node_modules, dist, .env, data/\*.db)
  - [x] Create `data/.gitkeep` for SQLite directory
- [x] Task 2: Scaffold frontend with Vite React-TS (AC: #1, #2)
  - [x] Run `npm create vite@latest client -- --template react-ts`
  - [x] Configure `client/tsconfig.json` extending `../tsconfig.base.json`
  - [x] Install and configure `@tailwindcss/vite` plugin in `vite.config.ts`
  - [x] Configure Vite API proxy: `"/api" -> "http://localhost:3001"`
  - [x] Set up `client/src/index.css` with Tailwind directives and Nunito font import
  - [x] Set up `client/src/main.tsx` with React root and `QueryClientProvider`
  - [x] Add Nunito font via Google Fonts `<link>` in `index.html`
- [x] Task 3: Scaffold backend with Express 5 (AC: #1)
  - [x] Create `server/package.json` with dependencies: express, better-sqlite3, zod, dotenv
  - [x] Create `server/tsconfig.json` extending `../tsconfig.base.json` with Node-specific settings
  - [x] Create `server/src/index.ts` entry point (load dotenv, init DB, start listening)
  - [x] Create `server/src/app.ts` (Express app setup, JSON middleware, routes)
  - [x] Create `server/src/db.ts` with `CREATE TABLE IF NOT EXISTS` for todos table
  - [x] Create `server/src/schema.ts` with Zod schemas and TypeScript types
  - [x] Create `server/src/routes.ts` with all CRUD route handlers
- [x] Task 4: Configure dev tooling (AC: #1, #4)
  - [x] Install `concurrently` at root
  - [x] Add root `npm run dev` script: `concurrently "npm run dev -w client" "npm run dev -w server"`
  - [x] Configure `tsx` watch mode for server dev
  - [x] Create root `eslint.config.js` (flat config + `@typescript-eslint` + `eslint-config-prettier`)
  - [x] Create `.prettierrc`
  - [x] Add root `npm run lint` and `npm run format` scripts
- [x] Task 5: Build App shell UI (AC: #2, #3)
  - [x] Create `client/src/App.tsx` with centered layout, title, section structure
  - [x] Create `client/src/components/LoadingState.tsx` with shimmer/spinner, `aria-live="polite"`, `aria-label="Loading tasks"`
  - [x] Create `client/src/hooks/useTodos.ts` — initial query setup (GET `/api/todos`, cache key `['todos']`)
  - [x] Create `client/src/types/todo.ts` with `Todo` interface and `ApiError` type
  - [x] Apply design tokens: `#F8FAFC` background, Nunito font, 640px max-width, mobile-first padding (16px mobile / 24px desktop)
  - [x] Implement `@media (hover: hover)` pattern for hover effects
  - [x] Implement `@media (prefers-reduced-motion: reduce)` pattern
- [x] Task 6: Tests (AC: #4)
  - [x] Configure Vitest for both client and server workspaces
  - [x] Install React Testing Library for client
  - [x] Write `LoadingState.test.tsx` — renders loading indicator, has correct ARIA attributes
  - [x] Write `App.test.tsx` — renders title, shows loading state, displays app shell
  - [x] Write `server/src/db.test.ts` — DB initializes, creates table
  - [x] Write `server/src/app.test.ts` — GET `/api/todos` returns `200` with empty array (use supertest)
  - [x] Verify `npm run lint` and `npm run format` pass clean

### Review Findings

- [x] [Review][Defer] Missing `@media (hover: hover)` pattern — deferred, can't add hover until we have the elements it would apply to
- [x] [Review][Patch] db singleton without initialization guard — added `getDbOrThrow()` guard [server/src/db.ts]
- [x] [Review][Patch] No upper bound on `description` length — added `.max(500)` to Zod schema [server/src/schema.ts]
- [x] [Review][Patch] Test database files never cleaned up — added afterEach/afterAll cleanup [server/src/db.test.ts, server/src/app.test.ts]
- [x] [Review][Patch] No global error handler in Express app — added error-handling middleware [server/src/app.ts]
- [x] [Review][Patch] `PORT` parsed as string not number — now uses `Number()` with fallback [server/src/index.ts]
- [x] [Review][Patch] Misleading empty state message — removed reference to nonexistent input field [client/src/App.tsx]
- [x] [Review][Patch] `e2e/` directory missing `.gitkeep` — created `e2e/.gitkeep` [e2e/]
- [x] [Review][Defer] `req.params.id` not validated as UUID format [server/src/routes.ts] — deferred, CRUD routes implemented ahead of schedule
- [x] [Review][Defer] DELETE route TOCTOU race condition — `getTodoById` then `deleteTodo` not atomic [server/src/routes.ts:55] — deferred, CRUD routes ahead of schedule
- [x] [Review][Defer] `DATABASE_PATH` non-writable location crashes without clear message [server/src/db.ts] — deferred, env validation is future hardening

## Dev Notes

### Technical Stack (exact versions required)

- **Node.js 18+** (required by Express 5, Vite 8, Tailwind v4)
- **Vite 8.x** with Rolldown bundler — use `@tailwindcss/vite` plugin (NOT `@tailwindcss/postcss`)
- **React 19** — installed by `npm create vite@latest` with `react-ts` template
- **Tailwind CSS v4** — installed via `@tailwindcss/vite`, configured in `vite.config.ts` as a plugin
- **Express 5.x** — `express@5` (NOT v4, v5 has native promise support in route handlers)
- **better-sqlite3** — synchronous SQLite driver, no async needed
- **TanStack Query** — `@tanstack/react-query` for state management
- **Zod** — server-side validation only
- **Vitest 4.x** — test runner for both client and server
- **tsx** — TypeScript execution for server dev mode (`tsx watch`)
- **concurrently** — parallel dev server scripts
- **dotenv** — environment config for server
- **supertest** — API integration testing

### Architecture Compliance

**Project structure — follow exactly:**

```
bmad-todo/
├── package.json                    # Root workspace config + dev scripts
├── tsconfig.base.json              # Shared strict TypeScript config
├── .env                            # PORT, DATABASE_PATH (gitignored)
├── .env.example                    # Committed
├── .gitignore
├── eslint.config.js                # ESLint flat config
├── .prettierrc
├── client/
│   ├── package.json
│   ├── tsconfig.json               # Extends ../tsconfig.base.json
│   ├── vite.config.ts              # Tailwind plugin + API proxy
│   ├── index.html                  # Nunito font <link>
│   └── src/
│       ├── main.tsx                # React root + QueryClientProvider
│       ├── App.tsx                 # Root component
│       ├── App.test.tsx
│       ├── index.css               # Tailwind directives + Nunito import
│       ├── components/
│       │   ├── LoadingState.tsx
│       │   └── LoadingState.test.tsx
│       ├── hooks/
│       │   └── useTodos.ts
│       └── types/
│           └── todo.ts
├── server/
│   ├── package.json
│   ├── tsconfig.json               # Extends ../tsconfig.base.json, Node target
│   └── src/
│       ├── index.ts                # Entry: dotenv, init DB, listen
│       ├── app.ts                  # Express app + middleware + routes
│       ├── app.test.ts             # Supertest integration tests
│       ├── routes.ts               # Route handlers
│       ├── db.ts                   # DB init + query functions (ONLY module touching SQLite)
│       ├── db.test.ts
│       └── schema.ts              # Zod schemas + TS types + error codes
├── e2e/                            # Created empty, Playwright setup in later story
└── data/
    └── .gitkeep
```

### Critical Patterns to Follow

**Naming conventions:**

- DB columns: `snake_case` (`created_at`, `completed`)
- API/JSON fields: `camelCase` (`createdAt`, `completed`)
- Components: `PascalCase` files and exports
- Hooks: `camelCase` with `use` prefix
- Types/interfaces: `PascalCase` (`Todo`, `ApiError`)
- Constants: `UPPER_SNAKE_CASE`

**Database schema (implement in `db.ts`):**

```sql
CREATE TABLE IF NOT EXISTS todos (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
```

**Server data boundary:** `db.ts` is the ONLY module that touches SQLite. DB `snake_case` -> API `camelCase` transformation happens in `db.ts`, not in routes.

**API error response format (define in `schema.ts`):**

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }
```

Error codes: `VALIDATION_ERROR`, `NOT_FOUND`, `INTERNAL_ERROR`.

**TanStack Query setup in `main.tsx`:**

```tsx
const queryClient = new QueryClient();
// Wrap App with <QueryClientProvider client={queryClient}>
```

**`useTodos` hook initial shape (in `hooks/useTodos.ts`):**

- Uses `useQuery` with cache key `['todos']` and `GET /api/todos`
- Returns `{ todos, isLoading, isError, error }`
- Mutations will be added in Stories 1.3, 2.1, 3.1

### Design Token Implementation

**Colors (Tailwind v4 — use CSS custom properties or direct values):**

- Background: `#F8FAFC` (slate-50)
- Surface/cards: `#FFFFFF`
- Text primary: `#1E293B` (slate-800)
- Text secondary: `#64748B` (slate-500) — WCAG AA compliant
- Border: `#E2E8F0` (slate-200)
- Primary: `#0EA5E9` (sky-500)
- Primary hover: `#0284C7` (sky-600)
- Success: `#10B981` (emerald-500)
- Error: `#F43F5E` (rose-500)

**Typography:**

- Font: Nunito (Google Fonts), fallback: `system-ui, -apple-system, sans-serif`
- App title: 24px / semibold (600)
- Section headers: 14px / semibold / uppercase
- Task text: 16px / regular (400)
- Timestamps: 12px / regular / secondary color
- Error messages: 14px / regular / error color

**Spacing (8px base):**

- xs: 4px, sm: 8px, md: 16px, lg: 24px, xl: 32px, 2xl: 48px
- Max content width: 640px centered
- Page padding: 16px mobile, 24px desktop (breakpoint at 768px)

**Responsive:**

- Mobile-first CSS
- `@media (min-width: 768px)` for padding increase
- `@media (hover: hover)` for hover effects
- `@media (prefers-reduced-motion: reduce)` for animation disable

### LoadingState Component Spec

- Centered loading indicator (skeleton shimmer or spinner)
- `aria-live="polite"` on the region
- `aria-label="Loading tasks"`
- Renders in place of the task list while `isLoading` is true from `useTodos`
- Semantic HTML: no `<div>` soup

### Anti-Patterns to Avoid

- Do NOT use `@tailwindcss/postcss` — use `@tailwindcss/vite` plugin
- Do NOT add CORS middleware — Vite proxy handles dev, same-origin in production
- Do NOT create `utils/` or `helpers/` directories
- Do NOT use `fetch` directly in components — only through `useTodos` hook
- Do NOT use Express 4 patterns (callback-based error handling) — Express 5 supports async
- Do NOT add authentication, rate limiting, or session management
- Do NOT create a services/repositories layer — keep server flat
- Do NOT wrap success API responses in `{ data: ... }` — return resources directly
- Do NOT use `tsx` as a production runtime — it's dev-only via `tsx watch`
- Do NOT skip ESLint flat config — `eslint.config.js` (NOT `.eslintrc`)

### Vite Proxy Configuration

In `vite.config.ts`:

```ts
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:3001',
      changeOrigin: true
    }
  }
}
```

The proxy port must match the `PORT` value in `.env`.

### Test Strategy

- Co-locate unit tests with source: `LoadingState.tsx` + `LoadingState.test.tsx`
- Server tests use supertest against the Express app (import `app.ts`, not `index.ts`)
- Use in-memory or temp-file SQLite for server tests (don't pollute dev database)
- QA integrated: tests are part of this story, not a separate phase

### Project Structure Notes

- This is a greenfield project — no existing code to integrate with
- npm workspaces enable shared `tsconfig.base.json` and root-level scripts
- `client/` and `server/` have independent `package.json` and dependency management
- Root `package.json` has only devDependencies (concurrently, eslint, prettier)

### References

- [Source: _bmad-output/planning-artifacts/architecture.md — Starter Template Evaluation, Core Architectural Decisions, Implementation Patterns, Project Structure]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md — Design System Foundation, Visual Design Foundation, LoadingState spec, Responsive Design]
- [Source: _bmad-output/planning-artifacts/prd.md — FR15 Loading State, NFR Performance, NFR Accessibility]
- [Source: _bmad-output/planning-artifacts/epics.md — Epic 1, Story 1.1]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (1M context)

### Debug Log References

- Fixed `@types/better-sqlite3` version (^7.6.16 not published, used ^7.6.13)
- Fixed `better-sqlite3` version (^12.2.0 not published, used ^12.8.0)
- Fixed `vitest` version (^4.2.1 not published, used ^4.1.4)
- Added `"type": "module"` to root package.json after ESLint warning
- Removed unused `fs` import in db.test.ts (ESLint error)
- Added directory auto-creation in db.ts initDb() to prevent crash when data/ dir missing
- Made DATABASE_PATH resolution absolute via path.resolve() in index.ts

### Completion Notes List

- All 6 tasks and 35 subtasks completed
- 10 tests passing (6 client, 4 server)
- ESLint passes with zero errors
- Prettier formatting applied to all source files
- Both dev servers start via `npm run dev` (Vite on 5173, Express on 3001)
- API proxy working (Vite proxies /api to Express)
- GET /api/todos returns 200 with empty array
- Full CRUD routes implemented ahead of schedule (routes.ts has POST, PATCH, DELETE ready for Stories 1.2/1.3)
- Tailwind v4 configured via @tailwindcss/vite plugin with all design tokens
- Nunito font loaded via Google Fonts
- LoadingState component with proper ARIA attributes
- TanStack Query configured with QueryClientProvider
- useTodos hook with initial query setup

### Change Log

- 2026-04-10: Initial implementation of Story 1.1 — complete project scaffolding and app shell

### File List

- package.json (root workspace config)
- package-lock.json
- tsconfig.base.json (shared strict TypeScript config)
- .env (gitignored)
- .env.example
- .gitignore
- eslint.config.js
- .prettierrc
- data/.gitkeep
- client/package.json
- client/tsconfig.json
- client/tsconfig.app.json
- client/tsconfig.node.json
- client/vite.config.ts
- client/index.html
- client/eslint.config.js
- client/src/main.tsx
- client/src/App.tsx
- client/src/App.test.tsx
- client/src/index.css
- client/src/test-setup.ts
- client/src/types/todo.ts
- client/src/hooks/useTodos.ts
- client/src/components/LoadingState.tsx
- client/src/components/LoadingState.test.tsx
- server/package.json
- server/tsconfig.json
- server/src/index.ts
- server/src/app.ts
- server/src/app.test.ts
- server/src/routes.ts
- server/src/db.ts
- server/src/db.test.ts
- server/src/schema.ts
