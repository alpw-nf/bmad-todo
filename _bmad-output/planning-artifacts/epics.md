---
stepsCompleted:
  - step-01-validate-prerequisites
  - step-02-design-epics
  - step-03-create-stories
  - step-04-final-validation
inputDocuments:
  - prd.md
  - architecture.md
  - ux-design-specification.md
---

# bmad-todo - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for bmad-todo, decomposing the requirements from the PRD, UX Design, and Architecture into implementable stories.

## Requirements Inventory

### Functional Requirements

FR1: User can create a new todo by providing a text description
FR2: User can view all existing todos
FR3: User can mark a todo as complete
FR4: User can mark a completed todo as incomplete
FR5: User can delete a todo
FR6: System automatically records a creation timestamp when a todo is created
FR7: System stores a text description, completion status, and creation timestamp for each todo
FR8: User can view active and completed todos in separate sections
FR9: System displays completed todos with visual distinction from active todos
FR10: System prevents creation of a todo with empty or whitespace-only text
FR11: System provides clear feedback when input validation fails
FR12: System persists all todo data across browser sessions
FR13: System loads and displays all existing todos on application open
FR14: System displays an empty state when no todos exist, inviting the user to create one
FR15: System displays a loading state while data is being fetched
FR16: System displays an error state when an operation fails
FR17: Backend exposes a REST API supporting create, read, update, and delete operations for todos
FR18: API returns appropriate HTTP status codes and JSON responses for all operations
FR19: Backend exposes a `GET /api/health` endpoint that returns application and database liveness status for orchestration health checks

### NonFunctional Requirements

NFR1: User actions are reflected in the UI within 16ms, independent of server response time (Performance)
NFR2: Server-side operations complete within 500ms in the background (Performance)
NFR3: If a server operation fails, the optimistic update is reverted and an error state is displayed (Performance/Reliability)
NFR4: Initial page load renders the todo list within 1 second (Performance)
NFR5: API validates all input server-side, not just client-side (Security)
NFR6: No sensitive user data stored in MVP; no encryption or auth requirements (Security)
NFR7: API endpoints reject malformed requests with appropriate error responses (Security)
NFR8: Semantic HTML elements used throughout — buttons, lists, form elements (Accessibility)
NFR9: All interactive elements reachable and operable via keyboard (Accessibility)
NFR10: Sufficient color contrast between text and background — WCAG AA minimum (Accessibility)
NFR11: Appropriate ARIA labels where semantic HTML alone is insufficient (Accessibility)

### Additional Requirements

- Starter template: Vite React-TS (`npm create vite@latest client -- --template react-ts`) + manual Express backend — project initialization is the first implementation story
- TypeScript strict mode across frontend and backend
- Node.js 18+ required (Express 5, Vite 8, Tailwind v4 dependency)
- npm workspaces for monorepo structure (`client/` and `server/`)
- Vite 8.x with Rolldown bundler for frontend build tooling
- React 19 for UI framework
- Tailwind CSS v4 via `@tailwindcss/vite` plugin
- Express 5.x for REST API framework
- better-sqlite3 for database — synchronous SQLite driver, zero-config
- TanStack Query for state management with standardized optimistic UI pattern (`onMutate`/`onError`/`onSettled`)
- Zod for server-side validation; manual validation on client (`trim().length > 0`)
- Vitest 4.x for unit/integration tests; React Testing Library for component tests; Playwright 1.50+ for E2E tests
- ESLint with flat config (`eslint.config.js`) + `@typescript-eslint` + Prettier (`.prettierrc`) + `eslint-config-prettier`
- `concurrently` for parallel dev server scripts (Vite + Express via single `npm run dev`)
- dotenv for environment configuration (`.env` with `PORT`, `DATABASE_PATH`; `.env.example` committed)
- Nunito font — rounded, friendly sans-serif; fallback: `system-ui, -apple-system, sans-serif`
- Vite proxy in dev (`/api` → Express), Express serves static build in production
- UUID via `crypto.randomUUID()` for todo IDs — enables client-side ID generation for optimistic UI
- Co-located unit tests with source files (`TaskRow.tsx` + `TaskRow.test.tsx`)
- E2E tests in top-level `e2e/` directory
- DB `snake_case` → API `camelCase` transformation at the `db.ts` query layer
- Single `CREATE TABLE IF NOT EXISTS` on server startup — no migration library at MVP scale
- QA (tests) integrated throughout implementation — each story includes its own test work, not a separate testing phase
- Backend development: Use Postman MCP or similar to validate API contracts during implementation
- UI development: Use Chrome DevTools MCP to debug and inspect during development
- E2E tests: Use Playwright MCP to automate browser interactions — cover: create todo, complete todo, delete todo, empty state, error handling

