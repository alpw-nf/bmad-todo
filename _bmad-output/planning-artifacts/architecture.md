---
stepsCompleted:
  - 1
  - 2
  - 3
  - 4
  - 5
  - 6
  - 7
  - 8
lastStep: 8
status: 'complete'
completedAt: '2026-04-10'
inputDocuments:
  - prd.md
  - prd-validation-report.md
  - ux-design-specification.md
workflowType: 'architecture'
project_name: 'bmad-todo'
user_name: 'Alpw'
date: '2026-04-09'
---

# Architecture Decision Document

_This document builds collaboratively through step-by-step discovery. Sections are appended as we work through each architectural decision together._

## Project Context Analysis

### Requirements Overview

**Functional Requirements:**

18 FRs across 7 categories covering a complete CRUD lifecycle for todo items:

- **Task Management (FR1-5):** Create, view, complete, uncomplete, delete — standard CRUD operations
- **Task Data (FR6-7):** Each todo stores description, completion status, and auto-generated creation timestamp
- **Task Organization (FR8-9):** Active and completed todos displayed in separate, visually distinct sections
- **Input Validation (FR10-11):** Client-side and server-side rejection of empty/whitespace-only input with inline error feedback
- **Data Persistence (FR12-13):** All data persists across browser sessions via backend API
- **UI States (FR14-16):** Explicit empty, loading, and error states required
- **API (FR17-18):** REST API with JSON responses and standard HTTP status codes

Architecturally, these requirements describe a thin data layer with no business logic beyond validation. The frontend carries the complexity — optimistic updates, state management, animations, and multiple UI states.

**Non-Functional Requirements:**

- **Performance:** Optimistic UI updates < 16ms, server operations < 500ms, initial page load < 1 second. Failed server operations must revert optimistic changes and show error state.
- **Security:** Server-side input validation, reject malformed requests. No auth or encryption in MVP.
- **Accessibility:** WCAG 2.1 AA — semantic HTML, keyboard navigation, sufficient contrast, ARIA labels, `prefers-reduced-motion` support.

The performance NFRs drive the most architectural impact: optimistic UI requires a frontend state management approach that can apply changes immediately, track pending server operations, and roll back on failure.

**Scale & Complexity:**

- Primary domain: Full-stack web (SPA + REST API)
- Complexity level: Low
- Estimated architectural components: ~4 (frontend app, API layer, data persistence, shared types/contracts)

### Technical Constraints & Dependencies

- Greenfield project — no legacy code, no existing database, no migration concerns
- No authentication — single anonymous user, no session management
- No offline support — network connectivity required
- No real-time features — standard request/response only
- No SEO — SPA without server-side rendering
- Modern evergreen browsers only (Chrome, Firefox, Safari, Edge)
- Responsive design required (desktop + mobile) with mobile-first CSS approach

### Cross-Cutting Concerns Identified

- **Optimistic UI & error recovery** — affects every user action (create, toggle, delete). Requires consistent patterns for immediate UI update, background sync, and rollback.
- **Animation system** — 10+ defined state transitions with consistent timing/easing. Must respect `prefers-reduced-motion`. Affects all interactive components.
- **Accessibility** — semantic HTML structure, ARIA attributes, keyboard focus management, screen reader announcements (`aria-live`), contrast compliance. Touches every component.
- **Responsive design** — mobile-first with 2 breakpoints (768px, 1024px). Same layout at all sizes, only padding adjusts. Minimal architectural impact but needs consistent implementation.
- **API contract** — clean separation between frontend and backend. REST endpoints for CRUD operations with JSON payloads and standard HTTP status codes. Shared understanding of the todo data model.

## Starter Template Evaluation

### Primary Technology Domain

Full-stack web application (SPA frontend + REST API backend) based on project requirements analysis. User preferences: TypeScript, React, Express. Local development with eventual Docker deployment.

### Starter Options Considered

**Option 1: Vite React-TS template (frontend) + manual Express setup (backend)**

