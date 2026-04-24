# Story 1.3: Create and View Tasks End-to-End

Status: done

## Story

As a user,
I want to type a task description and see it appear instantly in my list,
so that I can capture thoughts quickly and see all my tasks at a glance.

## Acceptance Criteria

1. **Given** the app has loaded and the task list is displayed **When** the user types "Buy groceries" in the input field and presses Enter **Then** the new task appears immediately in the list (within 16ms, before server response) with its description and a relative creation timestamp (e.g., "Today, 9:30 AM") **And** the input field clears and retains focus for rapid sequential entry **And** the task has an entrance animation (fade + slide from top, 200ms) that respects `prefers-reduced-motion`.

2. **Given** the user is on mobile **When** they type a task and tap the "Add" button **Then** the task is created with identical behavior to Enter-key submission.

3. **Given** the user tries to submit an empty or whitespace-only input **When** they press Enter or tap Add **Then** the input border changes to the error color (`--color-error` / `#F43F5E`) and an inline error message appears below ("Please enter a task description") **And** the error is linked via `aria-describedby` for screen readers **And** the error clears automatically when the user begins typing **And** no POST request is fired.

4. **Given** the user has created several tasks **When** they close the browser and return later **Then** all tasks are loaded from the server and displayed exactly as they were left (delivered by the existing `GET /api/todos` query wired through `useTodos` — no new fetch code required in this story).

5. **Given** a task is displayed in the list **When** the user views it **Then** it appears as a white card (`--color-surface` `#FFFFFF`) on the `--color-background` (`#F8FAFC`) background, 14–16px border radius, subtle shadow, description text (16px regular), and creation timestamp in `--color-text-secondary` (`#64748B`, 12px) rendered inside a `<time datetime="{ISO8601}">` element **And** on desktop hover (`@media (hover: hover)`) the card shifts 2–4px right with increased shadow.

6. **Given** the task input form exists **When** a keyboard user tabs through the page **Then** the input field and Add button are reachable via Tab in that order **And** all interactive elements have visible focus rings (2px `--color-primary` outline, 2px offset) **And** semantic HTML is used (`<form>`, `<input>`, `<button type="submit">`, `<ul>/<li>`, `<time>`).

7. **Given** the user creates a task **When** the UI updates optimistically **Then** the task appears in the list within 16ms (before server response) using TanStack Query's `onMutate` **And** the POST request fires in the background **And** on success or failure, the query is invalidated via `onSettled` to re-sync with the server **And** on failure, the optimistic entry is removed via `onError` restoring the pre-mutation snapshot (inline error messaging for failures is OUT of scope — covered by Story 3.3).

8. **Given** the task creation flow is implemented **When** the unit/component test suite runs **Then** `TaskInput` component tests verify submission (Enter key + Add button), client validation (empty/whitespace blocks submit and renders error), error clearing on typing, input clearing on success, and focus retention **And** `TaskRow` component tests verify rendering of description, formatted timestamp, and semantic HTML (`<li>`, `<time datetime>`) **And** `useTodos` hook tests verify the `addTodo` mutation applies an optimistic update, reverts on server error, and invalidates `['todos']` on settle **And** a `formatDate` utility test covers Today / Yesterday / "MMM DD" / "MMM DD, YYYY" branches.

9. **Given** Playwright is set up at the repo root **When** `npm run test:e2e` runs **Then** an `e2e/create-task.spec.ts` spec drives a real browser through: (a) adding a task via Enter and seeing it appear, (b) reloading the page and seeing the task persist, (c) submitting an empty input and seeing the inline validation error **And** the config auto-boots `npm run dev` against an isolated test DB (pinned via `DATABASE_PATH`) so CI can run E2E without manual setup **And** an `e2e/README.md` documents the per-story convention: every later user-visible story adds or extends an E2E spec here.

## Tasks / Subtasks

> **Scope boundary:** This story adds the **create** path end-to-end plus the read-side display components. It does **NOT** add completion-toggle, delete, section separation (Active vs. Completed), or polished error/empty-state variants — those belong to Stories 2.1, 2.2, 3.1, 3.2, 3.3 respectively. Build the smallest viable surface: TaskInput + TaskRow + addTodo mutation + timestamp utility.
>
> **E2E scope in this story:** Because this is the first story with a user-visible end-to-end flow, it also owns the **Playwright setup** (top-level `e2e/` directory, root config, npm scripts) plus the first spec covering create-and-view. Every later user-visible story is expected to extend `e2e/` with its own spec — this story establishes the groundwork so subsequent stories can add one file and go.