### UX Design Requirements

UX-DR1: Design token implementation — color system with teal/cyan primary (`#0EA5E9`), success green (`#10B981`), error coral (`#F43F5E`), neutral gray palette (`slate-50` through `slate-800`), all meeting WCAG AA contrast requirements
UX-DR2: Typography system — Nunito font, single family, two weights (regular 400, semibold 600), defined type scale: app title 24px, section headers 14px uppercase, task text 16px, timestamps 12px, error messages 14px
UX-DR3: Spacing system — 8px base unit with scale: xs(4px), sm(8px), md(16px), lg(24px), xl(32px), 2xl(48px); max content width 640px centered; task row minimum 48px height; 44px minimum touch targets
UX-DR4: TaskInput component — always-visible text input + "Add" button side by side; Enter to submit (desktop), button tap (mobile); placeholder "What needs to be done?"; error state with inline message below input; focus returns to input after submit; input clears on success; error auto-clears on typing
UX-DR5: TaskRow component — white card with completion toggle (left), content area with description + creation timestamp (center), delete button (right); hover effect: translateX shift (2-4px right) + shadow increase; entrance animation (fade + slide from top, 200ms); exit animation (fade + slide right, 200ms)
UX-DR6: CompletionToggle component — 24px circular button with border (`#CBD5E1`); unchecked hover: border changes to primary color; checked: fills with success green (`#10B981`) + white checkmark with bouncy scale animation (1 -> 1.3 -> 1, 300ms); 44px touch target via padding; `prefers-reduced-motion` support
UX-DR7: SectionHeader component — uppercase 14px semibold text labels ("ACTIVE", "COMPLETED") in secondary text color; `<h2>` elements for section landmarks
UX-DR8: EmptyState component — two variants: full empty ("No tasks yet — type one above to get started") and active-empty ("All caught up!"); fade in/out animations (300ms/150ms); `aria-live="polite"` for screen reader announcements
UX-DR9: LoadingState component — centered loading indicator (skeleton shimmer or spinner); `aria-live="polite"` with `aria-label="Loading tasks"`
UX-DR10: ErrorState component — two variants: fetch error (full page with retry button) and action error (inline near affected task, auto-dismisses after 5s or on next success); `role="alert"`; calm, non-alarming language
UX-DR11: Animation system — 10+ defined state transitions with consistent timing (150ms-300ms) and easing; all respect `prefers-reduced-motion: reduce` (instant state changes, no motion); sequenced transitions (exit completes before entrance, 100ms gap)
UX-DR12: Responsive design — mobile-first CSS; two breakpoints: md (768px) and lg (1024px); padding 16px mobile / 24px desktop; max-width 640px centered; same layout at all sizes; `@media (hover: hover)` for hover effects
UX-DR13: Keyboard navigation — full tab order through all interactive elements; focus rings: 2px primary color outline with 2px offset; programmatic focus management after deletion (focus next task or input if none remain)
UX-DR14: Screen reader support — `aria-live="polite"` on task list regions and empty state; `role="alert"` on error messages; `aria-checked` on completion toggles; `aria-label` with task text on all buttons (e.g., "Delete: Buy groceries")
UX-DR15: Button hierarchy — primary: filled teal background + white text + 12px radius (Add button); destructive: transparent + light red hover (`#FEE2E2`) + icon turns `#F43F5E` (Delete button); toggle: circular border-only (CompletionToggle)
UX-DR16: Hybrid visual direction — Clean Card (white cards on `#F8FAFC` background, subtle shadows) + Soft Rounded (14-16px border radius, bouncy animations, circular toggles); no decorative emoji or motivational text
UX-DR17: Timestamp display — creation timestamps in relative format: "Today, 9:30 AM" / "Yesterday" for recent, "Mar 31" for older; secondary text color `#64748B`; `<time>` HTML element with `datetime` attribute