Two separate scaffolds in a single repository: `npm create vite@latest` for the frontend, manually configured Express backend. This is the standard approach for React + Express projects — there is no widely-adopted single starter that combines both with current versions.

- Pros: Each part uses the official, well-maintained tooling. Full control over backend structure. Clean separation.
- Cons: Backend requires manual TypeScript/build setup (straightforward but not scaffolded).

**Option 2: Full-stack monorepo starters (T3, create-t3-app, etc.)**

- These target Next.js, tRPC, Prisma — opinionated toward a different stack. Not aligned with React SPA + Express preference.
- Rejected: Wrong architectural foundation for the chosen stack.

**Option 3: Express TypeScript community starters (e.g., typescript-express-starter)**

- These scaffold an Express backend with various ORM/auth options.
- Rejected: Add unnecessary complexity (JWT, Prisma, Swagger, rate limiting) for a simple todo API. More to remove than to add.

### Selected Approach: Vite React-TS + Manual Express Backend

**Rationale:** The Vite official template provides a production-quality React + TypeScript foundation with zero configuration debt. Express is simple enough that manual setup is cleaner than stripping down an opinionated starter. This gives us full control over both halves with no unnecessary dependencies.

**Project Structure:**

```
bmad-todo/
├── client/             # Vite + React + TypeScript frontend
├── server/             # Express + TypeScript backend
├── package.json        # Root workspace config
├── tsconfig.base.json  # Shared TypeScript config
├── Dockerfile          # Multi-stage build (client → server → runtime)
├── docker-compose.yml  # Services, network, volumes, profiles (dev/test)
└── .dockerignore       # Build-context exclusions
```

**Frontend Initialization Command:**

```bash
npm create vite@latest client -- --template react-ts
```

**Architectural Decisions Provided by Starter:**

**Language & Runtime:**

- TypeScript (strict mode) across frontend and backend
- Node.js 18+ (required by Express 5, Vite 8, Tailwind v4)

**Frontend Stack:**

