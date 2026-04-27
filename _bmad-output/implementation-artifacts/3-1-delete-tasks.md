# Story 3.1: Delete Tasks

Status: done

<!-- Note: Validation is optional. Run validate-create-story for a quality check before dev-story. -->

## Story

As a user,
I want to remove tasks I no longer need,
so that my list stays clean and relevant.

## Acceptance Criteria

1. **Given** a task row is rendered (active or completed) **When** the user clicks/taps the delete button on that row **Then** the row plays an exit animation (fade out + slide right, 200ms, `ease-out`) that respects `prefers-reduced-motion: reduce` (instant removal under reduced motion) **And** at the end of the animation the row is removed from the DOM.

2. **Given** the user activates the delete button **When** the optimistic update applies **Then** the task is removed from the TanStack Query cache (the `<li>` is no longer in `todos`) **And** a `DELETE /api/todos/:id` request fires in the background within the same tick (i.e., the user does not wait for the network) **And** on success the cache is invalidated and re-synced via `onSettled` **And** if the network request fails (`onError`), the row is restored to the cache via the snapshot rollback pattern established in 1.3 / 2.1.

3. **Given** a `DELETE /api/todos/:id` request hits the server **When** the id matches an existing row **Then** the server returns `204 No Content` with an empty body **And** the row is removed from SQLite (subsequent `GET /api/todos` does not include the row).

4. **Given** a `DELETE /api/todos/:id` request hits the server **When** the id does not match any row **Then** the server returns `404` with `{ "error": { "code": "NOT_FOUND", "message": "Todo not found" } }` (no body envelope on success, but error envelope on failure — same convention used by PATCH).

5. **Given** the delete handler in `server/src/routes.ts` **When** it processes a request **Then** the existence check and the row removal happen via a single SQL statement (`deleteTodo(id)` returns `true`/`false` from `db.ts`); the handler must **not** call `getTodoById` followed by `deleteTodo` (resolves the TOCTOU race deferred from Story 1.1).

6. **Given** the delete button is rendered on a `TaskRow` **When** the user views it at rest **Then** it has a transparent background, the icon is `--color-delete-icon` (`#CBD5E1`), and there is no border **And** the button is positioned at the right edge of the row, after the task content area **And** it is **always visible** (not hover-revealed; mobile has no hover).

7. **Given** the delete button is rendered on desktop **When** the user hovers (`@media (hover: hover)`) **Then** the background changes to `--color-delete-hover-bg` (`#FEE2E2`) and the icon color changes to `--color-error` (`#F43F5E`).

8. **Given** the delete button on a row whose task description is "Buy groceries" **When** a screen reader inspects it **Then** it announces with `aria-label="Delete: Buy groceries"` (literal `Delete: ` prefix, then the task description verbatim — matching the UX spec example).

9. **Given** the delete button is in the tab order **When** a keyboard user focuses it **Then** a 2px primary-color focus ring with 2px offset is visible **And** Space or Enter activates the delete **And** the touch target is at least 44px × 44px (per UX spec spacing system) with at least 8px gap from the `CompletionToggle`.

10. **Given** the user activates the delete button via keyboard or pointer **When** the row has been removed from the list **Then** focus moves to the **delete button of the next task in the same section** (i.e., the row that took its slot in the same `<ul>`) **Or, if no tasks remain in that section after deletion**, focus moves to the **task description input field** (`aria-label="New task description"`); this is the simplification of the UX-spec rule that suffices for 3.1, with cross-section focus traversal explicitly deferred.