### FR Coverage Map

FR1: Epic 1 — Create a todo with text description
FR2: Epic 1 — View all existing todos
FR6: Epic 1 — Auto-generated creation timestamp
FR7: Epic 1 — Store description, status, timestamp per todo
FR10: Epic 1 — Prevent empty/whitespace submissions
FR11: Epic 1 — Clear validation error feedback
FR12: Epic 1 — Persist data across browser sessions
FR13: Epic 1 — Load all todos on app open
FR15: Epic 1 — Loading state during data fetch
FR17: Epic 1 — REST API for CRUD operations
FR18: Epic 1 — Proper HTTP status codes and JSON responses
FR3: Epic 2 — Mark todo as complete
FR4: Epic 2 — Mark completed todo as incomplete
FR8: Epic 2 — Separate active/completed sections
FR9: Epic 2 — Visual distinction for completed todos
FR5: Epic 3 — Delete a todo
FR14: Epic 3 — Empty state inviting creation
FR16: Epic 3 — Error state on operation failure
FR19: Epic 4 — Health endpoint for orchestration

## Epic List

### Epic 1: Capture and View Tasks

A user can open the app, create todos with a text description, see them in a list with creation timestamps, and find everything still there when they return. Invalid input is prevented with clear feedback. A loading state keeps users oriented while data loads.
**FRs covered:** FR1, FR2, FR6, FR7, FR10, FR11, FR12, FR13, FR15, FR17, FR18

### Epic 2: Complete and Organize Tasks

A user can mark tasks as complete or incomplete with a satisfying toggle interaction. Active and completed tasks appear in clearly separated sections with distinct visual treatment.
**FRs covered:** FR3, FR4, FR8, FR9

### Epic 3: Task Deletion & Edge States

A user can delete tasks they no longer need. The app gracefully handles empty states when all tasks are removed, and communicates errors clearly with recovery paths when operations fail.
**FRs covered:** FR5, FR14, FR16

### Epic 4: Containerization & Local Orchestration

The application runs as a portable Docker Compose stack with a multi-stage build, non-root runtime, health-check-gated startup, persistent SQLite volume, and dev/test profiles. A backend health endpoint exposes application and database liveness for the orchestrator.
**FRs covered:** FR19

## Epic 1: Capture and View Tasks

A user can open the app, create todos with a text description, see them in a list with creation timestamps, and find everything still there when they return. Invalid input is prevented with clear feedback. A loading state keeps users oriented while data loads.

### Story 1.1: Project Foundation & App Shell

As a user,
I want to open the app in my browser and see a polished, responsive app shell,
So that the application is ready for me to interact with.

**Acceptance Criteria:**

**Given** a developer clones the repository
**When** they run `npm install` and `npm run dev`
**Then** both the Vite dev server and Express server start via `concurrently`
**And** the Vite dev server proxies `/api` requests to Express

**Given** the app is running
**When** a user opens the browser to the dev URL
**Then** they see the app title ("bmad-todo"), centered layout (max-width 640px), and the `#F8FAFC` background
**And** the Nunito font is loaded with the defined type scale
**And** Tailwind CSS v4 design tokens are applied (color palette, spacing scale, border radius)

**Given** the app is fetching data on initial load
**When** the API has not yet responded
**Then** a LoadingState component displays with a centered loading indicator
**And** the loading region has `aria-live="polite"` and `aria-label="Loading tasks"`

**Given** the project is scaffolded
**When** a developer runs `npm test`
**Then** Vitest runs for both client and server workspaces
**And** React Testing Library is configured for component tests
**And** ESLint and Prettier pass with zero errors on all source files

**Implementation notes:** npm workspaces monorepo (`client/`, `server/`), Vite 8 + React 19 + Tailwind v4, Express 5 + better-sqlite3 + dotenv, `tsconfig.base.json` with strict mode, `.env.example` committed, mobile-first responsive layout (16px mobile / 24px desktop padding), `@media (hover: hover)` for hover effects.

### Story 1.2: Backend API & Database for Task Management