- Vite 8.x — build tooling with Rolldown bundler (Rust-based, 10-30x faster builds)
- React 19 — UI framework
- Tailwind CSS v4 — utility-first styling via `@tailwindcss/vite` plugin (aligned with UX spec's utility-first design system)

**Backend Stack:**

- Express 5.x — REST API framework
- better-sqlite3 — synchronous SQLite driver, zero-config database stored as a single file. Ideal for local-only development with no external database server.
- tsx — TypeScript execution for development

**Testing Framework:**

- Vitest 4.x — unit and integration tests (native Vite, Jest-compatible API)
- React Testing Library — component testing
- Playwright 1.50+ — end-to-end testing against real browsers

**Code Organization:**

- npm workspaces for shared TypeScript configuration
- Client/server separation with independent dependency management
- Shared types possible via workspace references

**Development Experience:**

- Vite dev server with HMR (frontend)
- tsx watch mode (backend)
- Single `npm run dev` command to start both

**Note:** Project initialization using these commands should be the first implementation story.

## Core Architectural Decisions

### Decision Priority Analysis

**Critical Decisions (Block Implementation):**

- State management: TanStack Query (drives optimistic UI pattern)
- Data validation: Zod on server, manual on client
- API error format: `{ error: { code, message } }` with three error codes

**Important Decisions (Shape Architecture):**

- UUID via `crypto.randomUUID()` for todo IDs (enables client-side ID generation for optimistic UI)
- Vite proxy in dev, Express serves static build in production
- REST endpoints under `/api/todos` with PATCH for partial updates
- Flat component structure with `useTodos` custom hook
- Nunito font for friendly, playful tone
- `concurrently` for parallel dev scripts
- dotenv for environment configuration

**Deferred Decisions (Post-MVP):**

- CI/CD pipeline
- Monitoring and logging
- Hosting strategy

_(Docker configuration was promoted to active scope on 2026-04-27 — see Infrastructure & Deployment → Containerization. Originally deferred at MVP planning.)_

**Code Quality Tooling:**

- ESLint with flat config (`eslint.config.js`) + `@typescript-eslint/eslint-plugin` + `@typescript-eslint/parser`
- Prettier (`.prettierrc`) + `eslint-config-prettier` to avoid rule conflicts
- Root-level `npm run lint` and `npm run format` scripts

### Data Architecture

**Database:** better-sqlite3 (decided in Step 3)

**Schema:**

```sql
CREATE TABLE todos (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
```

- IDs: UUID generated via `crypto.randomUUID()` — client generates before sending to server, enabling seamless optimistic UI
- Timestamps: ISO 8601 strings in `created_at`
- Boolean: SQLite integer (0/1) for `completed`

**Validation:** Zod on the server for structured schema validation and typed error responses. Manual validation on the client (`trim().length > 0`) since the only client-side rule is non-empty input.

**Migration:** `CREATE TABLE IF NOT EXISTS` executed on server startup. No migration library at MVP scale — schema is a single table with four columns.

### Authentication & Security

**Authentication:** None in MVP (per PRD).

**CORS:** Not needed. Vite dev server proxies `/api` requests to Express during development. In production, Express serves the built frontend static files and the API from the same origin.

**Input sanitization:** No server-side HTML sanitization. React escapes all text content by default — since `dangerouslySetInnerHTML` is never used, stored markup in descriptions is rendered as plain text. Zod validates shape and constraints; React handles output encoding.

**API security:** Server-side Zod validation rejects malformed requests with structured error responses. No rate limiting, encryption, or session management in MVP.

### API & Communication Patterns

**Endpoint Design:**

| Operation | Method | Endpoint         | Request Body      | Response                                  |
| --------- | ------ | ---------------- | ----------------- | ----------------------------------------- |
| List all  | GET    | `/api/todos`     | —                 | `200: Todo[]`                             |
| Create    | POST   | `/api/todos`     | `{ description }` | `201: Todo`                               |
| Toggle    | PATCH  | `/api/todos/:id` | `{ completed }`   | `200: Todo`                               |
| Delete    | DELETE | `/api/todos/:id` | —                 | `204: No Content`                         |
| Health    | GET    | `/api/health`    | —                 | `200: HealthStatus` / `503: HealthStatus` |

`HealthStatus` shape: `{ status: "ok" \| "degraded", db: "ok" \| "fail", timestamp: ISO8601 string }`. Used by Docker `HEALTHCHECK` and Compose `healthcheck` to gate container readiness.

- `/api` prefix separates API routes from static file serving
- PATCH for toggle (single field update, not full resource replacement)
- Server generates `id` and `created_at`, returns complete todo on create so client can reconcile optimistic state

**Error Response Format:**

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Description must not be empty"
  }
}
```

Error codes: `VALIDATION_ERROR`, `NOT_FOUND`, `INTERNAL_ERROR`.

### Frontend Architecture

**State Management:** TanStack Query. The entire app is server-state-driven — todos live on the server, the frontend is a synchronized view. TanStack Query provides optimistic updates via `onMutate`/`onError`/`onSettled` callbacks, automatic cache management, and built-in loading/error states. This directly satisfies the < 16ms optimistic UI requirement with structured rollback on failure.

**Routing:** None. The app is a single view — one input, one list, two sections. No router dependency in MVP.

**Component Architecture:** Functional components with hooks, one component per file in a flat `components/` directory. Seven components total (TaskInput, TaskRow, CompletionToggle, SectionHeader, EmptyState, LoadingState, ErrorState). TanStack Query logic extracted into a `hooks/useTodos.ts` custom hook exposing `todos`, `addTodo`, `toggleTodo`, `deleteTodo`, and associated loading/error states.

**Font:** Nunito — rounded, friendly sans-serif aligned with the UX spec's "fun and celebratory" emotional goal. Fallback: `system-ui, -apple-system, sans-serif`.

### Infrastructure & Deployment

**Development Scripts:** `concurrently` runs Vite dev server and Express (tsx watch) in parallel from a single root `npm run dev` command.

**Environment Configuration:** dotenv from day one. `.env` file with `PORT`, `DATABASE_PATH`, `NODE_ENV`, and any other environment-specific values. `.env.example` committed to the repo as documentation. Docker Compose profiles (`dev`, `test`) layer environment overrides on top of `.env` for containerized runs.

**Containerization (Epic 4):** Single root-level multi-stage `Dockerfile` builds the client (Vite), builds the server (TypeScript), then assembles a slim Node runtime image running as a non-root user with a `HEALTHCHECK` directive against `/api/health`. `docker-compose.yml` orchestrates the `app` service with a named volume (`todo-data`) for SQLite persistence, a defined network for future multi-container expansion, and Compose profiles (`dev`, `test`) selecting environment-specific values. Express continues to serve the static client build alongside the API on a single port — no nginx introduced.

**Deferred:** CI/CD pipeline, monitoring/logging, and hosting strategy remain deferred to post-MVP.

### Decision Impact Analysis

**Implementation Sequence:**

1. Project scaffolding (Vite + Express + workspaces + dotenv + concurrently)
2. Database init script + Zod schema definition
3. Express API endpoints with Zod validation
4. React app shell + Nunito font + Tailwind configuration
5. `useTodos` hook with TanStack Query (queries + mutations + optimistic updates)
6. UI components consuming the hook
7. Error handling, loading states, animations

**Cross-Component Dependencies:**

- TanStack Query ↔ API endpoints: mutation hooks must match endpoint contracts exactly
- Zod schemas ↔ API responses: server validation shapes the error responses the frontend handles
- UUID generation ↔ optimistic UI: client generates IDs so TanStack Query can insert optimistic cache entries before server confirms
- Vite proxy ↔ Express: dev proxy config must match the Express server port from `.env`

## Implementation Patterns & Consistency Rules

### Pattern Categories Defined

**Critical Conflict Points Identified:** 12 areas where AI agents could make different choices, now standardized below.

### Naming Patterns

**Database Naming:**

- Table names: plural `snake_case` (`todos`)
- Column names: `snake_case` (`created_at`, `completed`)
- No foreign keys in MVP — if added later, format: `{table}_id`

**API/JSON Naming:**

- All JSON fields: `camelCase` (`createdAt`, `completed`, `description`)
- Server transforms DB `snake_case` → API `camelCase` at the query layer
- URL paths: lowercase plural nouns (`/api/todos`)
- URL parameters: `:id` format

**Code Naming:**

- Components: `PascalCase` files and exports (`TaskRow.tsx` → `export function TaskRow`)
- Hooks: `camelCase` with `use` prefix (`useTodos.ts` → `export function useTodos`)
- Utilities: `camelCase` files and exports (`formatDate.ts` → `export function formatDate`)
- Types/interfaces: `PascalCase` (`Todo`, `ApiError`)
- Constants: `UPPER_SNAKE_CASE` (`API_BASE_URL`)
- Files match their default export casing

### Structure Patterns

**Test Organization:**

- Unit/component tests: co-located with source (`TaskRow.tsx` + `TaskRow.test.tsx` in same directory)
- E2E tests: top-level `e2e/` directory (tests span the full stack)

**Server Organization (flat):**

- `server/src/routes.ts` — all Express route handlers
- `server/src/db.ts` — database init + query functions
- `server/src/schema.ts` — Zod schemas and TypeScript types
- `server/src/app.ts` — Express app setup and middleware
- `server/src/index.ts` — server entry point (listen)

**Client Organization (flat components):**

- `client/src/components/` — one file per component (`TaskInput.tsx`, `TaskRow.tsx`, etc.)
- `client/src/hooks/` — custom hooks (`useTodos.ts`)
- `client/src/types/` — shared TypeScript types if needed
- `client/src/App.tsx` — root component composing all sections

### Format Patterns

**API Response Formats:**

- Success: direct response body (no wrapper). `GET /api/todos` → `Todo[]`. `POST /api/todos` → `Todo`.
- Error: `{ error: { code: string, message: string } }` with appropriate HTTP status code
- Delete: `204 No Content` with empty body

**Data Formats:**

- Dates: ISO 8601 strings throughout (`2026-04-10T14:30:00.000Z`). Client formats for display.
- Booleans in JSON: `true`/`false` (transformed from SQLite 0/1 at the server layer)
- Null fields: omit from response rather than sending `null`
- IDs: UUID strings

### Communication Patterns

**State Management (TanStack Query):**

- All server state accessed through `useTodos` hook — no direct fetch calls in components
- Cache key: `['todos']` for the todo list query
- Mutations follow standardized pattern:
  - `onMutate`: snapshot cache → apply optimistic change → return snapshot
  - `onError`: restore snapshot from context → surface error state
  - `onSettled`: invalidate `['todos']` query to re-sync with server
- All three mutations (create, toggle, delete) use this identical structure

**Component Communication:**

- Props down, callbacks up — standard React unidirectional data flow
- No prop drilling beyond one level — if needed, the hook provides the data directly
- No context providers beyond TanStack Query's `QueryClientProvider`

### Process Patterns

**Error Handling — Server:**

- Route handlers wrapped in try/catch
- Zod validation errors → `400 VALIDATION_ERROR`
- Unknown IDs → `404 NOT_FOUND`
- Unexpected errors → `500 INTERNAL_ERROR` (generic message, no stack traces in responses)
- Server-side logging: `console.error` for errors (no logging library in MVP)

**Error Handling — Client:**

- React error boundary at app root (last-resort catch-all)
- TanStack Query `onError` handles per-mutation rollback
- Error states from `useTodos` hook drive ErrorState component
- All errors inline — no toasts, no modals, no global notification system

**Loading States:**

- TanStack Query's `isLoading`/`isPending` drive all loading UI
- No manual loading booleans
- Initial load: LoadingState component. Mutations: no loading indicator (optimistic UI).

**Import Ordering:**

1. React/framework imports
2. Third-party libraries
3. Local components
4. Local hooks/utilities
5. Types
6. Styles/assets

Blank line between each group.

### Enforcement Guidelines

**All AI Agents MUST:**

- Follow naming conventions exactly — no `snake_case` in TypeScript, no `camelCase` in SQL
- Use the standardized TanStack Query mutation pattern for all server state changes
- Keep server flat (no services/repositories layer) until a second resource is added
- Co-locate unit tests with source files
- Use the `{ error: { code, message } }` format for all API errors
- Transform DB column names to camelCase at the server query layer, not at the API boundary

**Anti-Patterns to Avoid:**

- Creating a `utils/` or `helpers/` grab-bag — if a function exists, it belongs in a specific module
- Adding `try/catch` in components — TanStack Query handles error states
- Manual `fetch` calls outside of `useTodos` — all server communication goes through the hook
- Adding loading booleans in component state — use TanStack Query's built-in states
- Wrapping success responses in `{ data: ... }` — return the resource directly

## Project Structure & Boundaries

### Requirements to Structure Mapping

| FR Category                | Primary Location                                                             | Notes                                          |
| -------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------- |
| Task Management (FR1-5)    | `client/src/hooks/useTodos.ts` + `server/src/routes.ts`                      | CRUD operations span both layers               |
| Task Data (FR6-7)          | `server/src/db.ts` + `server/src/schema.ts`                                  | Schema, timestamps, storage                    |
| Task Organization (FR8-9)  | `client/src/App.tsx`                                                         | Filtering active/completed is a render concern |
| Input Validation (FR10-11) | `client/src/components/TaskInput.tsx` + `server/src/schema.ts`               | Client manual + server Zod                     |
| Data Persistence (FR12-13) | `server/src/db.ts`                                                           | SQLite via better-sqlite3                      |
| UI States (FR14-16)        | `client/src/components/EmptyState.tsx`, `LoadingState.tsx`, `ErrorState.tsx` | One component per state                        |
| API (FR17-18)              | `server/src/routes.ts` + `server/src/app.ts`                                 | Express routes + middleware                    |

### Complete Project Directory Structure

```
bmad-todo/
├── package.json                    # Root workspace config + dev scripts (concurrently)
├── tsconfig.base.json              # Shared TypeScript strict-mode config
├── .env                            # PORT, DATABASE_PATH (gitignored)
├── .env.example                    # Documented env vars (committed)
├── .gitignore
├── eslint.config.js                # ESLint flat config (TypeScript rules)
├── .prettierrc                     # Prettier formatting config
├── client/
│   ├── package.json                # Frontend dependencies (react, @tanstack/react-query, etc.)
│   ├── tsconfig.json               # Extends ../tsconfig.base.json, frontend-specific
│   ├── vite.config.ts              # Vite config + Tailwind plugin + API proxy
│   ├── index.html                  # Vite entry HTML (loads Nunito font)
│   └── src/
│       ├── main.tsx                # React root + QueryClientProvider
│       ├── App.tsx                 # Root component: TaskInput + sections + state routing
│       ├── App.test.tsx            # App integration tests
│       ├── index.css               # Tailwind directives + Nunito import + design tokens
│       ├── components/
│       │   ├── TaskInput.tsx       # Text input + Add button form
│       │   ├── TaskInput.test.tsx
│       │   ├── TaskRow.tsx         # Single todo display row
│       │   ├── TaskRow.test.tsx
│       │   ├── CompletionToggle.tsx # Circular checkbox with animation
│       │   ├── CompletionToggle.test.tsx
│       │   ├── SectionHeader.tsx   # "ACTIVE" / "COMPLETED" labels
│       │   ├── SectionHeader.test.tsx
│       │   ├── EmptyState.tsx      # Full empty + active-empty variants
│       │   ├── EmptyState.test.tsx
│       │   ├── LoadingState.tsx    # Initial fetch loading indicator
│       │   ├── LoadingState.test.tsx
│       │   ├── ErrorState.tsx      # Fetch error + action error variants
│       │   └── ErrorState.test.tsx
│       ├── hooks/
│       │   ├── useTodos.ts         # TanStack Query: queries + mutations + optimistic updates
│       │   └── useTodos.test.ts
│       └── types/
│           └── todo.ts             # Todo interface, ApiError type
├── server/
│   ├── package.json                # Backend dependencies (express, better-sqlite3, zod, dotenv, etc.)
│   ├── tsconfig.json               # Extends ../tsconfig.base.json, Node-specific
│   └── src/
│       ├── index.ts                # Server entry: load env, init DB, start listening
│       ├── app.ts                  # Express app: middleware, static serving, route mounting
│       ├── app.test.ts             # API integration tests (supertest)
│       ├── routes.ts               # All 4 route handlers (GET, POST, PATCH, DELETE)
│       ├── routes.test.ts
│       ├── db.ts                   # DB init (CREATE TABLE IF NOT EXISTS) + query functions
│       ├── db.test.ts
│       └── schema.ts               # Zod schemas + TypeScript types + error code constants
├── e2e/
│   ├── playwright.config.ts        # Playwright config (base URL, browsers)
│   ├── todo-crud.spec.ts           # Full CRUD journey tests
│   ├── validation.spec.ts          # Input validation journey
│   └── empty-state.spec.ts         # Empty state transitions
├── data/                           # SQLite database file location (gitignored; Docker named volume in containerized runs)
│   └── .gitkeep
├── Dockerfile                      # Multi-stage build (client → server → runtime); non-root user; HEALTHCHECK
├── docker-compose.yml              # `app` service with healthcheck, named volume, dev/test profiles
└── .dockerignore                   # Excludes node_modules, dist, data/, .env, .git, tests, editor files
```

### Architectural Boundaries

**API Boundary:**

- Single boundary: `client ←→ server` via REST at `/api/todos`
- Client never touches the database directly
- Server never renders UI
- All communication is JSON over HTTP
- Vite proxy bridges the port gap in development; same-origin in production

**Component Boundary (Client):**

- `useTodos` hook is the only gateway to server state — components never call `fetch`
- `App.tsx` owns the layout composition — components receive data via props or use the hook directly
- Components are self-contained: each handles its own rendering, accessibility, and animations
- No component imports another component's internals

**Data Boundary (Server):**

- `db.ts` is the only module that touches SQLite — routes never run raw SQL
- `schema.ts` defines the data shape — `db.ts` returns validated, camelCase objects
- `routes.ts` orchestrates: validate input (Zod) → call db function → return response
- DB column names (`snake_case`) never leak past `db.ts` — transformation happens there
- The SQLite file path resolves from `DATABASE_PATH`; in containerized runs it points to the in-container mount of the `todo-data` named Docker volume so data persists across `docker compose down`/`up` cycles

### Data Flow

```
User Action → Component → useTodos mutation
  → onMutate: optimistic cache update (instant UI)
  → fetch POST/PATCH/DELETE /api/todos
  → Express route handler
  → Zod validation (reject if invalid)
  → db.ts query function → SQLite
  → Response (camelCase JSON)
  → onSettled: invalidate cache → re-fetch GET /api/todos
  → UI re-renders with server-confirmed data

