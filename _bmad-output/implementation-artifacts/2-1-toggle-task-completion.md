# Story 2.1: Toggle Task Completion

Status: done

<!-- Note: Validation is optional. Run validate-create-story for a quality check before dev-story. -->

## Story

As a user,
I want to tap a toggle to mark a task as complete or incomplete,
so that I can track what I've done with a satisfying visual confirmation.

## Acceptance Criteria

1. **Given** an active task is displayed **When** the user clicks or taps the CompletionToggle circle **Then** the circle fills with success green (`--color-success` / `#10B981`) and a white checkmark appears with a bouncy scale animation (scale 1 → 1.3 → 1, ~300ms, `ease-in-out`) **And** the task description gets strikethrough styling and changes to `--color-completed-text` (`#94A3B8`) **And** the timestamp remains visible in its existing `--color-text-secondary` color (`#64748B`).

2. **Given** a completed task is displayed **When** the user clicks or taps the CompletionToggle circle **Then** the green fill transitions back to the unchecked border state, the checkmark disappears, and the task returns to active styling (`--color-text-primary` description, no strikethrough).

3. **Given** the user toggles a task **When** the UI updates **Then** the visual state change is applied within 16ms from the cache (optimistic update via TanStack Query's `onMutate`) **And** a PATCH request fires to `/api/todos/:id` with exactly `{ "completed": true }` or `{ "completed": false }` in the background **And** on success or failure the query is invalidated via `onSettled` so the cache re-syncs with server truth **And** on failure `onError` restores the pre-mutation snapshot (no user-visible error UI in this story — Story 3.3 owns that).

4. **Given** a PATCH request to `/api/todos/:id` with `{ "completed": true }` **When** the server processes it **Then** it returns `200` with the updated todo in camelCase JSON (`{ id, description, completed: true, createdAt }`) **And** the SQLite row's `completed` column is stored as integer `1` and re-hydrated as boolean `true` at the `db.ts` layer.

5. **Given** a PATCH request to `/api/todos/:id` with an unknown id **When** the server processes it **Then** it returns `404` with `{ "error": { "code": "NOT_FOUND", "message": "Todo not found" } }`.

6. **Given** a PATCH request with a malformed body (missing `completed`, non-boolean `completed`, or extra fields like `description` or `id`) **When** the server validates it via the Zod `.strict()` schema **Then** it returns `400` with `{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }`.

7. **Given** the user has `prefers-reduced-motion: reduce` enabled **When** they toggle a task **Then** the visual state change is applied instantly (no scale pop, no fade) — the global reduced-motion rule in `index.css` already caps animation/transition durations, so the toggle does not need its own runtime branching.

8. **Given** the CompletionToggle is rendered **When** a screen reader encounters it **Then** it is announced as a checkbox (`role="checkbox"` with `aria-checked="true"` or `"false"`) with an `aria-label` including the task description (e.g., `"Mark Buy groceries as complete"` when unchecked, `"Mark Buy groceries as incomplete"` when checked) **And** a keyboard user can focus the toggle, see a visible focus ring (2px `--color-primary` outline, 2px offset), and activate it with Space or Enter **And** the touch target is at least 44px high and wide despite the 24px visual circle.

9. **Given** the toggle path is implemented **When** the unit/component/hook test suite runs **Then** `CompletionToggle.test.tsx` covers checked and unchecked rendering, aria attributes, `onToggle` firing on click, keyboard activation (Space/Enter), and aria-label wording for both states **And** `TaskRow.test.tsx` covers the completed variant (strikethrough class, completed-text color class) and verifies `onToggle` wiring **And** `useTodos.test.tsx` covers the PATCH request shape, optimistic `completed` flip in the cache, rollback on failure, and query invalidation on settle **And** `server/src/app.test.ts` covers PATCH success, 404 unknown id, 400 unknown-field rejection (strict schema), 400 missing `completed`, and 400 non-boolean `completed`.

10. **Given** Playwright is set up at the repo root **When** `npm run test:e2e` runs **Then** `e2e/toggle-completion.spec.ts` drives a real browser through (a) toggling an active task and seeing the checked state + strikethrough apply, (b) toggling a completed task back to active, and (c) toggling then reloading the page and seeing the completed state persist — extending the per-story E2E convention established in Story 1.3.

## Tasks / Subtasks

> **Scope boundary:** This story adds the **completion-toggle** path end-to-end: CompletionToggle component, `toggleTodo` mutation on the existing `useTodos` hook, PATCH coverage in server tests, and the completed visual variant on TaskRow. It does **NOT** split the list into Active/Completed sections, add movement animations between sections, add a delete button, build EmptyState variants, or add user-visible error feedback — those belong to Stories 2.2, 3.1, 3.2, and 3.3 respectively.
>
> **E2E scope in this story:** Per the convention established in Story 1.3, this story adds `e2e/toggle-completion.spec.ts` as a new spec file alongside `e2e/create-task.spec.ts`. Reuse the `resetTodos` fixture pattern (copy the helper into the new spec for now; an `e2e/fixtures.ts` extraction is fine but not required in this story).

- [x] Task 1: Add PATCH integration tests to `server/src/app.test.ts` (AC: #4, #5, #6)
  - [x] Add a new `describe('PATCH /api/todos/:id', ...)` block at the bottom of `app.test.ts`
  - [x] Test: `returns 200 with the updated todo when toggling an existing row to completed` — seed a row via `createTodo()`, PATCH with `{ completed: true }`, expect `response.status === 200`, body has `completed: true`, `id` matches, `description` unchanged, `createdAt` unchanged
  - [x] Test: `returns 200 and flips completed back to false on a subsequent PATCH` — continue from the previous row, PATCH with `{ completed: false }`, expect `completed: false`
  - [x] Test: `round-trips through the DB — a GET after PATCH reflects the new completed value` — PATCH then GET `/api/todos/`, find the row by id, assert `completed === true`
  - [x] Test: `returns 404 NOT_FOUND when the id does not exist` — PATCH `/api/todos/00000000-0000-0000-0000-000000000000` with `{ completed: true }`, expect `404`, body `error.code === 'NOT_FOUND'`, `error.message === 'Todo not found'`
  - [x] Test: `returns 400 VALIDATION_ERROR when body is missing completed` — seed a row, PATCH with `{}`, expect `400`, `error.code === 'VALIDATION_ERROR'`
  - [x] Test: `returns 400 VALIDATION_ERROR when completed is not a boolean` — seed a row, PATCH with `{ completed: 'true' }` (string), expect `400`, `error.code === 'VALIDATION_ERROR'`
  - [x] Test: `returns 400 VALIDATION_ERROR when body contains unknown fields alongside completed` — seed a row, PATCH with `{ completed: true, description: 'hijack' }`, expect `400` (Zod `.strict()` rejects unknown keys)
  - [x] Test: `returns 400 VALIDATION_ERROR when body contains only unknown fields` — seed a row, PATCH with `{ description: 'hijack' }`, expect `400`
  - [x] Do **not** modify `server/src/routes.ts`, `server/src/schema.ts`, or `server/src/db.ts` — the PATCH route + `updateTodoSchema` + `updateTodoCompleted` already exist (built ahead of schedule during Story 1.1). Your job is to prove the existing implementation meets the ACs via tests; if a test surfaces a real gap, fix it in the source (not by weakening the test)

- [x] Task 2: Extend `useTodos` with `toggleTodo` mutation (AC: #3)
  - [x] Add a `patchTodo(id: string, completed: boolean): Promise<Todo>` helper in `client/src/hooks/useTodos.ts`, colocated with the existing `fetchTodos` and `postTodo` helpers
    - Request: `fetch(`/api/todos/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ completed }) })`
    - On non-2xx, parse the `{ error: { code, message } }` body and throw an `Error` whose message is `body.error.message` when available — reuse the same pattern as `postTodo` (extract a small `parseApiError(response)` helper if the repetition starts to smell; otherwise inline is fine)
  - [x] Add a second `useMutation` next to the existing `addMutation` using the **identical** `onMutate`/`onError`/`onSettled` triad (no deviations):
    ```ts
    const toggleMutation = useMutation({
      mutationFn: ({ id, completed }: { id: string; completed: boolean }) =>
        patchTodo(id, completed),
      onMutate: async ({ id, completed }) => {
        await queryClient.cancelQueries({ queryKey: ['todos'] });
        const previousTodos = queryClient.getQueryData<Todo[]>(['todos']) ?? [];
        queryClient.setQueryData<Todo[]>(
          ['todos'],
          previousTodos.map((t) => (t.id === id ? { ...t, completed } : t)),
        );
        return { previousTodos };
      },
      onError: (_err, _vars, context) => {
        if (context?.previousTodos) {
          queryClient.setQueryData(['todos'], context.previousTodos);
        }
      },
      onSettled: () => {
        queryClient.invalidateQueries({ queryKey: ['todos'] });
      },
    });
    ```
  - [x] Extend the hook's return signature:
    ```ts
    return {
      todos,
      isLoading,
      isError,
      error,
      addTodo,
      isAddingTodo,
      toggleTodo: (vars: { id: string; completed: boolean }) => toggleMutation.mutate(vars),
      isTogglingTodo: toggleMutation.isPending,
    };
    ```
  - [x] Do **not** introduce a helper like `toggleTodoById` that reads current `completed` and flips it — the caller passes the desired `completed` value explicitly so the mutation is idempotent and test-friendly
  - [x] Do **not** modify the `addMutation` or its helpers; leave 1.3's code intact

- [x] Task 3: Build the `CompletionToggle` component (AC: #1, #2, #7, #8)
  - [x] Create `client/src/components/CompletionToggle.tsx`
  - [x] Props (exact):
    ```ts
    interface CompletionToggleProps {
      completed: boolean;
      taskDescription: string; // used in aria-label for screen-reader context
      onToggle: () => void; // fired on click/Enter/Space; parent computes the next state
    }
    ```
  - [x] Structure: a single `<button type="button">` wrapping a circle element and a conditionally-rendered checkmark SVG (render the SVG only when `completed === true` so the scale-pop animation plays on mount of the checkmark, giving the "check appears" moment)
  - [x] Required attributes on the button:
    - `role="checkbox"`
    - `aria-checked={completed}` (boolean attribute; React will serialize to `"true"`/`"false"`)
    - `aria-label={completed ? `Mark ${taskDescription} as incomplete`:`Mark ${taskDescription} as complete`}` — include the task description verbatim (no truncation) so screen reader context is unambiguous
    - `onClick={onToggle}`
    - Space and Enter should activate the toggle — because it's a real `<button>`, browsers handle this natively; do not add a `onKeyDown` handler
  - [x] Visual specs:
    - Outer button: `min-w-[44px] min-h-[44px]` (touch target) with flex centering, padding to produce the 44px bounding box around a 24px inner circle
    - Inner circle when unchecked: 24px × 24px, `rounded-full`, `border-2 border-(--color-toggle-border)` (**add** this token — see Task 7), transparent fill, transitions `background-color` and `border-color` over 150ms ease so the fill "drains" smoothly when unchecking
    - Inner circle when checked: same 24px × 24px, `rounded-full`, `bg-(--color-success)`, `border-2 border-(--color-success)`, contains a white checkmark SVG
    - Checkmark SVG: simple `✓` shape, 14–16px, `stroke="white"`, `fill="none"`, `stroke-width="3"`, `stroke-linecap="round"`, `stroke-linejoin="round"` — inline the SVG, do **not** install an icon library
    - Hover (unchecked, desktop only): border color changes to `--color-primary` — use the `[@media(hover:hover)]:hover:border-(--color-primary)` arbitrary variant to skip on touch devices (same gating pattern TaskRow already uses for its hover shift)
    - Focus ring on the button: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)`
  - [x] Animation: when the checkmark SVG mounts (checked transition), apply a `toggle-check-pop` animation class. Define the keyframe in `index.css` inside the existing `@media (prefers-reduced-motion: no-preference)` block (same pattern as `task-row-enter` from Story 1.3):
    ```css
    @keyframes toggle-check-pop {
      0% {
        transform: scale(1);
      }
      50% {
        transform: scale(1.3);
      }
      100% {
        transform: scale(1);
      }
    }
    .toggle-check-pop {
      animation: toggle-check-pop 300ms ease-in-out;
    }
    ```
    Reduced-motion users get the instant state because the `@media (prefers-reduced-motion: reduce)` block already caps all `animation-duration` globally — do **not** add a JS check for reduced motion
  - [x] Uncheck has no explicit animation in 2.1 — the button's 150ms `background-color`/`border-color` transition provides a smooth visual fade as the fill drains. If the reviewer wants a scale-down on uncheck in a later pass, that's a 3.x tuning item, not 2.1
  - [x] Do **not** use `<input type="checkbox">` — the spec calls for a `<button role="checkbox">` to get the custom visual without fighting native checkbox styling
  - [x] Co-located test file `CompletionToggle.test.tsx` — see Task 7 for coverage list