As a user,
I want my tasks stored reliably on the server,
So that my data persists and is validated before being saved.

**Acceptance Criteria:**

**Given** the server starts
**When** the database file does not exist
**Then** it creates the SQLite database with a `todos` table (`id TEXT PRIMARY KEY, description TEXT NOT NULL, completed INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL`)

**Given** a valid POST request to `/api/todos` with `{ "description": "Buy groceries" }`
**When** the server processes the request
**Then** it returns `201` with a JSON todo object containing `id` (UUID), `description`, `completed` (false), and `createdAt` (ISO 8601)
**And** the `id` is generated via `crypto.randomUUID()` and `createdAt` is auto-generated server-side
**And** DB `snake_case` columns are transformed to `camelCase` in the response

**Given** a POST request with empty or whitespace-only description
**When** the server validates via Zod
**Then** it returns `400` with `{ "error": { "code": "VALIDATION_ERROR", "message": "Description must not be empty" } }`

**Given** a GET request to `/api/todos`
**When** todos exist in the database
**Then** it returns `200` with a JSON array of all todos in `camelCase` format

**Given** any malformed request (invalid JSON, missing fields, wrong types)
**When** the server processes it
**Then** it returns the appropriate error response with `VALIDATION_ERROR` code

**Given** the API endpoints are implemented
**When** the test suite runs
**Then** API integration tests (supertest) verify all success and error paths for POST and GET
**And** `db.ts` unit tests verify database initialization and query functions

**Implementation notes:** Zod schemas in `schema.ts`, query functions in `db.ts` (only module touching SQLite), route handlers in `routes.ts` with try/catch, Express app in `app.ts`. Error codes: `VALIDATION_ERROR`, `NOT_FOUND`, `INTERNAL_ERROR`.

### Story 1.3: Create and View Tasks End-to-End

As a user,
I want to type a task description and see it appear instantly in my list,
So that I can capture thoughts quickly and see all my tasks at a glance.

**Acceptance Criteria:**

**Given** the app has loaded and the task list is displayed
**When** the user types "Buy groceries" in the input field and presses Enter
**Then** the new task appears immediately in the list with its description and a relative creation timestamp (e.g., "Today, 9:30 AM")
**And** the input field clears and retains focus for rapid sequential entry
**And** the task has an entrance animation (fade + slide from top, 200ms) that respects `prefers-reduced-motion`

**Given** the user is on mobile
**When** they type a task and tap the "Add" button
**Then** the task is created with the same behavior as Enter key submission

**Given** the user tries to submit an empty or whitespace-only input
**When** they press Enter or tap Add
**Then** the input border changes to error color (`#F43F5E`) and an inline error message appears below ("Please enter a task description")
**And** the error is linked via `aria-describedby` for screen readers
**And** the error clears automatically when the user begins typing

**Given** the user has created several tasks
**When** they close the browser and return later
**Then** all tasks are loaded from the server and displayed exactly as they were left

**Given** a task is displayed in the list
**When** the user views it
**Then** it appears as a white card on the `#F8FAFC` background with 14-16px border radius, subtle shadow, description text (16px), and creation timestamp in secondary color (`#64748B`, 12px)
**And** on desktop hover, the card shifts 2-4px right with increased shadow

**Given** the task input form exists
**When** a keyboard user tabs through the page
**Then** the input field and Add button are reachable via Tab
**And** all interactive elements have visible focus rings (2px primary color outline, 2px offset)
**And** semantic HTML is used (`<form>`, `<input>`, `<button type="submit">`, `<ul>/<li>`, `<time>`)

**Given** the user creates a task
**When** the UI updates optimistically
**Then** the task appears in the list within 16ms (before server response)
**And** the server request fires in the background
**And** on success, the cache is invalidated and re-synced via TanStack Query `onSettled`

**Given** the task creation API tests
**When** the test suite runs
**Then** `TaskInput` component tests verify submission, validation, error display, and clearing
**And** `TaskRow` component tests verify rendering of description, timestamp, and hover states
**And** `useTodos` hook tests verify TanStack Query integration, optimistic creation, and cache behavior