On error:
  → onError: restore cache snapshot → ErrorState renders
```

### Development Workflow

**`npm run dev` (root):**

- `concurrently` starts both:
  - `cd client && npm run dev` → Vite on port 5173 with HMR
  - `cd server && npm run dev` → tsx watch on port 3001
- Vite proxies `/api` → `http://localhost:3001`

**`npm run build` (root):**

- `cd client && npm run build` → static files to `client/dist/`
- `cd server && npm run build` → compiled JS to `server/dist/`

**`npm start` (production):**

- Express serves `client/dist/` as static files + API routes on single port

**`npm test` (root):**

- `cd client && npm test` → Vitest (components + hooks)
- `cd server && npm test` → Vitest (routes + db)
- `npx playwright test` → E2E tests against running dev servers

## Architecture Validation Results

### Coherence Validation ✅

**Decision Compatibility:**
All technology choices are compatible — Vite 8 + React 19 + Tailwind CSS v4, Express 5 + better-sqlite3, TanStack Query + React 19, Zod + TypeScript, Vitest + Vite, ESLint flat config + Prettier + TypeScript. All require Node.js 18+, no version conflicts.

**Pattern Consistency:**
Naming conventions (`camelCase` TS, `snake_case` SQL, `PascalCase` components) are consistent across all areas. Flat structure applies to both client components and server modules. Error handling follows standardized patterns on both sides. ESLint + Prettier enforce code style consistency across all agents.

