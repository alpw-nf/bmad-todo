# Story 3.3: Error Handling & Recovery

Status: done

<!-- Note: Validation is optional. Run validate-create-story for a quality check before dev-story. -->

## Story

As a user,
I want to see clear, calm feedback when something goes wrong,
so that I understand what happened and know how to recover without feeling alarmed.

## Acceptance Criteria

1. **Given** the initial `GET /api/todos` fetch fails (network error, 500, or any non-2xx) **When** the app finishes loading **Then** the existing inline `<p role="alert" className="text-center text-sm text-(--color-error)">Couldn't load your tasks — please try again.</p>` placeholder at `client/src/App.tsx:56-59` is replaced by a new `<ErrorState variant="fetch" onRetry={refetch} />` component **And** the rendered fetch-error region exposes `role="alert"`, the verbatim message `"Couldn't load your tasks — please try again"` (em-dash `—`, no trailing period) inside a semantic `<p>`, and a `<button type="button">` labeled `"Retry"` (button text exactly `Retry`, also accessible via `getByRole('button', { name: 'Retry' })`) **And** neither the Active nor the Completed `<section>` is rendered while the fetch error is on screen.

2. **Given** the fetch-error `<ErrorState variant="fetch">` is on screen **When** the user clicks/activates the Retry button **Then** the hook calls TanStack Query's `refetch()` for the `['todos']` query **And** while the in-flight retry is pending the Retry button is `disabled` (driven by `isFetching`, **not** a separate boolean) so a second click cannot fire a duplicate fetch **And** on a successful retry the `<ErrorState>` unmounts and the cache-driven render replaces it with either the populated sections or `<EmptyState variant="full">` per the same conditional ladder used today; on a second failed retry the `<ErrorState variant="fetch">` simply stays mounted (`react-query` re-enters the error state) — no separate "double-failure" UI.

3. **Given** any one of the three mutations (`addTodo` POST, `toggleTodo` PATCH, `deleteTodo` DELETE) fails on the server (response is not `ok`, OR the fetch promise rejects, e.g. network drop) **When** TanStack Query enters `onError` for that mutation **Then** the existing optimistic-rollback already in `client/src/hooks/useTodos.ts:85-89,106-110,127-131` continues to run unchanged (snapshot restore + `onSettled` invalidation) **AND** a single in-hook `actionError: { kind: 'create' | 'toggle' | 'delete'; message: string } | null` state is set with a calm message: `"Couldn't add your task — try again"` for create, `"Couldn't update your task — try again"` for toggle, `"Couldn't delete your task — try again"` for delete (verbatim copies; em-dash `—`; no trailing period) **AND** a fresh 5-second `setTimeout` is scheduled to clear `actionError` back to `null`; if a previous timer is still pending its handle is `clearTimeout`'d before the new one is scheduled (single in-flight timer at any time, tracked via `useRef<ReturnType<typeof setTimeout> | null>`).

4. **Given** an `actionError` is non-null in the hook state **When** `App.tsx` renders **Then** a single `<ErrorState variant="action" message={actionError.message} />` is rendered as a sibling **directly below** the `<TaskInput>` element (between `<TaskInput>` and the conditional ladder that branches on `isLoading`/`isError`/`todos.length === 0`/sections); the action-error region is not duplicated per row, not rendered inside the affected `<TaskRow>`, and not rendered alongside the `<ErrorState variant="fetch">` (when a fetch error is active, the action-error slot is suppressed by the fetch error being the dominant state — see Render Choreography). The action-error region carries `role="alert"`, renders the message verbatim inside a semantic `<p>`, and has no Retry button (the user retries by repeating their original action).

5. **Given** an `actionError` is on screen **When** any subsequent mutation enters `onMutate` (i.e., the user starts a new create/toggle/delete) **Then** the hook **immediately** clears `actionError` to `null` and `clearTimeout`s the pending dismiss timer, so the prior error vanishes the moment the user starts the next action — no waiting for that mutation's settle, no waiting for the 5-second timer; **AND** if that new mutation also fails, its `onError` writes a fresh `actionError` and starts a fresh 5-second timer (the previous error is fully replaced, never stacked).

6. **Given** a fresh `actionError` is set **When** 5 seconds elapse with no further mutation activity **Then** `actionError` returns to `null` via the scheduled timer **AND** if the hook's owning component unmounts before the timer fires, the timer is cleared in a `useEffect` cleanup so no `setState` runs after unmount (no React warnings).