**Implementation notes:** `useTodos.ts` custom hook (TanStack Query, cache key `['todos']`, standardized `onMutate`/`onError`/`onSettled` pattern). `TaskInput.tsx` with `<form>` element. `TaskRow.tsx` as `<li>` within `<ul>`. Relative timestamp formatting (Today/Yesterday/date). Button hierarchy: primary filled teal for Add button.

## Epic 2: Complete and Organize Tasks

A user can mark tasks as complete or incomplete with a satisfying toggle interaction. Active and completed tasks appear in clearly separated sections with distinct visual treatment.

### Story 2.1: Toggle Task Completion

As a user,
I want to tap a toggle to mark a task as complete or incomplete,
So that I can track what I've done with a satisfying visual confirmation.

**Acceptance Criteria:**

**Given** an active task is displayed
**When** the user clicks/taps the CompletionToggle circle
**Then** the circle fills with success green (`#10B981`) and a white checkmark appears with a bouncy scale animation (1 → 1.3 → 1, ~300ms)
**And** the task text gets strikethrough styling and changes to secondary color (`#94A3B8`)
**And** the timestamp remains visible in its existing secondary color

**Given** a completed task is displayed
**When** the user clicks/taps the CompletionToggle circle
**Then** the green fill drains, the checkmark fades, and the task returns to active styling (primary text color, no strikethrough)

**Given** the user toggles a task
**When** the UI updates
**Then** the change appears within 16ms (optimistic update via TanStack Query)
**And** a PATCH request fires to `/api/todos/:id` with `{ "completed": true|false }` in the background
**And** on success, the cache invalidates and re-syncs via `onSettled`

**Given** a PATCH request to `/api/todos/:id` with `{ "completed": true }`
**When** the server processes it
**Then** it returns `200` with the updated todo in camelCase JSON
**And** the `completed` field is stored as `0`/`1` in SQLite and returned as `true`/`false` in JSON

**Given** a PATCH request with an unknown ID
**When** the server processes it
**Then** it returns `404` with `{ "error": { "code": "NOT_FOUND", "message": "Todo not found" } }`

**Given** the user has `prefers-reduced-motion: reduce` enabled
**When** they toggle a task
**Then** the visual state changes instantly (checked/unchecked, strikethrough) with no animation

**Given** the CompletionToggle is rendered
**When** a screen reader encounters it
**Then** it reads as a checkbox (`role="checkbox"`, `aria-checked="true|false"`) with an `aria-label` including the task text (e.g., "Complete: Buy groceries")

**Given** the toggle is in the tab order
**When** a keyboard user focuses it
**Then** a visible focus ring appears (2px primary color, 2px offset)
**And** Space or Enter activates the toggle
**And** the touch target is 44px minimum despite the 24px visual circle

**Given** the toggle and API are implemented
**When** the test suite runs
**Then** `CompletionToggle` component tests verify checked/unchecked rendering, animation class application, accessibility attributes, and reduced-motion behavior
**And** `routes.test.ts` tests verify PATCH success, not-found, and validation error paths
**And** `useTodos` hook tests verify optimistic toggle and cache rollback

**Implementation notes:** CompletionToggle is a `<button>` with `role="checkbox"`. CSS transition for the bouncy effect (`transform: scale()`). Touch target extended via padding. TanStack Query mutation follows the same `onMutate`/`onError`/`onSettled` pattern established in Story 1.3.

### Story 2.2: Active and Completed Sections

As a user,
I want my tasks organized into Active and Completed sections,
So that I can scan my list at a glance and understand what's done versus what still needs attention.

**Acceptance Criteria:**

**Given** the user has both active and completed tasks
**When** the app renders the task list
**Then** active tasks appear under an "ACTIVE" section header and completed tasks appear under a "COMPLETED" section header
**And** the two sections are separated by 32px spacing

**Given** a task is toggled from active to completed
**When** the UI updates
**Then** the task moves from the Active section to the Completed section
**And** the transition is smooth (the task exits Active and enters Completed with consistent animation timing)

**Given** a task is toggled from completed back to active
**When** the UI updates
**Then** the task moves from the Completed section back to the Active section

**Given** the SectionHeader component is rendered
**When** the user views it
**Then** it displays as uppercase 14px semibold text in secondary color (`#64748B`)
**And** it uses an `<h2>` element for section landmark navigation
**And** each section is wrapped in a `<section>` with `aria-labelledby` pointing to its heading