**Structure Alignment:**
Every architectural decision maps to specific files in the project tree. Boundaries are explicit and respected. No orphaned or speculative structure.

### Requirements Coverage ✅

**All 18 Functional Requirements mapped:**

| FR                    | Architectural Support                                                                 |
| --------------------- | ------------------------------------------------------------------------------------- |
| FR1-5 (CRUD)          | `TaskInput`/`TaskRow`/`CompletionToggle` → `useTodos` hook → REST endpoints → `db.ts` |
| FR6-7 (Data model)    | `schema.ts` Zod schema, `db.ts` generates timestamps                                  |
| FR8-9 (Organization)  | `App.tsx` filters active/completed, `TaskRow` variants                                |
| FR10-11 (Validation)  | `TaskInput` client check + `schema.ts` Zod server validation                          |
| FR12-13 (Persistence) | SQLite via better-sqlite3, TanStack Query auto-fetch on mount                         |
| FR14-16 (UI states)   | `EmptyState`, `LoadingState`, `ErrorState` components                                 |
| FR17-18 (API)         | Express routes at `/api/todos` with standard HTTP codes + JSON                        |

**All Non-Functional Requirements addressed:**

| NFR                      | Architectural Support                                   |
| ------------------------ | ------------------------------------------------------- |
| < 16ms UI response       | TanStack Query synchronous cache mutation (optimistic)  |
| < 500ms server ops       | Synchronous SQLite, no network hops                     |
| < 1s page load           | Vite optimized build                                    |
| Optimistic rollback      | Standardized `onMutate`/`onError`/`onSettled` pattern   |
| Server-side validation   | Zod in `schema.ts`                                      |
| WCAG 2.1 AA              | Semantic HTML + ARIA defined in UX spec component specs |
| `prefers-reduced-motion` | CSS implementation, component specs reference it        |