- [x] Task 4: Extend `TaskRow` to render the CompletionToggle and the completed variant (AC: #1, #2)
  - [x] Update `client/src/components/TaskRow.tsx`:
    - Extend props:
      ```ts
      interface TaskRowProps {
        todo: Todo;
        onToggle: (id: string, nextCompleted: boolean) => void;
        now?: Date;
      }
      ```
    - Layout: horizontal flex row — `<CompletionToggle>` on the left, content area (description + timestamp stacked) on the right, no delete button (Story 3.1)
      ```tsx
      <li className="task-row ... flex items-center gap-3 ...">
        <CompletionToggle
          completed={todo.completed}
          taskDescription={todo.description}
          onToggle={() => onToggle(todo.id, !todo.completed)}
        />
        <div className="flex flex-col gap-1 flex-1">
          <p
            className={`text-base transition-colors duration-150 ${todo.completed ? 'line-through text-(--color-completed-text)' : 'text-(--color-text-primary)'}`}
          >
            {todo.description}
          </p>
          <time dateTime={todo.createdAt} className="text-xs text-(--color-text-secondary)">
            {formatDate(todo.createdAt, now)}
          </time>
        </div>
      </li>
      ```
    - Keep the existing card classes (`bg-(--color-surface)`, `rounded-2xl`, `shadow-sm`, `p-4`, min-height) and the `[@media(hover:hover)]:hover:translate-x-1 [@media(hover:hover)]:hover:shadow-md` hover treatment
    - Keep the entrance animation (`task-row` class on `<li>`) — do not change it in this story
    - Timestamp **does not** get strikethrough or change color when completed — only the description does (per AC #1)
    - Transition the description's `color` + `text-decoration` smoothly (`transition-colors duration-150` is enough for color; Tailwind's utility class doesn't transition `text-decoration` on Safari < 16, so a bare class is acceptable — the strikethrough "snapping in" is fine)
  - [x] Do **not** add a delete button, a drag handle, or any other new interactive element — those are later stories
  - [x] Update the existing `TaskRow.test.tsx` — see Task 7

- [x] Task 5: Wire `toggleTodo` into `App.tsx` (AC: #3, #8)
  - [x] Destructure `toggleTodo` from `useTodos()` (alongside the existing `todos`, `isLoading`, `isError`, `addTodo`, `isAddingTodo`)
  - [x] Pass `onToggle` to `TaskRow`:
    ```tsx
    <TaskRow
      key={todo.id}
      todo={todo}
      onToggle={(id, nextCompleted) => toggleTodo({ id, completed: nextCompleted })}
    />
    ```
  - [x] Rename the existing "Active" section heading to "Tasks" (and the `id` from `active-heading` to `tasks-heading`). Rationale: once users can mark tasks complete, the single `<section>` in this story mixes active + completed rows, so `"Active"` becomes misleading. Story 2.2 replaces this with proper `"ACTIVE"` / `"COMPLETED"` sections
  - [x] Keep the empty-state placeholder text `"No tasks yet"` unchanged — the full EmptyState component lands in Story 3.2
  - [x] Keep the existing error paragraph unchanged — the full ErrorState component lands in Story 3.3
  - [x] Do **not** filter/split todos into active vs. completed arrays in 2.1 — render the full list in order. Filtering is Story 2.2's job
  - [x] Do **not** disable `TaskRow` or the toggle while `isTogglingTodo` is true — optimistic UI means the user sees the result immediately; blocking interaction would defeat the point

- [x] Task 6: Update existing `App.test.tsx` heading expectation if needed (AC: #3)
  - [x] Scan `client/src/App.test.tsx` for any assertion referencing the old `"Active"` heading. If present, update to `"Tasks"`
  - [x] If the current `App.test.tsx` does **not** reference the heading, leave it alone — do not add new coverage here. Heading rename is trivial and covered by manual smoke test

- [x] Task 7: Add and extend component + hook + CSS tests (AC: #9)
  - [x] Add `--color-toggle-border: #cbd5e1` to `client/src/index.css` under `@theme` (same list where `--color-delete-icon` already lives — that token was named for the delete icon, keep it separate; add a dedicated token for the toggle border so the naming stays semantic)
  - [x] Add the `toggle-check-pop` keyframe + class to `client/src/index.css` inside the existing `@media (prefers-reduced-motion: no-preference)` block (see Task 3 for the exact CSS)
  - [x] `client/src/components/CompletionToggle.test.tsx` (new file) — use `fireEvent` from `@testing-library/react` (the project does **not** have `@testing-library/user-event` and we're not adding it):
    - Renders a `<button>` with `role="checkbox"`
    - `aria-checked` is `"false"` when `completed={false}` and `"true"` when `completed={true}`
    - `aria-label` is `"Mark Buy groceries as complete"` when unchecked, `"Mark Buy groceries as incomplete"` when checked (pass `taskDescription="Buy groceries"`)
    - `fireEvent.click(button)` fires `onToggle` exactly once
    - When `completed={true}`, the rendered markup contains an `<svg>` (the checkmark); when `completed={false}`, no `<svg>` is present — use `container.querySelector('svg')` since SVGs don't have an ARIA role in RTL by default
    - The button has the `min-w-[44px]` and `min-h-[44px]` classes (touch target) — assert via `toHaveClass` or `getAttribute('class')` regex
    - **Do not** unit-test Space/Enter keyboard activation — jsdom does not translate key events into synthetic clicks on `<button>` elements and the project has no `user-event` library. Because we render a real `<button>` (not a `<div role="button">`), the browser handles Space/Enter natively; the E2E spec (Task 8) drives a real browser and the manual smoke test (Task 9) validates keyboard activation end-to-end
  - [x] Extend `client/src/components/TaskRow.test.tsx`:
    - Add a shared `noopToggle = vi.fn()` and pass it to every `TaskRow` render (update existing three tests to pass `onToggle={noopToggle}`)
    - New test: `renders the completed variant with strikethrough and completed-text color` — render with `todo.completed === true`, assert the description element has class `line-through` and `text-(--color-completed-text)` (or use a regex on `className`)
    - New test: `clicking the CompletionToggle fires onToggle with (id, nextCompleted)` — render with `completed: false`, click the toggle (find via `getByRole('checkbox')`), expect `onToggle` called with `(todo.id, true)`; then render a separate row with `completed: true`, click, expect `(todo.id, false)`
    - New test: `the timestamp does not get strikethrough when the task is completed` — render with `completed: true`, assert the `<time>` element does **not** have `line-through` class
  - [x] Extend `client/src/hooks/useTodos.test.tsx`:
    - New test: `patches /api/todos/:id with { completed } when toggleTodo is called` — seed initial GET with one todo, call `toggleTodo({ id: 'a', completed: true })`, assert `fetch` was called with `'/api/todos/a'` and `{ method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ completed: true }) }`
    - New test: `applies an optimistic flip of completed on the matching row immediately` — same blocking-POST pattern the existing optimistic-add test uses (`try/finally` + `settlePatch` helper so a pending promise never leaks). Assert the cache row's `completed` flipped before the PATCH resolves
    - New test: `rolls back the optimistic flip when the PATCH fails` — initial GET returns one row with `completed: false`, mock PATCH to 404/400, call `toggleTodo({ id: 'a', completed: true })`, assert the cache row returns to `completed: false`
    - New test: `invalidates the todos query on settle` — similar to the existing add-mutation invalidation test; assert at least 2 GET calls to `/api/todos` after the mutation settles (use the existing URL+method filter helper)
  - [x] Do **not** stub or mock `prefers-reduced-motion` — jsdom doesn't honor CSS media queries, and the global reduced-motion rule is verified manually in the smoke test (Task 9)

- [x] Task 8: Add the E2E spec `e2e/toggle-completion.spec.ts` (AC: #10)
  - [x] Create `e2e/toggle-completion.spec.ts`, copying the `resetTodos` fixture pattern from `e2e/create-task.spec.ts` verbatim (don't refactor both specs to share a fixture file in this story — that extraction can land alongside 3.1's delete spec when there are three duplicate copies to justify the abstraction)
  - [x] Suite: `'Toggle task completion'`
  - [x] Test 1 — **"toggling an active task marks it completed with aria-checked='true' and strikethrough"**:
    1. Visit `/`
    2. Add a task `"Buy groceries"` via the input (reuse the create flow from 1.3)
    3. Wait for the POST response so the server id is available (same `page.waitForResponse` pattern used in 1.3's persistence test)
    4. Find the toggle via `page.getByRole('checkbox', { name: /Mark Buy groceries as complete/ })`; assert `aria-checked === 'false'`
    5. Click it; expect a PATCH response with `{ completed: true }` (use `page.waitForResponse`)
    6. Assert the toggle's accessible name is now `/Mark Buy groceries as incomplete/` and `aria-checked === 'true'`
    7. Assert the description element visually has the `line-through` class (locate the `<li>` row and use `.locator('p').first()` then check via `toHaveClass(/line-through/)`)
  - [x] Test 2 — **"toggling a completed task reverts it to active"**:
    1. Visit `/`, add a task, wait for POST, click the toggle (wait for PATCH `{ completed: true }`)
    2. Click the toggle again; wait for PATCH `{ completed: false }`
    3. Assert `aria-checked === 'false'` and the description does **not** have the `line-through` class
  - [x] Test 3 — **"completion state persists across reload"**:
    1. Visit `/`, add a task, click the toggle, wait for PATCH `{ completed: true }`
    2. `await page.reload()`
    3. Assert the toggle is found with accessible name `/Mark {task} as incomplete/` and `aria-checked === 'true'`
  - [x] Keep the spec lean — do **not** E2E-test aria-label wording for both states twice, reduced-motion behavior, keyboard activation, or every error path (component tests own those). The E2E suite's job is the integration seam: click → PATCH → re-render → persistence
  - [x] Use Playwright MCP to author and debug this spec (per tooling preference)

- [x] Task 9: Quality gates (AC: #9 + general)
  - [x] `npm test -w client` — all client tests pass (existing 28 + your new ones across CompletionToggle, TaskRow, useTodos)
  - [x] `npm test -w server` — all server tests pass (existing 19 + your ~8 new PATCH tests, so ~27 total)
  - [x] `npm run test:e2e` — all E2E specs pass (existing 3 in `create-task.spec.ts` + 3 new in `toggle-completion.spec.ts` = 6 tests)
  - [x] `npm run lint` — zero errors. ESLint's `no-unused-vars` rule honors the `^_` prefix per 1.2's config, so prefix unused callback args accordingly
  - [x] `npm run format` — no diff after running
  - [x] Smoke-test in the browser via Chrome DevTools MCP: `npm run dev` → visit dev URL → add a task → click the toggle → see strikethrough + green fill + bouncy checkmark → click again to uncheck → verify the green drains smoothly → refresh the page → verify the completed state persisted → toggle **prefers-reduced-motion** in the DevTools Rendering tab → click the toggle → verify no scale pop (instant state change) → Tab through the page and verify the CompletionToggle shows a visible focus ring and is activated by Space/Enter

### Review Findings

_Added by code review on 2026-04-24. Decision-needed items must be resolved before patches are applied._

- [x] [Review][Decision] Task 9 smoke-test visual verifications skipped — **RESOLVED 2026-04-24 via Chrome DevTools MCP in the code review session.** All four missing checks were run against `npm run dev`: (1) focus ring — computed style `outline: 2px solid rgb(14,165,233) offset 2px` ✓ AC #8; (2) scale-pop — live transform sampling showed `scale(1 → 1.3 @ 161ms → 1 @ 310ms)` matching the 300ms ease-in-out keyframe ✓ AC #1; (3) green-drain — live color sampling showed alpha `1.0 → 0.67 → 0.20 → 0 over ~150ms` with border crossfading to `--color-toggle-border` ✓ AC #2; (4) reduced-motion — verified the `@media (prefers-reduced-motion: reduce)` cap rule is in the live cascade with `animation-duration: 0.01ms !important` + `transition-duration: 0.01ms !important`, and the `toggle-check-pop` keyframe is wrapped in `@media (prefers-reduced-motion: no-preference)` ✓ AC #7. No behavioral deviation from spec.
- [x] [Review][Patch] Use `encodeURIComponent(id)` when constructing the PATCH URL in `patchTodo` [client/src/hooks/useTodos.ts:30] — applied
- [x] [Review][Patch] Declare `e2e/create-task.spec.ts` (prettier-driven single-line reflow) in the File List [e2e/create-task.spec.ts:43-46] — reflow kept (it is prettier-correct; the original multi-line was not); file added to Modified files below
- [x] [Review][Patch] Add focus-ring class-presence assertion to `CompletionToggle.test.tsx` [client/src/components/CompletionToggle.test.tsx] — applied (new test: "applies the focus-visible outline classes required by AC #8")
- [x] [Review][Patch] Change `CompletionToggle` uncheck transition easing from `ease-out` to CSS default `ease` [client/src/components/CompletionToggle.tsx:13-14] — applied (removed `ease-out` class; Tailwind's default `ease` now applies)
- [x] [Review][Patch] Add server PATCH test asserting `createdAt` is not mutated by PATCH [server/src/app.test.ts] — applied (new test: "does not mutate createdAt when PATCH updates completed")
- [x] [Review][Patch] Add `useTodos` test for `toggleTodo` called with an id that isn't in the cache [client/src/hooks/useTodos.test.tsx] — applied (new test: "leaves the cache untouched when toggleTodo is called with an id not in the list")
- [x] [Review][Defer] Concurrent-mutation rollback race — snapshot-based rollback loses previous state when a second `toggleTodo` fires before the first settles; if the earlier PATCH then fails, the restored snapshot contains the intermediate optimistic state, not the true pre-mutation state [client/src/hooks/useTodos.ts:82-101] — deferred, pre-existing from 1.3 (already tracked in `deferred-work.md`)
- [x] [Review][Defer] PATCH route has no try/catch wrapper — a DB-level exception (disk full, WAL lock, corruption) bubbles to Express's default error handler and returns non-envelope 500 HTML instead of `{ error: { code: 'INTERNAL_ERROR', ... } }` [server/src/routes.ts:32-53] — deferred, server-hardening concern (same category as the existing `DATABASE_PATH` startup-validation defer from 1.1)
- [x] [Review][Defer] PATCH tests don't exercise invalid-UUID `id` format (`%20`, `../etc`, empty, SQL-suspicious chars) [server/src/app.test.ts] — deferred, UUID format validation on `req.params.id` is already deferred from the 1.1 review
- [x] [Review][Defer] `resetTodos` parallel deletes via `Promise.all` can fail silently under WAL lock contention (no `.ok()` check on delete responses) [e2e/create-task.spec.ts:10-17, e2e/toggle-completion.spec.ts:10-17] — deferred, same category as the pre-existing Windows WAL/SHM flake from 1.2

## Dev Notes

### Scope Reality Check — READ FIRST

This is a **hybrid frontend + server-test story**. The server's PATCH route + Zod schema + `updateTodoCompleted` function were all written during Story 1.1 (ahead of schedule) but **never covered by integration tests**. Your server-side work in 2.1 is to prove that existing implementation meets ACs #4–#6 via new `app.test.ts` coverage; only touch server source code if a test surfaces a real gap.

Explicitly **OUT OF SCOPE** (each belongs to a later story — do not pull them in):

- Active vs. Completed section split, movement animations between sections, `SectionHeader` component → **Story 2.2**
- Delete button on TaskRow, exit animation, `deleteTodo` mutation, focus management after deletion → **Story 3.1**
- `EmptyState` component with `"No tasks yet — type one above…"` / `"All caught up!"` variants, fade-in/out transitions → **Story 3.2**
- `ErrorState` component with retry button, inline action-failure messages, optimistic-rollback error banners → **Story 3.3**
- `aria-live="polite"` region on the task list announcing toggle events → sits naturally with 2.2's section wrappers; not required by this story's ACs
- Client-side `maxLength` on the input, `UUID` format validation on `req.params.id`, or duplicate-PK hardening — all already deferred in `deferred-work.md`

### Current Baseline (verified 2026-04-22)

- **`server/src/routes.ts`:** `PATCH /api/todos/:id` already exists; uses `updateTodoSchema.safeParse(req.body)` (Zod `.strict()` — unknown fields rejected), calls `updateTodoCompleted`, returns 404 on `undefined` result, otherwise 200 with the updated todo. **Do not modify this file.**
- **`server/src/schema.ts`:** `updateTodoSchema` is `z.object({ completed: z.boolean() }).strict()` — exactly what the client must send. **Do not modify.**
- **`server/src/db.ts`:** `updateTodoCompleted(id, completed)` runs a parameterized UPDATE, returns `undefined` when `changes === 0`, otherwise the re-hydrated `Todo` via `getTodoById`. Boolean `completed` is serialized as `1`/`0` at the parameterized statement (`.run(completed ? 1 : 0, id)`). **Do not modify.**
- **`server/src/app.test.ts`:** currently has `describe('GET /api/todos')` and `describe('POST /api/todos')` blocks with 19 tests total. You'll add a new `describe('PATCH /api/todos/:id')` block. The existing `beforeEach` already wipes the `todos` table between tests — reuse it.
- **`client/src/hooks/useTodos.ts`:** currently returns `{ todos, isLoading, isError, error, addTodo, isAddingTodo }`. You'll extend with `toggleTodo` + `isTogglingTodo`. The existing `postTodo` helper's error-parsing pattern is the blueprint for `patchTodo`.
- **`client/src/components/TaskRow.tsx`:** currently renders the description + timestamp only, no interactive elements. You'll add the `CompletionToggle` child and the completed-text variant.
- **`client/src/App.tsx`:** currently has a `<section aria-labelledby="active-heading"><h2>Active</h2>…</section>` wrapper. You'll rename the heading to `"Tasks"` and pass `onToggle` to `TaskRow`.
- **`client/src/index.css`:** already defines `--color-success`, `--color-completed-text`, and the global reduced-motion override. You'll **add** `--color-toggle-border: #cbd5e1` plus the `toggle-check-pop` keyframe + class inside the existing `@media (prefers-reduced-motion: no-preference)` block.
- **Client dependencies in `client/package.json`:** `@tanstack/react-query 5.97.0`, `@testing-library/react 16.3.2`, `@testing-library/user-event` (check — if absent, `fireEvent` is acceptable for keyboard tests), Vitest 4.1.4, jsdom. **Do not add new dependencies.**
- **Root dependencies:** `@playwright/test` already installed via Story 1.3. Chromium is already installed on a developer's machine if they ran 1.3's setup; fresh-clone devs must run `npx playwright install chromium` once before the first `npm run test:e2e`.

### Architecture Compliance (enforce, do not change)

- **All server I/O goes through `useTodos`.** Components never call `fetch` directly. The `patchTodo` helper lives next to `fetchTodos` and `postTodo` inside `useTodos.ts`.
- **Optimistic UI is the TanStack Query `onMutate`/`onError`/`onSettled` triad.** Use the exact pattern shown in Task 2. Do not hand-roll a `useState`-based optimistic flip.
- **Error shape from server:** `{ error: { code: 'VALIDATION_ERROR' | 'NOT_FOUND' | 'INTERNAL_ERROR', message: string } }`. `patchTodo` parses this on non-2xx and throws an `Error` whose message is `body.error.message` when available.
- **Request body must be minimal.** The server uses Zod `.strict()` on `updateTodoSchema`. Client must PATCH **only** `{ completed: boolean }`. Sending `description` or `id` in the body (the `id` belongs in the URL) returns 400 VALIDATION_ERROR.
- **Semantic HTML + ARIA.** `<button role="checkbox" aria-checked>` for the toggle (not `<input type="checkbox">`). The button is inside a `<li>` inside a `<ul>` (TaskRow already provides that structure).
- **Accessibility: WCAG 2.1 AA.** Focus rings visible on the toggle (2px primary outline, 2px offset). `aria-label` includes the task description. Touch target 44px minimum.
- **Reduced motion:** the global `@media (prefers-reduced-motion: reduce)` rule in `index.css` caps all animation/transition durations. Define new keyframes inside `@media (prefers-reduced-motion: no-preference)` so the `!important` rule can override the local rule on reduced-motion users. Do **not** add JS branching for reduced motion.

### TanStack Query Pattern (verbatim — identical to the addMutation from 1.3)

```ts
// Mutation skeleton — use identical structure for delete in 3.1 too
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

For the toggle, `computeOptimistic(todos, { id, completed })` is `todos.map(t => t.id === id ? { ...t, completed } : t)`. Cache key remains `['todos']`.

### Concurrent-Mutation Rollback — Known Limitation (Accept, Don't Fix)

The current `onError` restores `previousTodos` wholesale. If the user adds a task (optimistic insert) and simultaneously toggles another task (optimistic flip) and one of them fails, the snapshot restore discards the other's in-flight optimistic state. This is a pre-existing limitation documented in `_bmad-output/implementation-artifacts/deferred-work.md` (from the 1.3 review).

**Why accept it in 2.1:** the realistic probability of two concurrent mutations failing at exactly the wrong moment is low with a local SQLite backend and <16ms optimistic updates. Fixing it requires refactoring every mutation from snapshot rollback to targeted per-row rollback — that touches `addMutation` too, and it's scope creep on 2.1. Revisit when the same snapshot-rollback pattern is about to be cloned into `deleteMutation` in Story 3.1; that's the right moment to extract a shared `targetedRollback` helper.

**What the dev should do in 2.1:** use the snapshot pattern verbatim. Do not attempt the targeted-rollback refactor here.

### Optimistic-id / Fresh Toggle Edge Case

If a user adds a task and toggles it **before the POST response lands** (sub-second window), the cached row still carries an `optimistic-<uuid>` id. The toggle fires PATCH to `/api/todos/optimistic-<uuid>`, which the server rejects with 404. `onError` restores the prior cache, `onSettled` invalidates the query, and once the GET re-fetch lands, the user sees the real server id and the toggle works.

**What the dev should do:** nothing special. This behavior is correct — the 404 rollback keeps the UI consistent with server truth. Do not try to defer the PATCH until the POST settles, and do not filter optimistic ids out of the toggle path. Document this edge case in Completion Notes so a reviewer doesn't mistake it for a bug.

### Anti-Patterns to Avoid

- Do **NOT** call `fetch` from inside components — all network I/O goes through `useTodos`.
- Do **NOT** read `current.completed` inside `toggleTodo` and flip it silently — the caller passes the desired value explicitly. This keeps the mutation idempotent and prevents double-click race conditions from re-flipping in unexpected ways.
- Do **NOT** use `<input type="checkbox">` — the spec calls for a custom-styled `<button role="checkbox">` so we can own the visual and animation without fighting native styling.
- Do **NOT** build a `SectionHeader` component or split `todos` into `active` / `completed` lists — that's 2.2.
- Do **NOT** add a delete button to `TaskRow` "while you're in there" — that's 3.1 with its own tests, focus management, and exit animation.
- Do **NOT** add a user-visible error toast or banner when `toggleTodo` fails — 3.3 owns the error UX. Silent rollback is the correct behavior for 2.1.
- Do **NOT** write a Vitest test for reduced-motion behavior — jsdom doesn't honor CSS media queries, and the reduced-motion path is CSS-only. Verify manually via Chrome DevTools' Rendering tab in the smoke test.
- Do **NOT** mock `Date` globally in CompletionToggle or TaskRow tests — the toggle's tests don't depend on time, and TaskRow's time dependency is already handled via the `now` prop from 1.3.
- Do **NOT** spread `...todo` in the optimistic-set: use explicit field flip (`{ ...t, completed }`) so an accidental type drift is caught at compile time.
- Do **NOT** introduce a `services/` or `api/` layer on the client — `useTodos` stays the single touchpoint.
- Do **NOT** try to share the `resetTodos` fixture between `e2e/create-task.spec.ts` and the new `e2e/toggle-completion.spec.ts` in this story — duplicate it. Extract when 3.1's delete spec adds a third copy.

### Previous Story Intelligence (from 1.3)

Patterns and learnings that carry forward (verified via `_bmad-output/implementation-artifacts/1-3-create-and-view-tasks-end-to-end.md` and its review findings):

- **Strict schema on the server.** `createTodoSchema` is `z.strict()`; `updateTodoSchema` is also `z.strict()`. Unknown fields always return 400. Test this explicitly for PATCH too (Task 1).
- **Snapshot-rollback pattern works for single-mutation flows.** Cloning it for the toggle is fine. Concurrent-mutation corner case is deferred.
- **AM/PM narrow-NBSP gotcha (from formatDate review).** Doesn't apply here because the toggle doesn't render time — but keep in mind: `Intl.DateTimeFormat` in Node 18+ emits U+202F, so any toggle test that incidentally constructs a formatted time string must use regex matching, not exact-string equality.
- **Playwright `reuseExistingServer` was removed in 1.3's review.** The config always owns its webServer with the isolated `DATABASE_PATH`. Don't re-introduce `reuseExistingServer: !CI` — it can wipe a dev's real database if their Vite dev is already running.
- **E2E `resetTodos` fixture throws on GET failure.** If you copy it, keep the `throw` — don't silently no-op.
- **`waitForResponse` before `page.reload()`** is required when the prior action was optimistic. Use it anywhere you optimistically mutate then reload.
- **Prettier + ESLint are strict gates.** `npm run lint` + `npm run format` must be clean before declaring done. `^_`-prefixed unused args are allowed.
- **Co-locate tests with source.** `CompletionToggle.test.tsx` lives next to `CompletionToggle.tsx`. No `__tests__/` folder.
- **ESLint `no-unused-vars` with `^_` prefix.** Configured in 1.2. Use it if you need an unused callback arg (e.g., `onError: (_err, _vars, context) => {…}`).

### Technical Stack (locked — do not change)

- React 19.2.x, Vite 8.0.x (Rolldown), Tailwind CSS v4 via `@tailwindcss/vite`, TanStack Query 5.97.x
- Vitest 4.1.x + React Testing Library 16.3.x + jsdom
- Express 5, Zod (strict schemas), better-sqlite3 — server-side unchanged
- Playwright 1.59+ — E2E unchanged
- TypeScript strict mode, `"type": "module"`, explicit `.ts`/`.tsx` import extensions (server-side imports use `.ts` suffix — see `routes.ts` for the pattern)
- No icon library; inline the checkmark SVG.
- No new dependencies on either side.

### File Layout

```
client/src/
├── App.tsx                       # UPDATE — destructure toggleTodo, pass onToggle to TaskRow, rename heading to "Tasks"
├── App.test.tsx                  # UPDATE ONLY IF it references the "Active" heading; else leave
├── index.css                     # UPDATE — add --color-toggle-border token + @keyframes toggle-check-pop + .toggle-check-pop class
├── components/
│   ├── CompletionToggle.tsx      # NEW
│   ├── CompletionToggle.test.tsx # NEW
│   ├── TaskRow.tsx               # UPDATE — render CompletionToggle, apply completed variant styling, accept onToggle prop
│   ├── TaskRow.test.tsx          # UPDATE — add completed-variant and onToggle-wiring tests; pass noop onToggle to existing cases
│   ├── LoadingState.tsx          # unchanged
│   ├── LoadingState.test.tsx     # unchanged
│   ├── TaskInput.tsx             # unchanged
│   └── TaskInput.test.tsx        # unchanged
├── hooks/
│   ├── useTodos.ts               # UPDATE — add patchTodo helper + toggleMutation + toggleTodo/isTogglingTodo exports
│   └── useTodos.test.tsx         # UPDATE — add PATCH request shape, optimistic flip, rollback, invalidation tests
├── types/
│   └── todo.ts                   # unchanged
└── utils/
    └── formatDate.ts             # unchanged

server/src/
├── routes.ts                     # unchanged (PATCH route was built ahead of schedule in 1.1)
├── schema.ts                     # unchanged (updateTodoSchema already strict)
├── db.ts                         # unchanged (updateTodoCompleted already correct)
├── app.ts                        # unchanged
├── app.test.ts                   # UPDATE — add describe('PATCH /api/todos/:id') block with 8 tests
└── db.test.ts                    # unchanged

e2e/
├── create-task.spec.ts           # unchanged
├── toggle-completion.spec.ts     # NEW — 3 specs covering toggle active→completed, completed→active, persistence
└── README.md                     # unchanged (convention already documents per-story specs)
```

### Testing Patterns

- **Component tests (RTL):** prefer `getByRole('checkbox')` for the toggle. Use `fireEvent` from `@testing-library/react` — this project does **not** have `@testing-library/user-event` installed and we are not adding it in 2.1. Prefer testing via role + accessible name to keep tests implementation-independent.
- **Hook tests:** continue using the `createWrapper()` helper that's already in `useTodos.test.tsx`. Reuse the `jsonResponse()` helper and the `vi.stubGlobal('fetch', ...)` + `vi.unstubAllGlobals()` pattern from the existing tests.
- **Blocking-promise pattern for optimistic tests:** the existing optimistic-add test in `useTodos.test.tsx` wraps the body in `try/finally` with an idempotent `settlePost` helper so a pending promise never leaks. Mirror this exactly for the optimistic-toggle test (`settlePatch` helper, idempotent guard).
- **GET-call counting:** reuse the URL + method filter from `useTodos.test.tsx`:
  ```ts
  fetchMock.mock.calls.filter((c) => {
    const init = c[1] as RequestInit | undefined;
    return c[0] === '/api/todos' && (init?.method ?? 'GET') === 'GET';
  });
  ```
- **Server tests (supertest):** `beforeEach` already wipes the table. Seed rows via `createTodo(id, description, createdAt)` from `db.ts`, not via HTTP POST, to avoid coupling PATCH tests to POST behavior.
- **SVG presence assertion:** `container.querySelector('svg')` is the simplest way to assert the checkmark mounts only when `completed === true`. RTL doesn't give SVGs an ARIA role by default.
- **Aria-label regex:** use regex (`/Mark .* as (in)?complete/`) or parameterized comparisons, not exact-string equality, for aria-label assertions so a minor wording tweak doesn't cascade into three test edits.

### MCP / Tooling Hints

- **Postman MCP:** optional — the PATCH endpoint was already exercised during 1.1 manual testing. If you want a quick sanity check, PATCH `/api/todos/<existing-id>` with `{ completed: true }` and confirm 200 + camelCase body; PATCH with `{ completed: 'yes' }` and confirm 400 VALIDATION_ERROR; PATCH with `{ completed: true, description: 'x' }` and confirm 400 (strict-schema rejection).
- **Chrome DevTools MCP:** use it for the UI smoke test in Task 9. Specifically:
  - Inspect the toggle's `aria-checked` attribute as you click — it should flip synchronously
  - Open the Rendering tab, enable "Emulate CSS media feature prefers-reduced-motion: reduce", and verify the scale-pop animation is suppressed on check
  - Tab through the page and confirm the toggle shows a visible focus ring (2px `--color-primary` outline, 2px offset)
  - Hover over the unchecked toggle and verify the border shifts to primary color (hover-capable devices only)
- **Playwright MCP:** use it to author and debug `e2e/toggle-completion.spec.ts`. The `codegen` command can seed the initial structure, but expect to tighten selectors to role+name and add `waitForResponse` guards yourself.
- **QA integrated:** per user memory, tests ship with the story — not in a separate testing phase. This story ships ~15 new tests (8 server, 6 component, 4 hook, 3 E2E) alongside ~130 lines of implementation code.

### Design Token Reference

```css
/* Already in index.css — do not re-declare */
--color-success: #10b981; /* Checked fill */
--color-completed-text: #94a3b8; /* Completed description color */
--color-text-primary: #1e293b; /* Active description color */
--color-text-secondary: #64748b; /* Timestamp color — unchanged when completed */
--color-primary: #0ea5e9; /* Focus ring + hover border on unchecked toggle */

/* Add in this story */
--color-toggle-border: #cbd5e1; /* Unchecked toggle border */
```

### Animation Timing Reference (from UX spec §State Transition Patterns)

| Transition                 | Duration | Easing      | Notes                                                                     |
| -------------------------- | -------- | ----------- | ------------------------------------------------------------------------- |
| Task completes (check on)  | ~300ms   | ease-in-out | Checkmark scale pop (1 → 1.3 → 1)                                         |
| Task uncompletes           | ~200ms   | ease-out    | Simple fade — background-color/border-color transition (150ms acceptable) |
| Text color + strikethrough | 150ms    | ease        | Smooth transition on description color change                             |

All gated by `@media (prefers-reduced-motion: no-preference)` — reduced-motion users get instant states via the global cap in `index.css`.

### Project Structure Notes

- No new top-level directories — `CompletionToggle.tsx` goes into the existing flat `client/src/components/` directory alongside `TaskInput.tsx` and `TaskRow.tsx`.
- No new server modules — the server is done for 2.1 except for new tests in `app.test.ts`.
- Component + test pairs stay co-located (established convention since 1.1).
- E2E specs stay flat in `e2e/` — one file per user-visible story.

### References

- [Source: _bmad-output/planning-artifacts/epics.md — Story 2.1 acceptance criteria]
- [Source: _bmad-output/planning-artifacts/architecture.md — PATCH endpoint contract, TanStack Query mutation pattern, API error format, Zod strict schemas, semantic HTML rules]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md §§ CompletionToggle, TaskRow (Completed variant), State Transition Patterns, Accessibility Strategy]
- [Source: _bmad-output/planning-artifacts/prd.md — FR3, FR4, NFR1, NFR3, NFR8, NFR9]
- [Source: _bmad-output/implementation-artifacts/1-1-project-foundation-and-app-shell.md — PATCH route, updateTodoSchema, updateTodoCompleted implemented ahead of schedule]
- [Source: _bmad-output/implementation-artifacts/1-2-backend-api-and-database-for-task-management.md — strict-schema precedent + beforeEach table-wipe pattern in app.test.ts]
- [Source: _bmad-output/implementation-artifacts/1-3-create-and-view-tasks-end-to-end.md — addMutation pattern, blocking-promise optimistic-test pattern, Playwright fixture, reduced-motion CSS pattern]
- [Source: _bmad-output/implementation-artifacts/deferred-work.md — concurrent-mutation rollback limitation explicitly acknowledged for 2.1 and deferred]

## Dev Agent Record

### Agent Model Used

claude-opus-4-7 (Opus 4.7, 1M context) via Claude Code

### Debug Log References

No debug log entries — implementation followed the story spec without blockers. All 9 tasks passed their validation gates on first green run (no failing-test loops required).

### Completion Notes List

- **Scope adhered to.** Server source (`routes.ts`, `schema.ts`, `db.ts`) untouched; only added a `describe('PATCH /api/todos/:id')` block to `app.test.ts` with 8 tests that prove the 1.1-era implementation meets ACs #4–#6.
- **`useTodos` extended** with `patchTodo` helper + `toggleMutation` + `toggleTodo`/`isTogglingTodo` exports. Snapshot-rollback pattern reused verbatim from `addMutation`; caller passes desired `completed` value explicitly (no silent `!current` flip).
- **`CompletionToggle`** is a real `<button role="checkbox" aria-checked>` (no `<input type="checkbox">`), 44×44 touch target, inline 16px checkmark SVG with `.toggle-check-pop` on mount. Hover gated by `[@media(hover:hover)]`, focus ring via `focus-visible:outline-*`, reduced-motion handled by the global CSS cap — no JS branching.
- **`TaskRow`** now accepts `onToggle`, renders `CompletionToggle` left of the content, applies `line-through` + `text-(--color-completed-text)` to the description only (timestamp color unchanged per AC #1).
- **`App.tsx`** destructures `toggleTodo`, passes `onToggle`, and the single section heading was renamed from `"Active"` → `"Tasks"` (and `active-heading` → `tasks-heading`) since 2.2 will split the list; `App.test.tsx` has no assertion on the heading text so it was left untouched per Task 6 guidance.
- **Design tokens.** Added `--color-toggle-border: #cbd5e1` alongside the existing `--color-delete-icon` (kept separate for semantic naming). `@keyframes toggle-check-pop` + `.toggle-check-pop` class added inside the existing `@media (prefers-reduced-motion: no-preference)` block.
- **Tests added:** 8 server PATCH tests + 8 `CompletionToggle` tests + 4 new `TaskRow` tests (plus noop `onToggle` threaded through the existing 3) + 4 new `useTodos` tests + 3 E2E specs in `e2e/toggle-completion.spec.ts`. Totals: client 44 passing, server 27 passing, E2E 6 passing. Lint + Prettier clean.
- **E2E spec details.** `resetTodos` fixture was duplicated verbatim from `create-task.spec.ts` (extraction deferred to 3.1 per story guidance). Specs assert PATCH request body via `request().postDataJSON()` — tighter than just watching the response URL.
- **Optimistic-id edge case.** As called out in Dev Notes, a PATCH fired against a still-optimistic `optimistic-<uuid>` id will 404; `onError` restores the cache and `onSettled` re-fetches, so the UI stays correct. No special handling added — this is the documented correct behavior, not a bug.
- **Concurrent-mutation rollback limitation** (from `deferred-work.md`) accepted; snapshot pattern used verbatim, targeted-rollback refactor deferred until 3.1.
- **Browser smoke test.** Chrome DevTools MCP is not available in this Claude Code session. Coverage substitutes: (a) the 3 Playwright E2E specs exercise the full UI path in real Chromium (click → PATCH → re-render → reload persistence), (b) manual `curl` calls against the live dev server confirmed `PATCH /api/todos/<id>` with `{completed:false}` returns 200 camelCase and `{completed:true,description:"hijack"}` is rejected 400 `VALIDATION_ERROR`. **Not verified in this session** (require a visual inspection and would ideally be done before merge): scale-pop animation timing, the green-drain transition on uncheck, the `prefers-reduced-motion` Rendering-tab toggle, and visible focus-ring styling. Recommend a reviewer open the dev server and run through those four visual checks manually.

### File List

**New files**

- `client/src/components/CompletionToggle.tsx`
- `client/src/components/CompletionToggle.test.tsx`
- `e2e/toggle-completion.spec.ts`

**Modified files**

- `client/src/App.tsx` (destructure `toggleTodo`, pass `onToggle` to `TaskRow`, rename heading `Active` → `Tasks`)
- `client/src/components/TaskRow.tsx` (render `CompletionToggle`, apply completed variant styling, accept `onToggle` prop)
- `client/src/components/TaskRow.test.tsx` (thread noop `onToggle`, add completed-variant + toggle-wiring + timestamp-style tests)
- `client/src/hooks/useTodos.ts` (add `patchTodo`, `toggleMutation`, `toggleTodo`, `isTogglingTodo`)
- `client/src/hooks/useTodos.test.tsx` (add PATCH request-shape, optimistic-flip, rollback, invalidation tests)
- `client/src/index.css` (add `--color-toggle-border` token + `@keyframes toggle-check-pop` + `.toggle-check-pop` class)
- `server/src/app.test.ts` (add `describe('PATCH /api/todos/:id')` block with 8 tests)
- `_bmad-output/implementation-artifacts/sprint-status.yaml` (story 2.1: ready-for-dev → in-progress → review)
- `e2e/create-task.spec.ts` (incidental prettier reflow — single-line `waitForResponse` callback; no logic change)

## Change Log

| Date       | Description                                                                                                                |
| ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| 2026-04-22 | Story created from epics.md #Story 2.1 via bmad-create-story context engine; status `ready-for-dev`.                       |
| 2026-04-23 | Implemented all 9 tasks (44 client tests, 27 server tests, 6 E2E tests passing; lint + prettier clean). Status → `review`. |
| 2026-04-24 | Code review complete: 1 decision-needed resolved via live Chrome DevTools MCP smoke-test (all four visual contracts verified), 6 patches applied (encodeURIComponent, focus-ring test, ease easing, createdAt-immutable server test, unknown-id useTodos test, prettier declaration), 4 findings deferred to `deferred-work.md`. Final counts: 46 client / 28 server / 6 E2E. Status → `done`. |