**Given** there are active tasks but no completed tasks
**When** the app renders
**Then** only the Active section is visible (Completed section header is hidden when empty)

**Given** there are completed tasks but no active tasks
**When** the app renders
**Then** both sections are visible — the Active section shows its header (content will be addressed by Empty State in Epic 3), and the Completed section displays its tasks

**Given** the section logic is implemented
**When** the test suite runs
**Then** `SectionHeader` component tests verify rendering, typography, and semantic HTML
**And** `App` integration tests verify correct task distribution between sections after toggle actions
**And** tests verify section visibility logic (hide Completed header when no completed tasks)

**Implementation notes:** `App.tsx` filters the `todos` array into active (`!completed`) and completed (`completed`) lists. `SectionHeader.tsx` is a static presentational component. Section visibility is a render concern — no additional API or state management changes needed.

## Epic 3: Task Deletion & Edge States

A user can delete tasks they no longer need. The app gracefully handles empty states when all tasks are removed, and communicates errors clearly with recovery paths when operations fail.

### Story 3.1: Delete Tasks

As a user,
I want to remove tasks I no longer need,
So that my list stays clean and relevant.

**Acceptance Criteria:**

**Given** a task is displayed (active or completed)
**When** the user clicks/taps the delete button on that task row
**Then** the task exits with a removal animation (fade out + slide right, 200ms) that respects `prefers-reduced-motion`
**And** the task is removed from the list

**Given** the user deletes a task
**When** the UI updates
**Then** the removal appears within 16ms (optimistic update via TanStack Query)
**And** a DELETE request fires to `/api/todos/:id` in the background
**And** the server returns `204 No Content` on success
**And** on success, the cache invalidates and re-syncs via `onSettled`

**Given** a DELETE request to `/api/todos/:id` with an unknown ID
**When** the server processes it
**Then** it returns `404` with `{ "error": { "code": "NOT_FOUND", "message": "Todo not found" } }`

**Given** the delete button is rendered on a task row
**When** the user views it
**Then** it appears with transparent background and `#CBD5E1` icon color
**And** on hover, the background changes to light red (`#FEE2E2`) and the icon turns `#F43F5E`
**And** it has `aria-label="Delete: [task text]"` for screen reader context

**Given** the user deletes a task via keyboard
**When** the task is removed
**Then** focus moves to the next task in the list
**And** if no tasks remain in that section, focus moves to the input field

**Given** the delete button touch target
**When** rendered on mobile
**Then** it meets the 44px minimum touch target with at least 8px spacing from the CompletionToggle

**Given** the delete functionality is implemented
**When** the test suite runs
**Then** `TaskRow` component tests verify delete button rendering, hover states, accessibility attributes, and exit animation class
**And** `routes.test.ts` tests verify DELETE success (204), not-found (404), and invalid ID paths
**And** `useTodos` hook tests verify optimistic deletion and cache behavior
**And** focus management tests verify focus moves to next task or input after deletion

**Implementation notes:** Delete button uses a trash/X icon. TanStack Query delete mutation follows the established `onMutate`/`onError`/`onSettled` pattern. Focus management via `useRef` or programmatic `focus()` after DOM update.

### Story 3.2: Empty States

As a user,
I want to see a welcoming message when I have no tasks,
So that I know the app is working and I'm invited to create my first todo.

**Acceptance Criteria:**

**Given** the user has no tasks at all (no active, no completed)
**When** the app renders
**Then** the full empty state displays a welcoming message (e.g., "No tasks yet — type one above to get started")
**And** it appears with a fade-in animation (300ms, ease-out) that respects `prefers-reduced-motion`
**And** the input field remains prominent above the empty state

**Given** the user has no active tasks but has completed tasks
**When** the app renders
**Then** the active-empty variant displays a lighter message (e.g., "All caught up!") in the Active section area
**And** the Completed section still shows completed tasks below

**Given** the user deletes or completes their last active task
**When** the task exit animation completes
**Then** the appropriate empty state fades in after a 100ms gap (sequenced, not overlapping)