- [x] Task 1: Add `formatDate` utility with Today / Yesterday / date branches (AC: #1, #5)
  - [x] Create `client/src/utils/formatDate.ts` exporting `formatDate(iso: string, now?: Date): string`
  - [x] Rules (exact):
    - Same calendar day as `now` → `"Today, h:mm AM/PM"` (e.g., `"Today, 9:30 AM"`) using locale-aware hour:minute with AM/PM
    - Previous calendar day (≥1 day earlier, < 2 days earlier and same-or-prior day) → `"Yesterday"`
    - Same year, older than yesterday → `"MMM DD"` (e.g., `"Mar 31"`)
    - Prior year → `"MMM DD, YYYY"` (e.g., `"Mar 31, 2025"`)
  - [x] Accept an injected `now` parameter (defaulting to `new Date()`) so tests can control the reference time deterministically
  - [x] Use `Intl.DateTimeFormat` where possible; no date library dependency (stay dep-minimal)
  - [x] Create co-located `client/src/utils/formatDate.test.ts` covering: today morning, today evening, yesterday, 5 days ago (same year), prior year, exact DST/midnight edge left to follow-up if complex — do not over-engineer

- [x] Task 2: Extend `useTodos` with `addTodo` mutation using the standardized optimistic pattern (AC: #1, #7)
  - [x] Add `useMutation` for POST `/api/todos` inside `client/src/hooks/useTodos.ts`
  - [x] Mutation body sent to server: **only** `{ description: string }` — do NOT include `id`, `completed`, or `createdAt` (server uses Zod `.strict()`, extra fields now return 400 VALIDATION_ERROR per Story 1.2 review)
  - [x] Standardized `onMutate`/`onError`/`onSettled` pattern (exact):
    ```ts
    onMutate: async (description: string) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] });
      const previousTodos = queryClient.getQueryData<Todo[]>(['todos']) ?? [];
      const optimisticTodo: Todo = {
        id: `optimistic-${crypto.randomUUID()}`,
        description: description.trim(),
        completed: false,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<Todo[]>(['todos'], [optimisticTodo, ...previousTodos]);
      return { previousTodos };
    },
    onError: (_err, _description, context) => {
      if (context?.previousTodos) {
        queryClient.setQueryData(['todos'], context.previousTodos);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
    ```
  - [x] Export `addTodo: (description: string) => void` from the hook (wraps `mutation.mutate`); also export `isAddingTodo` if useful for disabling during an in-flight mutation (optional, do not add a manual loading boolean)
  - [x] Update return signature: `{ todos, isLoading, isError, error, addTodo, isAddingTodo }`
  - [x] The `fetchTodos` function already exists — do not rewrite it. Add a sibling `postTodo(description: string): Promise<Todo>` that POSTs JSON and throws on non-2xx, reusing the same error-shape convention used by `fetchTodos`

- [x] Task 3: Build `TaskInput` component (AC: #1, #2, #3, #6)
  - [x] Create `client/src/components/TaskInput.tsx`
  - [x] Props: `{ onSubmit: (description: string) => void; isSubmitting?: boolean }`
  - [x] Structure: `<form onSubmit={handleSubmit}>` containing a flex row with `<input type="text">` (flex-1) + `<button type="submit">Add</button>` (fixed)
  - [x] Input attributes:
    - `placeholder="What needs to be done?"`
    - `aria-label="New task description"`
    - `aria-describedby="task-input-error"` **only when** an error is being displayed (otherwise omit to avoid pointing at a non-existent element)
    - Controlled value via `useState`
  - [x] Submit behavior:
    - On submit: if `value.trim().length === 0` → set local error state to `"Please enter a task description"` and return early (no `onSubmit` call)
    - Otherwise: call `onSubmit(value.trim())`, clear the input, and keep focus on the input via `inputRef.current?.focus()`
  - [x] Error clearing: `onChange` handler clears the error state unconditionally whenever the user types
  - [x] Error UI: when error state is non-empty, render `<p id="task-input-error" role="alert" className="...error color...">` below the input, AND add the error-border class to the input
  - [x] Styling (Tailwind v4 with CSS vars):
    - Input: 16px base text, padding for ≥44px height, `border border-(--color-border)` default; error adds `border-(--color-error)`
    - Button: `bg-(--color-primary) text-white rounded-xl px-4 hover:bg-(--color-primary-hover)` — ensure ≥44px touch target
    - Focus rings: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)` (apply to both input and button — do NOT override global focus reset)
  - [x] Disable-during-submit: if `isSubmitting` prop is passed, disable the button. Input stays enabled so users can keep typing; optimistic UI means they rarely see a disabled state
  - [x] Co-located test file `TaskInput.test.tsx` — see Task 6 for coverage list

- [x] Task 4: Build `TaskRow` component (AC: #1, #5, #6)
  - [x] Create `client/src/components/TaskRow.tsx`
  - [x] Props: `{ todo: Todo; now?: Date }` (`now` passed through to `formatDate` so tests can be deterministic; default to `new Date()`)
  - [x] Structure:
    ```tsx
    <li className="...card classes + entrance animation class...">
      <div className="flex flex-col gap-1">
        <p className="text-base text-(--color-text-primary)">{todo.description}</p>
        <time dateTime={todo.createdAt} className="text-xs text-(--color-text-secondary)">
          {formatDate(todo.createdAt, now)}
        </time>
      </div>
    </li>
    ```
  - [x] Card styling: white surface (`bg-(--color-surface)`), `rounded-2xl` (14–16px), `shadow-sm`, `p-4`, min-height `48px`
  - [x] Hover (desktop only): gate via `@media (hover: hover)` — use Tailwind's `hover:` variant **plus** a media query wrapper or the `pointer-coarse` variant to skip it on touch. Simplest path: `@media (hover: hover)` in a small CSS file or use arbitrary variant `[@media(hover:hover)]:hover:translate-x-1 [@media(hover:hover)]:hover:shadow-md`. Shift 2–4px right + increase shadow. Transition `transition-[transform,box-shadow] duration-150`
  - [x] Entrance animation: fade in + slide-down-from-top, 200ms ease-out. Implement as a Tailwind keyframe in `index.css` (or a small CSS class) guarded by `@media (prefers-reduced-motion: no-preference)` so reduced-motion users see the instant state
  - [x] **No completion toggle, no delete button** in this story. The card is display-only. Do not scaffold disabled placeholder buttons — Story 2.1 and 3.1 will add those with their own tests
  - [x] Co-located test file `TaskRow.test.tsx` — see Task 6

- [x] Task 5: Wire components into `App.tsx` (AC: #1, #4, #6, #7)
  - [x] Replace the inline `<li>` map in `App.tsx` with a `TaskRow` render per todo
  - [x] Mount `<TaskInput onSubmit={addTodo} isSubmitting={isAddingTodo} />` above the Active section heading (or immediately below the `<h1>`, before the section — match UX spec which has input prominent above the list)
  - [x] Pull `addTodo` and `isAddingTodo` from the extended `useTodos` hook
  - [x] Empty-state message wording: keep the current placeholder `"No tasks yet"` — the full EmptyState component with animations and variants lands in Story 3.2; do not pre-build it now
  - [x] Error-state message: keep the current `"Couldn't load your tasks — please try again."` — the full ErrorState component with retry button lands in Story 3.3
  - [x] Do not introduce new loading booleans or fetch calls in `App.tsx` — state flows exclusively through `useTodos`

- [x] Task 6: Add component + hook + utility tests (AC: #8)
  - [x] `client/src/utils/formatDate.test.ts`:
    - Today at 9:30 AM → `"Today, 9:30 AM"`
    - Yesterday → `"Yesterday"`
    - 5 days ago, same year → `"MMM DD"` shape (match via regex or exact formatted string)
    - Prior-year date → `"MMM DD, YYYY"` shape
  - [x] `client/src/components/TaskInput.test.tsx`:
    - Renders with placeholder `"What needs to be done?"` and empty input
    - `userEvent.type` + Enter triggers `onSubmit` with the trimmed value and clears the input
    - Clicking the "Add" button triggers the same behavior (mobile path)
    - Empty submission shows error text `"Please enter a task description"`, adds error styling, does NOT call `onSubmit`
    - Whitespace-only submission same as empty
    - Typing any character after an error clears the error
    - After successful submit, focus remains on the input (`expect(input).toHaveFocus()`)
    - `aria-describedby` points at the error element **only** when the error is visible
  - [x] `client/src/components/TaskRow.test.tsx`:
    - Renders `todo.description` as text
    - Renders a `<time>` element with `dateTime={todo.createdAt}` and formatted content (pass a fixed `now` prop so timestamp output is deterministic)
    - Is a `<li>` (use `getByRole('listitem')` in a wrapping `<ul>`)
  - [x] `client/src/hooks/useTodos.test.tsx` (new file — the hook has no tests today):
    - Use a `QueryClient` with `retry: false` wrapped in `QueryClientProvider`; use `renderHook` from `@testing-library/react`
    - Mock `fetch` globally via `vi.stubGlobal('fetch', ...)` or per-test
    - `addTodo` calls `fetch('/api/todos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ description }) })` — assert the exact request
    - Optimistic update: immediately after `addTodo('new task')`, the query cache at `['todos']` contains the new todo at index 0
    - On mock `fetch` 400 rejection: previous cache is restored (`onError` rollback)
    - On settle: `invalidateQueries` fires (assert by observing a second `fetch` call to GET)

- [x] Task 7: Install Playwright and scaffold the `e2e/` directory (AC: #9)
  - [x] Add `@playwright/test` at the repo root as a devDependency (`npm install -D @playwright/test` at root — NOT inside `client/` or `server/` workspace). Rationale: E2E tests exercise the full app, so the runner lives above workspaces.
  - [x] Run `npx playwright install chromium` (skip Firefox/WebKit for MVP — Chromium is enough for CI signal). Document this in the root README or in the story completion notes so another dev on a fresh clone knows to run it.
  - [x] Create `playwright.config.ts` at the repo root with:
    - `testDir: './e2e'`
    - `use.baseURL: 'http://localhost:5173'` (Vite dev port) — or whatever the Vite default resolves to; check `client/vite.config.ts`
    - `webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: !process.env.CI, timeout: 120_000 }` so `test:e2e` boots the app automatically
    - `projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }]`
    - `reporter: process.env.CI ? 'github' : 'list'`
    - `retries: process.env.CI ? 2 : 0`
  - [x] Pin the test DB location so E2E runs against an isolated database: either set `DATABASE_PATH=./e2e/.tmp/e2e-todos.db` via the `webServer.env` field, or prepend the `npm run dev` command with that env var. Add `e2e/.tmp/` to `.gitignore`.
  - [x] Add root `package.json` scripts:
    - `"test:e2e": "playwright test"`
    - `"test:e2e:ui": "playwright test --ui"`
    - `"test:e2e:headed": "playwright test --headed"`
  - [x] Create `e2e/` directory with a short `README.md` documenting the convention: "Each story that introduces new user-visible behavior adds a `.spec.ts` here. Name specs after the primary user flow, e.g., `create-task.spec.ts`, `toggle-completion.spec.ts`, `delete-task.spec.ts`."
  - [x] Add a `beforeEach` global helper that resets DB state between specs. Simplest approach for MVP: hit an existing endpoint or, if none, delete the sqlite file in a fixture. Pragmatic path: add a per-test fixture that issues `DELETE` requests for each todo via the API (using Playwright's `request` context) — works entirely through the existing API surface and avoids coupling E2E to DB internals. If the DELETE endpoint is not exposed yet to the client, that's fine — it exists server-side since 1.1 and can be called directly from the test fixture.

- [x] Task 8: Write the first E2E spec — create-and-view happy path (AC: #9)
  - [x] Create `e2e/create-task.spec.ts`
  - [x] Suite: `'Create and view tasks'`
  - [x] Test 1 — **"user can add a task and see it appear instantly"**:
    1. Visit `/`
    2. Expect the input with placeholder `"What needs to be done?"` to be visible
    3. Type `"Buy groceries"` and press Enter
    4. Expect a `<li>` containing `"Buy groceries"` to be visible within 1 second (optimistic update target is 16ms, 1s is a generous E2E wall-clock budget)
    5. Expect the input to be empty and focused
  - [x] Test 2 — **"tasks persist across reload"**:
    1. Visit `/`
    2. Add task `"Read book"` (helper or repeat of Test 1 setup)
    3. `await page.reload()`
    4. Expect `<li>` containing `"Read book"` to still be visible
  - [x] Test 3 — **"empty submission shows an inline validation error and does not create a task"**:
    1. Visit `/`
    2. Focus the input and press Enter with no text
    3. Expect an element with `role="alert"` containing `"Please enter a task description"` to be visible
    4. Expect the task list to contain zero `<li>` elements
    5. Type a character — expect the error to disappear
  - [x] Keep the spec lean. Do **not** E2E-test every client-validation branch (whitespace, 500-char, etc.) — those are covered by component + hook tests. E2E is for the integration seam only.
  - [x] Use Playwright MCP to author and debug this spec (per tooling preference).

- [x] Task 9: Quality gates (AC: #8 + general)
  - [x] `npm test -w client` — all client tests pass (existing 6 + your new tests)
  - [x] `npm test -w server` — no regressions (should still be 19 after 1.2)
  - [x] `npm run test:e2e` — all E2E specs pass (3 tests in the new spec)
  - [x] `npm run lint` — zero errors (note: ESLint rule `no-unused-vars` now honors `^_` prefix per 1.2 config)
  - [x] `npm run format` — no diff after running
  - [x] Smoke-test in the browser: `npm run dev` → visit dev URL → type "Buy groceries", press Enter → task appears instantly → refresh page → task still there (loaded from server). Also try: empty submit → error; whitespace-only → error; typing clears error

## Dev Notes

### Scope Reality Check — READ FIRST

This is a **frontend-heavy story that uses the already-built backend** (POST/GET `/api/todos` from Story 1.2). Do not modify server code. The path that matters is: **TaskInput → `addTodo` mutation → optimistic UI → POST → invalidate → re-render from server truth**.

Explicitly **OUT OF SCOPE** (each belongs to a later story — do not pull them in):

- CompletionToggle component / `toggleTodo` mutation / strikethrough styling → **Story 2.1**
- Active vs. Completed section split, SectionHeader component → **Story 2.2**
- Delete button on TaskRow / `deleteTodo` mutation / exit animation on delete → **Story 3.1**
- EmptyState component with "No tasks yet — type one above..." / "All caught up!" variants, fade animations → **Story 3.2**
- ErrorState component with retry button, inline action-failure messages, optimistic-rollback error banners → **Story 3.3**

The current `App.tsx` placeholders (`"No tasks yet"` and `"Couldn't load your tasks..."`) stay exactly as they are. Do not upgrade them in this story.

### Current Client Baseline (verified 2026-04-22)

- **`client/src/App.tsx`** (Story 1.1): renders `<h1>`, then `LoadingState`, `isError` paragraph, or an Active section with a plain `<ul>` whose `<li>` is `{todo.description}` (no timestamp, no card depth beyond basic Tailwind). Uses `useTodos()` for `{ todos, isLoading, isError }` only.
- **`client/src/hooks/useTodos.ts`** (Story 1.1): single `useQuery` calling `fetchTodos()` which does `fetch('/api/todos')` and throws on non-ok. Returns `{ todos, isLoading, isError, error }`. No mutations, no `QueryClient` import yet — add `useQueryClient` when you extend.
- **`client/src/types/todo.ts`**: `Todo { id, description, completed, createdAt }` and `ApiError { error: { code, message } }` are already defined. Re-use them — do not redeclare.
- **`client/src/main.tsx`**: already wraps `<App />` in `QueryClientProvider` (from Story 1.1).
- **`client/src/index.css`**: Tailwind v4 `@import` plus design tokens as CSS custom properties (`--color-primary`, `--color-error`, `--color-text-primary`, `--color-text-secondary`, `--color-surface`, `--color-background`, `--color-border`, `--color-primary-hover`). `prefers-reduced-motion` support already scaffolded.
- **Existing tests (green baseline):** `App.test.tsx`, `components/LoadingState.test.tsx` — should still pass after your changes.
- **Dependencies already installed (`client/package.json`):** `@tanstack/react-query 5.97.0`, `@testing-library/react 16.3.2`, `@testing-library/jest-dom 6.9.1`, `vitest 4.1.4`, `jsdom`. **Do not add new dependencies** — everything needed is present.

### Architecture Compliance (enforce these, do not change them)

- **All server I/O goes through `useTodos`.** Components never call `fetch` directly. If you need the POST call, it lives next to `fetchTodos` inside `useTodos.ts`.
- **Optimistic UI is the TanStack Query `onMutate`/`onError`/`onSettled` triad.** Do not hand-roll a `useState`-based optimistic list. Do not add a manual `isLoading` boolean — use the mutation's built-in `isPending` via `mutation.isPending`.
- **Error shape from server:** `{ error: { code: 'VALIDATION_ERROR' | 'NOT_FOUND' | 'INTERNAL_ERROR', message: string } }`. `postTodo` should parse this shape on non-2xx and throw an `Error` whose message is the server's `error.message` when available (so `onError` can, in future stories, surface it).
- **Request body must be minimal.** Per Story 1.2's review outcome, the server now uses Zod `.strict()` on `createTodoSchema`. Client must POST **only** `{ description: "..." }`. Sending `id`/`completed`/`createdAt` will return 400 VALIDATION_ERROR and break the mutation.
- **Semantic HTML everywhere.** `<form>` for the input, `<ul>/<li>` for the list, `<time datetime="...">` for timestamps, `<button type="submit">` for Add. No `<div>`-soup lists.
- **Accessibility: WCAG 2.1 AA.** Focus rings must remain visible (2px primary outline, 2px offset). `aria-describedby` attaches the input to its error only when the error exists. No `aria-*` placeholder that points at a nonexistent id.
- **Reduced motion:** every animation must be gated by `@media (prefers-reduced-motion: no-preference)` — the animation fires for users who have not requested reduced motion; users who have requested it get instant state changes with no animation.
- **Vite dev proxy is already configured** — `fetch('/api/todos')` from the browser hits Express on `:3001` in dev. No CORS config needed. Do not touch `vite.config.ts`.

### TanStack Query Pattern (verbatim from architecture, locked)

```ts
// Mutation skeleton — use identical structure for future toggle/delete in 2.1/3.1
onMutate: async (payload) => {
  await queryClient.cancelQueries({ queryKey: ['todos'] });
  const previousTodos = queryClient.getQueryData<Todo[]>(['todos']) ?? [];
  queryClient.setQueryData<Todo[]>(['todos'], computeOptimistic(previousTodos, payload));
  return { previousTodos };
},
onError: (_err, _payload, context) => {
  if (context?.previousTodos) {
    queryClient.setQueryData(['todos'], context.previousTodos);
  }
},
onSettled: () => {
  queryClient.invalidateQueries({ queryKey: ['todos'] });
},
```

Stable cache key: `['todos']`. Always. Future filters (active/completed in Story 2.2) are derived in the component, not a new cache key.

### Anti-Patterns to Avoid

- Do **NOT** call `fetch` from inside components — wrap all network I/O in `useTodos`.
- Do **NOT** introduce a manual `const [loading, setLoading] = useState(false)` — TanStack Query's `isLoading`/`isPending` are the single source of truth.
- Do **NOT** try/catch inside components for mutation errors — the hook's `onError` is the contract. (In this story, an `onError` that silently restores state is fine; the user-visible error toast is Story 3.3.)
- Do **NOT** wrap response bodies as `{ data: Todo }` — responses are the resource directly.
- Do **NOT** add a `utils/` / `helpers/` grab-bag. `formatDate.ts` is a single, purposeful file.
- Do **NOT** add a date library (`date-fns`, `dayjs`, etc.). Use `Intl.DateTimeFormat` plus a few date arithmetic lines.
- Do **NOT** generate server-assigned fields on the client for real (UUID, `createdAt`). The optimistic todo uses a provisional `optimistic-<uuid>` id and a client-side `new Date().toISOString()`; `onSettled`'s invalidate replaces them with server truth. Never POST these to the server.
- Do **NOT** pre-build toggle/delete/empty/error components "just a little" — scope drift here will break the reviewer's ability to evaluate this story against its ACs.
- Do **NOT** override global focus outlines. Style with primary color; keep them visible.
- Do **NOT** assume hover on mobile. Gate hover styling with `@media (hover: hover)` (Tailwind arbitrary variant) so touch users never see a stuck hover state.

### Previous Story Intelligence (from 1.2)

Patterns and learnings that carry forward:

- **Server request shape is strict now.** `createTodoSchema` is `z.strict()`; client must not send extra fields. This was a deliberate change accepted during the 1.2 review (user preference logged: strict API validation across the project).
- **Test isolation uses `fs.mkdtempSync`.** Server tests use per-suite temp directories with recursive cleanup. Client tests use `jsdom` + RTL — they do not hit disk, so no analogue is needed here. Mention: when mocking `fetch` for hook tests, restore the original after each test (`vi.unstubAllGlobals()` in `afterEach`) so tests stay isolated.
- **Error format is universal.** `{ error: { code, message } }` — your `postTodo` helper should parse it on non-2xx and throw with the `error.message` so future error UX can surface it verbatim.
- **No PATCH / DELETE yet from the client.** The server supports them (Story 1.1 built them ahead of schedule), but client-side wiring is 2.1 (toggle) and 3.1 (delete). Do not import those routes in this story.
- **Prettier + ESLint gates are strict.** Run `npm run lint` and `npm run format` before declaring done. The ESLint config allows `^_`-prefixed unused args — use it if you need an unused param in a callback.

### Technical Stack (locked — do not change)

- React 19.2.x, Vite 8.0.x (Rolldown), Tailwind CSS v4 via `@tailwindcss/vite`, TanStack Query 5.97.x
- Vitest 4.1.x + React Testing Library 16.3.x + jsdom
- TypeScript strict mode (`tsconfig.base.json`), `"type": "module"`, explicit `.ts`/`.tsx` import extensions
- No date library. No new dependencies.

### Component File Layout

```
client/src/
├── App.tsx                       # UPDATE — mount TaskInput, replace inline li with TaskRow
├── main.tsx                      # unchanged
├── index.css                     # UPDATE — add keyframes for entrance animation gated by reduced-motion
├── test-setup.ts                 # unchanged
├── components/
│   ├── LoadingState.tsx          # unchanged
│   ├── LoadingState.test.tsx     # unchanged
│   ├── TaskInput.tsx             # NEW
│   ├── TaskInput.test.tsx        # NEW
│   ├── TaskRow.tsx               # NEW
│   └── TaskRow.test.tsx          # NEW
├── hooks/
│   ├── useTodos.ts               # UPDATE — add addTodo mutation + postTodo helper
│   └── useTodos.test.tsx         # NEW (first test for this hook)
├── types/
│   └── todo.ts                   # unchanged — re-use existing interfaces
└── utils/
    ├── formatDate.ts             # NEW
    └── formatDate.test.ts        # NEW

<repo root>/
├── playwright.config.ts          # NEW — boots `npm run dev` with isolated DATABASE_PATH
├── package.json                  # UPDATE — add @playwright/test dep + test:e2e scripts
├── .gitignore                    # UPDATE — add `e2e/.tmp/` and playwright artifacts (`test-results/`, `playwright-report/`)
└── e2e/
    ├── README.md                 # NEW — per-story convention doc
    └── create-task.spec.ts       # NEW — first spec covering Story 1.3's happy path + persistence + validation
```

### Testing Patterns

- **Component tests (RTL):** prefer `getByRole` / `getByLabelText` over `getByText` for interactive elements. Use `userEvent` (from `@testing-library/user-event`) for typing and clicking — it's more realistic than `fireEvent`. If not installed, `fireEvent` is acceptable for this story.
- **Hook tests:** wrap `renderHook` in a `<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>` wrapper to suppress retries and keep tests fast.
- **`fetch` mocking:** `vi.stubGlobal('fetch', vi.fn())` at the top of each test or in `beforeEach`; restore in `afterEach`. Return a minimal `Response`-shaped object with `ok`, `status`, and `json()`.
- **Deterministic timestamps:** pass an explicit `now` to `formatDate` in `TaskRow` tests. Do not mock `Date` globally unless necessary.
- **Reduced motion:** not easily tested in jsdom (no real media query support). Gate animation via CSS; do not write a unit test for "reduced motion disables animation" — the CSS handles it and it's verifiable manually. If needed, an integration/E2E test in a later story can assert this.

### MCP / Tooling Hints

- **Chrome DevTools MCP:** use it for the UI smoke test — inspect the entrance animation frames, toggle `prefers-reduced-motion` in DevTools Rendering tab to verify the instant-state branch, verify focus outline visibility on Tab navigation.
- **Postman MCP (optional):** the API surface was already validated in 1.2; you should not need to hit it directly. If you want to verify the strict schema rejects extra body fields end-to-end, POST `{ description: "x", id: "client" }` and confirm 400.
- **Playwright MCP:** this story introduces the E2E suite. Use Playwright MCP to author, debug, and iterate on `e2e/create-task.spec.ts`. After this story, every user-visible story is expected to extend `e2e/` with a new spec (convention captured in user memory and in `e2e/README.md`).
- **QA integrated:** per user memory, tests are woven into each story; this story does not have a separate "testing" phase — component + hook + utility + E2E tests ship alongside implementation.

### Project Structure Notes

- No new top-level directories beyond `client/src/utils/` (which is net-new but single-purpose for `formatDate`).
- Components are co-located with their tests (established convention).
- Keep the flat component structure; no sub-folders per component.
- Do not introduce a `services/` or `api/` layer on the client — `useTodos` is the single API touchpoint.

### References

- [Source: _bmad-output/planning-artifacts/epics.md — Story 1.3 acceptance criteria]
- [Source: _bmad-output/planning-artifacts/architecture.md — API patterns, TanStack Query pattern, anti-patterns]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md — TaskInput, TaskRow, animation timings, design tokens, accessibility rules]
- [Source: _bmad-output/planning-artifacts/prd.md — FR1, FR2, FR6, FR10, FR11, FR13, NFR1–NFR4, NFR8–NFR11]
- [Source: _bmad-output/implementation-artifacts/1-1-project-foundation-and-app-shell.md — current App.tsx baseline, design tokens in index.css]
- [Source: _bmad-output/implementation-artifacts/1-2-backend-api-and-database-for-task-management.md — POST/GET contract, strict Zod schema, error response format]
- [Source: _bmad-output/implementation-artifacts/deferred-work.md — items explicitly deferred out of this epic]

## Dev Agent Record

### Agent Model Used

claude-opus-4-7[1m] (Claude Code, bmad-dev-story workflow)

### Debug Log References

- Client Vitest: `npm test -w client` → 28/28 pass (6 new files: formatDate.ts/.test.ts, useTodos.test.tsx, TaskInput.tsx/.test.tsx, TaskRow.tsx/.test.tsx; 2 updated: useTodos.ts, App.tsx).
- Server Vitest: `npm test -w server` → 19/19 pass (unchanged — no server code modified).
- Playwright: `npm run test:e2e` → 3/3 pass via auto-booted `npm run dev` with isolated `DATABASE_PATH=./e2e/.tmp/e2e-todos.db`.
- Lint: `npm run lint` → 0 errors.
- Format: `npx prettier --check` → clean.

### Completion Notes List

- **Optimistic UI contract honored verbatim.** The `addTodo` mutation uses the exact `onMutate`/`onError`/`onSettled` triad specified in the story; POST body is strictly `{ description }` to respect the server's Zod `.strict()` schema from Story 1.2. Rollback restores the pre-mutation snapshot; `onSettled` always invalidates `['todos']`.
- **`formatDate` has zero runtime dependencies.** Uses cached `Intl.DateTimeFormat` instances and calendar-day-diff arithmetic (rounding to MS_PER_DAY avoids DST off-by-one). Covered by 6 unit tests including a default-`now` branch.
- **Accessibility details.** `aria-describedby` on the input points at the error `<p id="task-input-error">` only while the error is visible; focus remains on the input after a successful submit (verified by component + E2E tests). The Add button is `min-h-[44px]` for touch targets.
- **Entrance animation** is defined inside `@media (prefers-reduced-motion: no-preference)` in `index.css` so reduced-motion users get the instant state with no JS branching.
- **Hover affordance** is gated via Tailwind arbitrary variant `[@media(hover:hover)]:hover:...` so touch devices never see a stuck hover state.
- **Playwright setup.** Installed `@playwright/test` at the repo root (not inside a workspace) and ran `npx playwright install chromium` (downloaded `chrome-headless-shell` v1217). Config auto-boots `npm run dev` with `DATABASE_PATH=./e2e/.tmp/e2e-todos.db` via `webServer.env`; `reuseExistingServer: !CI`. Per-test isolation happens via a `beforeEach` that calls `GET /api/todos` and issues a `DELETE /api/todos/:id` for each row — uses only the public API surface, no direct SQLite access.
- **Fresh-clone step:** after `npm install`, run `npx playwright install chromium` once before the first `npm run test:e2e`.
- **Scope discipline held.** No completion toggle, delete button, section split, EmptyState, or ErrorState components were introduced (all remain for Stories 2.1, 2.2, 3.1, 3.2, 3.3). `App.tsx` placeholder copy (`"No tasks yet"`, error paragraph) is unchanged.
- **No new runtime dependencies** in `client/` or `server/`. Only `@playwright/test` added at the repo root as a devDependency.

### File List

**New**

- `client/src/utils/formatDate.ts`
- `client/src/utils/formatDate.test.ts`
- `client/src/hooks/useTodos.test.tsx`
- `client/src/components/TaskInput.tsx`
- `client/src/components/TaskInput.test.tsx`
- `client/src/components/TaskRow.tsx`
- `client/src/components/TaskRow.test.tsx`
- `playwright.config.ts`
- `e2e/README.md`
- `e2e/create-task.spec.ts`

**Modified**

- `client/src/hooks/useTodos.ts` (added `postTodo` helper + `addTodo` mutation; extended return signature with `addTodo`, `isAddingTodo`)
- `client/src/App.tsx` (mounted `TaskInput`, replaced inline `<li>` with `TaskRow`)
- `client/src/index.css` (added `@keyframes task-row-enter` and `.task-row` animation inside `@media (prefers-reduced-motion: no-preference)`)
- `package.json` (added `@playwright/test` devDependency + `test:e2e`, `test:e2e:ui`, `test:e2e:headed` scripts)
- `package-lock.json` (Playwright install)
- `.gitignore` (added `e2e/.tmp/`, `test-results/`, `playwright-report/`, `playwright/.cache/`)
- `_bmad-output/implementation-artifacts/sprint-status.yaml` (status: `ready-for-dev` → `in-progress` → `review`; `last_updated` bumped)

### Review Findings

_Added 2026-04-22 by bmad-code-review (Blind Hunter + Edge Case Hunter + Acceptance Auditor)._

- [x] [Review][Decision] Playwright `reuseExistingServer: !CI` could wipe the developer's real dev DB — Resolved: dropped `reuseExistingServer`; Playwright now always owns its webServer with the isolated `DATABASE_PATH`. [`playwright.config.ts`] — applied
- [x] [Review][Patch] Enter-key submits bypass `isSubmitting` and can fire duplicate POSTs — Added `if (isSubmitting) return;` guard at the top of `handleSubmit`. [`client/src/components/TaskInput.tsx:16-23`] — applied
- [x] [Review][Patch] TZ-dependent tests (claimed) — Re-examined and dismissed as a false positive. Both `now` and `createdAt` are constructed from the same local-time literal and passed through symmetric conversions; the tests stay consistent across timezones. No change made.
- [x] [Review][Patch] AM/PM assertion is brittle across ICU versions (regular space vs U+202F narrow NBSP) — Replaced the two exact-string assertions with regex matches that accept either character. [`client/src/utils/formatDate.test.ts:9,15`] — applied
<!-- resolved; original detail: ICU versions ≥ 72 emits U+202F narrow NBSP — `.toBe('Today, 9:30 AM')` will fail on any runner where `Intl.DateTimeFormat` emits `"9:30 AM"`. Replace with a regex, or normalize NBSP to a regular space in the formatter. [`client/src/utils/formatDate.test.ts:10`] -->
- [x] [Review][Patch] E2E `resetTodos` silently no-ops on a failed GET — Replaced `if (!listed.ok()) return;` with a thrown error so fixture failures surface immediately instead of leaving stale rows for later assertions. [`e2e/create-task.spec.ts`] — applied
- [x] [Review][Patch] "Tasks persist across reload" E2E reloads before the POST settles — Added `page.waitForResponse` awaiting the POST `/api/todos` response before `page.reload()`. [`e2e/create-task.spec.ts`] — applied
- [x] [Review][Patch] Custom 1-second visibility timeout is tighter than Playwright's default 5s — Removed the `{ timeout: 1000 }` override on the optimistic-row assertion. [`e2e/create-task.spec.ts`] — applied
- [x] [Review][Patch] `useTodos.test.tsx` optimistic test leaks a never-resolved promise if `waitFor` fails — Wrapped the body in `try/finally` with an idempotent `settlePost` helper so a pending mutation always resolves, even on assertion failure. [`client/src/hooks/useTodos.test.tsx`] — applied
- [x] [Review][Patch] `useTodos.test.tsx` counts GETs by `c[1] === undefined` — Replaced with an explicit URL + method filter that tolerates React Query passing an init object (e.g., `{ signal }`). [`client/src/hooks/useTodos.test.tsx`] — applied
- [x] [Review][Defer] No user-visible error feedback when an `addTodo` mutation fails [`client/src/hooks/useTodos.ts:14-38`, `client/src/components/TaskInput.tsx:16-22`] — deferred, Story 3.3 owns inline error messaging and retry UX; current silent-rollback is explicitly allowed by the spec.
- [x] [Review][Defer] Concurrent-mutation rollback discards in-flight siblings [`client/src/hooks/useTodos.ts:23-35`] — deferred, correct fix requires moving from snapshot rollback to targeted optimistic-row removal; not scoped to 1.3, will matter once 2.1 toggle + 3.1 delete introduce more concurrent mutations.
- [x] [Review][Defer] DST boundary can flip `dayDiff` between "Today" and "Yesterday" [`client/src/utils/formatDate.ts:27`] — deferred, spec explicitly says "exact DST/midnight edge left to follow-up if complex — do not over-engineer."
- [x] [Review][Defer] `formatDate` renders the literal string "Invalid Date" for malformed ISO input [`client/src/utils/formatDate.ts:22`] — deferred, server guarantees ISO format today; add a guard when client-side resilience becomes a broader concern.
- [x] [Review][Defer] TaskRow entrance animation replays when the optimistic key is swapped for a server id, and on full reloads [`client/src/components/TaskRow.tsx:10`, `client/src/index.css:51`] — deferred, UX tuning; not an AC violation. Revisit in 3.2 alongside empty-state/entry animations.
- [x] [Review][Defer] TaskInput has no `maxLength` cap on the text input [`client/src/components/TaskInput.tsx:30-42`] — deferred, client-side length UX is Story 3.3; server validation is the backstop today.

_Dismissed as noise (20 findings): `crypto.randomUUID` non-secure-context concerns, optimistic-id key flash during invalidation, pre-existing type imports, client clock skew, strict JSON body assertion fragility, missing `AbortSignal`, Unicode zero-width space, hypothetical env-stripping in `npm run dev`, unused-var patterns, `.not.toBeVisible()` locator brittleness, `fireEvent.submit` vs Enter keypress (spec allows it), `workers: 1` / `fullyParallel: false` (justified), `role="alert"` re-announcement, `aria-describedby` React-version quirks, Playwright browser-binary postinstall (documented in Dev Record), `e2e/.tmp/` parent dir (handled in `server/src/db.ts`), `input.type()` deprecation, `inputRef.focus()` steal race, same-year-different-month label ambiguity, `TaskRow` default `now` equivalence._

## Change Log

| Date       | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-04-22 | Story created from epics.md #Story 1.3 with exhaustive context engine analysis; status `ready-for-dev`.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-04-22 | Added Playwright E2E setup (Tasks 7–8) + AC #9 per user direction — per-story E2E expansion convention logged to memory.                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-04-22 | Implementation complete: formatDate utility, useTodos addTodo mutation (optimistic + rollback), TaskInput, TaskRow, App wiring, component/hook/utility tests (28/28 client, 19/19 server), Playwright setup + first spec (3/3). Status → `review`.                                                                                                                                                                                                                                                                                      |
| 2026-04-22 | Code review: 1 decision-needed, 8 patches, 6 defers, 20 dismissed. Findings appended above.                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-04-22 | Code review patches applied: dropped Playwright `reuseExistingServer`, gated `TaskInput.handleSubmit` on `isSubmitting`, relaxed AM/PM assertions to accept U+202F, hardened E2E `resetTodos` to throw on GET failure, added `waitForResponse` before the reload in the persistence spec, removed the 1s visibility timeout, wrapped the optimistic-test body in `try/finally`, and replaced the brittle GET-counter filter with an explicit URL+method match. Tests re-run green (28/28 client, 3/3 E2E, lint clean). Status → `done`. |