### Implementation Readiness ✅

**Decision Completeness:** All critical, important, and tooling decisions documented. Technology versions specified. No ambiguous choices remain.

**Structure Completeness:** Every file in the project tree has a defined purpose. All 18 FRs map to specific locations.

**Pattern Completeness:** Naming, structure, format, communication, and process patterns cover all identified conflict points. ESLint + Prettier provide automated enforcement of code style.

### Gap Analysis

**Critical Gaps:** None.

**Important — one note:**
The `Todo` type exists in two places: `server/src/schema.ts` (Zod schema, source of truth) and `client/src/types/todo.ts` (TypeScript interface). These must stay in sync manually. For one type with four fields, this is acceptable. **`schema.ts` is the authority; `todo.ts` must match it.** If more entities are added, consider a shared workspace types package.

**Deferred (Post-MVP):**

- CI/CD pipeline
- Monitoring and logging
- Git hooks (husky/lint-staged)

### Architecture Completeness Checklist

**✅ Requirements Analysis**

- [x] Project context thoroughly analyzed
- [x] Scale and complexity assessed (low)
- [x] Technical constraints identified (greenfield, no auth, modern browsers)
- [x] Cross-cutting concerns mapped (optimistic UI, animation, a11y, responsive, API contract)

**✅ Architectural Decisions**