**Given** the user creates a task from an empty state
**When** the new task enters
**Then** the empty state fades out (150ms, ease-in) before the new task entrance animation begins

**Given** the EmptyState is rendered
**When** a screen reader encounters it
**Then** the region has `aria-live="polite"` so the state change is announced
**And** the message is semantic paragraph text

**Given** the empty state functionality is implemented
**When** the test suite runs
**Then** `EmptyState` component tests verify both variants render with correct messages
**And** integration tests verify the full-empty state appears when all tasks are deleted
**And** integration tests verify the active-empty state appears when all active tasks are completed but completed tasks remain
**And** tests verify transition sequencing (exit animation completes before empty state entrance)

**Implementation notes:** `EmptyState.tsx` accepts a `variant` prop (`"full"` | `"active-empty"`). `App.tsx` renders the appropriate variant based on task counts. Animation sequencing via CSS `animation-delay` or state-driven timing.

### Story 3.3: Error Handling & Recovery

As a user,
I want to see clear, calm feedback when something goes wrong,
So that I understand what happened and know how to recover without feeling alarmed.

**Acceptance Criteria:**

**Given** the initial data fetch fails (server down, network error)
**When** the app cannot load todos
**Then** the ErrorState component replaces the task list area with a calm message (e.g., "Couldn't load your tasks — please try again")
**And** a Retry button is displayed below the message
**And** the error has `role="alert"` for immediate screen reader announcement

**Given** the fetch error state is displayed
**When** the user clicks the Retry button
**Then** the app re-fetches todos from the server
**And** on success, the error state is replaced by the task list (or empty state)

**Given** a task creation, toggle, or deletion fails on the server
**When** the optimistic UI update needs to revert
**Then** the UI reverts the optimistic change (task reappears, toggle flips back, deleted task returns)
**And** a subtle inline error message appears near the affected area (e.g., "Couldn't save — try again")
**And** the inline error auto-dismisses after 5 seconds or on the next successful action

**Given** an action error message is displayed
**When** a screen reader encounters it
**Then** the message has `role="alert"` for immediate announcement
**And** the language is calm and action-oriented, never alarming

**Given** optimistic rollback occurs for any mutation (create, toggle, delete)
**When** the server returns an error
**Then** the TanStack Query `onError` callback restores the cache snapshot captured in `onMutate`
**And** the `onSettled` callback invalidates the query to re-sync with the server

**Given** the error state appears
**When** animated
**Then** it fades in (150ms, ease-out) and fades out (150ms, ease-in) on recovery
**And** animations respect `prefers-reduced-motion`

**Given** error handling is implemented
**When** the test suite runs
**Then** `ErrorState` component tests verify both variants (fetch error with retry, action error with auto-dismiss)
**And** `useTodos` hook tests verify optimistic rollback for all three mutations (create, toggle, delete) by simulating server failures
**And** integration tests verify the retry flow restores the app to a working state
**And** accessibility tests verify `role="alert"` and screen reader behavior

**Implementation notes:** `ErrorState.tsx` with `variant` prop (`"fetch"` | `"action"`). Fetch error variant renders at the `App.tsx` level replacing the list. Action error variant renders inline — could be state in `useTodos` or a small error context. Auto-dismiss via `setTimeout`. TanStack Query's `isError` and `error` states drive the fetch error display.

## Epic 4: Containerization & Local Orchestration

The application runs as a portable Docker Compose stack with a multi-stage build, non-root runtime, health-check-gated startup, persistent SQLite volume, and dev/test profiles. A backend health endpoint exposes application and database liveness for the orchestrator.

_Added 2026-04-27 via correct-course (sprint-change-proposal-2026-04-27.md). MVP shipped 2026-04-27 with Epics 1–3. This epic is post-MVP operational scope: no user-facing changes, no regression to existing stories._

### Story 4.1: Backend Health Endpoint

As a Docker container orchestrator,
I want a lightweight HTTP endpoint that reports application and database liveness,
So that Compose can gate readiness, restart unhealthy containers, and surface failures via `docker compose ps`.

**Acceptance Criteria:**