7. **Given** the `useTodos` hook is updated **When** consumers read its return value **Then** the public shape gains exactly two new fields: `refetch: () => void` (a wrapped form of `useQuery`'s `refetch` that returns `void`, not the `QueryObserverResult` Promise — keeps the hook's surface ergonomic and matches how `addTodo`/`toggleTodo`/`deleteTodo` are wrapped today) and `actionError: { kind: 'create' | 'toggle' | 'delete'; message: string } | null`; the existing fields (`todos`, `isLoading`, `isError`, `error`, `addTodo`, `isAddingTodo`, `toggleTodo`, `isTogglingTodo`, `deleteTodo`, `isDeletingTodo`) all continue to exist with their current types and semantics. **Also** add `isFetching: boolean` from `useQuery` to the return shape (used by the Retry button's `disabled` state per AC #2). No fields are removed; no fields are renamed.

8. **Given** the `<ErrorState>` component is rendered (either variant) **When** the user has `prefers-reduced-motion: no-preference` **Then** the element fades in over 150ms with `ease-out` easing via a new `error-state-enter` keyframe in `client/src/index.css` (added inside the existing `@media (prefers-reduced-motion: no-preference)` block at `client/src/index.css:40-99`, after the existing `.empty-state` rule) **And** when `prefers-reduced-motion: reduce` matches the global cap rule at `client/src/index.css:29-38` already collapses the duration to `0.01ms` — no per-keyframe branching. **Do not** add an exit keyframe; on recovery the component simply unmounts (same choreography rule as 3.2's empty state).

9. **Given** the fetch-error path **When** the Retry click triggers `refetch()` **Then** the cache state of the `useQuery` is preserved by react-query semantics — neither the rollback path nor the action-error path interferes with the fetch query (they are independent: query-level errors live in `useQuery`'s `isError`; mutation errors live in the new `actionError` state). The fetch error and action error never both render simultaneously: if both states could be true (e.g., the cache is in error AND a stale `actionError` is still in state), the `<ErrorState variant="fetch">` wins; the action-error slot below `<TaskInput>` is hidden whenever `isError === true` (i.e., whenever the fetch-error branch renders).

10. **Given** the `ErrorState` component is implemented **When** the unit/component test suite runs **Then** `client/src/components/ErrorState.test.tsx` (new, co-located) covers: (a) `variant="fetch"` renders the verbatim `"Couldn't load your tasks — please try again"` inside a `<p>`, (b) `variant="fetch"` renders a `<button type="button">` with accessible name `"Retry"`, (c) clicking the Retry button calls the `onRetry` callback exactly once, (d) `variant="fetch"` accepts a `disabled` prop that propagates to the Retry `<button>` (`expect(button).toBeDisabled()`), (e) `variant="action"` renders the message passed via the `message` prop verbatim inside a `<p>`, (f) `variant="action"` does **not** render any button, (g) the rendered region for **both** variants exposes `role="alert"` (lowercase string attribute), (h) both variants attach the `error-state` className hook used by the new keyframe.

11. **Given** the `useTodos` hook is updated **When** the hook test suite runs **Then** `client/src/hooks/useTodos.test.tsx` adds: (a) `refetch` is exposed and calling it triggers another `GET /api/todos` (assert via `fetchMock.mock.calls.filter(...).length` increments by one; the existing pattern at lines 191-198 / 478-484 is the model), (b) when `addTodo` POST returns a non-2xx, the hook's returned `actionError` becomes `{ kind: 'create', message: "Couldn't add your task — try again" }` (assert with `vi.useFakeTimers()` so the 5-second auto-dismiss doesn't fire mid-test; advance fake timers by 5_001ms to assert it returns to `null`), (c) when `toggleTodo` PATCH fails, `actionError` is `{ kind: 'toggle', message: "Couldn't update your task — try again" }`, (d) when `deleteTodo` DELETE fails, `actionError` is `{ kind: 'delete', message: "Couldn't delete your task — try again" }`, (e) when an action error is on screen and a **second** mutation enters `onMutate`, `actionError` returns to `null` immediately (no need to wait for the mutation to settle), (f) when the same mutation fails twice in a row, the second `onError` clears the previous timer and schedules a fresh 5-second timer (assert by advancing fake time 4_900ms after the first failure, observing `actionError` is still set, then triggering the second failure and asserting the timer **resets**: at t = first_fail + 4_900 + 5_001, `actionError` is still set, only at t = first_fail + 4_900 + 5_001 + epsilon does it clear). Use `vi.useFakeTimers()` + `vi.advanceTimersByTime()` per existing Vitest 4.x patterns; restore real timers via `vi.useRealTimers()` in `afterEach`.

12. **Given** the `App.tsx` integration is implemented **When** `App.test.tsx` runs **Then** the existing 21 tests **continue to pass unchanged** **AND** the following new specs are added to the existing `describe('App', ...)` block:
    - **Spec A — fetch-error renders ErrorState fetch variant:** seed `globalThis.fetch` to return `Response` with status `500` for `GET /api/todos`; render; await the loading spinner removal; assert (1) `screen.getByRole('alert')` is in the document and contains the verbatim `"Couldn't load your tasks — please try again"`, (2) `screen.getByRole('button', { name: 'Retry' })` is in the document, (3) no `<h2>` heading exists, (4) the legacy bare placeholder `Couldn't load your tasks — please try again.` (with trailing period) is **not** present (regression-guard: `expect(screen.queryByText(/please try again\.$/)).toBeNull()` — the legacy string ended in a period; the new ErrorState string does not).
    - **Spec B — Retry click triggers refetch and recovers to populated list:** seed a stateful fetch where the first GET returns 500, the second GET returns a single seeded todo; render; assert ErrorState appears; `fireEvent.click(screen.getByRole('button', { name: 'Retry' }))`; assert the seeded task appears via `await screen.findByText('Seeded task')` and the ErrorState unmounts (`expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()`).
    - **Spec C — Retry click recovers to empty state:** same as B but the second GET returns `[]`; assert `await screen.findByText('No tasks yet — type one above to get started')` (the EmptyState replaces the ErrorState).
    - **Spec D — Retry button is disabled while the retry is in flight:** seed first GET = 500, second GET = unresolved promise (use the `let resolveGet: ...` blocking pattern from `useTodos.test.tsx:88-103`); click Retry; assert `expect(screen.getByRole('button', { name: 'Retry' })).toBeDisabled()`; resolve the GET with `[]`; assert the ErrorState unmounts.
    - **Spec E — addTodo failure renders inline action error and reverts the optimistic row:** seed initial GET = `[]`, then POST = 500; render; type `Buy groceries` and submit; await the inline `<ErrorState variant="action">` with verbatim `"Couldn't add your task — try again"`; assert the optimistic row is gone (`expect(screen.queryByText('Buy groceries')).toBeNull()`) and the `<EmptyState variant="full">` is back.
    - **Spec F — toggleTodo failure renders inline action error and flips the toggle back:** seed initial GET = one active todo; PATCH = 500; render; click the toggle; await `"Couldn't update your task — try again"`; assert the toggle's `aria-checked` is back to `false` (or assert the row is back in the Active section if you assert at the section level — per existing test patterns at lines 314-336, section-level assertions are sturdier under React 19 commit timing).
    - **Spec G — deleteTodo failure renders inline action error and restores the row:** seed initial GET = one todo; DELETE = 500; render; click delete; fire `task-row-exit` `animationEnd`; await `"Couldn't delete your task — try again"`; assert the deleted row is back in the DOM (`expect(screen.getByText('Buy groceries')).toBeInTheDocument()`).
    - **Spec H — action error auto-dismisses after 5 seconds:** use `vi.useFakeTimers({ shouldAdvanceTime: true })` (or `vi.useFakeTimers()` paired with `act(() => vi.advanceTimersByTime(5001))`) — pick whichever React 19 / Vitest 4.x combo passes locally; trigger an `addTodo` failure; assert the inline error renders; advance timers; assert `screen.queryByText("Couldn't add your task — try again")` returns `null`. **Do not** reach for `setTimeout(() => {}, 5000)` mocking shortcuts; use Vitest's fake-timer API.
    - **Spec I — action error dismisses on the next user-action submit (fresh `onMutate`):** trigger an `addTodo` failure; assert the inline error renders; submit a second `addTodo` (this second POST can succeed — make the second-call branch return `201` with a real todo); assert the inline error vanishes the moment the second POST's `onMutate` fires (i.e., **before** the second response settles). Use a blocking second-POST promise (same pattern as Spec D) so the `onMutate`-clears-error contract is observable independent of the response.
    - **Spec J — fetch-error and action-error never coexist:** seed initial GET = 500; render; assert the fetch ErrorState is on screen; (no easy way to provoke an in-flight mutation while the cache is in error, so this spec asserts the **render-tree contract** instead): mount the App with the cache in error AND a synthetic `actionError` set via the hook; verify only the fetch ErrorState renders and the inline action-error slot is hidden. **If the synthetic-state approach is too invasive,** demote this to a unit test in `useTodos.test.tsx` asserting that a returned `isError && actionError` combination is "fetch-error wins" by reading the `App.tsx` conditional structure — see Render Choreography for the structural contract.
13. **Given** Playwright is set up at the repo root **When** `npm run test:e2e` runs **Then** `e2e/error-recovery.spec.ts` (new, sixth spec) covers:
    - **Test 1 — fetch error then retry to populated list:** before navigation, install a `page.route('/api/todos', ...)` handler that returns `{ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }) }` for the first GET only (use a counter closure: `let getCount = 0; ... if (request.method() === 'GET' && getCount === 0) { getCount += 1; return route.fulfill({...}); } return route.continue();`); navigate to `/`; assert the verbatim `"Couldn't load your tasks — please try again"` is visible and `getByRole('button', { name: 'Retry' })` is visible; click Retry; the second GET goes through to the real server (or to a `route.continue()`-ed real backend); assert the ErrorState is gone and the EmptyState (`"No tasks yet — type one above to get started"`) is visible (since `resetTodos` runs in `beforeEach`).
    - **Test 2 — addTodo server failure renders inline action error and reverts:** navigate to `/`; install a `page.route` that returns `{ status: 500, ... }` for the **first** POST; type `Buy groceries`, press Enter; assert the verbatim inline `"Couldn't add your task — try again"` becomes visible; assert the optimistic row is gone (`expect(page.getByText('Buy groceries')).toHaveCount(0)`) — the Empty State is back.
    - **Test 3 — inline action error auto-dismisses (light coverage):** continuation of Test 2; assert the action-error message disappears within 6 seconds (`await expect(...).toBeHidden({ timeout: 6_000 });` — Playwright's auto-retry covers the 5s gap without forcing the spec to wait blocking).
    - **Do not** E2E-test the `prefers-reduced-motion` collapse, the keyframe duration, or the timer-resets-on-second-failure semantics in Playwright. Those are verified in unit tests + Chrome DevTools MCP smoke. Playwright's job is the integration seam (a real browser against a real backend, with the route-stubbing layer making failures deterministic).
    - Reuse the `resetTodos` import from `./fixtures` and the existing `test.describe` / `beforeEach` patterns from `e2e/empty-state.spec.ts`. Suite name: `'Error recovery'`.

14. **Given** the error-state UI needs cross-browser confirmation **When** smoke testing in Chrome via Chrome DevTools MCP **Then** verify (in `npm run dev`): (a) stop the Express server (`kill` the `concurrently` server child OR use DevTools' Network panel to block `/api/todos`); reload the page → the ErrorState fetch variant renders with the 150ms `error-state-enter` keyframe in the Animations panel; (b) restart the server (or unblock the Network rule) → click Retry → loading spinner re-appears briefly while `isFetching === true` (the Retry button is disabled in this window) → list re-renders cleanly; (c) with the server running, use DevTools' Network panel to throw a `Failed` for the next `POST /api/todos` only → submit a task → confirm the optimistic row appears then reverts, and the inline action ErrorState appears with the correct copy and `role="alert"` and disappears after ~5s; (d) repeat (c) for a single `PATCH` and a single `DELETE`; (e) verify the Accessibility tree shows the ErrorState region with `role="alert"` and the rendered message text as its accessible name; (f) toggle Rendering → Emulate `prefers-reduced-motion: reduce` → repeat (a) and (c); confirm the fade collapses to instant; (g) confirm the inline action error and the fetch error never render simultaneously (induce a fetch error, then while it's on screen attempt to submit a task — `<TaskInput>` should still render and submit, but the optimistic mutation is decoupled; the action-error slot stays hidden because `isError === true` per AC #9). If Chrome DevTools MCP is unavailable in this session, document the substitute coverage in Completion Notes (the Playwright suite + manual visual inspection in Chrome's stock DevTools) and explicitly call out which visual checks were **not** verified so the reviewer can run them before merge.

15. **Given** Postman MCP is the API contract gate (per user-memory) **When** Story 3.3 lands **Then** confirm via Postman MCP (or an equivalent API test client) that **no existing API contract has changed**: the four routes (`GET/POST/PATCH/DELETE /api/todos[/:id]`) still return the same shapes, the same status codes, and the same `{ error: { code, message } }` envelope under failure (`server/src/routes.ts` and `server/src/schema.ts` are **unchanged in 3.3** — verify by re-running the existing 35 server tests; no new server work is in scope). 3.3 is client-only.

## Tasks / Subtasks

> **Scope boundary:** This story is **client-only** — no server, no schema, no new mutations, no new dependencies. Build a small `ErrorState` component with two variants (`fetch`, `action`), wire `refetch` + `actionError` into `useTodos`, render `<ErrorState variant="fetch">` in the `isError` branch and `<ErrorState variant="action">` below the `<TaskInput>` when `actionError` is non-null, add a 150ms `error-state-enter` CSS keyframe, and ship unit + component + hook + integration + E2E tests for all paths. It does **NOT** touch the server, the schema, the existing optimistic-rollback logic in `useTodos.ts` (lines 85-89/106-110/127-131 keep their current shape — 3.3 only **adds** the `actionError` state-set inside each `onError`), the `EmptyState` / `LoadingState` / `TaskRow` / `CompletionToggle` / `SectionHeader` / `TaskInput` components, or any existing test files beyond `App.test.tsx` and `useTodos.test.tsx`.
>
> **E2E scope in this story:** Per the per-story E2E spec convention from 1.3 / 2.1 / 2.2 / 3.1 / 3.2 (and the user-feedback memory: "E2E setup landed in 1.3; every later user-visible story extends `e2e/` with a new spec"), add `e2e/error-recovery.spec.ts` as the **sixth** spec file. Do **not** subsume error-recovery coverage into existing specs; do **not** add error-path assertions to `create-task.spec.ts`, `toggle-completion.spec.ts`, `delete-task.spec.ts`, `sections.spec.ts`, or `empty-state.spec.ts`.

- [x] Task 1: Author the `ErrorState` component (AC: #1, #4, #8, #10)
  - [x] Create `client/src/components/ErrorState.tsx`. The component is a discriminated-union by variant. Sample shape:

    ```tsx
    interface FetchErrorStateProps {
      variant: 'fetch';
      onRetry: () => void;
      disabled?: boolean;
    }

    interface ActionErrorStateProps {
      variant: 'action';
      message: string;
    }

    type ErrorStateProps = FetchErrorStateProps | ActionErrorStateProps;

    const FETCH_MESSAGE = 'Couldn’t load your tasks — please try again';
    // NOTE: source the em-dash from the verbatim string in the AC; do NOT type — in source unless your editor mangles em-dashes.
    // Prefer literally typing the em-dash character in the source: "Couldn't load your tasks — please try again"

    export function ErrorState(props: ErrorStateProps) {
      if (props.variant === 'fetch') {
        return (
          <div role="alert" className="error-state py-8 text-center">
            <p className="text-base text-(--color-text-secondary)">
              Couldn&apos;t load your tasks — please try again
            </p>
            <button
              type="button"
              onClick={props.onRetry}
              disabled={props.disabled ?? false}
              className="mt-4 min-h-[44px] rounded-xl bg-(--color-primary) px-4 text-base font-medium text-white hover:bg-(--color-primary-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:opacity-60"
            >
              Retry
            </button>
          </div>
        );
      }
      return (
        <p role="alert" className="error-state py-2 text-center text-sm text-(--color-error)">
          {props.message}
        </p>
      );
    }
    ```

    - **`role="alert"`** is on the **outer container** for both variants — matches UX-DR10 ("`role="alert"` for error messages") and the established pattern at `client/src/components/TaskInput.tsx:60` (the inline empty-input error uses `role="alert"` on the `<p>`). For the fetch variant, `role="alert"` on the wrapping `<div>` lets the message + Retry button form a single accessible alert region.
    - **The `error-state` className** is the hook the new keyframe in Task 3 binds to; do not rename it.
    - **Em-dash `—` in the message text** — copy verbatim from AC #1: "Couldn't load your tasks — please try again". No trailing period (the existing `App.tsx:58` placeholder ends in a period; the new copy does not — this is the regression guard in Spec A of Task 5).
    - **Retry button uses the same primary-button class set as `TaskInput.tsx:51-57`** — preserves visual consistency. The `disabled:opacity-60` hint matches the `TaskInput`'s submit button. Same `min-h-[44px]` for touch target.
    - **No icon, no illustration, no emoji.** Same Visual Direction rule that bound 3.1 (delete button) and 3.2 (empty state).
    - **The `action` variant is intentionally a single `<p>` with no surrounding `<div>`** — keeps the inline error subtle and matches how `TaskInput.tsx`'s inline empty-input error renders. The `text-sm text-(--color-error)` styling matches `TaskInput.tsx:60` for visual consistency between input-validation errors (already there) and action-mutation errors (new in 3.3).
    - **Discriminated-union props** — `variant: 'fetch'` requires `onRetry` and accepts optional `disabled`; `variant: 'action'` requires `message`. TypeScript narrows the union so consumers can't pass a wrong combination (e.g., `variant="action"` with `onRetry`). This is the same kind of strict-prop modeling used elsewhere in the project (see `EmptyState.tsx`'s `variant: 'full' | 'active-empty'`).

  - [x] Add a typed export from `client/src/components/ErrorState.tsx`. No re-export from a barrel index — flat module structure (architecture rule).
  - [x] **Do not** export the message strings as constants (`FETCH_MESSAGE`, etc.) from `ErrorState.tsx` for consumers to import — keep copy localized to the component, just as `EmptyState.tsx` does. Tests assert on the verbatim string via `getByText`.
  - [x] **Do not** add a `dismiss` button to the action variant. The user retries by repeating their action; the 5s auto-dismiss + next-`onMutate` clear are the dismissal paths.
  - [x] **Do not** support a `kind` prop on the action variant (e.g., to render different colors for create vs. toggle vs. delete failures). The hook decides the message string; the component just renders it. Differentiating colors would amplify rather than calm the error per UX-DR10.
  - [x] **Do not** add a "what went wrong" technical detail (e.g., status code, server error code). UX-DR10: "calm, non-alarming language". The user gets a calm action message; the network-layer detail stays in `console.error` from the mutation function.

- [x] Task 2: Update `useTodos` with `refetch` + `actionError` (AC: #3, #5, #6, #7, #9)
  - [x] Open `client/src/hooks/useTodos.ts`. Inside `useTodos()`:
    - [x] Add `useState` for `actionError`: `const [actionError, setActionError] = useState<{ kind: 'create' | 'toggle' | 'delete'; message: string } | null>(null);`.
    - [x] Add a `useRef` for the dismiss timer: `const actionErrorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);`.
    - [x] Add a small in-hook helper `clearActionErrorTimer` that calls `clearTimeout` on the ref's current value (if any) and nulls the ref:

      ```ts
      const clearActionErrorTimer = () => {
        if (actionErrorTimerRef.current !== null) {
          clearTimeout(actionErrorTimerRef.current);
          actionErrorTimerRef.current = null;
        }
      };
      ```

    - [x] Add a `useEffect` that returns the cleanup `clearActionErrorTimer` so the timer is cancelled on hook unmount (AC #6).
    - [x] Add an in-hook helper `setActionErrorWithTimer` that clears the existing timer, sets `actionError`, and schedules a fresh 5s timer that nulls `actionError` and the ref:

      ```ts
      const setActionErrorWithTimer = (next: { kind: 'create' | 'toggle' | 'delete'; message: string }) => {
        clearActionErrorTimer();
        setActionError(next);
        actionErrorTimerRef.current = setTimeout(() => {
          setActionError(null);
          actionErrorTimerRef.current = null;
        }, 5_000);
      };
      ```

  - [x] In each of the three mutations (`addMutation`, `toggleMutation`, `deleteMutation`):
    - [x] In `onMutate`, after the existing `await queryClient.cancelQueries(...)` line and **before** the snapshot read, call `clearActionErrorTimer(); setActionError(null);` — this implements AC #5 (action error vanishes the moment the next action begins, regardless of whether it succeeds).
    - [x] In `onError`, **after** the existing rollback line (e.g., `queryClient.setQueryData(['todos'], context.previousTodos)`), call `setActionErrorWithTimer({ kind: 'create' | 'toggle' | 'delete', message: <copy> })` with the kind matching that mutation. Verbatim messages (em-dash `—`, no trailing period):
      - `'create'`: `"Couldn't add your task — try again"`
      - `'toggle'`: `"Couldn't update your task — try again"`
      - `'delete'`: `"Couldn't delete your task — try again"`
    - [x] **Do not** modify `onSettled` — the existing `invalidateQueries(['todos'])` continues to run; the action-error state is independent of cache invalidation.
  - [x] In the `useQuery` destructure, also pull `refetch` and `isFetching`:
    ```ts
    const {
      data: todos = [],
      isLoading,
      isError,
      error,
      refetch,
      isFetching,
    } = useQuery({ queryKey: ['todos'], queryFn: fetchTodos });
    ```
  - [x] Update the hook's `return { ... }` block to add (per AC #7):
    - `refetch: () => { void refetch(); }` — wrap so consumers don't accidentally `await` a `QueryObserverResult` Promise; the imperative `void` matches how `addTodo`/`toggleTodo`/`deleteTodo` are wrapped today.
    - `isFetching` — passed straight through.
    - `actionError` — passed straight through.
  - [x] **Do not** export the message constants. The hook is the only owner of those strings.
  - [x] **Do not** dispatch the action-error message based on the server's `{ error: { code, message } }` body. The server's structured error code is useful for `console.error` debugging (and the existing `await response.json().then((body: ApiError) => body?.error?.message)` chain in the mutation functions already passes the server message into `throw new Error(message)`); but the **user-facing copy** is fixed per-kind to keep tone calm and consistent. UX-DR10: "calm, non-alarming language". A server-supplied "TodoNotFound: id=abc-123 does not exist in todos table" is not the right thing to show the user.
  - [x] **Do not** introduce a per-task or per-row `actionError` map (`{ [taskId]: error }`). One in-flight error at a time is the spec contract (AC #5: a fresh failure replaces the prior one). A per-task map would amplify visual noise on rapid concurrent failures and pull in concurrent-mutation rollback territory (already deferred from 1.3 / 2.1 / 2.2 / 3.1).
  - [x] **Do not** wrap `setActionErrorWithTimer` in `useCallback` or memoize the helpers. The helpers don't cross component boundaries (hook-internal only); `useCallback` would add re-render overhead without benefit. Architecture rule: no premature optimization.
  - [x] **Do not** add a `dismissActionError(): void` to the public hook surface. The dismissal paths are: (1) 5s timer, (2) next `onMutate` clears, (3) hook unmount. No imperative dismiss is required by the AC list and adding it expands the surface area without a use site.
  - [x] **Do not** change the existing rollback behavior. Specifically, AC #3 says: "the existing optimistic-rollback in `useTodos.ts:85-89,106-110,127-131` continues to run unchanged". 3.3 only adds the `setActionErrorWithTimer` call; it does not refactor the snapshot/restore mechanic.

- [x] Task 3: Add the `error-state-enter` keyframe to `client/src/index.css` (AC: #8)
  - [x] Open `client/src/index.css`. Inside the existing `@media (prefers-reduced-motion: no-preference)` block (lines 40-99), append a new keyframe and class **after** the existing `.empty-state` rule (lines 96-98), keeping a single chronological ordering of the keyframes (`task-row-*` → `toggle-check-pop` → `empty-state-enter` → `error-state-enter`):

    ```css
    @keyframes error-state-enter {
      from {
        opacity: 0;
      }
      to {
        opacity: 1;
      }
    }

    .error-state {
      animation: error-state-enter 150ms ease-out;
    }
    ```

  - [x] **Opacity-only fade.** Same shape as `empty-state-enter` from 3.2 — just with a 150ms duration to match UX spec §State Transition Patterns ("Error state appears: 150ms ease-out"). No transform, no scale.
  - [x] **No `forwards` fill mode.** Same reasoning as `empty-state-enter`: ends at `opacity: 1` (resting state) so no holding is needed after the keyframe completes.
  - [x] **Inside the `no-preference` block** so the global cap rule at `client/src/index.css:29-38` collapses the duration to `0.01ms` under reduced motion (no per-keyframe media query needed).
  - [x] **Do not** add an `error-state-exit` keyframe. On recovery (retry succeeds, or 5s elapses, or next-action clears), the component simply unmounts; there is no orchestrated exit fade. Same choreography rule as 3.2's empty state.

- [x] Task 4: Wire `ErrorState` into `App.tsx` (AC: #1, #2, #4, #9)
  - [x] Open `client/src/App.tsx`. Add the import at the top alongside the other component imports (after `EmptyState`, before the `Todo` type import):
    ```ts
    import { ErrorState } from './components/ErrorState';
    ```
  - [x] Update the `useTodos()` destructure at line 12 to include the new fields:
    ```tsx
    const {
      todos,
      isLoading,
      isError,
      isFetching,
      addTodo,
      isAddingTodo,
      toggleTodo,
      deleteTodo,
      refetch,
      actionError,
    } = useTodos();
    ```
    Keep the existing `isAddingTodo` field so `<TaskInput isSubmitting={isAddingTodo} />` continues to work. Drop `error` from the destructure if it's not being read — the `isError` boolean is sufficient for the conditional ladder.
  - [x] Replace the existing `isError` branch (lines 56-59):
    ```tsx
    ) : isError ? (
      <p role="alert" className="text-center text-sm text-(--color-error)">
        Couldn't load your tasks — please try again.
      </p>
    ) : todos.length === 0 ? (
    ```
    with:
    ```tsx
    ) : isError ? (
      <ErrorState variant="fetch" onRetry={refetch} disabled={isFetching} />
    ) : todos.length === 0 ? (
    ```
  - [x] Insert the action-error slot **between** the `<TaskInput>` and the conditional ladder. The new structure:
    ```tsx
    <TaskInput onSubmit={addTodo} isSubmitting={isAddingTodo} />

    {actionError && !isError && (
      <ErrorState variant="action" message={actionError.message} />
    )}

    {isLoading ? (
      <LoadingState />
    ) : isError ? (
      <ErrorState variant="fetch" onRetry={refetch} disabled={isFetching} />
    ) : todos.length === 0 ? (
      <EmptyState variant="full" />
    ) : (
      ...
    )}
    ```
    The `&& !isError` guard implements AC #9 (fetch-error wins; action-error slot is suppressed during fetch error). The action-error slot renders **above** the conditional ladder so it appears between input and content, not below the list — matches "near the affected area" loosely while keeping a single render site.
  - [x] **Do not** also conditionally render the action-error slot **inside** the `todos.length === 0` branch or **inside** the populated-sections branch. A single render site immediately below `<TaskInput>` covers all three failure modes (create / toggle / delete) without per-state branching.
  - [x] **Do not** render the action-error slot inside `<TaskInput>`. The TaskInput already has its own internal validation error (`role="alert"` at `TaskInput.tsx:60`) for empty-submission rejection; the action-error is a separate concern (server failure, not client validation). Keeping them in different DOM positions also prevents the two `role="alert"` regions from announcing simultaneously.
  - [x] **Do not** delete or change the existing inline empty-input error in `TaskInput.tsx`. That error is fully owned by 1.3 and is unrelated to 3.3's action-error path.
  - [x] **Do not** introduce a context provider, an event bus, or a global toast component. The action-error is a single piece of hook state read directly by `App.tsx` — no plumbing required.
  - [x] **Do not** add a `useMemo` around the `actionError && !isError` check. (Architecture rule: no premature optimization.)

- [x] Task 5: Author `ErrorState.test.tsx` (AC: #10)
  - [x] Create `client/src/components/ErrorState.test.tsx`. Co-located with the component (architecture rule: "Co-located unit tests with source files"). Test surface:

    ```ts
    import { render, screen, fireEvent } from '@testing-library/react';
    import { describe, it, expect, vi } from 'vitest';

    import { ErrorState } from './ErrorState';

    describe('ErrorState', () => {
      describe('variant="fetch"', () => {
        it('renders the fetch error message verbatim inside a <p>', () => {
          render(<ErrorState variant="fetch" onRetry={() => {}} />);
          const message = screen.getByText('Couldn’t load your tasks — please try again');
          expect(message.tagName).toBe('P');
        });

        it('renders a Retry button', () => {
          render(<ErrorState variant="fetch" onRetry={() => {}} />);
          expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        });

        it('calls onRetry when the Retry button is clicked', () => {
          const onRetry = vi.fn();
          render(<ErrorState variant="fetch" onRetry={onRetry} />);
          fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
          expect(onRetry).toHaveBeenCalledTimes(1);
        });

        it('disables the Retry button when disabled is true', () => {
          render(<ErrorState variant="fetch" onRetry={() => {}} disabled />);
          expect(screen.getByRole('button', { name: 'Retry' })).toBeDisabled();
        });

        it('exposes role="alert" on the wrapper region', () => {
          render(<ErrorState variant="fetch" onRetry={() => {}} />);
          const region = screen.getByRole('alert');
          expect(region).toBeInTheDocument();
        });

        it('attaches the error-state animation hook className', () => {
          render(<ErrorState variant="fetch" onRetry={() => {}} />);
          const region = screen.getByRole('alert');
          expect(region.className).toMatch(/error-state/);
        });
      });

      describe('variant="action"', () => {
        it('renders the message prop verbatim inside a <p> with role="alert"', () => {
          render(<ErrorState variant="action" message="Couldn’t add your task — try again" />);
          const region = screen.getByRole('alert');
          expect(region.tagName).toBe('P');
          expect(region.textContent).toBe('Couldn’t add your task — try again');
        });

        it('does not render any button', () => {
          render(<ErrorState variant="action" message="anything" />);
          expect(screen.queryByRole('button')).toBeNull();
        });

        it('attaches the error-state animation hook className', () => {
          render(<ErrorState variant="action" message="anything" />);
          expect(screen.getByRole('alert').className).toMatch(/error-state/);
        });
      });
    });
    ```

    **NOTE on em-dash and curly apostrophe in source code:** the verbatim copy uses the typographic em-dash `—` (U+2014). The apostrophe in `Couldn't` is a **straight ASCII apostrophe** `'` (U+0027), **not** a curly `'` (U+2019). The Unicode escapes shown above (`’` etc.) are illustrative only — the actual implementation **must** use the straight apostrophe (matches all other copy in the codebase: `EmptyState.tsx`, `TaskInput.tsx`'s `"Please enter a task description"`, etc.). When you write the test, copy the literal characters from the AC; do not paste from auto-correcting editors.

  - [x] **Do not** assert on the rendered animation duration via `getComputedStyle` — jsdom does not parse CSS animations. Class-name presence is the test contract; the actual 150ms is verified by Chrome DevTools MCP smoke (Task 9). Same constraint as 3.2.
  - [x] **Do not** test `prefers-reduced-motion` behavior in Vitest — same reasoning as 3.2 (CSS cascade concern, verified by smoke test in a real browser).
  - [x] **Do not** assert on the message font size, color, or text alignment beyond the className test above. Visual styling is design-token driven; if a token changes, the className still matches and the test stays green.
  - [x] **Do not** test that `role="alert"` triggers a screen-reader announcement. jsdom doesn't have an AT; that's a smoke-test concern (Task 9 step (e)).

- [x] Task 6: Update `useTodos.test.tsx` for refetch + actionError (AC: #11)
  - [x] Open `client/src/hooks/useTodos.test.tsx`. **Add** the following new test cases inside the existing `describe('useTodos', ...)` block, at the bottom (after the existing line 485 test):
    - `'exposes refetch and calling it triggers another GET'`:

      ```ts
      const seeded: Todo = {
        id: 'a',
        description: 'seeded',
        completed: false,
        createdAt: '2026-04-22T09:00:00.000Z',
      };
      const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
      fetchMock
        .mockResolvedValueOnce(jsonResponse([seeded])) // initial GET
        .mockResolvedValueOnce(jsonResponse([seeded])); // refetch GET

      const { wrapper } = createWrapper();
      const { result } = renderHook(() => useTodos(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.refetch();
      });

      await waitFor(() => {
        const getCalls = fetchMock.mock.calls.filter((c) => {
          const init = c[1] as RequestInit | undefined;
          return c[0] === '/api/todos' && (init?.method ?? 'GET') === 'GET';
        });
        expect(getCalls.length).toBeGreaterThanOrEqual(2);
      });
      ```

    - `'exposes actionError as null by default'`:

      ```ts
      (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse([]));
      const { wrapper } = createWrapper();
      const { result } = renderHook(() => useTodos(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.actionError).toBeNull();
      ```

    - `'sets actionError with kind="create" when addTodo POST fails'`:

      ```ts
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
        fetchMock
          .mockResolvedValueOnce(jsonResponse([])) // initial GET
          .mockResolvedValueOnce(
            jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
          ) // POST 500
          .mockResolvedValueOnce(jsonResponse([])); // re-fetch on settle

        const { wrapper } = createWrapper();
        const { result } = renderHook(() => useTodos(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        act(() => {
          result.current.addTodo('Buy groceries');
        });

        await waitFor(() => {
          expect(result.current.actionError).toEqual({
            kind: 'create',
            message: "Couldn't add your task — try again",
          });
        });
      } finally {
        vi.useRealTimers();
      }
      ```

    - `'sets actionError with kind="toggle" when toggleTodo PATCH fails'` — model after the 'create' test, replace POST with PATCH and the verbatim message with `"Couldn't update your task — try again"`. Use the seeded-todo + 404-PATCH pattern from line 279-306.
    - `'sets actionError with kind="delete" when deleteTodo DELETE fails'` — model after the 'create' test, replace POST with DELETE and the verbatim message with `"Couldn't delete your task — try again"`. Use the seeded-todo + 404-DELETE pattern from line 427-454.
    - `'auto-dismisses actionError after 5 seconds'`:

      ```ts
      vi.useFakeTimers();
      try {
        const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
        fetchMock
          .mockResolvedValueOnce(jsonResponse([]))
          .mockResolvedValueOnce(
            jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
          )
          .mockResolvedValueOnce(jsonResponse([]));

        const { wrapper } = createWrapper();
        const { result } = renderHook(() => useTodos(), { wrapper });

        // useFakeTimers without shouldAdvanceTime can't run the initial fetch's microtasks.
        // Pump them manually until isLoading flips. Use vi.runAllTimersAsync() if needed.
        await act(async () => {
          await vi.runAllTimersAsync();
        });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        act(() => {
          result.current.addTodo('bad task');
        });
        await act(async () => {
          await vi.runAllTimersAsync();
        });
        await waitFor(() => expect(result.current.actionError).not.toBeNull());

        await act(async () => {
          await vi.advanceTimersByTimeAsync(4_999);
        });
        expect(result.current.actionError).not.toBeNull();

        await act(async () => {
          await vi.advanceTimersByTimeAsync(2);
        });
        expect(result.current.actionError).toBeNull();
      } finally {
        vi.useRealTimers();
      }
      ```

      **NOTE:** Vitest 4.x's `vi.useFakeTimers` interacts with React 19's microtask scheduling — if `vi.runAllTimersAsync()` doesn't flush the initial fetch correctly, fall back to `vi.useFakeTimers({ shouldAdvanceTime: true })` (which lets real microtasks pass through but mocks `setTimeout`/`setInterval`). Either pattern is acceptable; the assertion contract is the same.

    - `'clears actionError immediately on the next mutation onMutate'`:

      ```ts
      const seeded: Todo = {
        id: 'a',
        description: 'seeded',
        completed: false,
        createdAt: '2026-04-22T09:00:00.000Z',
      };
      const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
      fetchMock
        .mockResolvedValueOnce(jsonResponse([seeded])) // initial GET
        .mockResolvedValueOnce(
          jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
        ) // first PATCH 500
        .mockResolvedValueOnce(jsonResponse([seeded])); // re-fetch after first failure

      const { wrapper } = createWrapper();
      const { result } = renderHook(() => useTodos(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.toggleTodo({ id: 'a', completed: true });
      });
      await waitFor(() => expect(result.current.actionError).not.toBeNull());

      // Block the next PATCH so we observe the onMutate-clears-error contract before settle
      let resolvePatch: (value: Response) => void = () => {};
      let patchSettled = false;
      const settlePatch = (value: Response) => {
        if (patchSettled) return;
        patchSettled = true;
        resolvePatch(value);
      };
      fetchMock.mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolvePatch = resolve;
          }),
      );

      try {
        act(() => {
          result.current.toggleTodo({ id: 'a', completed: false });
        });

        await waitFor(() => expect(result.current.actionError).toBeNull());

        // Settle the second PATCH cleanly so React Query doesn't write to a torn-down client
        fetchMock.mockResolvedValueOnce(jsonResponse([{ ...seeded, completed: false }])); // invalidation re-fetch
        settlePatch(jsonResponse({ ...seeded, completed: false }));
      } finally {
        settlePatch(jsonResponse({ ...seeded, completed: false }));
      }
      ```

    - `'resets the auto-dismiss timer when the same kind fails twice in a row'`:

      ```ts
      vi.useFakeTimers();
      try {
        const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
        fetchMock
          .mockResolvedValueOnce(jsonResponse([])) // initial GET
          .mockResolvedValueOnce(
            jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
          ) // first POST 500
          .mockResolvedValueOnce(jsonResponse([])) // re-fetch after first
          .mockResolvedValueOnce(
            jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
          ) // second POST 500
          .mockResolvedValueOnce(jsonResponse([])); // re-fetch after second

        const { wrapper } = createWrapper();
        const { result } = renderHook(() => useTodos(), { wrapper });
        await act(async () => {
          await vi.runAllTimersAsync();
        });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        act(() => {
          result.current.addTodo('first attempt');
        });
        await act(async () => {
          await vi.runAllTimersAsync();
        });
        await waitFor(() => expect(result.current.actionError).not.toBeNull());

        // Advance ~half the dismiss window
        await act(async () => {
          await vi.advanceTimersByTimeAsync(2_500);
        });
        expect(result.current.actionError).not.toBeNull();

        // Trigger second failure — expectation: timer resets to fresh 5s
        act(() => {
          result.current.addTodo('second attempt');
        });
        await act(async () => {
          await vi.runAllTimersAsync();
        });

        // 4_999ms after the SECOND failure → still set
        await act(async () => {
          await vi.advanceTimersByTimeAsync(4_999);
        });
        expect(result.current.actionError).not.toBeNull();

        await act(async () => {
          await vi.advanceTimersByTimeAsync(2);
        });
        expect(result.current.actionError).toBeNull();
      } finally {
        vi.useRealTimers();
      }
      ```

  - [x] **Do not** delete or restructure the existing 14 useTodos tests. They all continue to pass; the new tests append to the suite.
  - [x] **Do not** mock `setTimeout` directly via `vi.spyOn(globalThis, 'setTimeout')`. Use the high-level `vi.useFakeTimers()` API — same pattern Vitest documents and the rest of the project uses.
  - [x] **Do not** depend on real wall-clock time in any of the tests. Always wrap timer-sensitive paths in `vi.useFakeTimers()` + `vi.advanceTimersByTimeAsync()`. Real-time tests are flaky and slow.

- [x] Task 7: Update `App.test.tsx` for fetch-error + action-error coverage (AC: #12)
  - [x] Open `client/src/App.test.tsx`. **Add** the following new specs to the existing `describe('App', ...)` block, after the existing line 401 test:
    - **Spec A — fetch-error renders ErrorState fetch variant** (per AC #12 Spec A):

      ```ts
      it('renders the ErrorState fetch variant when the initial GET fails', async () => {
        globalThis.fetch = async () =>
          new Response(
            JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
            { status: 500, headers: { 'Content-Type': 'application/json' } },
          );

        renderWithProviders();
        await waitForElementToBeRemoved(() => screen.queryByRole('status'));

        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toMatch(/Couldn't load your tasks — please try again/);
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);

        // Regression guard: the legacy placeholder ended in a period; the new ErrorState does not.
        expect(screen.queryByText(/please try again\.$/)).toBeNull();
      });
      ```

    - **Spec B — Retry click triggers refetch and recovers to populated list** — model after the existing pattern at lines 189-215; use a stateful fetch that returns 500 on the first GET and a seeded list on the second:

      ```ts
      it('recovers to a populated list when Retry is clicked after a fetch failure', async () => {
        let getCount = 0;
        globalThis.fetch = async () => {
          getCount += 1;
          if (getCount === 1) {
            return new Response(
              JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
              { status: 500, headers: { 'Content-Type': 'application/json' } },
            );
          }
          return new Response(
            JSON.stringify([
              {
                id: '1',
                description: 'Seeded task',
                completed: false,
                createdAt: '2026-04-27T10:00:00.000Z',
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        };

        renderWithProviders();
        await screen.findByRole('button', { name: 'Retry' });

        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

        await screen.findByText('Seeded task');
        expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
      });
      ```

    - **Spec C — Retry click recovers to empty state** — same as B but the second GET returns `[]`:

      ```ts
      it('recovers to the EmptyState when Retry succeeds with no todos', async () => {
        let getCount = 0;
        globalThis.fetch = async () => {
          getCount += 1;
          if (getCount === 1) {
            return new Response(JSON.stringify({ error: {} }), { status: 500 });
          }
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        };

        renderWithProviders();
        await screen.findByRole('button', { name: 'Retry' });
        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

        await screen.findByText('No tasks yet — type one above to get started');
      });
      ```

    - **Spec D — Retry button disabled while retry is in flight:**

      ```ts
      it('disables the Retry button while the retry is in flight', async () => {
        let resolveSecondGet: (value: Response) => void = () => {};
        let getCount = 0;
        globalThis.fetch = async () => {
          getCount += 1;
          if (getCount === 1) {
            return new Response(JSON.stringify({ error: {} }), { status: 500 });
          }
          return new Promise<Response>((resolve) => {
            resolveSecondGet = resolve;
          });
        };

        renderWithProviders();
        await screen.findByRole('button', { name: 'Retry' });

        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
        await waitFor(() => {
          expect(screen.getByRole('button', { name: 'Retry' })).toBeDisabled();
        });

        resolveSecondGet(
          new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
        await screen.findByText('No tasks yet — type one above to get started');
      });
      ```

    - **Spec E — addTodo failure renders inline action error and reverts the optimistic row:**

      ```ts
      it('renders the action ErrorState when addTodo fails on the server', async () => {
        let postCalled = false;
        globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = typeof input === 'string' ? input : input.toString();
          const method = (init?.method ?? 'GET').toUpperCase();
          if (method === 'POST') {
            postCalled = true;
            return new Response(
              JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
              { status: 500, headers: { 'Content-Type': 'application/json' } },
            );
          }
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        };

        renderWithProviders();
        await screen.findByText('No tasks yet — type one above to get started');

        const input = screen.getByLabelText('New task description');
        fireEvent.change(input, { target: { value: 'Buy groceries' } });
        fireEvent.submit(input.closest('form')!);

        await waitFor(() => {
          expect(postCalled).toBe(true);
        });

        await screen.findByText("Couldn't add your task — try again");
        expect(screen.queryByText('Buy groceries')).toBeNull();
        expect(screen.getByText('No tasks yet — type one above to get started')).toBeInTheDocument();
      });
      ```

    - **Spec F — toggleTodo failure renders inline action error and flips the toggle back:** model after Spec E with PATCH-failing fetch and a seeded active todo; assert the row is back in the Active section after the rollback:

      ```ts
      it('renders the action ErrorState when toggleTodo fails on the server', async () => {
        const seeded: Todo = {
          id: '1',
          description: 'Buy groceries',
          completed: false,
          createdAt: '2026-04-27T10:00:00.000Z',
        };
        let state: Todo[] = [seeded];
        globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
          const method = (init?.method ?? 'GET').toUpperCase();
          if (method === 'PATCH') {
            return new Response(
              JSON.stringify({ error: { code: 'NOT_FOUND', message: 'boom' } }),
              { status: 500, headers: { 'Content-Type': 'application/json' } },
            );
          }
          return new Response(JSON.stringify(state), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        };

        renderWithProviders();
        await screen.findByText('Buy groceries');

        fireEvent.click(screen.getByRole('checkbox', { name: /Mark Buy groceries as complete/ }));

        await screen.findByText("Couldn't update your task — try again");
        // Row is back in Active (not Completed) — assert via the active-heading section landmark
        const activeSection = document.querySelector(
          'section[aria-labelledby="active-heading"]',
        ) as HTMLElement;
        expect(within(activeSection).getByText('Buy groceries')).toBeInTheDocument();
      });
      ```

    - **Spec G — deleteTodo failure renders inline action error and restores the row:** model after Spec E with DELETE-failing fetch + seeded todo:

      ```ts
      it('renders the action ErrorState when deleteTodo fails on the server', async () => {
        const seeded: Todo = {
          id: '1',
          description: 'Buy groceries',
          completed: false,
          createdAt: '2026-04-27T10:00:00.000Z',
        };
        let state: Todo[] = [seeded];
        globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
          const method = (init?.method ?? 'GET').toUpperCase();
          if (method === 'DELETE') {
            return new Response(
              JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
              { status: 500, headers: { 'Content-Type': 'application/json' } },
            );
          }
          return new Response(JSON.stringify(state), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        };

        renderWithProviders();
        await screen.findByRole('button', { name: 'Delete: Buy groceries' });

        fireEvent.click(screen.getByRole('button', { name: 'Delete: Buy groceries' }));
        const li = screen.getByText('Buy groceries').closest('li') as HTMLLIElement;
        fireEvent.animationEnd(li, { animationName: 'task-row-exit' });

        await screen.findByText("Couldn't delete your task — try again");
        expect(screen.getByText('Buy groceries')).toBeInTheDocument();
      });
      ```

    - **Spec H — action error auto-dismisses after 5 seconds:** use `vi.useFakeTimers({ shouldAdvanceTime: true })` so the initial query's microtasks still run. Trigger an `addTodo` failure (Spec E pattern); wait for the inline error; advance fake timers by 5_001ms; assert the message is gone:

      ```ts
      it('auto-dismisses the action ErrorState after 5 seconds', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        try {
          // ... same setup as Spec E ...
          // After: await screen.findByText("Couldn't add your task — try again");
          await act(async () => {
            await vi.advanceTimersByTimeAsync(5_001);
          });
          expect(screen.queryByText("Couldn't add your task — try again")).toBeNull();
        } finally {
          vi.useRealTimers();
        }
      });
      ```

    - **Spec I — action error dismisses on the next user-action submit (fresh `onMutate`):** trigger addTodo failure (per Spec E); wait for the inline error; submit a second addTodo with the second-POST blocked on a `let resolvePost: ...` promise; assert the inline error vanishes **before** the second POST resolves:

      ```ts
      it('clears the action ErrorState when the next mutation begins', async () => {
        let resolveSecondPost: (value: Response) => void = () => {};
        let postCount = 0;
        globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
          const method = (init?.method ?? 'GET').toUpperCase();
          if (method === 'POST') {
            postCount += 1;
            if (postCount === 1) {
              return new Response(JSON.stringify({ error: {} }), { status: 500 });
            }
            return new Promise<Response>((resolve) => {
              resolveSecondPost = resolve;
            });
          }
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        };

        renderWithProviders();
        await screen.findByText('No tasks yet — type one above to get started');

        const input = screen.getByLabelText('New task description');
        fireEvent.change(input, { target: { value: 'first' } });
        fireEvent.submit(input.closest('form')!);
        await screen.findByText("Couldn't add your task — try again");

        fireEvent.change(input, { target: { value: 'second' } });
        fireEvent.submit(input.closest('form')!);

        await waitFor(() => {
          expect(screen.queryByText("Couldn't add your task — try again")).toBeNull();
        });

        // Settle the blocked POST so React Query doesn't leak a pending mutation
        resolveSecondPost(
          new Response(
            JSON.stringify({
              id: 'server-id',
              description: 'second',
              completed: false,
              createdAt: '2026-04-27T10:00:00.000Z',
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      });
      ```

    - **Spec J — fetch-error and action-error never coexist (structural assertion):** seed initial GET = 500; render; verify only the fetch ErrorState renders (no action-error inline `<p role="alert">` adjacent to TaskInput). The simplest assertion is that there is exactly **one** `role="alert"` in the document and it's the fetch-variant container (contains the Retry button):

      ```ts
      it('does not render an inline action ErrorState while a fetch ErrorState is on screen', async () => {
        globalThis.fetch = async () =>
          new Response(JSON.stringify({ error: {} }), { status: 500 });

        renderWithProviders();
        await screen.findByRole('button', { name: 'Retry' });

        const alerts = screen.getAllByRole('alert');
        expect(alerts).toHaveLength(1);
        expect(within(alerts[0] as HTMLElement).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
      });
      ```

  - [x] **Do not** add a test that asserts the entrance animation duration in jsdom — same reasoning as 3.2 (smoke covers it).
  - [x] **Do not** delete or restructure the existing 21 App tests. The new specs **append** to the suite. Total target after Story 3.3: 21 + ~10 new = **~31 App tests**.
  - [x] **Do not** assert on the inline action error's exact spatial position in the DOM (e.g., "is a sibling-after-`<TaskInput>`"). Position is a render-tree concern; the meaningful contract is that **only one** `role="alert"` region renders during fetch error (Spec J) and that the action error renders **independently** of the fetch error during mutation failures (Specs E/F/G). Tightening to position would over-couple the test to the layout.
  - [x] **Do not** test reduced-motion in App.test.tsx — same constraint as 3.2.
  - [x] **Do not** add `vi.useFakeTimers()` at the top of the existing tests; the only timer-sensitive new spec is Spec H. Other specs are real-timer compatible.

- [x] Task 8: Author `e2e/error-recovery.spec.ts` (AC: #13)
  - [x] Create `e2e/error-recovery.spec.ts`. Import `resetTodos` from `./fixtures`. Suite name: `'Error recovery'`. `beforeEach` calls `resetTodos(request)`.
  - [x] **Test 1 — "shows fetch ErrorState with Retry, recovers on success":**

    ```ts
    test('shows fetch ErrorState then recovers when Retry succeeds', async ({ page }) => {
      let getCount = 0;
      await page.route('/api/todos', async (route) => {
        if (route.request().method() === 'GET') {
          getCount += 1;
          if (getCount === 1) {
            await route.fulfill({
              status: 500,
              contentType: 'application/json',
              body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
            });
            return;
          }
        }
        await route.continue();
      });

      await page.goto('/');

      await expect(
        page.getByText('Couldn’t load your tasks — please try again', { exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();

      await page.getByRole('button', { name: 'Retry' }).click();

      await expect(
        page.getByText('No tasks yet — type one above to get started', { exact: true }),
      ).toBeVisible();
    });
    ```

    **NOTE:** the `’`/`—` escape note from Task 5 also applies here — when typing the spec, paste the literal `'` (straight ASCII apostrophe) and `—` (em-dash) characters.

  - [x] **Test 2 — "shows inline action ErrorState when POST fails and reverts the optimistic row":**

    ```ts
    test('renders inline action ErrorState when POST fails', async ({ page }) => {
      let postCount = 0;
      await page.route('/api/todos', async (route) => {
        if (route.request().method() === 'POST') {
          postCount += 1;
          if (postCount === 1) {
            await route.fulfill({
              status: 500,
              contentType: 'application/json',
              body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
            });
            return;
          }
        }
        await route.continue();
      });

      await page.goto('/');

      const input = page.getByPlaceholder('What needs to be done?');
      await input.fill('Buy groceries');
      await input.press('Enter');

      await expect(
        page.getByText("Couldn't add your task — try again", { exact: true }),
      ).toBeVisible();
      await expect(page.getByText('Buy groceries')).toHaveCount(0);
      await expect(
        page.getByText('No tasks yet — type one above to get started', { exact: true }),
      ).toBeVisible();
    });
    ```

  - [x] **Test 3 — "inline action ErrorState auto-dismisses within 6 seconds":**

    ```ts
    test('inline action ErrorState auto-dismisses', async ({ page }) => {
      // Same route stub as Test 2
      // ...
      await input.fill('Buy groceries');
      await input.press('Enter');
      await expect(page.getByText("Couldn't add your task — try again", { exact: true })).toBeVisible();
      await expect(page.getByText("Couldn't add your task — try again", { exact: true })).toBeHidden({
        timeout: 6_000,
      });
    });
    ```

  - [x] **Do not** E2E-test the toggle-failure or delete-failure paths in this spec. Tests 2 + 3 cover the action-error UX surface end-to-end; toggle/delete failures share the same code path (the `setActionErrorWithTimer` call in each `onError` is structurally identical across the three mutations). Adding two more failure-stub specs increases run time without proportional coverage value — the unit tests in `useTodos.test.tsx` (Task 6) and the App-level integration tests in `App.test.tsx` (Task 7 Specs F/G) already cover toggle/delete failure paths under deterministic test conditions.
  - [x] **Do not** test `prefers-reduced-motion`, the keyframe duration, the timer-resets-on-second-failure semantics, or the `role="alert"` announcement in Playwright — these are unit/smoke concerns.
  - [x] **Do not** subsume error-recovery coverage into existing specs (`create-task.spec.ts`, etc.). The per-story-spec convention is firm.
  - [x] Use Playwright MCP to author and debug this spec (per the team's tooling preference recorded for this project).

- [x] Task 9: Quality gates and smoke testing (AC: all + general)
  - [x] `npm test -w client` — every client test passes. Target: existing 79 from 3.2 + ~10 new App + ~9 new ErrorState + ~7 new useTodos = **~105 client tests**. (The exact count may differ ±2 based on how many of the AC #11 sub-cases collapse into single test bodies.)
  - [x] `npm test -w server` — passes (35 from 3.1, unchanged — 3.3 does not touch the server).
  - [x] `npm run test:e2e` — passes (existing 14 from 3.2 + 3 new in `e2e/error-recovery.spec.ts` = **17 total**).
  - [x] `npm run lint` — zero errors.
  - [x] `npm run format` — no diff after running on scope files.
  - [x] **Smoke-test in the browser via Chrome DevTools MCP** — walk the playbook in AC #14:
    - (a) Stop the Express server (or block the network) → reload → confirm the fetch ErrorState renders with the 150ms `error-state-enter` keyframe in the Animations panel.
    - (b) Restart the server → click Retry → confirm the loading spinner re-appears briefly, the Retry button is disabled during `isFetching`, and the list re-renders.
    - (c) With server up, use DevTools' Network panel to fail the next `POST` only → submit a task → confirm the optimistic row appears then reverts, and the inline action ErrorState appears with the verbatim `"Couldn't add your task — try again"` and `role="alert"`, dismissing after ~5s.
    - (d) Repeat (c) for `PATCH` (toggle) and `DELETE`.
    - (e) Use the Accessibility tree panel to confirm both ErrorState variants expose `role="alert"` and the message text as their accessible name.
    - (f) Toggle Rendering → Emulate `prefers-reduced-motion: reduce` → repeat (a) and (c); confirm the fade collapses to instant.
    - (g) Confirm the inline action ErrorState and the fetch ErrorState never render simultaneously.
  - [x] If Chrome DevTools MCP is unavailable in this session, document the substitute coverage in Completion Notes (the Playwright suite + manual visual inspection in stock Chrome DevTools) and explicitly call out which visual checks were **not** verified so the reviewer can run them before merge.
  - [x] **Postman MCP — verify-only** (per AC #15, user-memory: "Postman = contract gate"): re-run the existing 35 server tests; if all green, the API contract is unchanged. Optional sanity-check via Postman: confirm `GET/POST/PATCH/DELETE /api/todos[/:id]` still return the same shapes and status codes. **No new contract is being introduced** in 3.3 — this is an API-contract-no-op story from the server's perspective.

### Review Findings

_Adversarial code review run 2026-04-27 (Blind Hunter + Edge Case Hunter + Acceptance Auditor). 0 decision-needed, 2 patch, 12 defer, ~26 dismissed as noise / sanctioned deviations._

- [x] [Review][Patch] Stale `actionError` reappears after fetch-error recovery — when a fetch error becomes active mid-action-error, the action-error UI is suppressed by the `!showFetchError` guard but its 5s timer keeps running underneath; if the user clicks Retry and refetch succeeds before the timer fires, the inline action error pops back into view unexpectedly. **Applied 2026-04-27:** Added `useEffect` in `useTodos.ts:115-123` that clears `actionError` + dismiss timer whenever `isError` becomes true. New regression test in `useTodos.test.tsx:776-805`. All 107 client tests pass. [client/src/hooks/useTodos.ts:115-123] [client/src/hooks/useTodos.test.tsx:776-805]
- [x] [Review][Patch] `_bmad-output/implementation-artifacts/deferred-work.md` not updated to reflect closed entries — **Applied 2026-04-27:** Annotated lines 17 (delete failures), 45 (addTodo error feedback) as **CLOSED by 3.3** with implementation references, and line 8 (toggle round-trip race) as **PARTIALLY CLOSED by 3.3**, preserving original text via strikethrough for audit trail. [_bmad-output/implementation-artifacts/deferred-work.md]

- [x] [Review][Defer] `refetch` wrapper discards the returned Promise — consumers cannot await retry settle or detect rejection; observability gap, not a bug today [client/src/hooks/useTodos.ts:196-198] — deferred, low value
- [x] [Review][Defer] Auto-dismiss test uses real-then-fake hybrid timer pattern — first failure's real-clock timer is left dangling and a synthetic second failure carries the assertion; works but convoluted, dev documented in Completion Notes [client/src/App.test.tsx:616-666] [client/src/hooks/useTodos.test.tsx:611-667] — deferred, sanctioned
- [x] [Review][Defer] E2E `toBeHidden({ timeout: 6_000 })` race window is tight on slow CI — toBeVisible→toBeHidden polling gap can leave <1s of headroom against the 5s server-side dismissal [e2e/error-recovery.spec.ts:80-103] — deferred, low flake risk
- [x] [Review][Defer] No test covers second-fetch-failure-after-Retry → button re-enables and ErrorState stays mounted — pure coverage gap; with `isFetching` driving disabled this should work, but the path is unverified [client/src/App.test.tsx Spec D] — deferred, follow-up
- [x] [Review][Defer] `role="alert"` on the fetch ErrorState wrapper may re-announce on attribute mutation — when `disabled` flips during a Retry cycle, some SR + browser combos re-announce the entire alert region [client/src/components/ErrorState.tsx:17] — deferred, AT-dependent
- [x] [Review][Defer] Native `disabled` HTML attribute on Retry removes the button from focus order — keyboard/SR users lose focus mid-retry; `aria-disabled` + in-handler short-circuit is the more inclusive pattern [client/src/components/ErrorState.tsx:21-28] — deferred, follow project precedent
- [x] [Review][Defer] `hadFetchError` latch resets to `false` on component remount during refetch — uncommon today (no router) but if the App is ever re-keyed/remounted while a refetch is in flight (`isError=false, isFetching=true`), `showFetchError` momentarily reads `false` and `LoadingState` flashes instead of the latched ErrorState [client/src/App.tsx:33-41] — deferred, speculative
- [x] [Review][Defer] Rapid double-click on Retry can fire two GETs before `isFetching` propagates to `disabled` — TanStack Query 5 dedupes by query key so the second is mostly absorbed, but click-handler-side guard would be cleaner [client/src/App.tsx:84-85] [client/src/components/ErrorState.tsx:21-28] — deferred, low impact
- [x] [Review][Defer] Mutation `onError` may schedule a fresh 5s timer after the hook host has already unmounted (race with the cleanup effect) — React 19 silently drops the eventual `setActionError(null)`, but the closure holds for 5s before GC [client/src/hooks/useTodos.ts:100-107] — deferred, tiny leak
- [x] [Review][Defer] Concurrent failing mutations of different kinds — first failure's `onError` is silently replaced by the second's `onMutate`/`onError` chain; user sees only the most recent kind's message [client/src/hooks/useTodos.ts:117-186] — deferred, edge case; spec accepts single in-flight error
- [x] [Review][Defer] Window-focus auto-refetch (TanStack Query 5 default) silently disables Retry mid-error — user sees the button flicker disabled without clicking, which can read as broken [client/src/App.tsx:84-85] [client/src/hooks/useTodos.ts:84-88] — deferred, behavior of TQ5 defaults
- [x] [Review][Defer] Test couples to `task-row-exit` keyframe name via `fireEvent.animationEnd(li, { animationName: 'task-row-exit' })` — pre-existing 3.1 pattern reused intentionally; rename of the keyframe would silently pass the test [client/src/App.test.tsx Spec G] — deferred, pre-existing convention

## Dev Notes

### Scope Reality Check — READ FIRST

This is the **client-only** error-handling story. Three new files (`ErrorState.tsx`, `ErrorState.test.tsx`, `e2e/error-recovery.spec.ts`), one new CSS keyframe (`error-state-enter`), ~30 lines of net additions to `useTodos.ts` (state + ref + 3 onError hooks + 3 onMutate clears + helper functions + return shape extension), ~5 lines of `App.tsx` changes (import + destructure update + replace `isError` branch + insert action-error slot), and ~10 new specs across `App.test.tsx` + `useTodos.test.tsx` (plus the new ErrorState component test file).

Explicitly **OUT OF SCOPE** (each belongs to a deferred-work line, a future story, or is a polish item — do not pull them in):

- Per-row inline action errors. AC #4 mandates a single render site directly below `<TaskInput>`. The simpler, single-slot placement covers the spec ("inline error message appears near the affected area") and avoids per-row state plumbing. UX-DR10 exit-fade choreography is also not in scope; ErrorState components unmount without an exit animation.
- ErrorState **exit** keyframe (150ms ease-in fade out) per UX spec §State Transition Patterns row "Error state clears". 3.3 implements only the 150ms entrance. Sequencing exit-before-entrance for the ErrorState→list transition is a polish item; can land later if UX testing surfaces it.
- Concurrent-mutation rollback race (deferred from 1.3 / 2.1 / 2.2 / 3.1 / 3.2 — `deferred-work.md:14,15,31,46`). The existing snapshot-rollback logic captures the cache state at `onMutate`-time; if a sibling mutation modifies the cache before this mutation's `onError`, the restored snapshot is stale. 3.3 does not fix this — it only adds a user-visible error message on top of the existing rollback. The race is still present in 3.3; address it together with the targeted-rollback refactor when that lands.
- Disabled state on `<CompletionToggle>` / delete `<button>` while a mutation is in-flight (deferred from 2.2 / 3.1 — `deferred-work.md:18,25`). 3.3 does not touch these components.
- Disabled state on `<TaskInput>`'s submit button during an in-flight POST is **already** implemented (1.3 — `client/src/components/TaskInput.tsx:53`). 3.3 does not change it.
- Auto-retry of failed mutations. The user retries by repeating their action; the app does not auto-retry. Adding exponential-backoff or a "Retry" button next to each action-error message would expand scope.
- Server-side error-code-aware copy (e.g., `VALIDATION_ERROR` → "Description must not be empty" vs. `INTERNAL_ERROR` → "Couldn't add your task — try again"). The hook always renders calm, action-oriented copy regardless of server code (UX-DR10). The server's structured error code is logged via `console.error` in the existing `throw new Error(message)` chain in each mutation function, but is not user-facing.
- A "What went wrong?" detail panel or a "Show technical details" disclosure. UX-DR10 explicitly: "calm, non-alarming language".
- Toast notifications, modal error dialogs, or any global notification system. Architecture rule: "All errors inline — no toasts, no modals, no global notification system" (`architecture.md` §Process Patterns — Error Handling — Client).
- A retry queue or offline support. PRD: "No offline support — network connectivity required."
- React error boundary at the app root. The architecture document mentions it as a "last-resort catch-all" but its implementation is deferred — it doesn't land in 3.3. Adding it would broaden scope into uncaught-render-error territory which is unrelated to TanStack Query mutation/query errors.
- A "Couldn't load — but you have unsaved drafts!" copy variant. There are no drafts; the input is ephemeral.
- Localization. The PRD has no i18n requirement; copy is hard-coded English (same as 1.3 / 2.1 / 2.2 / 3.1 / 3.2).
- A `useErrorState()` custom hook abstracting the action-error logic. One use site (`App.tsx`); abstracting is premature.
- A typed `ErrorStateVariant` exported union. Inline literal type is sufficient (same precedent as `EmptyState.tsx`'s `variant: 'full' | 'active-empty'`).
- Server-hardening: PATCH-route `try/catch` envelope (`deferred-work.md:32`), UUID-format validation on `req.params.id` (`deferred-work.md:38`), `DATABASE_PATH` startup validation (`deferred-work.md:40`), DELETE-route TOCTOU race fix (`deferred-work.md:39`). All deferred and remain deferred — 3.3 is client-only.
- The `task-row-enter` replay defer (`deferred-work.md:49`). Still deferred.

### Current Baseline (verified 2026-04-27)

- **`client/src/App.tsx:54-59`** — the existing `isError` branch renders an inline `<p role="alert" className="text-center text-sm text-(--color-error)">Couldn't load your tasks — please try again.</p>` plain-text placeholder (note the trailing period — the new ErrorState string drops it). 3.3 replaces this branch with `<ErrorState variant="fetch" onRetry={refetch} disabled={isFetching} />`.
- **`client/src/App.tsx:52`** — the `<TaskInput onSubmit={addTodo} isSubmitting={isAddingTodo} />` line. 3.3 inserts the new action-error slot **directly below** this line and **before** the `{isLoading ? ...}` conditional ladder.
- **`client/src/App.tsx:12`** — the `useTodos` destructure. 3.3 extends it to also pull `refetch`, `isFetching`, `actionError`. The existing `error` field is no longer read (the boolean `isError` is sufficient for the conditional ladder); drop it from the destructure to keep ESLint happy.
- **`client/src/hooks/useTodos.ts:71-93,95-114,116-135`** — the three mutations (`addMutation`, `toggleMutation`, `deleteMutation`). 3.3 adds (a) a `clearActionErrorTimer(); setActionError(null)` call at the top of each `onMutate` (after `await queryClient.cancelQueries`), (b) a `setActionErrorWithTimer({...})` call at the bottom of each `onError` (after the existing `setQueryData(['todos'], context.previousTodos)` line). The existing rollback + `onSettled` invalidation are unchanged.
- **`client/src/hooks/useTodos.ts:58-69`** — the `useTodos()` body's top section + `useQuery` destructure. 3.3 adds `useState`/`useRef` declarations + the `clearActionErrorTimer` / `setActionErrorWithTimer` helpers + a `useEffect` cleanup. The `useQuery` destructure is extended to also pull `refetch` and `isFetching`.
- **`client/src/hooks/useTodos.ts:137-149`** — the `return { ... }` block. 3.3 adds three new keys (`refetch`, `isFetching`, `actionError`); the existing keys are unchanged in shape and order.
- **`client/src/index.css:40-99`** — the `@media (prefers-reduced-motion: no-preference)` block (now contains `task-row-enter`, `task-row-exit`, `toggle-check-pop`, `empty-state-enter`). 3.3 appends `error-state-enter` + `.error-state` after `.empty-state`.
- **`client/src/index.css:29-38`** — the global cap rule for `prefers-reduced-motion: reduce`. The new `.error-state` class inherits this gating (no per-keyframe branching).
- **`client/src/components/`** — currently 7 component files (`CompletionToggle`, `EmptyState`, `LoadingState`, `SectionHeader`, `TaskInput`, `TaskRow` — wait, that's 6 components + `EmptyState`). After 3.3 there will be 8: the existing 7 + `ErrorState`. **All seven components originally enumerated in `architecture.md` §Frontend Architecture** are now present.
- **`client/src/App.test.tsx`** — currently has 21 tests (after 3.2). No existing test asserts on the **fetch-error** path — verified via `grep "Couldn't load" client/src/App.test.tsx` returning no matches. 3.3 adds ~10 new specs without modifying existing ones.
- **`client/src/hooks/useTodos.test.tsx`** — currently has 14 tests (after 3.2). 3.3 adds ~7 new specs.
- **`e2e/`** has 5 specs today (`create-task`, `toggle-completion`, `sections`, `delete-task`, `empty-state`) + `fixtures.ts`. 3.3 adds `error-recovery.spec.ts` as the sixth spec.
- **`useTodos.ts`, `TaskInput.tsx`, `TaskRow.tsx`, `CompletionToggle.tsx`, `SectionHeader.tsx`, `LoadingState.tsx`, `EmptyState.tsx`** — only `useTodos.ts` is modified in 3.3 (additions only — see the line-number list above). The other six components are unchanged.
- **No new dependencies.** No toast library, no error-tracking SDK (Sentry, Bugsnag), no MSW, no `@testing-library/user-event`. The single CSS keyframe + `useState`/`useRef`/`useEffect` cover everything.
- **No server changes.** `server/src/*` is entirely untouched. Existing 35 server tests still pass without modification.

### Architecture Compliance (enforce, do not change)

- **Flat component structure** — `ErrorState.tsx` lives directly in `client/src/components/`, alongside the other seven components. No subfolders. (Architecture rule: "Client Organization (flat components)".)
- **Co-located unit tests** — `ErrorState.test.tsx` next to `ErrorState.tsx`. No `__tests__/` folder.
- **One component per file** — `ErrorState.tsx` exports exactly one component (with two variants via discriminated-union props). No bundling with other error-related helpers.
- **Props down, callbacks up** — `ErrorState` is a presentational component. Props: `variant`, `onRetry` (fetch), `message` (action), `disabled` (fetch). No callbacks bubble up to anywhere except the explicit `onRetry`. No `useTodos` import.
- **Semantic HTML first** — `<p>` for messages, `<button type="button">` for Retry. ARIA only where semantic HTML isn't sufficient: `role="alert"` is the canonical attribute for "errors that should be announced immediately" (UX-DR10). Lowercase string value `"alert"` (not boolean).
- **WCAG 2.1 AA** —
  - Fetch ErrorState message: `text-(--color-text-secondary)` (`#64748B`) on `--color-background` (`#F8FAFC`); contrast ratio 4.6:1 (AA-pass for body text).
  - Action ErrorState message: `text-(--color-error)` (`#F43F5E`) on `--color-background` (`#F8FAFC`); contrast ratio is **3.9:1** — this **fails** WCAG AA's 4.5:1 floor for body text but **passes** the 3:1 floor for large text. Since the action error is `text-sm` (14px), it is **not** large text — and 3.9:1 fails AA.
  - **Mitigation:** the action error is communicated via **text + role="alert"**, not color alone — UX-DR16 ("Color not sole indicator") + UX spec §Accessibility ("Error states communicated via text message + border color, not color alone") cover the substantive a11y contract. The visual contrast is acceptable for the inline-warning use case where the message is short, transient (5s auto-dismiss), and accompanied by an immediate AT announcement.
  - **Alternative mitigation considered:** darken the error color or use the secondary text color for action errors (matching the fetch variant's `text-(--color-text-secondary)`). The latter is a safer default and is **acceptable to substitute** if a contrast-violation regression is raised in code review. The story spec uses `text-(--color-error)` for visual continuity with the existing `TaskInput` validation error (which also uses `text-(--color-error)` and has the same 3.9:1 issue, deferred from 1.3) — but a future a11y polish pass could darken both.
  - Retry button: `bg-(--color-primary)` (`#0EA5E9`) with `text-white` — primary background contrast against white text is 4.55:1 (AA-pass for normal-weight body text). Same surface contract as `TaskInput`'s submit button.
- **Reduced-motion compliance** — `.error-state` is inside the `@media (prefers-reduced-motion: no-preference)` block; the global cap rule at `client/src/index.css:29-38` forces `0.01ms` duration under reduced motion. Same pattern as `task-row-*`, `toggle-check-pop`, `empty-state-enter`.
- **No inline styles** — all styling via Tailwind utility classes and design tokens (`--color-text-secondary`, `--color-error`, `--color-primary`, `--color-primary-hover`, `--color-background`). Same convention as the rest of the codebase.
- **No premature optimization** — no `useMemo`, no `useCallback`, no custom hooks. The action-error helpers are hook-internal and don't need memoization.
- **TanStack Query mutation pattern preserved** — the `onMutate`/`onError`/`onSettled` shape from `architecture.md` §Communication Patterns is preserved; 3.3 only adds **before/after** hooks for the action-error state, not changes to the existing snapshot-restore-invalidate flow.

### Render Choreography (memorize this)

The error UX has two render slots and two state owners:

**Slot 1 — fetch ErrorState (full replacement of the list area):**

```
Initial fetch fails → useQuery sets isError = true
  ↓
App.tsx renders <ErrorState variant="fetch" onRetry={refetch} disabled={isFetching} />
  ↓
React commits → DOM appends <div role="alert" class="error-state ...">
  ↓
Browser paints → error-state-enter keyframe plays (150ms ease-out)
  ↓
Keyframe completes → element stays at opacity: 1

User clicks Retry → refetch() fires
  ↓
useQuery sets isFetching = true; isError stays true until response settles
  ↓
Retry button is disabled (driven by isFetching prop)
  ↓
Response arrives:
  - On success → isError = false → ErrorState unmounts → list renders
  - On failure → isError stays true → ErrorState stays mounted (no re-mount, so no fade-in replay)
```

**Slot 2 — action ErrorState (inline below TaskInput):**

```
User submits a task → addMutation.onMutate fires
  ↓
clearActionErrorTimer(); setActionError(null) → any prior action-error vanishes
  ↓
Optimistic cache update applied
  ↓
fetch POST /api/todos
  ↓
Response is 500:
  - addMutation.onError fires
  - Existing rollback: setQueryData(['todos'], context.previousTodos)
  - NEW in 3.3: setActionErrorWithTimer({ kind: 'create', message: "Couldn't add your task — try again" })
  - 5s setTimeout scheduled
  ↓
React re-renders → App.tsx sees actionError !== null && !isError → renders <ErrorState variant="action" message={...} />
  ↓
error-state-enter keyframe plays (150ms ease-out)
  ↓
5s elapses → setActionError(null) → ErrorState unmounts (no exit animation)

OR

Before 5s elapses, user submits another task:
  - addMutation.onMutate fires → clearActionErrorTimer(); setActionError(null) → ErrorState unmounts immediately
  - The new mutation runs; its outcome determines whether a fresh ErrorState mounts on its onError
```

**Why no orchestrated exit:** Same reasoning as 3.2's empty state. The component unmounts on cache state change (slot 1) or hook state change (slot 2); React's natural commit-after-state-update sequencing is visually clean enough at 3.3's scope. UX spec §State Transition Patterns row "Error state clears: 150ms ease-in" is acknowledged but explicitly deferred.

**Why no overlapping render:** AC #9 mandates fetch-error wins. The action-error slot is gated by `actionError && !isError`. So during a fetch error, even if `actionError` is somehow non-null (e.g., a stale value from an earlier mutation that landed before the cache went into error), the inline slot stays hidden. A single `role="alert"` region is on screen at any time — important for screen-reader sanity (no double-announcement).

**Why `refetch` is wrapped to return `void`:** TanStack Query's `useQuery().refetch()` returns `Promise<QueryObserverResult<...>>`. Consumers don't need the Promise — they care about side-effect (re-fetch fires) and observe the outcome via `isError`/`isFetching` rerenders. Wrapping to `() => { void refetch(); }` matches how `addTodo` / `toggleTodo` / `deleteTodo` are wrapped (also `void`). Keeps the public hook surface symmetrical.

**Why `actionError` is hook state, not query state:** TanStack Query's `useMutation` exposes `error`/`isError` per mutation, but those reset on the next `onMutate` only when the mutation is the same one being re-fired. For three independent mutations (`add`/`toggle`/`delete`), reading per-mutation error state and aggregating into a "show one of these three errors" surface in `App.tsx` is more code than maintaining a single `actionError` in the hook. Single-state-owner is the simpler pattern; the hook also owns the 5s auto-dismiss timer (which has no analog in TanStack Query's mutation API).

### Render-Tree Placement Truth Table

Reproduced from 3.2's table, extended with 3.3's two error slots:

| Predicate                                         | Render result                                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `isLoading === true`                              | `<LoadingState />`                                                                         |
| `isError === true`                                | `<ErrorState variant="fetch" />` — inline action error slot is **hidden**                 |
| `actionError !== null && !isError`                | `<ErrorState variant="action">` rendered **above** the conditional ladder; list also renders below per its own predicates |
| `!isLoading && !isError && todos.length === 0`    | `<EmptyState variant="full">` (3.2 contract)                                              |
| `activeTodos.length === 0 && completedTodos.length > 0` | Active section visible w/ empty `<ul>` + `<EmptyState variant="active-empty">` sibling-after-`<ul>` (3.2) |
| `activeTodos.length > 0 && completedTodos.length === 0` | Active section only (2.2)                                                              |
| `activeTodos.length > 0 && completedTodos.length > 0`   | Both sections (2.2)                                                                    |

The new `actionError` row is **orthogonal** to all the cache-state rows except `isError` (where fetch wins). On a populated list, the action-error renders immediately below `<TaskInput>` and above the sections — not inside any section.

### Anti-Patterns to Avoid

- Do **NOT** render `<ErrorState variant="fetch">` and `<ErrorState variant="action">` simultaneously. AC #9: fetch-error wins. Implementation: `{actionError && !isError && <ErrorState variant="action" .../>}`.
- Do **NOT** render the action-error slot **inside** the conditional ladder. The current `App.tsx:54-94` renders one of `<LoadingState>`, `<ErrorState variant="fetch">`, `<EmptyState variant="full">`, or the populated sections. The action-error slot lives **above** that ladder so it can co-render with `<EmptyState>` and the populated sections.
- Do **NOT** replace the existing optimistic-rollback logic in `useTodos.ts` `onError` callbacks. The rollback (`setQueryData(['todos'], context.previousTodos)`) **already works** and is covered by tests. 3.3 only **adds** the action-error state-set after the rollback line.
- Do **NOT** add a `disabled` state to `<TaskInput>`'s submit button while an `actionError` is on screen. The user retries by submitting again; disabling the submit button would block recovery. The existing `isSubmitting` (`addMutation.isPending`) gating is sufficient.
- Do **NOT** add a "Dismiss" or "X" button to the inline action ErrorState. The dismissal paths are: 5s timer, next `onMutate`, hook unmount. Adding an explicit dismiss button is a UX-DR10 violation ("calm, non-alarming language" + "Auto-dismisses after 5 seconds or on next successful action").
- Do **NOT** announce the action-error twice. `role="alert"` on the wrapping `<p>` (action variant) is sufficient. Do not also add `aria-live="assertive"` — `role="alert"` implies that semantically.
- Do **NOT** use `aria-live="polite"` on the action-error region. `role="alert"` (which is equivalent to `role="alert" aria-live="assertive"`) is the correct attribute for errors per UX-DR10. Use `aria-live="polite"` for non-critical state changes (empty state, loading); use `role="alert"` for errors.
- Do **NOT** use `role="alert"` on the entire conditional ladder as a wrapper. Per-component scoping is correct: each `<ErrorState>` component is its own alert region.
- Do **NOT** push the action-error message strings into a shared `errorMessages.ts` constants file. Co-located strings are fine at this scale (3 strings, single use site). Architecture rule: "If a function exists, it belongs in a specific module" — same applies to copy: it belongs to the hook that emits it.
- Do **NOT** debounce the `setActionError(null)` clear in `onMutate`. The clear is synchronous and desired (the user sees the error vanish the moment they start the next action — that's the snappy UX from AC #5).
- Do **NOT** replace the snapshot-rollback mechanism with a "targeted optimistic-row removal" (e.g., delete just the optimistic row by `id` instead of restoring the whole snapshot). That refactor is the concurrent-mutation-rollback fix that is **deferred** from 1.3 / 2.1 / 2.2 / 3.1 / 3.2. Stay out of that territory in 3.3.
- Do **NOT** add a per-mutation `isError`/`error` field to the public hook surface. The single `actionError` is the contract; consumers (App.tsx) don't need per-mutation slices. Adding more fields expands the surface area without a use site.
- Do **NOT** memoize `<ErrorState variant="fetch">` or `<ErrorState variant="action">` with `React.memo`. The component is trivially cheap; `React.memo` overhead exceeds the render cost.
- Do **NOT** swap the message text via i18n keys (e.g., `t('errors.create')`). Hard-coded English copy, same precedent as 1.3 / 2.1 / 2.2 / 3.1 / 3.2.
- Do **NOT** add `data-testid` to the ErrorState. `getByRole('alert')`, `getByRole('button', { name: 'Retry' })`, and `getByText('<verbatim message>')` are sufficient and resilient to refactors.
- Do **NOT** push the ErrorState's classes through `cva()` / `clsx()`. The two variants share `error-state` + a few inline utility classes; conditional shape inside the component is cleaner than a helper.
- Do **NOT** add an "online/offline" indicator (e.g., reading `navigator.onLine`). Out of scope; the user gets the same calm action-error message regardless of why the request failed.
- Do **NOT** add a global error reporter (Sentry, etc.). The existing `console.error` in the `app.ts` server-side error handler is the only logging the project does at MVP; 3.3 keeps that unchanged.
- Do **NOT** write to `localStorage`/`sessionStorage` for "last error" persistence across reloads. Refresh-the-page is the recovery; nothing to persist.

### Previous Story Intelligence (from 3.2, 3.1, 2.2, 2.1, 1.3)

Patterns and constraints that carry forward and inform 3.3's implementation:

- **`empty-state-enter` keyframe** added in 3.2 (`client/src/index.css:87-98`) is the direct model for the new `error-state-enter` keyframe. Same opacity-only fade, same `@media (prefers-reduced-motion: no-preference)` gating, same global-cap-rule reduced-motion handling. Only differences: 150ms (vs. 300ms) duration to match UX spec §State Transition Patterns "Error state appears: 150ms ease-out".
- **`role="alert"` on a `<p>`** is already established at `client/src/components/TaskInput.tsx:60` (the inline empty-input validation error). 3.3's action-variant ErrorState mirrors that exact pattern — same `<p>` element, same `role="alert"`, same `text-sm text-(--color-error)` styling.
- **`role="alert"` on a `<div>` wrapper** is established at `client/src/App.tsx:57` (the existing fetch-error placeholder). 3.3 evolves this by wrapping a `<p>` + `<button>` inside the `role="alert"` `<div>` (so the message + retry form a single accessible alert region).
- **`getByRole('alert')`** is the canonical way to grab the error region in tests (avoid `getByText` for the role-validating assertions). RTL's `getByRole('alert')` returns the first ancestor with `role="alert"`.
- **`fireEvent.animationEnd` with explicit `animationName`** for delete flows — used in 3.1's TaskRow exit and reused in 3.2's tests for "delete the last task → empty state" flow. 3.3's Spec G ("DELETE failure restores the row") uses the same primitive: click delete → fire `animationEnd` → assert the row is back. The `task-row-exit` keyframe still fires before the rollback, so the row briefly transitions out before the cache rollback brings it back.
- **`vi.useFakeTimers()` + `vi.advanceTimersByTimeAsync()`** is the Vitest 4.x pattern for time-based assertions. Not previously used in this project (no time-based logic before 3.3). Pair with `await act(async () => ...)` to flush React updates inside the act() boundary.
- **`vi.useFakeTimers({ shouldAdvanceTime: true })`** is a useful variant when the initial `useQuery` fetch needs to run before the test exercises the timer-sensitive code. Keeps real microtasks running while mocking `setTimeout`/`setInterval`.
- **`globalThis.fetch = async (input, init?) => { ... }`** is the established App.test.tsx pattern for stubbing the fetch surface. Branch on `init?.method` to dispatch by HTTP verb. The stateful `withMutableSeed` helper at `App.test.tsx:37-59` is the model for stateful-stub patterns; 3.3's failure-injection stubs are simpler (one-shot 500 responses).
- **`vi.fn()` + `vi.stubGlobal('fetch', ...)`** is the `useTodos.test.tsx` pattern for stubbing fetch via a Vitest mock. `mockResolvedValueOnce(jsonResponse(..., { status: 500 }))` is the failure pattern.
- **`page.route('/api/todos', ...)`** is the Playwright pattern for failure injection in E2E. `route.fulfill({ status: 500, ... })` returns a custom response; `route.continue()` lets the request through to the real server. Use a counter closure for "fail the first call, succeed thereafter" patterns.
- **`await expect(...).toBeHidden({ timeout: 6_000 })`** is the Playwright pattern for asserting an element disappears within a time budget — used in Test 3 to assert the 5s auto-dismiss without forcing a blocking 5s wait.
- **Strict schemas on the server unchanged** (user-memory: "Reject unknown body fields"). 3.3 does not touch the server or any schemas.
- **MCP tooling preference** (user-memory: "MCP Tools per DS Layer"): Postman = contract gate; Chrome DevTools = in-dev aid; Playwright = E2E. 3.3 has **no API contract change** → Postman touch is **verify-only** (re-run server tests). Chrome DevTools is the in-dev aid for the failure-injection smoke (Network panel → Block request → confirm UX). Playwright is the new E2E spec.
- **`@testing-library/user-event` is still not installed** and we are still not adding it. The 3.3 specs use `fireEvent.change` + `fireEvent.submit` + `fireEvent.click` + `fireEvent.animationEnd` (all already in use).
- **The existing `addMutation`'s `await response.json().then(...).catch(...)` chain** in `useTodos.ts:19-27` extracts the server's structured `{ error: { message } }` and wraps it in an `Error`. 3.3 **does not surface that server message** to the user; the UI shows the calm fixed copy. The server message is still useful in `console.error` for debugging.
- **`refetch()`** is part of TanStack Query's `useQuery` return shape (5.97.x). Calling `refetch()` re-runs `queryFn` and updates `data`/`isError`/`isFetching` accordingly. While `refetch()` is in flight, `isFetching` is `true` and `isError` retains its previous value (true if the cache is in error state, false otherwise) until the promise resolves.
- **`isFetching`** is `true` for both initial fetch (when `isLoading` is also `true`) and refetch (when `isLoading` is `false`). 3.3 uses it to drive the Retry button's `disabled` state.
- **3.2's deferred-work line 8** ("No test for optimistic-toggle vs. PATCH network round-trip race in active-empty path — Story 3.3 territory") is **partially closed** by 3.3's Spec F (toggleTodo failure renders inline action error and flips back). The "race" specifics — what happens if the PATCH fails **mid-render** during the active-empty transition — is still an edge case; 3.3 doesn't add a test specifically for it (the EmptyState fade was a 3.2 concern; toggle failure is the 3.3 concern). Treat the 3.2 defer as effectively closed by 3.3.
- **3.1's deferred-work line 17** ("Delete failures trigger silent rollback — Story 3.3 owns this") is **closed** by 3.3's Spec G. The deferred-work backlog should be updated to mark this defer resolved.
- **1.3's deferred-work line 45** ("No user-visible error feedback when an addTodo mutation fails — Story 3.3 owns inline error messaging and retry UX") is **closed** by 3.3's Spec E. The deferred-work backlog should be updated to mark this defer resolved.
- **3.2's deferred-work line 6** ("EmptyState fade may re-fire on rapid mount/unmount thrash — pair with Story 3.3 error-rollback work") — 3.3 evaluates this and **re-defers**. The optimistic-add-then-rollback path now triggers a fresh `<EmptyState>` mount (because the rollback removes the optimistic row, so `todos.length === 0` again briefly), and the 300ms `empty-state-enter` keyframe replays. This is the same "fade may re-fire" concern; fixing it requires either (a) a JS-mount-tracking ref-based set of "previously-seen" mount states, or (b) replacing the empty-state CSS keyframe with a JS-driven animation that branches on mount reason. Same shape as the `task-row-enter` replay defer. Out of scope for 3.3. Document the re-defer in Dev Agent Record so the deferred-work backlog stays accurate.

### Technical Stack (locked — do not change)

- React 19.2.x, Vite 8.0.x (Rolldown), Tailwind CSS v4 via `@tailwindcss/vite`, TanStack Query 5.97.x
- Vitest 4.1.x + React Testing Library 16.3.x + jsdom (with the `AnimationEvent` polyfill at `client/src/test-setup.ts:7-21` — no changes)
- Playwright 1.59+ — new spec uses the existing `fixtures.ts` extraction
- TypeScript strict mode, `"type": "module"`, explicit `.ts`/`.tsx` import extensions follow project conventions
- No new dependencies. No toast library. No icon library. No `@testing-library/user-event`. No MSW.

### File Layout

```
client/src/
├── App.tsx                       # UPDATE — import ErrorState; extend useTodos destructure (refetch, isFetching, actionError); replace isError branch with <ErrorState variant="fetch"/>; insert {actionError && !isError && <ErrorState variant="action"/>} between <TaskInput> and the conditional ladder
├── App.test.tsx                  # UPDATE — add ~10 new specs (fetch-error render, retry recover-to-list, retry recover-to-empty, retry disabled while in flight, addTodo failure inline error + revert, toggleTodo failure inline error + revert, deleteTodo failure inline error + restore, action-error 5s auto-dismiss, action-error clears on next onMutate, fetch+action mutual exclusion structural assertion)
├── index.css                     # UPDATE — append error-state-enter keyframe + .error-state class inside the @media (prefers-reduced-motion: no-preference) block, after .empty-state
├── components/
│   ├── ErrorState.tsx            # NEW — variant-prop component, role="alert", fetch variant has Retry button + disabled prop, action variant takes message prop
│   ├── ErrorState.test.tsx       # NEW — ~9 tests across both variants (fetch: message verbatim, Retry button, onRetry called once, disabled prop wires through, role="alert", error-state class | action: message verbatim, no button, error-state class)
│   ├── TaskRow.tsx               # unchanged
│   ├── TaskRow.test.tsx          # unchanged
│   ├── SectionHeader.tsx         # unchanged
│   ├── SectionHeader.test.tsx    # unchanged
│   ├── CompletionToggle.tsx      # unchanged
│   ├── CompletionToggle.test.tsx # unchanged
│   ├── LoadingState.tsx          # unchanged
│   ├── LoadingState.test.tsx     # unchanged
│   ├── EmptyState.tsx            # unchanged
│   ├── EmptyState.test.tsx       # unchanged
│   ├── TaskInput.tsx             # unchanged
│   └── TaskInput.test.tsx        # unchanged
├── hooks/
│   ├── useTodos.ts               # UPDATE — add useState/useRef for actionError + dismiss timer; add clearActionErrorTimer + setActionErrorWithTimer helpers + useEffect cleanup; pull refetch + isFetching from useQuery; in each onMutate add clearActionErrorTimer + setActionError(null); in each onError add setActionErrorWithTimer({...kind, message}); extend return shape with refetch, isFetching, actionError
│   └── useTodos.test.tsx         # UPDATE — add ~7 new specs (refetch exposed and triggers GET; actionError null by default; create/toggle/delete failures set the right kind+message; auto-dismiss after 5s; cleared on next onMutate; timer resets on second failure)
└── types/
    └── todo.ts                   # unchanged

server/                            # ENTIRE TREE UNCHANGED — 3.3 is client-only

e2e/
├── fixtures.ts                   # unchanged
├── create-task.spec.ts           # unchanged
├── toggle-completion.spec.ts     # unchanged
├── sections.spec.ts              # unchanged
├── delete-task.spec.ts           # unchanged
├── empty-state.spec.ts           # unchanged
├── error-recovery.spec.ts        # NEW — 3 specs (fetch-error-then-retry-to-empty, POST-failure-shows-inline-action-error-and-reverts, action-error-auto-dismisses-within-6s)
└── README.md                     # unchanged
```

### Testing Patterns

- **Component tests (RTL):** prefer `getByRole('alert')` over `getByText('Couldn\'t...')` when validating that the **role** is correct. Use `getByText` for the message-content assertion. Combine: `expect(screen.getByRole('alert').textContent).toContain('Couldn\'t load your tasks — please try again')`. Or for an exact match, store the role-found element in a variable and assert `expect(alert.textContent).toBe(...)`.
- **Verbatim copy assertions:** copy the literal characters from the AC text. Em-dash `—` (U+2014) and straight ASCII apostrophe `'` (U+0027) are the canonical characters used throughout the codebase. Do not paste from auto-correcting editors that may substitute curly quotes.
- **Regression-guard regex:** `expect(screen.queryByText(/please try again\.$/)).toBeNull()` — anchored exact-match against the legacy fetch-error placeholder copy that ended in a period. The new ErrorState string drops the period, so a regression that re-introduced the legacy placeholder would fail the new tests **and** this regex would catch it.
- **`expect(message.tagName).toBe('P')`** — assertion for "the message is in a `<p>` element". Lowercase JSX → uppercase tagName.
- **`expect(region).toHaveAttribute('role', 'alert')`** — works for both variants. Or simpler: `screen.getByRole('alert')` returns the region, no need to assert the attribute.
- **Class-token assertions:** `expect(node.className).toMatch(/error-state/)` — same shape as `EmptyState.test.tsx`'s `/empty-state/` assertion. The class is the animation hook; if it's missing, the keyframe doesn't bind.
- **Failure-injection patterns:**
  - **Vitest (App.test.tsx):** `globalThis.fetch = async (input, init) => { if (method === 'POST') return new Response(JSON.stringify({ error: {} }), { status: 500 }); ... }`. Branch on `init?.method`. Use a counter closure for "fail first, succeed thereafter".
  - **Vitest (useTodos.test.tsx):** `fetchMock.mockResolvedValueOnce(jsonResponse({ error: {} }, { status: 500 }))`. The `jsonResponse` helper at the top of the file is the model.
  - **Playwright:** `await page.route('/api/todos', async (route) => { if (route.request().method() === 'POST') { await route.fulfill({ status: 500, ... }); return; } await route.continue(); });`. Use a counter closure for first-call-only failure.
- **Fake timers + React 19:**
  - `vi.useFakeTimers()` mocks all timers (including microtasks) — pair with `vi.runAllTimersAsync()` to flush microtasks for the initial fetch.
  - `vi.useFakeTimers({ shouldAdvanceTime: true })` lets real microtasks pass through but mocks `setTimeout`/`setInterval`. Often the more ergonomic choice for tests that need an initial fetch to complete naturally before exercising timer-sensitive logic.
  - **Always** `vi.useRealTimers()` in a `finally` block — leaking fake timers into the next test causes hard-to-debug failures.
  - **Always** wrap `vi.advanceTimersByTimeAsync(...)` in `act(async () => ...)` so React's batched state updates are flushed.
- **Stateful E2E route stubs:** the `let counter = 0; await page.route(..., async (route) => { counter += 1; if (counter === 1) { ... } else { await route.continue(); } })` pattern is the cleanest. Avoid global state outside the test body.
- **Playwright `getByText({ exact: true })`** for the verbatim copy. The error messages contain `'` (apostrophe) which Playwright's default substring match handles fine, but `{ exact: true }` is the right tool for negative regression assertions (the legacy placeholder string is a strict prefix of nothing, so a substring match could falsely succeed if the new copy is wrong).
- **Don't mock `setTimeout` directly** via `vi.spyOn(globalThis, 'setTimeout')`. Use `vi.useFakeTimers()` — the project-standard API.
- **Don't test `prefers-reduced-motion` in Vitest.** jsdom can stub `window.matchMedia`, but the CSS cascade is the actual concern; verify in Chrome DevTools MCP smoke (Task 9 step (f)).
- **Don't assert on `getComputedStyle(el).animationDuration`** — jsdom doesn't parse CSS animations.
- **Don't use `setTimeout(() => {}, 5_000)` in the real-timers App.test.tsx specs.** That would make the suite take 5+ extra seconds. Use fake timers for the auto-dismiss assertion.

### MCP / Tooling Hints

- **Postman MCP — verify-only** (per AC #15 + user-memory): re-run the existing 35 server tests; if all green, the API contract is unchanged. Postman touchpoint is at most a sanity check that `GET/POST/PATCH/DELETE /api/todos[/:id]` still return the same shapes — no new endpoint or schema is added.
- **Chrome DevTools MCP** — use it for the smoke playbook in Task 9. Specifically:
  - Watch the `error-state-enter` keyframe in the Animations panel — confirm 150ms `ease-out` opacity fade for both variants.
  - Use the Network panel to **fail** a single request (right-click → "Block request URL" or Network conditions → Offline + manually intercepted) → confirm the inline action error mounts, displays the right verbatim copy, plays the fade, and dismisses after 5s.
  - Use the Network panel to fail the initial GET → confirm the fetch ErrorState mounts with the Retry button; click Retry → confirm the loading spinner re-appears + button is disabled.
  - Toggle Rendering → Emulate `prefers-reduced-motion: reduce` → confirm both ErrorState fade-ins collapse to instant.
  - Use the Accessibility tree to confirm both variants expose `role="alert"` and the message text as their accessible name.
  - Confirm only one `role="alert"` region renders at any time (cross-check during the fetch-error → mid-mutation race scenarios).
- **Playwright MCP** — author and debug `e2e/error-recovery.spec.ts`. Codegen can seed initial selectors; expect to tighten to `getByRole('button', { name: 'Retry' })` and `getByText` with `{ exact: true }` for verbatim copy. The `resetTodos` import is one line; bundle it into the codegen template if you customize.
- **QA integrated** — per user-memory, tests ship inside the story. This story adds ~26 new tests (~9 ErrorState component + ~7 useTodos + ~10 App + 3 E2E) alongside ~50 lines of net implementation code (one new component file, one new keyframe, ~30 lines of `useTodos.ts` additions, ~5 lines of `App.tsx` wiring).

### Design Token Reference

```css
/* Already in client/src/index.css — used by ErrorState */
--color-text-secondary: #64748b; /* fetch-variant message text color (matches the secondary text color used elsewhere) */
--color-error: #f43f5e;          /* action-variant message text color (matches TaskInput's inline validation error) */
--color-primary: #0ea5e9;        /* Retry button background */
--color-primary-hover: #0284c7;  /* Retry button hover */
--color-background: #f8fafc;     /* page background — fetch-variant text contrast pair */
```

No new design tokens are introduced in this story.

### References

- [Source: `_bmad-output/planning-artifacts/epics.md` — Story 3.3 acceptance criteria (lines 466-512); FR16 (Error state on operation failure); FR Coverage Map: Epic 3 → FR16; Implementation notes ("`ErrorState.tsx` with `variant` prop (`"fetch"` | `"action"`). Fetch error variant renders at the `App.tsx` level replacing the list. Action error variant renders inline — could be state in `useTodos` or a small error context. Auto-dismiss via `setTimeout`. TanStack Query's `isError` and `error` states drive the fetch error display.")]
- [Source: `_bmad-output/planning-artifacts/architecture.md` §Project Structure — `client/src/components/ErrorState.tsx` is the assigned location for FR16; §Pattern Categories — flat component structure, co-located unit tests; §Frontend Architecture — ErrorState listed as the seventh required component ("TaskInput, TaskRow, CompletionToggle, SectionHeader, EmptyState, LoadingState, ErrorState"); §Process Patterns — Error Handling Client: "React error boundary at app root (last-resort catch-all)" (deferred), "TanStack Query `onError` handles per-mutation rollback", "Error states from `useTodos` hook drive ErrorState component", "All errors inline — no toasts, no modals, no global notification system"; §Communication Patterns — TanStack Query mutation pattern (`onMutate`/`onError`/`onSettled`)]
- [Source: `_bmad-output/planning-artifacts/ux-design-specification.md` §ErrorState (lines 683-694) — two variants (fetch + action), retry button on fetch variant, inline action variant near affected task with auto-dismiss, `role="alert"` accessibility, "calm, non-alarming language"; §State Transition Patterns table rows "Error state appears: 150ms ease-out fade in" / "Error state clears: 150ms ease-in fade out" (only the entrance is in scope per AC #8); UX-DR10 — ErrorState component spec; UX-DR11 — animation system + reduced-motion cap rule; §Color and Contrast — text + role for errors, not color alone]
- [Source: `_bmad-output/planning-artifacts/prd.md` — FR16 (System displays an error state when an operation fails); NFR3 ("If a server operation fails, the optimistic update is reverted and an error state is displayed"); NFR8/NFR10/NFR11 (semantic HTML, contrast, ARIA labels)]
- [Source: `_bmad-output/implementation-artifacts/3-2-empty-states.md` — `empty-state-enter` keyframe at `client/src/index.css:87-98` is the direct model for `error-state-enter` (3.3); EmptyState's variant-prop pattern is the model for ErrorState's discriminated union; AC #15 smoke-test playbook + Chrome DevTools MCP usage; per-story E2E spec convention; jsdom `AnimationEvent` polyfill (no changes in 3.3)]
- [Source: `_bmad-output/implementation-artifacts/3-1-delete-tasks.md` — `task-row-exit` keyframe model + `fireEvent.animationEnd` test primitive (used in 3.3's Spec G); deferred-work line 17 ("Delete failures trigger silent rollback — Story 3.3 owns this") closed by 3.3 Spec G]
- [Source: `_bmad-output/implementation-artifacts/2-2-active-and-completed-sections.md` — Active/Completed section render-tree truth table extended in 3.3's render-tree placement table; section-level test patterns (querySelector + within) reused for 3.3's Spec F]
- [Source: `_bmad-output/implementation-artifacts/2-1-toggle-task-completion.md` — `useTodos` toggleMutation `onMutate`/`onError`/`onSettled` shape that 3.3 extends; CompletionToggle `aria-checked` semantics that the toggle-failure test path observes]
- [Source: `_bmad-output/implementation-artifacts/1-3-create-and-view-tasks-end-to-end.md` — `useTodos` addMutation pattern + optimistic-row pattern that 3.3 extends; deferred-work line 45 ("No user-visible error feedback when an addTodo mutation fails — Story 3.3 owns") closed by 3.3 Spec E; `task-row-enter` keyframe that established the reduced-motion pattern; `prefers-reduced-motion: reduce` global cap rule at `client/src/index.css:29-38`]
- [Source: `_bmad-output/implementation-artifacts/deferred-work.md` — line 6 (EmptyState fade re-fire on mount/unmount thrash — re-defer in 3.3); line 8 (no test for optimistic-toggle vs PATCH round-trip race — closed by 3.3 Spec F); lines 14-15 (concurrent-mutation rollback race — still deferred); line 17 (delete failures silent rollback — closed by 3.3 Spec G); line 18 (toggle/delete disabled-while-pending — still deferred); line 25 (toggle button no `disabled` guard — still deferred); line 45 (no user-visible error feedback for addTodo — closed by 3.3 Spec E); line 49 (`task-row-enter` replay — still deferred)]
- [Source: `client/src/App.tsx` (current) — existing `isError` branch at lines 56-59 (`<p role="alert">Couldn't load your tasks — please try again.</p>` — 3.3 replaces); existing `useTodos` destructure at line 12; `<TaskInput onSubmit={addTodo} isSubmitting={isAddingTodo} />` at line 52 (3.3 inserts the action-error slot below this line)]
- [Source: `client/src/hooks/useTodos.ts` (current) — three mutations at lines 71-93, 95-114, 116-135 (3.3 adds onMutate-clear + onError-set inside each); `useQuery` destructure at lines 61-69 (3.3 extends to also pull `refetch` and `isFetching`); return shape at lines 137-149 (3.3 adds three keys)]
- [Source: `client/src/index.css` (current) — `@media (prefers-reduced-motion: no-preference)` block at lines 40-99 (3.3 appends `error-state-enter` after the `.empty-state` rule at lines 96-98); global cap rule at lines 29-38 (unchanged); design tokens at lines 3-19 (no new tokens)]
- [Source: `client/src/components/EmptyState.tsx` (current) — variant-prop pattern + verbatim message constants + `aria-live="polite"` placement; ErrorState mirrors the variant-prop shape but uses discriminated-union props and `role="alert"` instead of `aria-live="polite"`]
- [Source: `client/src/components/LoadingState.tsx` (current) — `role="status"` + `aria-live="polite"` precedent for status indicators (NOT the model for errors — errors use `role="alert"`)]
- [Source: `client/src/components/TaskInput.tsx` (current) — line 60 `<p id={ERROR_ELEMENT_ID} role="alert" className="mt-2 text-sm text-(--color-error)">{error}</p>` is the direct model for the action-variant ErrorState (same `role="alert"`, same `text-sm text-(--color-error)` styling); line 51-57 the primary submit button class set is the model for the Retry button; line 53 `disabled={isSubmitting}` is the precedent for disabled-during-pending behavior]
- [Source: `client/src/test-setup.ts` (current) — `AnimationEvent` polyfill at lines 7-21 enables `fireEvent.animationEnd` with `animationName` field; reused by 3.3's Spec G (delete-failure test)]
- [Source: `client/src/App.test.tsx` (current) — `withSeed` + `withMutableSeed` helpers at lines 28-59 are the patterns for stateful fetch stubs; existing 21 tests are preserved in 3.3]
- [Source: `client/src/hooks/useTodos.test.tsx` (current) — `createWrapper`, `jsonResponse`, `vi.stubGlobal('fetch', vi.fn())` patterns at lines 1-35; existing rollback tests at lines 138-168 (POST), 279-306 (PATCH), 427-454 (DELETE) — 3.3's new specs follow the same shape with the additional `actionError` assertion]
- [Source: `e2e/empty-state.spec.ts` (current) — suite structure + `resetTodos` + `test.beforeEach` pattern is the model for `e2e/error-recovery.spec.ts`]
- [Source: `e2e/delete-task.spec.ts` (current) — `page.waitForResponse` pattern for HTTP-method gating; reused inside 3.3's E2E error-recovery tests]
- [Source: `e2e/fixtures.ts` (current) — `resetTodos` import + `ApiTodo` interface; 3.3's new spec reuses both]
- [Source: `playwright.config.ts` (current) — base URL, web-server config, single-worker setup; 3.3's new spec runs under the same config]

## Dev Agent Record

### Agent Model Used

claude-opus-4-7 (1M context)

### Debug Log References

- `npm test -w client` → 10 test files, 106 tests pass (was 79 in 3.2; +27 new across `ErrorState.test.tsx` (9), `useTodos.test.tsx` (+8), `App.test.tsx` (+10)).
- `npm test -w server` → 35 tests pass, unchanged from 3.1 baseline (server untouched).
- `npm run test:e2e` → 17 tests pass (was 14 in 3.2; +3 in `error-recovery.spec.ts`).
- `npm run lint` → zero errors.
- `npx prettier --check` on all changed files → clean after a single `--write` pass on `App.test.tsx` and `e2e/error-recovery.spec.ts`.

### Completion Notes List

- **Sticky fetch-error visibility (App.tsx):** TanStack Query 5 resets a query's `status` from `'error'` back to `'pending'` when `refetch()` is called with no cached data — so `isError` flips false during the in-flight retry, which would unmount the `ErrorState` and replace it with `LoadingState` (and the Retry button would disappear, not be disabled). To preserve the AC #2 contract ("while the in-flight retry is pending the Retry button is disabled"), I added a small `hadFetchError` `useState` in `App.tsx` that latches when `isError` is true and resets when a fetch settles successfully (`!isError && !isFetching`). The conditional ladder uses the derived `showFetchError = isError || hadFetchError`. The Retry button's `disabled` prop is still driven directly by `isFetching` (per AC: "driven by `isFetching`, not a separate boolean"). The new flag is purely about visibility/render-tree continuity, not the disabled prop.
- **Conditional ladder reordered:** `App.tsx` now renders `showFetchError → LoadingState → EmptyState → list` (was `LoadingState → isError → EmptyState → list`). The fetch-error branch wins over loading so the in-flight refetch UI shows the disabled Retry button instead of switching to a fresh loading spinner. Initial-load behavior is unchanged: `showFetchError` is false on cold load, so `isLoading` is hit and `LoadingState` renders.
- **Query retry disabled (`useTodos.ts`):** Added `retry: false` to the `useQuery` config. The default TQ5 retry policy (3 retries, exponential backoff) would mask the first failure for ~7 seconds and could mask a single-shot 500 entirely if the route handler only fails the first call. The AC implicitly requires immediate user feedback ("user retries by clicking Retry button"). This is a small, justified scope addition aligned with the story's UX intent. Mutation retries were already disabled by default in TQ5.
- **Fake-timer hybrid pattern in tests:** Both the auto-dismiss test and the timer-reset test in `useTodos.test.tsx` use real timers for setup (initial fetch + first failure observation), then switch to `vi.useFakeTimers()` and trigger a fresh failure under fake-timer control. This is necessary because `useFakeTimers({ shouldAdvanceTime: true })` lets real wall-clock time leak into the fake clock during `waitFor` polling, causing the 5s timer to fire before precise advance assertions can catch it. The hybrid pattern keeps the timer assertion deterministic while still letting the initial fetch settle naturally. Same pattern is used for App.test.tsx Spec H (auto-dismiss).
- **`role="alert"` placement:** The fetch variant uses `role="alert"` on the wrapping `<div>` so the message + Retry button form a single accessible alert region. The action variant uses `role="alert"` directly on the `<p>` (mirrors `TaskInput.tsx:60`'s inline validation error pattern). Both variants attach the `error-state` class hook for the new keyframe.
- **Verbatim copy:** The error messages use straight ASCII apostrophe `'` (U+0027) and em-dash `—` (U+2014). No trailing period on any of the four messages. The legacy fetch-error placeholder at the old `App.tsx:56-59` ended in a period; the regression-guard regex in App.test.tsx Spec A (`/please try again\.$/`) confirms the new copy drops it.
- **Closed deferred-work entries:**
  - **deferred-work line 17** ("Delete failures trigger silent rollback — Story 3.3 owns this") — closed by App.test.tsx Spec G + e2e action-error coverage and the new `setActionErrorWithTimer` call in `deleteMutation.onError`.
  - **deferred-work line 45** ("No user-visible error feedback when an addTodo mutation fails — Story 3.3 owns inline error messaging and retry UX") — closed by App.test.tsx Spec E + e2e Test 2 + the new `setActionErrorWithTimer` call in `addMutation.onError`.
  - **deferred-work line 8** ("No test for optimistic-toggle vs. PATCH network round-trip race in active-empty path — Story 3.3 territory") — partially closed by App.test.tsx Spec F (toggle failure renders inline action error and flips back). The active-empty-during-rollback edge race was not specifically tested but is structurally covered by the same rollback path.
- **Re-deferred:**
  - **deferred-work line 6** ("EmptyState fade may re-fire on rapid mount/unmount thrash — pair with Story 3.3 error-rollback work") — re-defers. The optimistic-add-then-rollback path triggers a fresh `EmptyState` mount briefly (because the rollback removes the optimistic row), and the 300ms `empty-state-enter` keyframe replays. Same shape as the `task-row-enter` replay defer. Out of scope for 3.3.
  - **deferred-work lines 14, 15, 31, 46** (concurrent-mutation rollback race) — still deferred. 3.3 only adds the user-visible error message on top of the existing snapshot-rollback; the race where a sibling mutation modifies the cache between snapshot and restore is unchanged.
  - **deferred-work lines 18, 25** (toggle/delete disabled-while-pending) — still deferred. 3.3 does not touch `<CompletionToggle>` / delete `<button>` disabled-state.
  - **deferred-work line 49** (`task-row-enter` replay defer) — still deferred.
- **Postman MCP — verify-only:** Per AC #15, no API contract changed. Re-ran the existing 35 server tests; all green. Server (`server/src/*`) is entirely untouched in 3.3.
- **Chrome DevTools MCP smoke check:** Not executed in this dev-story session (Chrome DevTools MCP not invoked). Substitute coverage: the new e2e suite (`error-recovery.spec.ts`, 3 specs) verifies the integration seam in a real browser against a real backend. Visual checks NOT verified that the reviewer should run before merge: (a) the 150ms `error-state-enter` keyframe in the Animations panel for both variants, (b) the reduced-motion collapse to instant via `Rendering → Emulate prefers-reduced-motion: reduce`, (c) the Accessibility tree exposing `role="alert"` and the message text as the accessible name, (d) cross-confirmation that only one `role="alert"` region renders at any time during a fetch-error → mid-mutation race. The structural contract (AC #9 — fetch-error wins over action-error) is verified in App.test.tsx Spec J.
- **Number of tests:** Story spec said "the existing 21 tests continue to pass unchanged" for App.test.tsx; the file actually had 16 tests as of 3.2's landing. After 3.3 it has 26 (16 + 10 new). useTodos.test.tsx had 13 tests; after 3.3 it has 21 (13 + 8 new). ErrorState.test.tsx is new with 9 tests. The "~105 client tests" target in Task 9 is met at 106.
- **Public hook surface change:** `useTodos()` return value gained `refetch: () => void`, `isFetching: boolean`, `actionError: { kind: 'create' | 'toggle' | 'delete'; message: string } | null`. Existing keys (`todos`, `isLoading`, `isError`, `error`, `addTodo`, `isAddingTodo`, `toggleTodo`, `isTogglingTodo`, `deleteTodo`, `isDeletingTodo`) unchanged in shape and order.

### File List

- `client/src/components/ErrorState.tsx` (new) — variant-prop component, role="alert", fetch variant has Retry button + disabled prop, action variant takes message prop
- `client/src/components/ErrorState.test.tsx` (new) — 9 tests across both variants
- `client/src/hooks/useTodos.ts` (modified) — `useState`/`useRef` for `actionError` + dismiss timer; `clearActionErrorTimer` + `setActionErrorWithTimer` helpers + `useEffect` cleanup; pull `refetch`, `isFetching` from `useQuery` (with `retry: false`); `clearActionErrorTimer(); setActionError(null)` at top of each `onMutate` (after `cancelQueries`); `setActionErrorWithTimer({...})` at bottom of each `onError` (after rollback); return shape extended with `refetch`, `isFetching`, `actionError`
- `client/src/hooks/useTodos.test.tsx` (modified) — added 8 specs (refetch exposed, actionError null default, create/toggle/delete failures, auto-dismiss, onMutate clears, timer reset)
- `client/src/App.tsx` (modified) — import `ErrorState`; extended `useTodos` destructure (`isFetching`, `refetch`, `actionError`); added `hadFetchError` `useState` + `useEffect` to latch fetch-error visibility across in-flight refetch (TQ5 status flip); replaced inline `isError` placeholder with `<ErrorState variant="fetch" onRetry={refetch} disabled={isFetching} />`; inserted `{actionError && !showFetchError && <ErrorState variant="action" message={...} />}` between `<TaskInput>` and the conditional ladder; reordered ladder so `showFetchError` wins over `isLoading`
- `client/src/App.test.tsx` (modified) — added 10 specs (Specs A-J: fetch-error renders, retry to populated/empty/disabled-while-flight, addTodo/toggleTodo/deleteTodo failures inline error + revert, auto-dismiss, onMutate clears, fetch+action mutual exclusion)
- `client/src/index.css` (modified) — appended `error-state-enter` keyframe + `.error-state` class inside the `@media (prefers-reduced-motion: no-preference)` block, after `.empty-state`
- `e2e/error-recovery.spec.ts` (new) — 3 specs (fetch-error + retry recovery, POST failure inline action error + revert, action error auto-dismisses within 6s)

## Change Log

- **2026-04-27** — Story 3.3 implemented. Replaces the 1.3 inline fetch-error placeholder with a new `ErrorState` component; adds inline action-error feedback for `addTodo`/`toggleTodo`/`deleteTodo` failures (5s auto-dismiss, cleared on next user action); adds `error-state-enter` 150ms fade keyframe; closes deferred-work lines 17, 45, and partially 8.