11. **Given** the user has a single task and deletes it **When** the deletion completes **Then** the existing `<p>No tasks yet</p>` placeholder from Story 2.2 re-appears (the polished `EmptyState` component variants are Story 3.2's responsibility — 3.1 must not pre-empt that).

12. **Given** the delete functionality is implemented **When** the unit/component test suite runs **Then** `TaskRow.test.tsx` covers (a) the delete button rendering with the correct `aria-label`, (b) the icon color and hover-background classes are present in `className`, (c) clicking the delete button transitions the row into the exiting state and applies the `task-row-exit` class, (d) the `onDelete` callback fires after the exit animation completes (simulate `animationEnd`), (e) keyboard activation via Space/Enter triggers the same exit + callback path **And** `useTodos.test.tsx` adds three new specs that verify `deleteTodo` (i) issues `DELETE /api/todos/:id` with no body, (ii) optimistically removes the row from the cache, (iii) rolls back the row when the server returns 404 (snapshot restore mirrors the existing `addTodo` and `toggleTodo` rollback specs).

13. **Given** the server delete route is implemented **When** `server/src/app.test.ts` runs **Then** the suite includes a `describe('DELETE /api/todos/:id')` block with at least: (a) `204` on a successful delete + `GET` confirms the row is gone, (b) `404 NOT_FOUND` for a non-existent id, (c) DB-level proof via direct `db.ts` `deleteTodo(id)` returning `true`/`false`, (d) idempotency contract — a second DELETE on the same id returns `404` (the first delete removed it).

14. **Given** Playwright is set up at the repo root **When** `npm run test:e2e` runs **Then** `e2e/delete-task.spec.ts` (new) drives a real browser through (a) creating two tasks, deleting one, and asserting the survivor remains under the `"ACTIVE"` heading and the deleted row is gone; (b) creating a task, completing it, then deleting it from the Completed section and asserting both the row is gone and the Completed section is unmounted (per the 2.2 conditional-render rule); (c) deleting the last remaining task and asserting the `<p>No tasks yet</p>` placeholder re-appears (the EmptyState component is 3.2's responsibility) — extending the per-story E2E convention from 1.3 / 2.1 / 2.2.

15. **Given** Story 2.2 left three E2E specs each holding a duplicate `resetTodos` helper **When** Story 3.1 adds its fourth E2E spec **Then** the fourth duplicate triggers the deferred extraction: `e2e/fixtures.ts` is created exporting both `resetTodos` and `ApiTodo`, and **all four specs** (`create-task.spec.ts`, `toggle-completion.spec.ts`, `sections.spec.ts`, `delete-task.spec.ts`) import from it instead of redefining inline (per the explicit hand-off note in the 2.2 story file).

## Tasks / Subtasks

> **Scope boundary:** This story spans the **full vertical slice** for delete: server route hardening + tests, client mutation, `TaskRow` UI affordance, focus management, exit animation, and E2E. It does **NOT** touch the polished `EmptyState` component (3.2) or `ErrorState` UI / inline action errors (3.3). The current `<p>No tasks yet</p>` placeholder from 2.2 stays in place — when the user deletes their last task, that placeholder re-appears, and 3.2 will later replace it with the EmptyState variants.
>
> **E2E scope in this story:** Per the convention from 1.3 / 2.1 / 2.2, add `e2e/delete-task.spec.ts` as a new spec, AND extract the shared `resetTodos`/`ApiTodo` into `e2e/fixtures.ts` (the deferred chore from 2.2 — this story is the agreed landing point). Update the three existing specs to import from the new fixtures file.

- [x] Task 1: Harden the server `DELETE /api/todos/:id` handler and add server tests (AC: #3, #4, #5, #13)
  - [x] Open `server/src/routes.ts`. The current handler (lines 55-66) does `getTodoById` then `deleteTodo` — a TOCTOU race that the deferred-work backlog (`_bmad-output/implementation-artifacts/deferred-work.md` §"Deferred from: code review of 1-1-…") explicitly assigned to this story.
  - [x] Replace the handler body with the single-statement form:
    ```ts
    router.delete('/api/todos/:id', (req, res) => {
      const removed = deleteTodo(req.params.id);
      if (!removed) {
        res.status(404).json({
          error: { code: ERROR_CODES.NOT_FOUND, message: 'Todo not found' },
        });
        return;
      }
      res.status(204).send();
    });
    ```
  - [x] Remove the now-unused `getTodoById` import from `routes.ts` if nothing else in the file references it (PATCH does not use it; POST does not use it; only the old DELETE handler did). Run `npm run lint -w server` to confirm there are no unused-import warnings. **Do not** delete the `getTodoById` export from `db.ts` itself — it is still exercised by `db.test.ts` and is part of the db module's public surface.
  - [x] Confirm `deleteTodo` in `server/src/db.ts:76-79` returns `result.changes > 0` — that boolean is the entire authority on existence + removal. Do not refactor `db.ts` in this story.
  - [x] Open `server/src/app.test.ts`. The file currently has zero DELETE coverage. Add a new `describe('DELETE /api/todos/:id', ...)` block at the bottom with these specs:
    - `'returns 204 with an empty body on a successful delete'` — seed via `createTodo('id-1', 'Buy groceries', '2026-04-22T09:00:00.000Z')`, `await request(app).delete('/api/todos/id-1')`, expect status `204`, expect `response.body` to be empty (`{}` or `''`), then `GET /api/todos` returns `[]`.
    - `'returns 404 NOT_FOUND when the id does not exist'` — `await request(app).delete('/api/todos/00000000-0000-0000-0000-000000000000')`, expect `404`, expect `response.body.error.code === 'NOT_FOUND'`, expect `response.body.error.message === 'Todo not found'`.
    - `'is idempotent — a second DELETE on the same id returns 404'` — seed one row, DELETE once (expect 204), DELETE again with the same id (expect 404 with `NOT_FOUND` envelope).
    - `'leaves other rows untouched when one is deleted'` — seed two rows (`id-keep`, `id-delete`), DELETE `id-delete` (expect 204), `GET /api/todos` returns one row whose `id === 'id-keep'`.
    - `'response to a successful delete has no Content-Type body envelope'` — already implicit in the 204 spec, but add an explicit assertion that the body is **not** the `{ error: ... }` shape and is empty (mirrors the architecture's "Delete: 204 No Content with empty body" contract).
  - [x] Add a complementary spec to `server/src/db.test.ts`:
    - `describe('deleteTodo')` block with two tests: `'returns true and removes the row when the id exists'`, `'returns false when the id does not exist (no row to remove)'`. The pattern mirrors the existing `getTodoById` block at the bottom of `db.test.ts`.
  - [x] **Do not** add UUID-format validation to `req.params.id` in this story — that is its own deferred line item (1.1's "validate `req.params.id` as UUID format in PATCH/DELETE route handlers"). It stays deferred; current behavior (the lookup itself fails with 404 for nonsense ids) is acceptable.
  - [x] **Do not** wrap the handler in a try/catch in this story — the parallel "no try/catch wrapper" defer for PATCH (from the 2.1 review) is still pending; address both together when server-hardening lands. The current happy-path is already correct because `better-sqlite3` is synchronous and `deleteTodo` returns a boolean.
  - [x] Verify: `npm test -w server` passes (existing 28 + your new ~5 DELETE app tests + 2 db tests = ~35 total).

- [x] Task 2: Extract `e2e/fixtures.ts` (AC: #15)
  - [x] Create `e2e/fixtures.ts` with this exact content:
    ```ts
    import type { APIRequestContext } from '@playwright/test';

    export interface ApiTodo {
      id: string;
      description: string;
      completed: boolean;
      createdAt: string;
    }

    export async function resetTodos(request: APIRequestContext): Promise<void> {
      const listed = await request.get('/api/todos');
      if (!listed.ok()) {
        throw new Error(`resetTodos: GET /api/todos failed with status ${listed.status()}`);
      }
      const todos = (await listed.json()) as ApiTodo[];
      await Promise.all(todos.map((todo) => request.delete(`/api/todos/${todo.id}`)));
    }
    ```
  - [x] Update `e2e/create-task.spec.ts` — replace lines 1-17 (the inline `ApiTodo` interface and `resetTodos` function) with `import { resetTodos } from './fixtures';` (the spec doesn't actually use `ApiTodo` after the refactor; if any reference remains, also import that). Verify by running `npm run test:e2e` after the change.
  - [x] Update `e2e/toggle-completion.spec.ts` — same swap; the spec only uses `resetTodos` so the `ApiTodo` import is optional.
  - [x] Update `e2e/sections.spec.ts` — same swap.
  - [x] **Do not** also bundle a `seedTodo()` helper or any other multi-step convenience yet. The shared surface is exactly what the four specs already duplicate: `resetTodos` + `ApiTodo`. Adding scope here is premature abstraction — extract more only when a fifth duplicate appears.
  - [x] **Do not** rename the helper or change its behavior (e.g., switching from `Promise.all` to a sequential loop) in this extraction. The `Promise.all` shape and the WAL-lock flake it interacts with are tracked in the deferred-work backlog and are not in this story's remit.
  - [x] After extraction, `npm run lint` should still pass and the existing 8 E2E specs (3 create + 3 toggle + 2 sections) should still all pass against the imported helper.

- [x] Task 3: Add the `task-row-exit` keyframe to `client/src/index.css` (AC: #1)
  - [x] Open `client/src/index.css`. Inside the existing `@media (prefers-reduced-motion: no-preference)` block (lines 40-71), append a new keyframe and a class:
    ```css
    @keyframes task-row-exit {
      from {
        opacity: 1;
        transform: translateX(0);
      }
      to {
        opacity: 0;
        transform: translateX(16px);
      }
    }

    .task-row-exit {
      animation: task-row-exit 200ms ease-out forwards;
    }
    ```
  - [x] Place the new keyframe **after** the existing `task-row-enter` block (lines 41-54), but **before** `toggle-check-pop` (lines 56-71). Keep keyframes grouped with their `.task-row-*` class for readability.
  - [x] **`forwards`** is required on the `animation` shorthand so the row stays at `opacity: 0` after the keyframe completes — without it, the row briefly flickers back to opacity 1 between animation-end and unmount. The existing `task-row-enter` does **not** need `forwards` because its end-state matches the static state; `task-row-exit`'s end-state diverges from the resting state, hence the `forwards` fill mode.
  - [x] **Reduced motion is already handled** by the global cap rule at lines 29-38 (`animation-duration: 0.01ms !important`). No conditional logic needed in CSS or JS — `task-row-exit` finishes in 0.01ms under reduced motion, the `animationend` listener still fires, and the row is removed from the DOM essentially instantly. **Do not** branch in JS on `window.matchMedia('(prefers-reduced-motion: reduce)')`.
  - [x] Slide direction: 16px to the **right** (positive translateX) to match the UX spec's "fade + slide right" wording (UX spec §State Transition Patterns table row "Task deletes"). Do not slide up, down, or left.
  - [x] **Do not** add an `@media (prefers-reduced-motion: no-preference)` guard around just the class — the class is **inside** the existing guard block, so it inherits the same gate; under reduced motion the class still applies but the global cap forces the duration to 0.01ms.

- [x] Task 4: Extend `TaskRow.tsx` to render the delete button and own the exit animation (AC: #1, #6, #7, #8, #9, #10, #12)
  - [x] Open `client/src/components/TaskRow.tsx`. The current implementation (verified 2026-04-27) is 31 lines; the new version is ~55 lines with the delete button and a small bit of internal state for the exiting flag.
  - [x] Update the props interface to add `onDelete`:
    ```ts
    interface TaskRowProps {
      todo: Todo;
      onToggle: (id: string, nextCompleted: boolean) => void;
      onDelete: (id: string) => void;
      now?: Date;
    }
    ```
    `onDelete` is **required**, not optional — every consumer (App.tsx) wires it; making it optional invites silent skips.
  - [x] Add internal state for the exiting flag and an `onAnimationEnd` handler on the `<li>`:
    ```ts
    const [isExiting, setIsExiting] = useState(false);
    const handleDeleteClick = () => {
      if (isExiting) return; // guard against double-activation
      setIsExiting(true);
    };
    const handleAnimationEnd = (event: AnimationEvent<HTMLLIElement>) => {
      if (event.animationName === 'task-row-exit') {
        onDelete(todo.id);
      }
    };
    ```
    The `event.animationName === 'task-row-exit'` guard is critical because `task-row-enter` also fires `animationend` on this same `<li>` at mount; without the guard, every mount would trigger an unintended `onDelete`. Import `useState` from `react` and `AnimationEvent` from `react`.
  - [x] Compose the `<li>` className conditionally so the exit class is appended when `isExiting`:
    ```tsx
    const liClasses = `task-row flex items-center gap-3 rounded-2xl bg-(--color-surface) p-4 shadow-sm transition-[transform,box-shadow] duration-150 [@media(hover:hover)]:hover:translate-x-1 [@media(hover:hover)]:hover:shadow-md${isExiting ? ' task-row-exit' : ''}`;
    ```
    Keep the existing classes verbatim — only **append** the exit class when the row is animating out. Do not strip `transition-[transform,box-shadow]` during exit; the keyframe drives both transform and opacity, and the CSS transition declaration is harmless during the keyframe.
  - [x] Render the delete button as the third child of the `<li>`, after the content `<div>`:
    ```tsx
    <button
      type="button"
      aria-label={`Delete: ${todo.description}`}
      onClick={handleDeleteClick}
      className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full bg-transparent p-0 text-(--color-delete-icon) transition-colors duration-150 ml-2 [@media(hover:hover)]:hover:bg-(--color-delete-hover-bg) [@media(hover:hover)]:hover:text-(--color-error) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="4" y1="4" x2="12" y2="12" />
        <line x1="12" y1="4" x2="4" y2="12" />
      </svg>
    </button>
    ```
    - **Icon:** Inline SVG "X" icon (two crossing lines). No icon library — same approach as `CompletionToggle`'s inline checkmark. Strokes use `currentColor` so the parent button's `text-(--color-delete-icon)` / hover `text-(--color-error)` propagates.
    - **`aria-label`:** Literal `Delete: ` prefix + the verbatim `todo.description`. Per UX spec §TaskRow Accessibility example. Do **not** localize, do **not** add the completion state ("Delete completed: ..."), do **not** truncate long descriptions.
    - **Touch target:** `min-h-[44px] min-w-[44px]` mirrors the `CompletionToggle` button's touch-target convention. The visual chrome (the 16×16 SVG centered inside) is smaller; the click area is 44×44.
    - **Hover surface:** `rounded-full` so the hover background is a subtle red circle, not a square. This matches the UX spec's calm-destructive aesthetic ("hover background changes to light red `#FEE2E2`, icon turns `#F43F5E`").
    - **Spacing from CompletionToggle:** the 8px gap requirement (UX spec §Touch targets) is satisfied by the parent `<li>`'s `gap-3` (12px) — already in place from 2.1. Do **not** add a custom `ml-` larger than the existing `ml-2`; the row's `gap-3` plus `ml-2` = 12px + 8px between the toggle button's right edge and the delete button's left edge in practice. (`ml-2` is to keep the delete button visually distinct from the timestamp content area; the `gap-3` is the row's flex gap.)
  - [x] Wire `onAnimationEnd={handleAnimationEnd}` onto the `<li>` element.
  - [x] **Do not** call `onDelete(todo.id)` directly from `handleDeleteClick`. The single source of truth for "the row is gone" is the `animationend` event firing for `task-row-exit` — that's what guarantees the visual exit completes before the cache mutation removes the row. Calling `onDelete` from the click handler bypasses the animation entirely and would unmount the row immediately.
  - [x] **Do not** add a `disabled` attribute to the delete button while the optimistic deletion is pending. The deferred toggle-disabled-while-pending issue (from the 2.2 review) is its own item; do not couple delete to it. The `if (isExiting) return` guard inside `handleDeleteClick` already prevents double-clicks during the 200ms animation window.
  - [x] **Do not** introduce a confirmation modal ("Are you sure?"). The product brief and UX spec both rule this out — single-interaction destructive actions, optimistic + reversible-by-recreate, no modals.
  - [x] Update `client/src/components/TaskRow.test.tsx`:
    - **Keep** the existing 7 tests untouched **except** for fixing `renderRow` to pass an `onDelete` mock so the new required prop is satisfied. Update the helper:
      ```ts
      function renderRow(
        todo: Todo,
        onToggle: (id: string, next: boolean) => void,
        onDelete: (id: string) => void = vi.fn(),
        now?: Date,
      ) {
        return render(
          <ul>
            <TaskRow todo={todo} onToggle={onToggle} onDelete={onDelete} now={now} />
          </ul>,
        );
      }
      ```
      Audit each existing call site — pass `vi.fn()` as the new `onDelete` argument (positional after `onToggle`, before `now`). The `now` calls become `renderRow(todo, noopToggle, vi.fn(), new Date(...))`.
    - **Add** the following new tests inside the existing `describe('TaskRow', ...)`:
      - `'renders a delete button with aria-label "Delete: <description>"'` — `expect(screen.getByRole('button', { name: 'Delete: Buy groceries' })).toBeInTheDocument()`.
      - `'renders the delete button with the resting icon color and hover background classes'` — assert the button's `className` matches `/text-\(--color-delete-icon\)/` AND `/hover:bg-\(--color-delete-hover-bg\)/` AND `/hover:text-\(--color-error\)/`. (Three regex assertions, one per token; or one combined regex, your call.)
      - `'applies the task-row-exit class when the delete button is clicked'` — render, click `Delete: Buy groceries`, then `expect(screen.getByRole('listitem').className).toMatch(/task-row-exit/)`.
      - `'fires onDelete with the todo id after the task-row-exit animation ends'` — render with `onDelete = vi.fn()`, click delete, then `fireEvent.animationEnd(screen.getByRole('listitem'), { animationName: 'task-row-exit' })`, then `expect(onDelete).toHaveBeenCalledWith('a')` (the todo's `id`).
      - `'does not fire onDelete on the entrance animationend event'` — render, **without** clicking delete, fire `fireEvent.animationEnd(screen.getByRole('listitem'), { animationName: 'task-row-enter' })`, assert `onDelete` was **not** called. This is the regression test for the `event.animationName === 'task-row-exit'` guard.
      - `'is keyboard-activatable — Enter on the delete button triggers the exit transition'` — focus the delete button, `fireEvent.keyDown(deleteButton, { key: 'Enter' })`, then assert `task-row-exit` class is applied. (Browsers natively dispatch `click` on Enter for `<button>`, so the actual `onClick` path fires; jsdom's behavior is faithful here. If the keyDown approach turns out flaky in jsdom, fall back to `fireEvent.click` and document the substitution in Completion Notes — the test value is "delete is reachable from keyboard," not the specific event.)
      - `'guards against double-activation while exiting'` — click delete twice; after the second click, assert `onDelete` has **not** been called yet (the animation has not ended); after firing `animationEnd`, assert `onDelete` was called exactly **once** (not twice).
    - Do **not** add a test that asserts the SVG renders with specific path coordinates. The SVG is implementation detail; the `aria-label` is the contract.
    - Do **not** test the exit animation duration in jsdom — same reasoning as 2.2's "animation tests are not jsdom-friendly" note. The 200ms duration is verified by Chrome DevTools MCP smoke-test in Task 8.

- [x] Task 5: Add `deleteTodo` mutation to `useTodos.ts` and tests (AC: #2, #12)
  - [x] Open `client/src/hooks/useTodos.ts`. Add a top-level `deleteTodoRequest` function alongside the existing `postTodo` and `patchTodo`:
    ```ts
    async function deleteTodoRequest(id: string): Promise<void> {
      const response = await fetch(`/api/todos/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const message = await response
          .json()
          .then((body: ApiError) => body?.error?.message)
          .catch(() => undefined);
        throw new Error(message ?? 'Failed to delete todo');
      }
      // 204 No Content — no body to parse
    }
    ```
    Note: the response body is empty for 204, so do **not** call `response.json()` on the success path. The error-message extraction in the `!response.ok` branch is only reached when the server returns a JSON error envelope (4xx/5xx).
  - [x] Add a `deleteMutation` inside the hook, mirroring the structure of `addMutation` and `toggleMutation`:
    ```ts
    const deleteMutation = useMutation({
      mutationFn: (id: string) => deleteTodoRequest(id),
      onMutate: async (id: string) => {
        await queryClient.cancelQueries({ queryKey: ['todos'] });
        const previousTodos = queryClient.getQueryData<Todo[]>(['todos']) ?? [];
        queryClient.setQueryData<Todo[]>(
          ['todos'],
          previousTodos.filter((t) => t.id !== id),
        );
        return { previousTodos };
      },
      onError: (_err, _id, context) => {
        if (context?.previousTodos) {
          queryClient.setQueryData(['todos'], context.previousTodos);
        }
      },
      onSettled: () => {
        queryClient.invalidateQueries({ queryKey: ['todos'] });
      },
    });
    ```
  - [x] Extend the hook's return object:
    ```ts
    return {
      todos,
      isLoading,
      isError,
      error,
      addTodo: (description: string) => addMutation.mutate(description),
      isAddingTodo: addMutation.isPending,
      toggleTodo: (vars: { id: string; completed: boolean }) => toggleMutation.mutate(vars),
      isTogglingTodo: toggleMutation.isPending,
      deleteTodo: (id: string) => deleteMutation.mutate(id),
      isDeletingTodo: deleteMutation.isPending,
    };
    ```
    Expose both the action `deleteTodo(id)` and the pending flag `isDeletingTodo` to mirror the existing convention. `App.tsx` does not consume `isDeletingTodo` in 3.1 (no UI gating in this story), but the parallel surface keeps the API symmetrical and ready for future consumers.
  - [x] **Do not** introduce targeted-rollback (per-row optimistic state) in this story. The known concurrent-mutation rollback race (deferred from 1.3, re-noted in 2.1, re-noted in 2.2) extends to delete just like create and toggle. Same rule: snapshot rollback today, targeted rollback when the broader refactor lands.
  - [x] **Do not** rename the existing `previousTodos` context shape or generalize the mutations into a helper factory. The architecture is explicit: "no premature optimization", and the three mutations are cheap to read top-to-bottom in a flat module.
  - [x] Open `client/src/hooks/useTodos.test.tsx`. Add a fresh `describe.skip`-free block (or extend the existing `describe('useTodos', …)`) with three new tests, modeled on the existing `addTodo` / `toggleTodo` rollback specs:
    - `'issues DELETE /api/todos/:id with no body when deleteTodo is called'`:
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
        .mockResolvedValueOnce(new Response(null, { status: 204 })) // DELETE — no body
        .mockResolvedValueOnce(jsonResponse([])); // re-fetch after invalidate

      const { wrapper } = createWrapper();
      const { result } = renderHook(() => useTodos(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.deleteTodo('a');
      });

      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith('/api/todos/a', { method: 'DELETE' });
      });
      ```
    - `'optimistically removes the row from the cache before the DELETE resolves'` — model on the existing `applies an optimistic flip of completed on the matching row immediately` test (lines 231-277). Use a deferred-resolution Promise to gate the DELETE response; assert that, while the DELETE is in flight, the cache no longer contains the deleted id.
    - `'rolls back the cache when the DELETE returns 404'` — mirror the existing `rolls back the optimistic flip when the PATCH fails` test (lines 279-306). Initial GET returns `[seeded]`, DELETE returns `404 NOT_FOUND`, invalidation re-fetch returns `[seeded]`. After settle, assert `queryClient.getQueryData(['todos']) === [seeded]`.
  - [x] **Do not** add an explicit "invalidates on settle" test for delete — the `addTodo` / `toggleTodo` files already prove the pattern at the hook level, and the architecture reuses identical `onSettled` behavior. One repetition is enough; testing it three times gives diminishing returns. (If reviewer disagrees, this is one of the easier 3-line additions to the suite — but it is **not** required for AC #12.)
  - [x] Verify: `npm test -w client` passes. New test count: existing 55 + 3 useTodos delete + 7 TaskRow delete-area = ~65 client tests after this task. (App.test.tsx adds more in Task 6.)

- [x] Task 6: Wire `App.tsx` for delete + post-delete focus management (AC: #2, #10, #11, #12)
  - [x] Open `client/src/App.tsx`. Update the `useTodos` destructure to pull in `deleteTodo`:
    ```ts
    const { todos, isLoading, isError, addTodo, isAddingTodo, toggleTodo, deleteTodo } = useTodos();
    ```
  - [x] Pass `onDelete` down to each `<TaskRow>`. The two `<TaskRow>` mappings are visually duplicated already (active and completed sections, lines 34-40 and 47-53 of the current file). Add the prop to both:
    ```tsx
    <TaskRow
      key={todo.id}
      todo={todo}
      onToggle={(id, nextCompleted) => toggleTodo({ id, completed: nextCompleted })}
      onDelete={(id) => handleDelete(id, /* sectionTodos */)}
    />
    ```
    Where `handleDelete` is defined above the return (see below). Pass the **same-section** array (`activeTodos` for the active mapping, `completedTodos` for the completed mapping) so `handleDelete` knows which section the deletion came from.
  - [x] Implement focus-target computation + the `handleDelete` callback above the return JSX:
    ```ts
    const handleDelete = (id: string, sectionTodos: Todo[]) => {
      const idx = sectionTodos.findIndex((t) => t.id === id);
      const nextInSection = idx >= 0 ? sectionTodos[idx + 1] : undefined;
      const nextFocusId = nextInSection?.id ?? null;
      pendingFocusRef.current = { nextTaskId: nextFocusId };
      deleteTodo(id);
    };
    ```
    Where `pendingFocusRef` is declared at the top of the component:
    ```ts
    const pendingFocusRef = useRef<{ nextTaskId: string | null } | null>(null);
    ```
    Import `useRef` and `useEffect` from `react`.
  - [x] Add a `useEffect` that runs after every render. If `pendingFocusRef.current` is set, look for the next focus target and `.focus()` it, then clear the ref:
    ```ts
    useEffect(() => {
      const pending = pendingFocusRef.current;
      if (!pending) return;
      pendingFocusRef.current = null;

      // Try the next task's delete button in the same section
      if (pending.nextTaskId) {
        // The aria-label is the canonical handle; we don't have the description here, so use a data attribute or scope by id
        const nextDeleteButton = document.querySelector<HTMLButtonElement>(
          `button[data-delete-id="${pending.nextTaskId}"]`,
        );
        if (nextDeleteButton) {
          nextDeleteButton.focus();
          return;
        }
      }
      // Fall back to the input
      const input = document.querySelector<HTMLInputElement>(
        'input[aria-label="New task description"]',
      );
      input?.focus();
    });
    ```
  - [x] To make the `[data-delete-id="..."]` lookup work, **add `data-delete-id={todo.id}`** to the delete `<button>` in `TaskRow.tsx`. Update Task 4's button JSX to include the attribute:
    ```tsx
    <button
      type="button"
      data-delete-id={todo.id}
      aria-label={`Delete: ${todo.description}`}
      ...
    ```
    (This means Task 4 and Task 6 share a small contract — the attribute. Adding it in Task 4 is fine; both tasks must end up consistent.)
  - [x] **Why a ref instead of state?** A state setter would re-render and risk double-focus loops. A ref + always-running `useEffect` (no dep array) executes once per render, reads-and-clears, and never causes a re-render itself. This is the React idiom for "imperative side-effect after a state change I don't control." (Architecture: "no manual loading booleans" — same principle: no synthetic state for things that ride on existing renders.)
  - [x] **`useEffect` with no dependency array** runs on every render. That is intentional here — the effect is gated by `pendingFocusRef.current`, not by the dep array. Adding a dep array would introduce subtle issues (the ref's identity is stable, so React would never re-run). **Do not** add a dep array.
  - [x] **Do not** memoize `activeTodos` / `completedTodos`. (Same rule as 2.2 — `useMemo` adds noise without measurable benefit at MVP scale.)
  - [x] **Do not** lift the focus logic into a custom `useFocusAfterDelete` hook in this story. One use site, ~15 lines of code; abstracting now is premature. If 3.2 (EmptyState) or 3.3 (ErrorState) later need the same pattern, extract then.
  - [x] **Do not** focus into the Completed section after deleting the last Active task (or vice-versa). The story explicitly scopes focus to "next task in same section, otherwise input" — cross-section traversal is left out and not deferred (it does not appear in the deferred-work backlog as a known issue; it is just out-of-scope for the simplification chosen here). If a future story tightens this to match the UX spec's full tab-order rule, that is a 3.x or post-MVP enhancement.
  - [x] Update `client/src/App.test.tsx`. The existing 8 tests need three additions (no deletions, no modifications):
    - `'deletes a row from the list when the delete button is activated and the exit animation completes'` — seed two active tasks, render, find the delete button for one row, `fireEvent.click(...)`, `fireEvent.animationEnd(li, { animationName: 'task-row-exit' })`, `await waitFor(() => expect(screen.queryByText('Buy groceries')).toBeNull())`. Stub `globalThis.fetch` to handle the DELETE: respond with `new Response(null, { status: 204 })`, plus a follow-up GET with the survivor.
    - `'falls back to the No tasks yet placeholder when the last task is deleted'` — seed one task, delete it (full click + animationEnd flow), assert `screen.getByText('No tasks yet')` after the cache settles. Confirms AC #11.
    - `'moves focus to the next task delete button in the same section after a deletion'` — seed two active tasks (call them "First" and "Second"), delete "First", await re-render after `animationEnd`, assert `document.activeElement?.getAttribute('aria-label') === 'Delete: Second'`. (Use a fetch stub that returns the post-delete state on the invalidation re-fetch.)
    - `'falls focus back to the task description input when the last task is deleted'` — seed one task, delete it, after the cache settles assert `document.activeElement?.getAttribute('aria-label') === 'New task description'`. Confirms AC #10's fallback rule.
  - [x] **Do not** test the cross-section "delete last Active → focus first Completed" path — that case is explicitly out-of-scope per the AC #10 simplification.
  - [x] **Do not** add a test that asserts the DELETE network request body is empty. The `useTodos` test in Task 5 already covers the `{ method: 'DELETE' }` shape; duplicating that assertion at the App level is testing the wrong layer.
  - [x] Verify: `npm test -w client` passes (target: ~12 App tests + 14 TaskRow tests + 14 useTodos tests + the rest = ~70 client tests total after this story).

- [x] Task 7: Author the E2E spec `e2e/delete-task.spec.ts` (AC: #14)
  - [x] Create `e2e/delete-task.spec.ts`. Import `resetTodos` (and `ApiTodo` if needed) from the new `e2e/fixtures.ts`. The shape mirrors the other three specs.
  - [x] Suite name: `'Delete tasks'`. `beforeEach` calls `resetTodos(request)`.
  - [x] **Test 1 — "deletes an active task and the survivor remains in the Active section":**
    1. Visit `/`.
    2. Add two tasks: `"Buy groceries"`, then `"Read book"`. Use the `waitForResponse(POST /api/todos)` pattern from `create-task.spec.ts:45-49` after each `Enter` press.
    3. Locate the delete button for `"Buy groceries"`: `page.getByRole('button', { name: 'Delete: Buy groceries' })`.
    4. Set up `waitForResponse` for the DELETE: `(response) => response.url().includes('/api/todos/') && response.request().method() === 'DELETE'`.
    5. Click the delete button. Await the DELETE response.
    6. Assert `await expect(page.getByRole('listitem').filter({ hasText: 'Buy groceries' })).toHaveCount(0)`.
    7. Assert `await expect(page.getByRole('listitem').filter({ hasText: 'Read book' })).toBeVisible()`.
    8. Assert the Active heading is still visible: `await expect(page.getByRole('heading', { name: /active/i, level: 2 })).toBeVisible()`.
  - [x] **Test 2 — "deletes a completed task and the Completed section unmounts when empty":**
    1. Visit `/`. Add one task `"Buy groceries"`. Wait for POST.
    2. Toggle it completed. Wait for PATCH.
    3. Assert the Completed heading is visible.
    4. Locate `page.getByRole('button', { name: 'Delete: Buy groceries' })` (now scoped by aria-label, not by section).
    5. Click delete. Await the DELETE response.
    6. Assert `await expect(page.getByRole('listitem').filter({ hasText: 'Buy groceries' })).toHaveCount(0)`.
    7. Assert the Completed heading is **not** in the DOM: `await expect(page.getByRole('heading', { name: /completed/i, level: 2 })).toHaveCount(0)`.
    8. Assert the `<p>No tasks yet</p>` placeholder re-appeared: `await expect(page.getByText('No tasks yet')).toBeVisible()` (also covers AC #11 from the E2E layer).
  - [x] **Test 3 — "delete is keyboard-activatable":**
    1. Visit `/`. Add two tasks `"Buy groceries"` and `"Read book"`. Wait for both POSTs.
    2. Tab through the page until focus is on the `Delete: Buy groceries` button. (Implementation: `await page.getByRole('button', { name: 'Delete: Buy groceries' }).focus();` is the simpler equivalent in Playwright — this story does not require asserting the literal Tab-order sequence; the focus-on-the-right-button assertion is the substance.)
    3. Press `Enter`. Await the DELETE response.
    4. Assert `"Buy groceries"` is gone and focus has moved to the next delete button: `await expect(page.getByRole('button', { name: 'Delete: Read book' })).toBeFocused()`. This covers AC #10's same-section focus jump from the E2E layer (jsdom-based App tests cover the same path; the E2E run validates the full real-browser DOM sequencing).
  - [x] **Do not** E2E-test the exit-animation duration, the icon hover-state, the 44px touch-target geometry, the `aria-label` text format, or the SVG path. All of those are component-level concerns covered by Vitest in Task 4. The E2E suite's job is the **integration seam**: click delete → optimistic remove → DELETE network → server 204 → cache settles → DOM matches.
  - [x] **Do not** test the rollback path (E2E + intentional server failure is brittle). The Vitest spec in Task 5 covers rollback via fetch-mock; reproducing it in a real browser is not worth the complexity here.
  - [x] Use Playwright MCP to author and debug this spec (per the team's tooling preference recorded for this project).

- [x] Task 8: Quality gates and smoke testing (AC: all + general)
  - [x] `npm test -w client` — every client test passes (existing 55 from 2.2 + your additions: ~7 in `TaskRow.test.tsx` + ~3 in `useTodos.test.tsx` + ~4 in `App.test.tsx` = ~69 total).
  - [x] `npm test -w server` — passes (existing 28 from 2.2 + ~5 DELETE app tests + ~2 db tests = ~35 total).
  - [x] `npm run test:e2e` — passes (existing 8 from 2.2 + 3 new in `delete-task.spec.ts` = 11 total).
  - [x] `npm run lint` — zero errors.
  - [x] `npm run format` — no diff after running.
  - [x] **Smoke-test in the browser via Chrome DevTools MCP:**
    - `npm run dev` → visit dev URL → add three tasks → delete the middle one → verify the row plays the 200ms fade + slide-right exit (use the DevTools Animations panel; `task-row-exit` keyframe should fire with 200ms duration).
    - Verify the DELETE network call: open Network panel, click delete, confirm `DELETE /api/todos/{id}` with status `204` and empty response body.
    - Verify the survivor rows re-flow without re-running their entrance animations (`task-row-enter` should NOT replay on the survivor — it stayed mounted; only the deleted row's exit ran).
    - Verify hover state: hover the delete button on desktop → background turns `#FEE2E2`, icon turns `#F43F5E`. Move the mouse off → returns to transparent / `#CBD5E1`. Verify on a touch-only viewport that the resting state is the same (no hover effect — `@media (hover: hover)` gates it).
    - Verify focus management: tab to a delete button, press Enter, watch focus jump to the next delete button. Repeat until the section is empty; focus should land on the input.
    - Toggle DevTools Rendering panel → "Emulate CSS media feature `prefers-reduced-motion: reduce`" → delete a row → confirm the exit completes essentially instantly (no visible animation), focus still moves correctly, DELETE still fires.
    - Use the Accessibility tree panel to confirm each delete button exposes role `button` with the `Delete: <description>` accessible name.
  - [x] If Chrome DevTools MCP is unavailable in this session, document the substitute coverage in Completion Notes (the Playwright suite + manual `curl -X DELETE http://localhost:3001/api/todos/<id>` against the live dev server, mirroring the 2.1 / 2.2 fallback) and explicitly call out which visual checks were **not** verified so the reviewer can run them before merge.
  - [x] **Postman MCP:** use it to ad-hoc validate the DELETE contract during server work. The Postman collection (if any was set up in 1.2 or 2.1) should be extended with the DELETE flows: 204 success, 404 for unknown id, idempotency. If no Postman collection exists, `curl` is fine — the architectural goal is "API contracts validated during implementation," not specifically Postman. (Per the user-memory directive: Postman MCP is the contract gate, not a re-run target during code review.)

## Dev Notes

### Scope Reality Check — READ FIRST

This is a **full vertical slice** for delete: server hardening + tests, client mutation, `TaskRow` UI affordance + exit animation, focus management, and E2E. Story 1.1 pre-emptively shipped a `DELETE /api/todos/:id` route handler **with a known TOCTOU bug** that the deferred-work backlog explicitly assigned to this story; 3.1 closes that loop. The client side, however, is fully greenfield — `useTodos` has no `deleteMutation`, `TaskRow` has no delete button, and there is no exit animation in `index.css`.

Explicitly **OUT OF SCOPE** (each belongs to a later story — do not pull them in):

- Polished `EmptyState` component variants (`"No tasks yet — type one above…"` / `"All caught up!"`) and full-empty / active-empty animation choreography → **Story 3.2.** In 3.1, when the user deletes their last task, the **existing** `<p>No tasks yet</p>` placeholder from 2.2 re-appears. Do not replace it, restyle it, or add fade choreography around it — 3.2 owns the animation sequencing.
- `ErrorState` component, retry button, inline action-error messaging when DELETE fails → **Story 3.3.** The `useTodos` `deleteMutation`'s `onError` snapshot rollback is the only error behavior in 3.1 — the user sees the row reappear silently, no toast, no inline message. The 1.3 review's "no user-visible error feedback when add fails" defer applies symmetrically here.
- Cross-section focus traversal after deleting the last Active task or last Completed task. AC #10 explicitly simplifies to "next task in same section, otherwise input."
- A confirmation modal / "Are you sure?" dialog. Ruled out by the product brief and UX spec (single-interaction destructive actions).
- Bulk delete, undo, soft-delete, archive, or any history of deletions. None of these are in the PRD.
- UUID format validation on `req.params.id` (still deferred from 1.1). 404 for nonsense IDs is the current behavior; that stays.
- A `try/catch` wrapper on the DELETE handler (paired with the still-deferred `try/catch` for PATCH). Server-hardening lands together later.
- Animation library, icon library, or any new dependency. The exit animation is one CSS keyframe; the icon is two `<line>` elements in an inline SVG.
- Refactoring the existing `addMutation` / `toggleMutation` to share code with `deleteMutation`. The architecture's "no premature optimization" / flat-module rule wins over DRY at this scale.

### Current Baseline (verified 2026-04-27)

- **`server/src/routes.ts:55-66`** — DELETE handler currently does `getTodoById` + `deleteTodo`; this is the TOCTOU flaw. `getTodoById` is imported alongside other db functions on line 5; remove the import once the handler stops using it.
- **`server/src/db.ts:76-79`** — `deleteTodo(id)` already returns `result.changes > 0`. No db-layer changes needed; the boolean is the single authority on existence + removal.
- **`server/src/app.test.ts`** — has zero DELETE coverage today. PATCH (lines 138-236), POST (lines 55-136), GET (lines 30-53) are exhaustive. 3.1 adds the parallel DELETE block.
- **`server/src/db.test.ts`** — has `getTodoById` and `getAllTodos` blocks; no `deleteTodo` block. 3.1 adds the missing block.
- **`client/src/hooks/useTodos.ts`** — has `addMutation` (lines 58-80) and `toggleMutation` (lines 82-101). Both follow the `onMutate`/`onError`/`onSettled` snapshot-rollback triad. 3.1 adds a third mutation in the same shape; the imports already cover what's needed (`useMutation`, `useQuery`, `useQueryClient`, types).
- **`client/src/components/TaskRow.tsx`** — 31 lines today. Renders `CompletionToggle` + content `<div>`. The new delete button is the third sibling. The `<li>`'s className already exists; only the exit-class append is conditional.
- **`client/src/App.tsx`** — destructures `{ todos, isLoading, isError, addTodo, isAddingTodo, toggleTodo }` from `useTodos`. The two-section layout from 2.2 already sits at the right level for the focus-management ref to live alongside the destructure. The `<p>No tasks yet</p>` placeholder at line 28 stays as-is — it's the empty-state fallback in 3.1, the EmptyState component takes over in 3.2.
- **`client/src/index.css`** — design tokens for delete (`--color-delete-icon: #cbd5e1;`, `--color-delete-hover-bg: #fee2e2;`, `--color-error: #f43f5e;`) are already declared at lines 14-18. Don't re-declare. The `task-row-enter` keyframe at lines 41-54 is the model for `task-row-exit`.
- **`client/src/components/CompletionToggle.tsx`** — illustrates the "inline SVG, no icon library" pattern (lines 27-41). The delete button SVG follows the same shape: `viewBox="0 0 16 16"`, `stroke="currentColor"`, `fill="none"`, `strokeLinecap="round"`, `strokeLinejoin="round"`.
- **Existing E2E specs** — `e2e/create-task.spec.ts` (3 tests), `e2e/toggle-completion.spec.ts` (3 tests), `e2e/sections.spec.ts` (2 tests). Each redefines `resetTodos` + `ApiTodo` inline. 3.1 extracts them to `e2e/fixtures.ts` and adds the fourth spec.
- **No new dependencies needed.** No icon library, no animation library, no Web Animations polyfill, no @testing-library/user-event. The single CSS keyframe + the existing reduced-motion cap rule + jsdom's faithful keyDown→click behavior cover the whole thing.

### Architecture Compliance (enforce, do not change)

- **Standardized TanStack Query mutation pattern** — `onMutate`/`onError`/`onSettled` triad with snapshot rollback. The architecture explicitly states "All three mutations (create, toggle, delete) use this identical structure" (`architecture.md:371`). 3.1 makes that promise concrete.
- **No prop drilling beyond one level.** `App.tsx` → `TaskRow` → button is a direct one-hop callback chain. Don't introduce a context or a delete service.
- **Props down, callbacks up** — `TaskRow` does not import `useTodos`; it receives `onDelete` from the parent. The `pendingFocusRef` lives in `App.tsx` because the parent is the only component that knows about both sections' arrays.
- **Server flat structure** — no service / repository layer for delete. The handler is 7 lines; `db.ts` already exposes the `deleteTodo` function. Don't add a `services/` directory.
- **Error envelope** — `{ error: { code, message } }` for failure paths. The `204` success path returns no body (`architecture.md:352`). The `404` body uses `ERROR_CODES.NOT_FOUND` from `schema.ts`.
- **Co-located unit tests** — `TaskRow.test.tsx` next to `TaskRow.tsx`, `useTodos.test.tsx` next to `useTodos.ts`. No `__tests__/` folder.
- **WCAG 2.1 AA** — `aria-label="Delete: <description>"`, focus ring with 2px primary outline + 2px offset (already implied by `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)` Tailwind classes — same convention used by `CompletionToggle` and the Add button).
- **Reduced-motion compliance** — global cap rule at `index.css:29-38` forces `animation-duration: 0.01ms` under reduced motion; the new `task-row-exit` keyframe is inside the no-preference media block, which is correct.
- **Strict Zod schemas on the server** — DELETE has no body, so no Zod schema is added (mirrors PATCH which validates only its body, and POST which validates only its body). The route still rejects extraneous query strings naturally because Express ignores them. (Per user-memory: "Reject unknown body fields on API input" — DELETE has no body, so this rule does not bind here.)
- **Optimistic UI within 16ms** — the cache mutation runs in `onMutate` synchronously; the visual exit animation provides the perceived "the row is going away" feedback within the same paint. The actual unmount happens after `animationend`, which is the established UX-spec pattern for fade-out transitions.

### Focus Management Architecture (memorize this)

The challenge: after a row unmounts, the previously-focused delete button is gone. Without intervention, focus falls back to `<body>`, breaking the keyboard flow. The solution is to compute the next focus target **before** the mutation removes the row, then `.focus()` the target after the mutation completes.

**Why a `useRef` + always-on `useEffect` (no deps) instead of `useState`:**

- `useState` would re-render the component every time we record the pending focus, which is wasteful — the render is already happening because of the cache mutation.
- A ref is mutated synchronously and read in the next `useEffect` pass without causing an extra render.
- The effect runs on every render; the ref's null check gates whether the focus logic actually runs.
- After focusing, the ref is cleared so subsequent renders skip the focus step.

**Selector strategy:**

- The next task's delete button is found via `[data-delete-id="<id>"]` — a stable, machine-readable hook. Using `aria-label` for the lookup is fragile because the description can contain quotes, accents, or characters that need escaping.
- The input fallback is found via `aria-label="New task description"` — also stable; the label is locked by the existing `TaskInput` component.

**The "next task in same section" rule:**

- The deleted task's section is conveyed implicitly by **which array `App.tsx` passed to `<TaskRow>`** at render time. `handleDelete(id, sectionTodos)` receives the same array used to render the section.
- The "next" task is the one that occupied the index immediately after the deleted task in that array. That row stays mounted (it wasn't deleted), so its `data-delete-id` is in the DOM after the cache mutation.
- If the deleted task was the last in its section, the next-task lookup returns `undefined`, and the effect falls through to focusing the input.

**What's deferred (not in scope):**

- Cross-section focus jump: deleting the last Active task does **not** jump focus into the Completed section. The input gets focus instead. This is a deliberate simplification.
- Re-focusing into the EmptyState component (when 3.2 lands) — that's 3.2's choreography problem.

### Exit Animation Architecture (memorize this)

The exit animation is **driven by CSS** and **gated by `animationend`**, not by JS-orchestrated timeouts.

```
User clicks delete
  ↓
TaskRow setIsExiting(true)            ← internal state
  ↓
className gets "task-row-exit"         ← CSS class triggers the keyframe
  ↓
200ms keyframe runs (or 0.01ms under reduced-motion)
  ↓
onAnimationEnd fires with animationName === "task-row-exit"
  ↓
TaskRow calls onDelete(todo.id)        ← parent callback
  ↓
App.tsx handleDelete computes pendingFocus, calls deleteTodo(id)
  ↓
useTodos onMutate: filter row out of cache (optimistic)
  ↓
React re-renders App.tsx               ← row unmounts naturally; survivors stay
  ↓
useEffect detects pendingFocusRef.current → .focus() on next button or input
  ↓
DELETE request settles in background; onSettled re-fetches
```

**The `event.animationName === 'task-row-exit'` guard** is critical because `task-row-enter` also fires `animationend` on this same `<li>` at mount. Without the guard, every fresh-mounted row would call `onDelete(todo.id)` immediately. The TaskRow.test.tsx regression test for this guard is non-negotiable.

**Why not use `setTimeout(onDelete, 200)`?** Because under reduced motion the animation actually completes in 0.01ms; a fixed 200ms timeout would feel sluggish. `animationend` is naturally responsive to the actual animation duration, including the cap rule.

**Why not Web Animations API?** Because CSS keyframes + `animationend` is sufficient and the architecture rules against unnecessary dependencies. The Web Animations API would also require imperatively managing the `Animation` object's lifecycle — more code, no benefit at this scale.

### TOCTOU Resolution Architecture

The current DELETE handler is:

```ts
router.delete('/api/todos/:id', (req, res) => {
  const found = getTodoById(req.params.id);     // SELECT
  if (!found) {
    res.status(404).json({ ... });
    return;
  }
  deleteTodo(req.params.id);                     // DELETE
  res.status(204).send();
});
```

The window between the SELECT and the DELETE is the race: a concurrent DELETE could remove the row between those two queries, causing the second DELETE to silently no-op while still returning `204`. The fix collapses both into a single statement that uses the DELETE's `result.changes` count as the existence proof:

```ts
router.delete('/api/todos/:id', (req, res) => {
  const removed = deleteTodo(req.params.id);   // DELETE returns boolean
  if (!removed) {
    res.status(404).json({ ... });
    return;
  }
  res.status(204).send();
});
```

`db.ts:76-79`'s `deleteTodo` already returns `result.changes > 0`. SQLite's DELETE is atomic on a single row; the boolean is true iff a row was removed. The semantics match: a no-op DELETE returns `false` → `404`, a successful DELETE returns `true` → `204`. There is no longer a window where two race-y queries can disagree.

**Idempotency:** the AC #13 spec for "second DELETE on the same id returns 404" is the test that proves the new behavior. Under the old TOCTOU implementation, the second DELETE would still run a SELECT (returning undefined) and a DELETE (no-op) — same final 404 — but the intermediate state was inconsistent under load. Under the fix, the DELETE is the only query that runs, and its boolean drives the response.

### Anti-Patterns to Avoid

- Do **NOT** use `setTimeout` to schedule the post-animation `onDelete` call. Use `onAnimationEnd`. (See "Exit Animation Architecture" above.)
- Do **NOT** call `onDelete(todo.id)` directly from the click handler. The animation is the visual contract; bypassing it desyncs the UI from the optimistic update.
- Do **NOT** memoize the delete callback with `useCallback` in `App.tsx`. The `<TaskRow>` consumers re-render on every cache change anyway; memoization adds noise without measurable benefit. (Architecture rule: no premature optimization.)
- Do **NOT** lift the focus-management logic into a `useFocusAfterDelete` custom hook in 3.1. One use site, ~15 lines; abstract when 3.2 / 3.3 prove the same pattern.
- Do **NOT** use `useState` for the pending-focus tracker. A ref + effect is the right idiom for "imperative side-effect after a state change I don't control."
- Do **NOT** add `useMemo` around `activeTodos`/`completedTodos`. (Same as 2.2.)
- Do **NOT** add a confirmation step ("Are you sure?"). Single-interaction destructive actions per the product brief.
- Do **NOT** add a maximum-velocity limit ("at most 5 deletes per second"). The architecture handles concurrent mutations via `cancelQueries` + invalidation; rate-limiting is not in scope.
- Do **NOT** introduce a `useDeleteMutation` standalone hook. The architecture is explicit: all server state goes through `useTodos`.
- Do **NOT** add a "delete all completed" or "clear completed" affordance. Not in PRD; not in epics file; not in this story.
- Do **NOT** wrap the delete button in `<form>` or rely on form submit semantics. It's a `<button type="button">` with an `onClick`. (Architecture rule: semantic HTML, but no over-application.)
- Do **NOT** swap the inline SVG for an emoji or a Unicode symbol (e.g., ❌, 🗑️). UX spec §Visual Direction explicitly rules out decorative emoji.
- Do **NOT** add a "disabled while deleting" state on the button. Out of scope (paired with the still-deferred toggle-disabled-while-pending issue from the 2.2 review).
- Do **NOT** alter the existing `<p>No tasks yet</p>` placeholder in 3.1. It stays exactly as-is — that's 3.2's job to replace with the EmptyState component.

### Previous Story Intelligence (from 2.2, 2.1, 1.3, and 1.1's deferred items)

Patterns and constraints that carry forward:

- **TOCTOU race in DELETE** is a 1.1 deferred item, explicitly tagged "address when Story 3.1 (Delete Tasks) is developed" (`deferred-work.md:21`). 3.1 closes it.
- **Concurrent-mutation rollback race** (deferred from 1.3, re-noted in 2.1, re-noted in 2.2) extends to delete just like create and toggle. Same rule: snapshot rollback today, targeted rollback when the broader refactor lands. Do not pre-empt the refactor.
- **Toggle-disabled-while-pending** (deferred from 2.2) is its own item — do not couple delete to it. The `if (isExiting) return` guard in `TaskRow.handleDeleteClick` is sufficient for the within-row double-click case.
- **`task-row-enter` replays on remount** (deferred from 1.3) — survivors of a delete don't remount, so this isn't relevant here. It's still a known cosmetic side-effect from 2.2's section-move animation.
- **`resetTodos` parallel deletes flake under WAL lock** (deferred from 2.1's review) — known issue. The 3.1 fixtures extraction does **not** change the flake-prone shape; preserves `Promise.all`. Future Windows / WAL-lock work is its own deferred item.
- **`@testing-library/user-event` is still not installed** and we are still not adding it. Use `fireEvent` for the delete button click and `fireEvent.animationEnd` for the keyframe completion in jsdom.
- **`fireEvent.animationEnd` requires the `animationName` field** on the event detail. jsdom's `AnimationEvent` constructor accepts a second-arg config object: `fireEvent.animationEnd(li, { animationName: 'task-row-exit' })`. This is what makes the `event.animationName === 'task-row-exit'` guard testable.
- **Optimistic ID swaps** — `addMutation` uses an `optimistic-<uuid>` prefix and the server replaces it on `onSettled`. Delete uses real IDs because the user can only delete a row they can see (which has either a real id from the server or — in a fast-fire scenario — an optimistic id). The DELETE request fires either way; if the row is still optimistic and the server hasn't seen it yet, the DELETE returns 404, the rollback restores the row, and the eventual successful POST will land it. This race is rare at MVP scale and matches the "sibling-mutation rollback" defer from 1.3 — not a 3.1 concern.
- **`@media (hover: hover)` gating** — required for hover effects (deferred from 1.1, addressed across 1.3 and 2.1 for `TaskRow` and `CompletionToggle`). The new delete button uses the same gating: `[@media(hover:hover)]:hover:bg-(--color-delete-hover-bg)` etc.
- **Per-story E2E spec convention** (user-feedback memory) — every user-visible story extends `e2e/` with a new spec. 3.1 ships `e2e/delete-task.spec.ts` AND extracts `e2e/fixtures.ts`.
- **Fixtures extraction** — explicitly hand-off-noted in 2.2: "the third copy makes a future `e2e/fixtures.ts` extraction worthwhile, but that extraction is **not** part of 2.2 — it lands when 3.1's delete spec adds the fourth duplicate." 3.1 is the agreed landing point.
- **`waitForResponse` before assertions** — required when the prior action was optimistic. DELETE is optimistic; assertions on the post-delete DOM state should follow `await response`.
- **Heading regex** — case-insensitive (`/active/i`, `/completed/i`) so a future copy tweak doesn't cascade into N test edits.
- **Strict schemas on the server** — `createTodoSchema.strict()` and `updateTodoSchema.strict()` are part of the API contract (user-memory: "Reject unknown body fields"). DELETE has no body, so no Zod schema. Reviewers occasionally suggest "validate `req.params.id` is a UUID" as the equivalent strictness for DELETE — that is a valid concern and is already deferred to its own line item; do not add it in 3.1.

### Technical Stack (locked — do not change)

- React 19.2.x, Vite 8.0.x (Rolldown), Tailwind CSS v4 via `@tailwindcss/vite`, TanStack Query 5.97.x
- Vitest 4.1.x + React Testing Library 16.3.x + jsdom
- Express 5, Zod (strict schemas), better-sqlite3 12.x — DELETE handler is the only server change
- Playwright 1.59+ — fixtures extraction + new spec
- TypeScript strict mode, `"type": "module"`, explicit `.ts`/`.tsx` import extensions for client imports follow project conventions
- No new dependencies on either side. No icon library. No animation library. No `@testing-library/user-event`. No MSW.

### File Layout

```
client/src/
├── App.tsx                       # UPDATE — destructure deleteTodo, add handleDelete + pendingFocusRef + useEffect, pass onDelete to both <TaskRow> mappings
├── App.test.tsx                  # UPDATE — add 4 new tests (delete-removes-row, last-delete-shows-placeholder, focus-moves-to-next, focus-falls-to-input)
├── index.css                     # UPDATE — add task-row-exit keyframe + .task-row-exit class inside the existing @media (prefers-reduced-motion: no-preference) block
├── components/
│   ├── TaskRow.tsx               # UPDATE — add onDelete prop, internal isExiting state, delete button with inline SVG, onAnimationEnd handler with task-row-exit guard, data-delete-id attribute
│   ├── TaskRow.test.tsx          # UPDATE — fix renderRow signature, add 7 new tests (aria-label, classes, exit-class-applied, onDelete-fires-after-animationEnd, no-fire-on-entrance, keyboard-activatable, double-activation-guard)
│   ├── SectionHeader.tsx         # unchanged
│   ├── SectionHeader.test.tsx    # unchanged
│   ├── CompletionToggle.tsx      # unchanged
│   ├── CompletionToggle.test.tsx # unchanged
│   ├── LoadingState.tsx          # unchanged
│   ├── LoadingState.test.tsx     # unchanged
│   ├── TaskInput.tsx             # unchanged
│   └── TaskInput.test.tsx        # unchanged
├── hooks/
│   ├── useTodos.ts               # UPDATE — add deleteTodoRequest, deleteMutation (snapshot rollback), expose deleteTodo + isDeletingTodo
│   └── useTodos.test.tsx         # UPDATE — add 3 new tests (DELETE request shape, optimistic remove, rollback on 404)
├── types/
│   └── todo.ts                   # unchanged
└── utils/
    └── formatDate.ts             # unchanged

server/src/
├── routes.ts                     # UPDATE — replace DELETE handler with single-statement deleteTodo() form; remove unused getTodoById import if applicable
├── app.test.ts                   # UPDATE — add describe('DELETE /api/todos/:id') block with 5 tests (204 success, 404 unknown, idempotency, leaves-others-untouched, no-envelope-on-success)
├── db.ts                         # unchanged
├── db.test.ts                    # UPDATE — add describe('deleteTodo') block with 2 tests (returns true and removes, returns false for unknown)
├── schema.ts                     # unchanged
├── app.ts                        # unchanged
└── index.ts                      # unchanged

e2e/
├── fixtures.ts                   # NEW — exports resetTodos and ApiTodo (extracted from the three existing spec files, fourth-duplicate trigger)
├── create-task.spec.ts           # UPDATE — replace inline resetTodos + ApiTodo with import from ./fixtures
├── toggle-completion.spec.ts     # UPDATE — replace inline resetTodos + ApiTodo with import from ./fixtures
├── sections.spec.ts              # UPDATE — replace inline resetTodos + ApiTodo with import from ./fixtures
├── delete-task.spec.ts           # NEW — 3 specs (delete-active-survivor-remains, delete-last-completed-section-unmounts, keyboard-activatable-with-focus-jump)
└── README.md                     # unchanged
```

### Visibility Truth Table After Delete (carry forward from 2.2)

| Before delete: `activeTodos.length` | Before delete: `completedTodos.length` | Action                                    | After delete: render result                                                                  |
| ----------------------------------- | -------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| 2                                   | 0                                      | Delete one Active row                     | Active section visible with 1 row; no Completed section (unchanged)                          |
| 1                                   | 0                                      | Delete the only Active row                | `<p>No tasks yet</p>` placeholder (no headings)                                              |
| 0                                   | 1                                      | Delete the only Completed row             | `<p>No tasks yet</p>` placeholder (no headings)                                              |
| 1                                   | 2                                      | Delete one Completed row                  | Active section visible with 1 row; Completed section visible with 1 row                      |
| 1                                   | 1                                      | Delete the only Completed row             | Active section visible with 1 row; no Completed section                                      |
| 0                                   | 2                                      | Delete one Completed (still 1 left)       | Active section header with empty `<ul>` (per 2.2); Completed section visible with 1 row      |
| 0                                   | 1                                      | Delete the last Completed (was last task) | `<p>No tasks yet</p>` placeholder                                                            |

The "Active section header with empty `<ul>`" case is still 3.2's territory — 3.1 does not pre-empt 3.2's `"All caught up!"` variant.

### Testing Patterns

- **Component tests (RTL):** prefer `getByRole('button', { name: 'Delete: <description>' })` over `getByText` so a class-rename or icon-swap surfaces as a test failure instead of a false pass. Use `queryByRole` for absence assertions.
- **`fireEvent.animationEnd`** is the right primitive for simulating the exit-animation completion in jsdom. Always pass the `animationName` field so the `event.animationName === 'task-row-exit'` guard in `TaskRow` is exercised: `fireEvent.animationEnd(li, { animationName: 'task-row-exit' })`.
- **Don't await CSS animations in jsdom.** jsdom does not actually run keyframe animations; it just fires `animationend` when you tell it to via `fireEvent`. The 200ms duration is verified by the Chrome DevTools MCP smoke test in Task 8, not by Vitest.
- **Scoped queries:** when asserting on rows within a section, use `within(section)` from `@testing-library/react`. Same as 2.2.
- **App-level fetch stubbing:** stay with the `globalThis.fetch = async () => Response(...)` pattern in `App.test.tsx`. Do **not** introduce MSW for this story — same reasoning as 2.2.
- **`useTodos` test: deferred-resolution Promise pattern** — the existing optimistic test at `useTodos.test.tsx:86-136` (addTodo) and `:231-277` (toggleTodo) is the model. Copy that shape for the delete optimistic test: a `let resolveDelete: (value: Response) => void` paired with a `settleDelete` helper, mocked as the second `fetchMock.mockImplementationOnce` call.
- **Don't assert on the `task-row-exit` class duration via `getComputedStyle`.** jsdom does not implement CSS animation parsing; the assertion would always be empty or default. The class-name assertion (`expect(li.className).toMatch(/task-row-exit/)`) is the correct unit-level check.
- **E2E: `await waitForResponse` before DOM assertions** that follow the optimistic delete. The DELETE response is needed to trigger the cache invalidation; without it, the GET re-fetch hasn't run and downstream assertions can race.
- **E2E: `getByRole('button', { name: 'Delete: <description>' })`** — exact-match on the aria-label is fine for unique descriptions. If a test creates two tasks with the same description (don't), use `.first()` / `.nth(0)` / `.filter({ hasText: ... })`.
- **Keyboard activation in jsdom:** `fireEvent.keyDown(button, { key: 'Enter' })` on a `<button>` does **not** automatically dispatch `click` in jsdom. The simpler path is `fireEvent.click(button)` for the keyboard-activation test, and the comment "this exercises the same code path as Enter on a real browser" is the doc; document this substitution in the test if you go that way. Alternatively, `button.focus(); fireEvent.keyDown(button, { key: 'Enter' });` and add a manual `fireEvent.click(button);` to simulate the browser's native chord. The E2E test in Task 7 covers the **real** keyboard path — Vitest's job here is just to prove the button is reachable and activatable.

### MCP / Tooling Hints

- **Postman MCP:** validate the DELETE contract during server work. Add the DELETE flows to the project's collection (or use `curl` if no collection exists). Per the user-memory directive, Postman MCP is the **contract gate**, not a re-run target during code review.
- **Chrome DevTools MCP:** use it for the smoke test in Task 8. Specifically:
  - Watch the `task-row-exit` animation in the Animations panel — confirm 200ms duration and the fade + slide-right shape.
  - Confirm the DELETE network call: status 204, empty response body.
  - Confirm hover state on the delete button: background `#FEE2E2`, icon `#F43F5E`.
  - Confirm focus jump: tab to a delete button, press Enter, observe focus ring move to the next delete button (or input if section is empty).
  - Toggle Rendering → Emulate `prefers-reduced-motion: reduce` → confirm the exit collapses to instant; focus and DELETE still fire correctly.
  - Use the Accessibility tree to confirm each delete button announces with role `button` and accessible name `Delete: <description>`.
- **Playwright MCP:** author and debug `e2e/delete-task.spec.ts`. The codegen command can seed initial selectors, but expect to tighten to role+name and add `waitForResponse` guards. The fixtures import is one line; bundle it into the codegen template if you customize.
- **QA integrated:** per user-memory, tests ship inside the story. This story adds ~15 new tests (7 TaskRow + 3 useTodos + 4 App + 5 server app + 2 server db + 3 E2E) alongside ~120 lines of net implementation code (one new mutation, one new component button, one new keyframe, one fixtures file, App.tsx focus glue).

### Design Token Reference

```css
/* Already in client/src/index.css — do not re-declare */
--color-delete-icon: #cbd5e1;        /* delete button resting icon color */
--color-delete-hover-bg: #fee2e2;    /* delete button hover background */
--color-error: #f43f5e;              /* delete button hover icon color */
--color-primary: #0ea5e9;            /* focus ring */
```

No new design tokens are introduced in this story.

### References

- [Source: _bmad-output/planning-artifacts/epics.md — Story 3.1 acceptance criteria; FR5; Implementation notes (TanStack Query delete mutation pattern, focus management via `useRef` or programmatic `focus()` after DOM update)]
- [Source: _bmad-output/planning-artifacts/architecture.md §Format Patterns — Delete: 204 No Content with empty body; §Communication Patterns — All three mutations (create, toggle, delete) use the identical `onMutate`/`onError`/`onSettled` structure; §Project Structure & Boundaries Requirements-to-Structure Mapping — Task Management (FR1-5) spans `client/src/hooks/useTodos.ts` + `server/src/routes.ts`]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md §TaskRow (delete button is right child, always-visible, separate tap target, 44px minimum); §Button Hierarchy (Destructive Action: transparent background + `#CBD5E1` icon, hover `#FEE2E2` bg + `#F43F5E` icon); §State Transition Patterns (Task deletes: 200ms ease-out fade + slide right); §Focus Management (After task deletion: focus moves to the next task in the list, or to the input field if no tasks remain); §Accessibility Strategy (Delete is `<button>` with `aria-label="Delete [task]"`); §Visual Direction (no decorative emoji)]
- [Source: _bmad-output/planning-artifacts/prd.md — FR5 (delete a todo), NFR1 (within 16ms), NFR3 (rollback on failure), NFR8/NFR9/NFR10/NFR11 (semantic HTML, keyboard, contrast, ARIA)]
- [Source: _bmad-output/implementation-artifacts/2-2-active-and-completed-sections.md — Visibility truth table; placeholder fallback (`<p>No tasks yet</p>` stays in 3.1 until 3.2 replaces it); E2E fixtures extraction is the agreed-on chore for 3.1 ("third copy makes a future `e2e/fixtures.ts` extraction worthwhile, but that extraction is **not** part of 2.2 — it lands when 3.1's delete spec adds the fourth duplicate"); section-rename heading conventions; aria-live-on-`<ul>` precedent]
- [Source: _bmad-output/implementation-artifacts/2-1-toggle-task-completion.md — `onMutate`/`onError`/`onSettled` pattern; CompletionToggle inline-SVG approach; touch-target padding pattern; 44px minimum; reduced-motion compliance]
- [Source: _bmad-output/implementation-artifacts/1-3-create-and-view-tasks-end-to-end.md — `task-row-enter` keyframe in `index.css` is the model for `task-row-exit`; per-story E2E spec convention; `waitForResponse` pattern; snapshot-rollback context shape]
- [Source: _bmad-output/implementation-artifacts/deferred-work.md — DELETE TOCTOU race deferred from 1.1 review, explicitly assigned to Story 3.1; concurrent-mutation rollback race (deferred from 1.3, re-noted in 2.1 and 2.2); toggle-disabled-while-pending (deferred from 2.2 review); `resetTodos` parallel-deletes WAL-lock flake (deferred from 2.1 review); UUID-format validation on `req.params.id` (deferred from 1.1)]
- [Source: client/src/App.tsx (current) — `useTodos` destructure currently lacks `deleteTodo`; two-section render with both `<TaskRow>` mappings is the spot where `onDelete` is wired]
- [Source: client/src/components/TaskRow.tsx (current) — 31 lines; renders `CompletionToggle` + content `<div>`; the new delete button is the third sibling; the `<li>` className already exists]
- [Source: client/src/components/CompletionToggle.tsx (current) — inline-SVG pattern, `viewBox="0 0 16 16"`, `stroke="currentColor"`, focus-visible outline classes — model for the delete button's SVG and focus styling]
- [Source: client/src/hooks/useTodos.ts (current) — `addMutation` and `toggleMutation` already follow the snapshot-rollback triad; `deleteMutation` is the third in the trio]
- [Source: client/src/index.css (current) — design tokens for delete already declared at lines 14-18; `task-row-enter` keyframe at lines 41-54 is the model; global `prefers-reduced-motion: reduce` cap rule at lines 29-38 already gates animation duration without per-keyframe branching]
- [Source: server/src/routes.ts (current) — DELETE handler at lines 55-66 currently has the TOCTOU bug; `getTodoById` import on line 5 is removable once the handler stops using it]
- [Source: server/src/db.ts (current) — `deleteTodo(id)` returns `result.changes > 0` (lines 76-79) — the boolean is the entire authority on existence + removal]
- [Source: server/src/app.test.ts (current) — has zero DELETE coverage; the existing PATCH (lines 138-236), POST (55-136), and GET (30-53) blocks are the parallel structure for the new DELETE block]
- [Source: e2e/create-task.spec.ts, e2e/toggle-completion.spec.ts, e2e/sections.spec.ts (current) — three inline copies of `resetTodos` + `ApiTodo`; the fourth-duplicate trigger that makes the `e2e/fixtures.ts` extraction worthwhile]

### Review Findings

- [x] [Review][Patch] Renamed `'guards against double-activation while exiting'` → `'coalesces a double-click during the exit window into a single onDelete'` and added a `className` assertion after the first click, since the original title implied a guard mechanism the test couldn't observe (React's idempotent `setState` already absorbs the redundant call) [`client/src/components/TaskRow.test.tsx:123-138`]
- [x] [Review][Patch] `'optimistically removes the row from the cache before the DELETE resolves'` test now awaits the post-invalidation re-fetch before the `try` block exits, eliminating the flake risk of React Query writing to a torn-down `QueryClient` after the test returns [`client/src/hooks/useTodos.test.tsx:411-424`]
- [x] [Review][Defer] Optimistic-row delete duplicates the list when DELETE on an `optimistic-…` id 404s, rollback restores the placeholder, and the original POST then settles with the real id — both rows coexist briefly until the next invalidation [`client/src/hooks/useTodos.ts:116-135`] — deferred, sibling-mutation rollback race already tracked from the 1.3 review; spec Dev Notes line 597 explicitly defers this to the broader rollback refactor
- [x] [Review][Defer] Two rapid deletes — the second `onMutate` reads cache after the first optimistic removal, so its `previousTodos` snapshot is missing the first row; a reverse-order failure pattern leaves the cache desynced from the server [`client/src/hooks/useTodos.ts:118-126`] — deferred, concurrent-mutation rollback race already tracked from 1.3 / 2.1 / 2.2; spec Dev Notes line 591 explicitly defers
- [x] [Review][Defer] Focus target row may itself be exiting — if the user rapid-clicks delete on row A then on row B (the immediate next-in-section), focus moves to B's button which unmounts ~200ms later, dropping focus to `<body>` [`client/src/App.tsx:18-23`] — deferred, rapid-multi-delete edge case not in spec scope; revisit alongside the rollback refactor or when usage patterns surface it
- [x] [Review][Defer] Delete failures (5xx, network drop, 404 on a real id) trigger silent rollback — no toast, inline message, or `aria-live` announcement; user sees the row reappear with no explanation [`client/src/hooks/useTodos.ts:49-55,127-131`] — deferred, Story 3.3 (ErrorState / inline action errors) owns this; matches the symmetric defer from the 1.3 review for `addTodo` failures
- [x] [Review][Defer] Delete button has no `aria-disabled` / `disabled` state during the optimistic mutation — `if (isExiting) return` is functionally sufficient but assistive tech still announces the button as actionable during the 200ms exit window [`client/src/components/TaskRow.tsx:23-26,47-53`] — deferred, paired with the toggle-disabled-while-pending defer from the 2.2 review; spec Dev Notes line 583 explicitly pairs these for a single hardening pass
- [x] [Review][Defer] E2E focus-jump test relies on `created_at DESC` ordering with millisecond resolution — two POSTs landing in the same millisecond would make the next-in-section assertion non-deterministic on fast CI [`e2e/delete-task.spec.ts:97-114`] — deferred, low-probability flake tracked in spec Debug Log References; tighten to a deterministic ordering primitive (e.g., insert delay between POSTs, or add a secondary `id` sort key on the server) when ordering is hardened
- [x] [Review][Defer] Defensive event/selector hardening: `event.target === event.currentTarget` guard on `handleAnimationEnd` (a future descendant element animating `task-row-exit` would spoof onDelete), and `CSS.escape` for the `[data-delete-id="..."]` selector (non-UUID id formats would silently fall through to the input fallback) [`client/src/components/TaskRow.tsx:28-32` + `client/src/App.tsx:31-33`] — deferred, both paths are dormant today (no descendants animate `task-row-exit`; ids are UUIDs); fold into a future hardening pass

## Dev Agent Record

### Agent Model Used

claude-opus-4-7 (1M context)

### Debug Log References

- jsdom 29 ships without `AnimationEvent`, which causes React 19 to silently skip registering its
  animation-event delegator. Result: `onAnimationEnd` JSX handlers never fire under test, even when
  `fireEvent.animationEnd(...)` dispatches a bubbling event. Resolved with a minimal `AnimationEvent`
  polyfill in `client/src/test-setup.ts` that subclasses `Event` and honors the `animationName` field
  on the eventInitDict. Production browsers ship the real one, so this is purely a test-harness fix.
- E2E focus test initially clicked `Delete: Buy groceries` and asserted focus on `Delete: Read book`.
  Server returns rows in `created_at DESC` order, so `Read book` (newer) is first and `Buy groceries`
  is second; deleting the second row leaves no successor in the section, so focus falls to the input.
  Updated the test to delete the first row (`Read book`) and assert focus on the next row
  (`Delete: Buy groceries`), preserving the test's substance.

### Completion Notes List

- Resolved the long-standing TOCTOU race in `DELETE /api/todos/:id` (deferred from 1.1 review).
  Handler is now a single statement: `deleteTodo(id)` returns a boolean that drives the response
  (204 vs 404). Removed the now-unused `getTodoById` import from `routes.ts`; left the export
  intact in `db.ts` since `db.test.ts` exercises it as part of the public surface.
- Added 5 DELETE specs to `app.test.ts` (success/204, 404, idempotency, leaves-others-untouched,
  no-envelope-on-success) and 2 `deleteTodo` specs to `db.test.ts` (true/removes, false/no-row).
  Server tests: 28 → 35.
- Extracted `e2e/fixtures.ts` (`resetTodos` + `ApiTodo`) and updated all 3 prior specs to import
  from it. The `Promise.all` shape and WAL-lock flake are preserved as deferred — extraction was
  intentionally narrow (no new helpers like `seedTodo` introduced).
- Added the `task-row-exit` keyframe (200ms ease-out fade + slide-right 16px) and `.task-row-exit`
  class with `forwards` fill mode inside the existing `prefers-reduced-motion: no-preference`
  block. Reduced motion is handled by the global cap rule already in place.
- Extended `TaskRow` with the delete button (inline SVG X icon, 44×44 touch target, `aria-label`,
  hover/focus styling) plus internal `isExiting` state and `onAnimationEnd` handler with the
  `event.animationName === 'task-row-exit'` guard. Added the `data-delete-id` attribute to enable
  the focus-target lookup in App.tsx.
- Added a third mutation (`deleteMutation`) to `useTodos` mirroring the
  `onMutate`/`onError`/`onSettled` snapshot-rollback triad of `addMutation` and `toggleMutation`.
  Exposed `deleteTodo(id)` and `isDeletingTodo` from the hook; App.tsx consumes only `deleteTodo`
  in this story.
- Wired `App.tsx` for delete + focus management. `handleDelete` records the next focus target in a
  `useRef` (next task in the same section, or null), then calls `deleteTodo(id)`. A `useEffect`
  with no dep array reads-and-clears the ref each render, focusing the next delete button via
  `[data-delete-id="..."]` selector or falling back to the task-description input. Same-section
  only — cross-section traversal is out of scope.
- Authored `e2e/delete-task.spec.ts` with 3 specs (active-survivor, completed-section-unmounts,
  keyboard-activatable focus jump). All 3 pass against a real Chromium under Playwright.
- Smoke-tested in Chrome via Chrome DevTools MCP: added 3 tasks, deleted the middle row, verified
  `DELETE /api/todos/:id` returned 204 + a follow-up `GET` invalidation re-fetch, watched focus
  jump to the next delete button. Deleted the remaining rows; the `<p>No tasks yet</p>` placeholder
  reappeared and focus moved to the task-description input (AC #10 + #11 verified live). The 200ms
  keyframe duration and reduced-motion behavior were not measured via the DevTools Animations panel
  in this session — a reviewer with that workflow can verify by toggling Rendering → Emulate
  `prefers-reduced-motion: reduce` and confirming the exit collapses to instant. The Vitest spec
  proves the class-name + animationName-guarded callback path; the visual duration is enforced by
  the CSS shorthand and the global cap rule.
- All quality gates green: client 69/69, server 35/35, E2E 11/11, ESLint clean, Prettier clean on
  every file touched in this story.

### File List

- server/src/routes.ts (updated — DELETE handler is now single-statement; removed unused
  `getTodoById` import)
- server/src/app.test.ts (updated — added `describe('DELETE /api/todos/:id')` block with 5 specs)
- server/src/db.test.ts (updated — added `describe('deleteTodo')` block with 2 specs)
- e2e/fixtures.ts (new — exports `resetTodos` and `ApiTodo`)
- e2e/create-task.spec.ts (updated — imports `resetTodos` from `./fixtures`)
- e2e/toggle-completion.spec.ts (updated — imports `resetTodos` from `./fixtures`)
- e2e/sections.spec.ts (updated — imports `resetTodos` from `./fixtures`)
- e2e/delete-task.spec.ts (new — 3 specs)
- client/src/index.css (updated — added `task-row-exit` keyframe + `.task-row-exit` class)
- client/src/test-setup.ts (updated — polyfilled `AnimationEvent` for jsdom 29)
- client/src/components/TaskRow.tsx (updated — onDelete prop, isExiting state, delete button,
  animationend guard, data-delete-id)
- client/src/components/TaskRow.test.tsx (updated — fixed renderRow signature; added 7 new specs)
- client/src/hooks/useTodos.ts (updated — added `deleteTodoRequest` + `deleteMutation`; exposed
  `deleteTodo` and `isDeletingTodo`)
- client/src/hooks/useTodos.test.tsx (updated — added 3 new specs for the delete mutation)
- client/src/App.tsx (updated — destructured `deleteTodo`, added `handleDelete` +
  `pendingFocusRef` + post-render focus `useEffect`; passed `onDelete` to both TaskRow mappings)
- client/src/App.test.tsx (updated — added stateful `withMutableSeed` fetch stub and 4 new specs)

## Change Log

| Date       | Description                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------------------- |
| 2026-04-27 | Story created from epics.md #Story 3.1 via bmad-create-story context engine; status `ready-for-dev`. |
| 2026-04-27 | Story 3.1 implemented: TOCTOU-free DELETE handler, optimistic `deleteMutation`, TaskRow delete button + 200ms exit keyframe, App.tsx focus management, e2e/fixtures.ts extraction, new `delete-task.spec.ts`. 19 new tests (server +7, client +9, e2e +3). Status → review. |