**Given** the server is running with a healthy database connection
**When** any client issues `GET /api/health`
**Then** the server returns `200` with JSON `{ "status": "ok", "db": "ok", "timestamp": "<ISO 8601>" }`
**And** the response is produced without touching the `todos` table contents (e.g., via `SELECT 1`)

**Given** the database is unreachable or the liveness probe fails
**When** `GET /api/health` is processed
**Then** the server returns `503` with JSON `{ "status": "degraded", "db": "fail", "timestamp": "<ISO 8601>" }`
**And** the failure does not crash the server process

**Given** the `/api/health` endpoint exists
**When** the test suite runs
**Then** `routes.test.ts` covers the healthy-path (`200`), the DB-failure path (`503`), and that the response shape matches the Zod schema
**And** an integration test (supertest) verifies end-to-end behavior

**Given** the architecture and PRD are updated
**When** a developer reads either document
**Then** the new endpoint appears in the architecture's API endpoint table and is mentioned as FR19 in the PRD

**Implementation notes:** Add Zod schema `healthResponseSchema` to `schema.ts`. Add `getHealth()` query function to `db.ts` performing `SELECT 1`. Add `GET /api/health` to `routes.ts`. No request body, no path params. Response time target: < 50ms.

### Story 4.2: Containerization & Local Compose Orchestration

As a developer,
I want to run the full bmad-todo stack with `docker compose up`,
So that I can launch a portable, reproducible local environment with health-gated startup and dev/test profiles.

**Acceptance Criteria:**

**Given** the repository is freshly cloned
**When** a developer runs `docker compose up`
**Then** a single `app` container builds from a multi-stage `Dockerfile`, starts as a non-root user, and exposes the application on port 3001
**And** `docker compose ps` shows the container as `healthy` once `/api/health` returns `200`
**And** `docker compose logs app` streams structured log output to the developer's terminal

**Given** the multi-stage `Dockerfile` is used
**When** the image is built
**Then** stage 1 builds the client (`npm ci` + `vite build` → `client/dist`)
**And** stage 2 builds the server (`npm ci` + `tsc` → `server/dist`)
**And** stage 3 is a slim Node runtime that copies only production artifacts (server compiled output, client static build, production `node_modules`)
**And** the runtime stage runs as a non-root user (e.g., UID 1001)
**And** the runtime stage declares a `HEALTHCHECK` directive invoking `/api/health`

**Given** the `docker-compose.yml` defines services
**When** the stack runs
**Then** SQLite data persists in a named volume (`todo-data:/app/data`) so todos survive `docker compose down` (without `-v`)
**And** the `app` service has a `healthcheck:` block matching the Dockerfile's directive
**And** the `app` service uses a defined network for future multi-container expansion

**Given** Compose profiles are configured
**When** a developer runs `docker compose --profile dev up`
**Then** the stack starts with development environment values (e.g., `NODE_ENV=development`, dev `DATABASE_PATH`)
**And** when run as `docker compose --profile test up`
**Then** the stack starts with test values (`NODE_ENV=test`, isolated `DATABASE_PATH`, ephemeral or distinct volume)
**And** the default invocation (`docker compose up`) uses the `dev` profile

**Given** `.dockerignore` is present
**When** the image is built
**Then** `node_modules`, `client/dist`, `server/dist`, `data/`, `.env`, `.git`, test artifacts, and editor files are excluded from build context
**And** the build context size is under 5 MB

**Given** the E2E suite is extended
**When** `e2e/docker-stack.spec.ts` runs against a running compose stack
**Then** it asserts `/api/health` returns `200` with the expected JSON shape
**And** it performs a single CRUD round-trip (create → list → delete) to validate the running stack end-to-end

**Given** documentation is updated
**When** a developer reads the README or relevant docs
**Then** the Docker workflow is documented (`docker compose up`, profiles, volume management, log access)

**Implementation notes:** Single root-level `Dockerfile`. Single `docker-compose.yml` using profiles for dev/test (no separate `docker-compose.test.yml`). Use `node:20-alpine` as base — confirm `better-sqlite3` prebuilt binary availability; if not, add a build stage with `python3` + `make` + `g++`. Healthcheck via `wget -qO- http://localhost:3001/api/health || exit 1`. The smoke E2E should be runnable independently of the local-dev Playwright suite (suggest a separate `docker:test` script).