- [x] Critical decisions documented (TanStack Query, Zod, error format)
- [x] Technology stack fully specified with versions
- [x] Integration patterns defined (Vite proxy, same-origin production)
- [x] Performance considerations addressed (optimistic UI pattern)

**✅ Implementation Patterns**

- [x] Naming conventions established (camelCase TS, snake_case SQL, PascalCase components)
- [x] Structure patterns defined (flat components, flat server, co-located tests)
- [x] Communication patterns specified (TanStack Query mutation pattern, props down/callbacks up)
- [x] Process patterns documented (error handling, loading states, import ordering)

**✅ Project Structure**

- [x] Complete directory structure defined with every file
- [x] Component boundaries established (db.ts, useTodos, schema.ts)
- [x] Integration points mapped (API boundary, Vite proxy, static serving)
- [x] Requirements to structure mapping complete (all 18 FRs)

**✅ Code Quality Tooling**

- [x] ESLint with flat config (`eslint.config.js`) for linting
- [x] Prettier (`.prettierrc`) for formatting
- [x] `eslint-config-prettier` to avoid rule conflicts

### Architecture Readiness Assessment

**Overall Status:** READY FOR IMPLEMENTATION

**Confidence Level:** High — low-complexity project with well-understood patterns, zero ambiguous decisions, and automated style enforcement.

**Key Strengths:**

- Every FR maps to specific files with no gaps
- Optimistic UI pattern fully specified (the hardest architectural concern)
- Boundaries are sharp — agents can work on client and server independently
- ESLint + Prettier ensure consistent code style across all agents
- No speculative structure — every file has a clear purpose

**Areas for Future Enhancement:**

- Shared types workspace package if more entities are added
- CI/CD pipeline when ready to deploy
- Git hooks (husky/lint-staged) for pre-commit enforcement

**Implementation Handoff — First Priority:**
Scaffold the project using `npm create vite@latest client -- --template react-ts`, then manually set up the Express backend with ESLint flat config and Prettier at the root. This should be the first implementation story.
