# Story 2.2: Active and Completed Sections

Status: done

<!-- Note: Validation is optional. Run validate-create-story for a quality check before dev-story. -->

## Story

As a user,
I want my tasks organized into Active and Completed sections,
so that I can scan my list at a glance and understand what's done versus what still needs attention.

## Acceptance Criteria

1. **Given** the user has both active and completed tasks **When** the app renders the task list **Then** the active rows appear under an `"ACTIVE"` section header and the completed rows appear under a `"COMPLETED"` section header **And** the two sections are separated by 32px of vertical spacing (Tailwind `space-y-8` on the section container or equivalent `mt-8` on the Completed section).

2. **Given** an active task is toggled to completed **When** the optimistic update applies **Then** the task disappears from the Active section and appears in the Completed section in the same render cycle **And** the existing `task-row-enter` keyframe replays on remount in the new section, providing the "consistent animation timing" described in the UX spec — no new animation code is required in 2.2 (do **not** introduce a custom exit animation; that is explicitly deferred).

3. **Given** a completed task is toggled back to active **When** the optimistic update applies **Then** the task disappears from the Completed section and appears in the Active section using the same remount-replays-entrance behavior as AC #2.

4. **Given** the `SectionHeader` component is rendered **When** the user views it **Then** it renders an `<h2>` element styled as uppercase 14px semibold text in `--color-text-secondary` (`#64748B`) with `tracking-wide` letter-spacing **And** the `<h2>` carries an `id` so its parent `<section>` can reference it via `aria-labelledby`.

5. **Given** there are active tasks but **no** completed tasks **When** the app renders **Then** only the Active section is visible **And** the Completed section (header + list) is **not** mounted in the DOM (assert it is absent, not just hidden).

6. **Given** there are completed tasks but **no** active tasks **When** the app renders **Then** the Active section is still rendered with its `"ACTIVE"` header and an empty `<ul>` (the `"All caught up!"` active-empty placeholder is Story 3.2's responsibility — leaving the `<ul>` empty is correct for 2.2) **And** the Completed section is rendered with its `"COMPLETED"` header and the completed rows.

7. **Given** there are no todos at all (both lists empty) **When** the app renders **Then** the existing `"No tasks yet"` placeholder text from 2.1 continues to render — neither section header is shown — preserving the current behavior until Story 3.2 replaces it with the full `EmptyState` component.

8. **Given** any rendered task list `<ul>` (Active or Completed) **When** a screen reader inspects it **Then** the `<ul>` carries `aria-live="polite"` so that toggle-induced moves between sections are announced (per UX spec §Accessibility Strategy and the 2.1 dev-note pointing this affordance to 2.2).

9. **Given** the section logic is implemented **When** the unit/component test suite runs **Then** `SectionHeader.test.tsx` covers rendering, the `<h2>` semantic tag, the `id` attribute wiring, and the typography + color class tokens **And** `App.test.tsx` covers (a) both sections rendering when both lists are non-empty, (b) Completed-section absence when no completed tasks exist, (c) Active-section presence (header only) when only completed tasks exist, (d) the existing `"No tasks yet"` placeholder still rendering when there are zero todos, and (e) ordering — within each section, rows render in the same `created_at`-descending order the API returns.

10. **Given** Playwright is set up at the repo root **When** `npm run test:e2e` runs **Then** `e2e/sections.spec.ts` (new) drives a real browser through (a) creating two tasks, toggling one, and asserting the toggled task moves under the `"COMPLETED"` heading while the other remains under `"ACTIVE"`; (b) toggling the completed task back and asserting it returns to the Active section and the Completed heading disappears — extending the per-story E2E convention established in Story 1.3.

## Tasks / Subtasks

> **Scope boundary:** This story is **client render layer only** — no server, no schema, no new mutations. Build a tiny `SectionHeader` component, split the rendered list inside `App.tsx` into Active + Completed groups, wire `aria-labelledby` and `aria-live`, and prove section visibility logic through tests. It does **NOT** add `EmptyState` variants, exit animations between sections, delete buttons, error UX, or any server work — those belong to Stories 3.2, 3.1, and 3.3.
>
> **E2E scope in this story:** Per the convention from 1.3 and 2.1, add `e2e/sections.spec.ts` as a new spec alongside `e2e/create-task.spec.ts` and `e2e/toggle-completion.spec.ts`. Duplicate the `resetTodos` helper inline (the third copy makes a future `e2e/fixtures.ts` extraction worthwhile, but that extraction is **not** part of 2.2 — it lands when 3.1's delete spec adds the fourth duplicate, OR can be a small clean-up pass during 3.x review).

- [x] Task 1: Build the `SectionHeader` component (AC: #4, #9)
  - [x] Create `client/src/components/SectionHeader.tsx`
  - [x] Props (exact):
    ```ts
    interface SectionHeaderProps {
      id: string;
      children: ReactNode;
    }
    ```
  - [x] Render exactly:
    ```tsx
    <h2
      id={id}
      className="mb-4 text-sm font-semibold uppercase tracking-wide text-(--color-text-secondary)"
    >
      {children}
    </h2>
    ```
  - [x] Reuse the **identical** classes from the current `tasks-heading` `<h2>` in `App.tsx` (lines 25–30 of the current file). The visual contract is "uppercase 14px semibold in secondary text color" — `text-sm font-semibold uppercase tracking-wide text-(--color-text-secondary)` already encodes that. Do **not** invent new tokens or change spacing values
  - [x] Do **not** wrap the `<h2>` in any container — the parent `<section>` is the wrapper. SectionHeader is a leaf component
  - [x] Do **not** accept a `level` or `as` prop — the spec calls for `<h2>` specifically (h1 is the app title; sections are h2). Hard-code the tag
  - [x] Co-located test file `SectionHeader.test.tsx` — see Task 4 for coverage list

- [x] Task 2: Split the rendered list in `App.tsx` into Active + Completed sections (AC: #1, #2, #3, #5, #6, #7, #8)
  - [x] Open `client/src/App.tsx` and locate the existing `<section aria-labelledby="tasks-heading">` block (lines 24–44 of the current file)
  - [x] Replace it with the two-section layout below. The exact required structure:
    ```tsx
    {todos.length === 0 ? (
      <p className="py-8 text-center text-base text-(--color-text-secondary)">No tasks yet</p>
    ) : (
      <div className="space-y-8">
        <section aria-labelledby="active-heading">
          <SectionHeader id="active-heading">Active</SectionHeader>
          <ul aria-live="polite" className="space-y-2">
            {activeTodos.map((todo) => (
              <TaskRow
                key={todo.id}
                todo={todo}
                onToggle={(id, nextCompleted) => toggleTodo({ id, completed: nextCompleted })}
              />
            ))}
          </ul>
        </section>
        {completedTodos.length > 0 && (
          <section aria-labelledby="completed-heading">
            <SectionHeader id="completed-heading">Completed</SectionHeader>
            <ul aria-live="polite" className="space-y-2">
              {completedTodos.map((todo) => (
                <TaskRow
                  key={todo.id}
                  todo={todo}
                  onToggle={(id, nextCompleted) => toggleTodo({ id, completed: nextCompleted })}
                />
              ))}
            </ul>
          </section>
        )}
      </div>
    )}
    ```
  - [x] Compute the two arrays once per render, just before the return JSX:
    ```ts
    const activeTodos = todos.filter((t) => !t.completed);
    const completedTodos = todos.filter((t) => t.completed);
    ```
  - [x] **Visible label is `Active` / `Completed` (capitalized, not all-caps)** — the `uppercase` Tailwind class transforms the rendering to `ACTIVE` / `COMPLETED`. The component children stay properly cased so screen readers announce them as `"Active"` / `"Completed"`, not `"A C T I V E"` (some screen readers spell out CSS-uppercased strings letter-by-letter; pre-uppercased text in markup avoids that)
  - [x] **Heading IDs** are `active-heading` and `completed-heading` (per the canonical example in `architecture.md` §Semantic HTML structure)
  - [x] **Order within each section** is preserved from the `todos` array — `Array.prototype.filter` preserves order, so `created_at`-DESC from the API flows through naturally. Do **not** add a secondary sort
  - [x] **`aria-live="polite"`** goes on each `<ul>`, not the `<section>` — placing it on the list lets screen readers announce row mutations (add/remove on toggle) without re-announcing the heading
  - [x] Keep the surrounding chrome unchanged: the `<TaskInput>`, `<LoadingState>`, `isError` branch, and the title `<h1>` all stay exactly as they are
  - [x] Remove the previous `tasks-heading` `<h2>` and its single `<section aria-labelledby="tasks-heading">` wrapper — they are fully replaced by the two-section structure above
  - [x] Do **not** keep `tasks-heading` as a third "fallback" header. There are exactly two section headings now: `active-heading` and `completed-heading`
  - [x] Do **not** memoize `activeTodos`/`completedTodos` with `useMemo` — the lists are tiny and the filter is O(n) on a small `n`. `useMemo` adds noise without measurable benefit at MVP scale (architecture's "no premature optimization" principle)
  - [x] Do **not** introduce a `<TaskList>` wrapper component to dedupe the two `<section>` blocks. Inline duplication of ~10 lines is cheaper than a new component layer right now; if Story 3.2 needs the same wrapper for empty-state choreography, extract it then

- [x] Task 3: Update existing `App.test.tsx` (AC: #9 a–e)
  - [x] Open `client/src/App.test.tsx`. The current file mocks `globalThis.fetch` to return `[]` from `GET /api/todos` in `beforeEach`. Continue using that pattern; per-test cases override it via `globalThis.fetch = async () => jsonResponse(...)` inside the test
  - [x] **Reuse**, do not redefine, the existing `renderWithProviders()` helper. It already wires `QueryClientProvider` correctly
  - [x] Add a small inline helper at the top of the file (next to the existing imports) for typed seeded responses:
    ```ts
    function withSeed(todos: Todo[]) {
      globalThis.fetch = async () =>
        new Response(JSON.stringify(todos), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
    }
    ```
    Import `Todo` from `./types/todo`
  - [x] **Keep** the three existing tests (title, loading state, main element) untouched
  - [x] **Add** these new tests inside the existing `describe('App', ...)` block:
    - `renders both Active and Completed section headers when both lists are non-empty` — call `withSeed([{active}, {completed}])`, render, `await screen.findByRole('heading', { level: 2, name: /active/i })`, then `expect(screen.getByRole('heading', { level: 2, name: /completed/i })).toBeInTheDocument()`
    - `does not render the Completed section when there are no completed tasks` — seed with one active todo, render, await loading to clear (`await screen.findByRole('heading', { level: 2, name: /active/i })`), assert `screen.queryByRole('heading', { level: 2, name: /completed/i })` is `null`
    - `renders the Active section header even when all tasks are completed` — seed with one completed todo, render, await any heading to appear, assert both `Active` and `Completed` `<h2>` headings render. Assert the Active section's `<ul>` is empty: `expect(screen.getAllByRole('list')[0].children).toHaveLength(0)` (or scope to the Active section via `within(section)`)
    - `still renders the "No tasks yet" placeholder when there are zero todos` — seed with `[]`, render, await for fetch to settle (e.g., `await waitForElementToBeRemoved(screen.queryByRole('status'))` or use `findByText`), assert `screen.getByText('No tasks yet')` is present and **no** `<h2>` headings (other than the `bmad-todo` `<h1>`) are in the DOM
    - `preserves the API response order within each section` — seed with three rows (mixed completed states, in a specific `created_at`-DESC order), render, find each section's `<ul>` and assert `getAllByRole('listitem')` within each section appears in the seeded order. Use `within(section)` from `@testing-library/react` to scope queries
  - [x] **Do not** assert on `aria-live="polite"` in `App.test.tsx` — the heading-presence and list-presence tests already prove the `<ul>` renders. A separate `aria-live` attribute assertion is duplicative; the structural test in Task 5 (Playwright role-based locators) is the integration check
  - [x] **Do not** add a test that toggles a task and asserts it moved between sections inside `App.test.tsx`. RTL + jsdom + TanStack Query + an animated remount is an awkward integration test — the move-between-sections behavior is owned by the E2E spec in Task 5 (Playwright drives the real DOM transition). The unit tests verify the **render contract**; E2E verifies the **behavior**

- [x] Task 4: Add `SectionHeader.test.tsx` (AC: #9)
  - [x] Create `client/src/components/SectionHeader.test.tsx`
  - [x] Tests:
    - `renders an h2 element` — `render(<SectionHeader id="x">Active</SectionHeader>)`, `expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Active')`
    - `applies the id attribute so a parent <section> can reference it via aria-labelledby` — render with `id="active-heading"`, assert `screen.getByRole('heading', { level: 2 }).getAttribute('id') === 'active-heading'`
    - `applies the typography and color tokens required by the UX spec` — assert the `<h2>`'s `className` matches `/text-sm/`, `/font-semibold/`, `/uppercase/`, `/tracking-wide/`, `/text-\(--color-text-secondary\)/` (one expectation per regex, or one combined regex — either is fine)
    - `accepts arbitrary children` — render with `<span>Done</span>` inside, assert the inner `<span>` is in the document via `getByText('Done')` and that its parent is the `<h2>`
  - [x] Use `@testing-library/react` only — no `user-event`, no `fireEvent` (this component has no interactivity)
  - [x] No `vi.fn()` or mocking needed

- [x] Task 5: Add the E2E spec `e2e/sections.spec.ts` (AC: #10)
  - [x] Create `e2e/sections.spec.ts`. Copy the `resetTodos` helper and the `ApiTodo` interface verbatim from `e2e/toggle-completion.spec.ts:1-17` (third duplicate; defer the shared-fixture extraction per the scope note above)
  - [x] Suite name: `'Active and Completed sections'`
  - [x] Test 1 — **"renders Active and Completed section headers when both lists are populated"**:
    1. Visit `/`
    2. Add two tasks via the input — `"Buy groceries"` then `"Read book"` — waiting for each POST response (use the `waitForResponse` pattern from `create-task.spec.ts:45-49`)
    3. Toggle the first task ("Buy groceries") to completed; wait for the PATCH `{ completed: true }` response (reuse the `toggle-completion.spec.ts` PATCH-wait pattern)
    4. Assert the Active heading is visible: `await expect(page.getByRole('heading', { name: /active/i, level: 2 })).toBeVisible()`
    5. Assert the Completed heading is visible: `await expect(page.getByRole('heading', { name: /completed/i, level: 2 })).toBeVisible()`
    6. Scope queries by section to assert distribution. Locate each section by `aria-labelledby` (Playwright supports this via `page.locator('section[aria-labelledby="active-heading"]')`):
       ```ts
       const activeSection = page.locator('section[aria-labelledby="active-heading"]');
       const completedSection = page.locator('section[aria-labelledby="completed-heading"]');
       await expect(activeSection.getByRole('listitem').filter({ hasText: 'Read book' })).toBeVisible();
       await expect(completedSection.getByRole('listitem').filter({ hasText: 'Buy groceries' })).toBeVisible();
       await expect(activeSection.getByRole('listitem').filter({ hasText: 'Buy groceries' })).toHaveCount(0);
       await expect(completedSection.getByRole('listitem').filter({ hasText: 'Read book' })).toHaveCount(0);
       ```
  - [x] Test 2 — **"toggling a completed task back to active hides the Completed section"**:
    1. Visit `/`, add one task ("Buy groceries"), wait for POST
    2. Click the toggle, wait for PATCH `{ completed: true }`
    3. Assert the Completed heading is visible
    4. Click the toggle again, wait for PATCH `{ completed: false }`
    5. Assert the Active heading is visible AND the Completed heading is **not** in the DOM: `await expect(page.getByRole('heading', { name: /completed/i, level: 2 })).toHaveCount(0)`
  - [x] **Do not** E2E-test ordering, `aria-live`, the 32px gap measurement, or the `text-sm`/`uppercase` styling — those are component-level concerns covered by Tasks 3 & 4. The E2E suite's job is the integration seam: toggle → re-render → tasks land in the right section
  - [x] Use Playwright MCP to author and debug this spec (per tooling preference)

- [x] Task 6: Quality gates (AC: #9, #10 + general)
  - [x] `npm test -w client` — all client tests pass (existing 46 from 2.1 + your additions: 4 in `SectionHeader.test.tsx` + 5 in `App.test.tsx` = ~55 total)
  - [x] `npm test -w server` — server tests still pass (28 from 2.1; this story adds **zero** server tests because there are zero server changes)
  - [x] `npm run test:e2e` — all E2E specs pass (existing 6 from 2.1 + 2 new in `sections.spec.ts` = 8 tests)
  - [x] `npm run lint` — zero errors
  - [x] `npm run format` — no diff after running
  - [x] Smoke-test in the browser via Chrome DevTools MCP: `npm run dev` → visit dev URL → add three tasks → toggle one → verify the Active and Completed headings appear with the toggled task under Completed → toggle it back → verify Completed heading disappears → toggle two tasks completed → verify Completed shows both, in `created_at`-DESC order → check that the existing 200ms `task-row-enter` fade+slide replays when a task moves between sections (it should, because the row remounts under a different `<ul>` parent) → toggle `prefers-reduced-motion: reduce` in DevTools Rendering → toggle a task and verify the move is instant (no entrance animation) → tab through the page and verify focus order: input → Add button → Active toggles top-to-bottom → Completed toggles top-to-bottom (no delete buttons yet — those land in 3.1)
  - [x] If Chrome DevTools MCP is unavailable in this session, document the substitute coverage in Completion Notes (the Playwright suite + manual `curl` against the live dev server, mirroring the 2.1 fallback) and explicitly call out which visual checks were **not** verified so the reviewer can run them before merge

## Dev Notes

### Scope Reality Check — READ FIRST

This is a **client-render-layer-only** story. Zero server changes, zero schema changes, zero new mutations. The story exists because Story 2.1 left the toggle wired but rendered all rows in a single flat list under a `"Tasks"` heading; Story 2.2 is what splits that flat list into the two semantically-distinct sections the UX spec calls for from Day 1.

Explicitly **OUT OF SCOPE** (each belongs to a later story — do not pull them in):

- `EmptyState` component with `"No tasks yet — type one above…"` / `"All caught up!"` variants and fade-in/out transitions → **Story 3.2.** In 2.2, the existing `<p>No tasks yet</p>` placeholder stays as-is, and the active-empty state (when only completed tasks exist) renders an empty `<ul>` under the Active heading.
- Delete button on `TaskRow`, exit animation, `deleteTodo` mutation, focus management after deletion → **Story 3.1.**
- `ErrorState` component with retry button, inline action-failure messages → **Story 3.3.**
- Custom **exit animation** when a row leaves a section before re-entering the other (i.e., a "fly between sections" choreography). The existing `task-row-enter` keyframe replays on remount — that is the consistent animation timing the UX spec asks for. Do **not** invent a `task-row-exit` keyframe in 2.2; if a reviewer wants choreographed exits, that's a 3.x tuning pass, not 2.2.
- `useMemo` / `useCallback` micro-optimization. Filter calls on small arrays do not justify the noise.
- Section-collapse interactions (e.g., a Completed-section disclosure toggle). Not in the UX spec.
- Per-section task counts (e.g., `"Active (3)"`). The UX spec explicitly removed count badges in §Hybrid visual direction (Direction 3 footer/count was rejected as editorializing).

### Current Baseline (verified 2026-04-24)

- **`client/src/App.tsx`** currently destructures `{ todos, isLoading, isError, addTodo, isAddingTodo, toggleTodo }` from `useTodos()` and renders a single `<section aria-labelledby="tasks-heading"><h2 id="tasks-heading">Tasks</h2><ul>{todos.map(...)}</ul></section>`. The `tasks-heading` block is what 2.2 replaces with the two-section structure.
- **`client/src/App.test.tsx`** has three tests (title, loading state, main element) and a `beforeEach` that stubs `globalThis.fetch` to return `[]`. None of them currently assert on the section heading text — so the "Active"/"Completed" rename does not break existing assertions; you are **adding** five new tests, not modifying old ones.
- **`client/src/components/TaskRow.tsx`** is unchanged from 2.1. It already renders the `CompletionToggle` and the completed-variant styling. **Do not modify TaskRow in 2.2** — section grouping is App-level, not row-level.
- **`client/src/hooks/useTodos.ts`** is unchanged from 2.1. Returns `{ todos, isLoading, isError, error, addTodo, isAddingTodo, toggleTodo, isTogglingTodo }`. **Do not modify useTodos in 2.2.**
- **`client/src/index.css`** is unchanged. The `task-row-enter` keyframe inside `@media (prefers-reduced-motion: no-preference)` is what plays on remount when a row moves between sections. **Do not modify index.css in 2.2.**
- **Existing E2E specs** are `e2e/create-task.spec.ts` (3 tests) and `e2e/toggle-completion.spec.ts` (3 tests). Both define a local `resetTodos` helper and a local `ApiTodo` interface — duplicate, not shared. 2.2 adds the third copy in `e2e/sections.spec.ts`; that's intentional duplication per the per-story E2E convention from 1.3.
- **No new dependencies needed** on either side.

### Architecture Compliance (enforce, do not change)

- **`<section aria-labelledby={id}>` + `<h2 id={id}>` is the canonical pattern.** From `architecture.md` and the UX spec's semantic HTML reference example. Use `id="active-heading"` and `id="completed-heading"` to match the canonical example exactly.
- **`<h2>` is the correct heading level.** `<h1>` is the app title. Section headers are siblings under `<main>`, so `<h2>` is the right landmark level.
- **`aria-live="polite"` belongs on the `<ul>`, not the `<section>`.** Putting it on the section would trigger re-announcements of the heading every time a row changes; on the `<ul>` it announces only the list mutations, which is what we want.
- **No new state management.** The two arrays (`activeTodos`, `completedTodos`) are derived from the existing `todos` array on every render. No `useState`, no `useReducer`, no Context. Filtering is the entire mechanism.
- **No filter call indirection.** Don't extract `filterActive(todos)` / `filterCompleted(todos)` helpers; inline `todos.filter((t) => !t.completed)` and `todos.filter((t) => t.completed)` are the architecture's preferred density at this scale (anti-pattern: "Creating a `utils/` or `helpers/` grab-bag").
- **Components are self-contained but composable.** `SectionHeader` does **not** wrap itself in a `<section>` — the parent owns the `<section>`. This matches how `TaskRow` renders just the `<li>` and leaves the `<ul>` to the parent.
- **WCAG 2.1 AA.** The two `<h2>` landmarks improve screen reader navigability (NVDA/VoiceOver users can press `H` or `2` to jump between section heads). The `aria-live="polite"` regions announce mutations. No new contrast or keyboard concerns — there are no new interactive elements in 2.2.
- **Reduced motion.** The existing global `@media (prefers-reduced-motion: reduce)` cap rule already handles the `task-row-enter` replays. No JS branching needed.

### Section Structure (verbatim — copy from this block)

```tsx
{todos.length === 0 ? (
  <p className="py-8 text-center text-base text-(--color-text-secondary)">No tasks yet</p>
) : (
  <div className="space-y-8">
    <section aria-labelledby="active-heading">
      <SectionHeader id="active-heading">Active</SectionHeader>
      <ul aria-live="polite" className="space-y-2">
        {activeTodos.map((todo) => (
          <TaskRow
            key={todo.id}
            todo={todo}
            onToggle={(id, nextCompleted) => toggleTodo({ id, completed: nextCompleted })}
          />
        ))}
      </ul>
    </section>
    {completedTodos.length > 0 && (
      <section aria-labelledby="completed-heading">
        <SectionHeader id="completed-heading">Completed</SectionHeader>
        <ul aria-live="polite" className="space-y-2">
          {completedTodos.map((todo) => (
            <TaskRow
              key={todo.id}
              todo={todo}
              onToggle={(id, nextCompleted) => toggleTodo({ id, completed: nextCompleted })}
            />
          ))}
        </ul>
      </section>
    )}
  </div>
)}
```

### Visibility Truth Table (memorize this)

| `activeTodos.length` | `completedTodos.length` | What renders                                                                  |
| -------------------- | ----------------------- | ----------------------------------------------------------------------------- |
| 0                    | 0                       | `<p>No tasks yet</p>` placeholder (no headings)                               |
| > 0                  | 0                       | Active section only (header + populated `<ul>`)                               |
| 0                    | > 0                     | Active section (header + **empty `<ul>`**) AND Completed section (populated)  |
| > 0                  | > 0                     | Both sections, populated                                                      |

The "Active section with empty `<ul>`" case is the spot where Story 3.2 will later inject the `"All caught up!"` `EmptyState` variant. Do not pre-empt that — leaving the `<ul>` empty in 2.2 is the correct intermediate state.

### Animation Behavior (no new code required)

When a user toggles a task:

1. The `toggleTodo` mutation flips `completed` on the optimistic cache row (via the `onMutate` triad established in 2.1).
2. React re-renders `App.tsx`. The filter classifies the row into the other section.
3. The `<TaskRow>` unmounts from its previous `<ul>` and mounts under the new section's `<ul>` (different parent → React's reconciliation treats it as unmount/mount, not move).
4. The `task-row-enter` keyframe (inside `@media (prefers-reduced-motion: no-preference)`) fires on the new mount: 200ms fade + slide from top.
5. Reduced-motion users get an instant transition because the global cap rule overrides `animation-duration` to `0.01ms`.

This is the "consistent animation timing" the UX spec asks for. **Do not** add a custom exit animation — the toggle's own 300ms `toggle-check-pop` plus the row's 200ms entrance is the complete visual choreography for 2.2. If 3.2's empty-state work needs choreographed sequencing (`exit completes → 100ms gap → empty-state fade-in`), that's where the explicit exit keyframe would land.

There is one cosmetic side-effect to acknowledge: when a row moves between sections, the entrance animation replays. That same replay-on-remount caveat is already documented in `_bmad-output/implementation-artifacts/deferred-work.md` (from the 1.3 review) — re-mount-replay is accepted behavior and not a bug.

### Ordering — Why `created_at`-DESC Within Each Section Is Correct

The data model only stores `created_at` (no `completed_at`, no `position`). When you toggle a task, its `created_at` is unchanged, so the API's `created_at`-DESC ordering naturally keeps it among its temporal peers in the new section. Older completed tasks land below newer completed tasks. That matches the UX spec's "list scanning" goal — the user sees their work in the order they captured it.

If a future story wants completion order ("most recently completed at top of Completed"), that requires schema work (`completed_at TEXT`) plus server changes. **Do not** sort by anything except `created_at` in 2.2.

### Anti-Patterns to Avoid

- Do **NOT** create a `<TaskList>` wrapper component to dedupe the two `<section>` blocks. Inline duplication (~10 lines per section) is cheaper than a new component layer right now.
- Do **NOT** add `useMemo` around `activeTodos`/`completedTodos`. The lists are tiny and the filter is O(n).
- Do **NOT** change `TaskRow.tsx` to know about its section. The row is section-agnostic; the parent decides where it appears.
- Do **NOT** add a `completed_at` field, a `position` field, or any sort logic beyond what `created_at`-DESC already provides.
- Do **NOT** add a custom `task-row-exit` keyframe in `index.css`. The remount-replay of `task-row-enter` is the spec's "consistent animation timing".
- Do **NOT** wrap `SectionHeader` children in any styling element (no `<span className="...">`). The `<h2>` itself carries the typography classes; children are passed straight through.
- Do **NOT** put `aria-live` on the `<section>` — it should be on each `<ul>` so heading content isn't re-announced on every list mutation.
- Do **NOT** convert the `Active` / `Completed` literal strings into a constant or i18n key. The MVP has no i18n surface; literal strings are correct.
- Do **NOT** add a separator `<hr>` between sections. The 32px gap (`space-y-8` on the container) is the visual separator; an `<hr>` adds DOM noise without UX value.
- Do **NOT** test the move-between-sections behavior in `App.test.tsx` (jsdom + animation + TanStack Query is awkward). E2E owns the behavior assertion.

### Previous Story Intelligence (from 2.1 and 1.3)

Patterns and learnings that carry forward:

- **Strict schema on the server** — `updateTodoSchema.strict()` from 2.1 still applies. 2.2 doesn't touch the server, but if you find yourself temptedly adding a `position` field to PATCH bodies, the strict schema would reject it anyway.
- **Snapshot-rollback pattern (TanStack Query)** is unchanged. 2.2 inherits the `addMutation` and `toggleMutation` from `useTodos.ts`; it does not extend or modify them. The known concurrent-mutation rollback limitation (deferred from 1.3 and re-noted in 2.1) is irrelevant here because 2.2 adds zero new mutations.
- **Heading rename precedent** — 2.1 renamed `"Active"` → `"Tasks"` (and `active-heading` → `tasks-heading`) when collapsing sections. 2.2 reverses that rename (`"Tasks"` → split into `"Active"` + `"Completed"`, with `tasks-heading` removed and `active-heading` + `completed-heading` introduced).
- **`App.test.tsx` deliberately did not assert on the heading text** in 2.1, so the rename is non-breaking — but 2.2 is the right time to start asserting on heading presence as a structural contract (Task 3).
- **Co-location** — `SectionHeader.test.tsx` lives next to `SectionHeader.tsx`. No `__tests__/` folder.
- **`@testing-library/user-event` is still not installed** and we are still not adding it. Use `fireEvent` only when you need an interaction; `SectionHeader` has zero interactions, so no event util at all is needed for its tests.
- **Playwright `reuseExistingServer` was removed** — do not re-introduce it. The webServer config owns its isolated `DATABASE_PATH` per `playwright.config.ts`.
- **`waitForResponse` before assertions or page reloads** is required when the prior action was optimistic (POST/PATCH).
- **`ESLint`'s `no-unused-vars` honors `^_` prefix.** Use it for unused callback args (e.g., the unused `_index` in a `.map`).
- **Per-story E2E spec convention** (user feedback memory): every user-visible story extends `e2e/` with a new spec. 2.2 ships `e2e/sections.spec.ts`.

### Technical Stack (locked — do not change)

- React 19.2.x, Vite 8.0.x (Rolldown), Tailwind CSS v4 via `@tailwindcss/vite`, TanStack Query 5.97.x
- Vitest 4.1.x + React Testing Library 16.3.x + jsdom
- Express 5, Zod (strict schemas), better-sqlite3 — server-side **completely unchanged** in 2.2
- Playwright 1.59+ — E2E unchanged
- TypeScript strict mode, `"type": "module"`, explicit `.ts`/`.tsx` import extensions for client imports follow project conventions
- No new dependencies on either side. No icon library. No animation library.

### File Layout

```
client/src/
├── App.tsx                       # UPDATE — split <section aria-labelledby="tasks-heading"> into Active + Completed sections; render placeholder unchanged when todos.length === 0
├── App.test.tsx                  # UPDATE — add 5 new tests (both-headings, no-completed, all-completed, zero-todos, ordering); keep existing 3 tests
├── index.css                     # unchanged — task-row-enter already exists and is reused
├── components/
│   ├── SectionHeader.tsx         # NEW — leaf component rendering <h2 id={id} className="...">{children}</h2>
│   ├── SectionHeader.test.tsx    # NEW — tag, id, typography classes, children passthrough
│   ├── TaskRow.tsx               # unchanged
│   ├── TaskRow.test.tsx          # unchanged
│   ├── CompletionToggle.tsx      # unchanged
│   ├── CompletionToggle.test.tsx # unchanged
│   ├── LoadingState.tsx          # unchanged
│   ├── LoadingState.test.tsx     # unchanged
│   ├── TaskInput.tsx             # unchanged
│   └── TaskInput.test.tsx        # unchanged
├── hooks/
│   ├── useTodos.ts               # unchanged
│   └── useTodos.test.tsx         # unchanged
├── types/
│   └── todo.ts                   # unchanged
└── utils/
    └── formatDate.ts             # unchanged

server/                            # ENTIRELY UNCHANGED — no server changes in 2.2

e2e/
├── create-task.spec.ts           # unchanged
├── toggle-completion.spec.ts     # unchanged
├── sections.spec.ts              # NEW — 2 specs covering both-sections-render and toggle-back-hides-completed
└── README.md                     # unchanged
```

### Testing Patterns

- **Component tests (RTL):** prefer `getByRole('heading', { level: 2, name: /active/i })` over `getByText` so a class-rename or tag-change surfaces as a test failure rather than a false pass. Use `queryByRole` for absence assertions (returns `null` instead of throwing).
- **Scoped queries:** when you need to assert on rows within a specific section, use `within(section)` from `@testing-library/react` to bound the query. Example:
  ```ts
  import { within } from '@testing-library/react';
  const activeSection = screen.getByRole('region', { name: /active/i });
  // Note: <section> with aria-labelledby gets implicit role="region" only when it has an accessible name
  expect(within(activeSection).getAllByRole('listitem')).toHaveLength(2);
  ```
  If `screen.getByRole('region', ...)` doesn't find the section reliably (some RTL versions are picky about implicit roles on `<section>`), fall back to `container.querySelector('section[aria-labelledby="active-heading"]')` and pass that into `within`.
- **App-level fetch stubbing:** stay with the existing `globalThis.fetch = async () => Response(...)` pattern in `App.test.tsx`. Do **not** introduce MSW for this story — the existing pattern already works and adding MSW is a 6+ file refactor that has no payoff at this scale.
- **Animation tests are not jsdom-friendly.** Do not write a Vitest test for `task-row-enter` replaying on remount. The Playwright suite (which runs against a real Chromium) is the right place to verify animations, and even there, the right test is "the row appears in the right section after toggle", not "the keyframe fires for 200ms". Animation timing is verified manually in the smoke test.
- **Aria-label / heading regex:** use case-insensitive regex (`/active/i`, `/completed/i`) so a future copy tweak (`"Active Tasks"` etc.) doesn't cascade into N test edits.
- **Fast filter checks:** the ordering test in Task 3 should seed three rows with **distinct** `created_at` strings and assert the rendered listitem text matches that order. Do not rely on `Array.prototype.sort` ordering invariants in JavaScript runtimes; the rows are already in insertion order from the API and the filter preserves that order.

### MCP / Tooling Hints

- **Postman MCP:** Not applicable in 2.2 — no server work. Skip.
- **Chrome DevTools MCP:** use it for the smoke test in Task 6. Specifically:
  - Verify the two `<h2>` headings render with the Active visible (and Completed conditional)
  - Verify the 32px gap between sections (Computed style on the wrapper `div.space-y-8` — Tailwind compiles this to `margin-top: 2rem` on the second child)
  - Toggle a task and watch the row remount in the new section — the `task-row-enter` keyframe should play on remount (DevTools Animations panel makes this obvious)
  - Open the Rendering tab → enable `Emulate CSS media feature prefers-reduced-motion: reduce` → toggle a task and verify the row appears instantly in the new section (no fade/slide)
  - Use the Accessibility tree panel to confirm both `<section>` elements expose accessible names (`"Active"` / `"Completed"`) and the lists carry the `live="polite"` property
- **Playwright MCP:** use it to author and debug `e2e/sections.spec.ts`. The `codegen` command can seed initial selectors, but expect to tighten to role+name and add `waitForResponse` guards yourself. Reuse the `resetTodos` pattern verbatim.
- **QA integrated:** per user memory, tests ship inside the story. This story adds ~9 new tests (4 SectionHeader + 5 App + 2 E2E) alongside ~30 lines of net implementation code (one new component, one rewritten section block in App.tsx).

### Design Token Reference

```css
/* Already in index.css — do not re-declare */
--color-text-secondary: #64748b; /* SectionHeader text color */
```

No new design tokens are introduced in this story.

### References

- [Source: _bmad-output/planning-artifacts/epics.md — Story 2.2 acceptance criteria; FR8 / FR9]
- [Source: _bmad-output/planning-artifacts/architecture.md — semantic HTML structure example with `<section aria-labelledby="active-heading">` and `<h2 id="active-heading">Active</h2>`; "App.tsx filters active/completed is a render concern" mapping in Requirements-to-Structure table; "props down, callbacks up" component-communication rule]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md §SectionHeader (component spec — `<h2>`, uppercase, 14px semibold, secondary text color); §Spacing System (32px section gap); §State Transition Patterns (task moves to Completed with consistent animation timing); §Accessibility Strategy (semantic HTML structure with two `<section aria-labelledby>` regions, `aria-live="polite"` on task list regions); §Visual Direction (no count badges, no decorative emoji in section labels)]
- [Source: _bmad-output/planning-artifacts/prd.md — FR8 (active/completed sections), FR9 (visual distinction for completed), NFR8/NFR9/NFR10/NFR11 (semantic HTML, keyboard, contrast, ARIA)]
- [Source: _bmad-output/implementation-artifacts/2-1-toggle-task-completion.md — `tasks-heading` rename precedent, completed-variant styling already on TaskRow, `aria-live="polite"` deferred from 2.1 to 2.2 in Dev Notes "Out of Scope" list]
- [Source: _bmad-output/implementation-artifacts/1-3-create-and-view-tasks-end-to-end.md — `task-row-enter` keyframe in `index.css`, per-story E2E spec convention, `resetTodos` Playwright fixture pattern]
- [Source: _bmad-output/implementation-artifacts/deferred-work.md — `task-row-enter` replays on mount whenever an optimistic key swaps OR a row remounts under a different parent; explicitly accepted behavior, will revisit alongside 3.2 empty-state animations]
- [Source: client/src/App.tsx (current) — `<section aria-labelledby="tasks-heading">` block to replace; `useTodos` destructure already includes `toggleTodo`]
- [Source: client/src/components/TaskRow.tsx (current) — already renders `CompletionToggle` and the completed-text variant from 2.1; not modified in 2.2]
- [Source: client/src/index.css (current) — `task-row-enter` keyframe inside `@media (prefers-reduced-motion: no-preference)`, already correct]
- [Source: e2e/toggle-completion.spec.ts (current) — `resetTodos` helper + `ApiTodo` interface to duplicate verbatim]

### Review Findings

- [x] [Review][Defer] `aria-live="polite"` default `aria-relevant` does not include `removals` — when a row toggles between sections, screen readers announce only the arrival in the target `<ul>`, not the departure from the source `<ul>` [`client/src/App.tsx:33,46`] — deferred, future a11y refinement
- [x] [Review][Defer] Toggle button has no `disabled` guard while a PATCH is pending — rapid double-click fires duplicate PATCHes that interact with the already-deferred concurrent-mutation rollback issue [`client/src/components/CompletionToggle.tsx:17-24` + `client/src/App.tsx:38,51`] — deferred, pre-existing from 2.1
- [x] [Review][Defer] Focus is lost on toggle — `<TaskRow>` unmounts from one `<ul>` and remounts under the other when the row's section flips, dropping focus from the toggle button mid-interaction; keyboard users lose their place [`client/src/App.tsx:34-40,46-54`] — deferred, Story 3.1 owns broader focus-management work (post-deletion focus restoration), revisit alongside it
- [x] [Review][Defer] No test asserts `<section>` is exposed as a region with an accessible name — current tests select sections via `[aria-labelledby="..."]` selectors but never validate the `aria-labelledby` reference resolves to produce a region accessible name [`client/src/App.test.tsx:101,138-143`] — deferred, spec acknowledged RTL implicit-region flakiness; revisit if RTL upgrades make `getByRole('region', ...)` reliable

## Dev Agent Record

### Agent Model Used

claude-opus-4-7 (1M context) via bmad-dev-story workflow

### Debug Log References

- Initial `npx vitest run` (RED phase) failed with "Cannot find module './SectionHeader'" — expected; confirmed test correctness before writing the component.
- Initial direct `npx vitest` at repo root failed with `ReferenceError: document is not defined` — vitest was picking up no environment because the `jsdom` config lives in `client/vite.config.ts`; re-ran scoped as `cd client && npx vitest run ...` and it resolved.
- One-time cosmetic prettier reflow on `e2e/sections.spec.ts` (long `await expect(...).toBeVisible()` chains split to multi-line); ran E2E suite again post-reflow — all 2 new + 6 existing E2E specs still pass.

### Completion Notes List

- **Implementation is render-layer-only.** `client/src/App.tsx` now derives `activeTodos`/`completedTodos` from `todos` via inline `.filter(...)`, and renders up to two `<section aria-labelledby="...">` blocks with the new `<SectionHeader>` leaf. Zero server changes, zero new mutations, no `useMemo`, no `TaskList` wrapper — all per story scope.
- **Visibility truth table verified via smoke:** 0/0 → `<p>No tasks yet</p>`; >0/0 → Active only; 0/>0 → Active header with empty `<ul>` + Completed populated; >0/>0 → both populated. Observed each state in-browser.
- **Ordering:** `.filter` preserves insertion order, so the API's `created_at`-DESC flows through naturally. Smoke-test confirmed a three-row seed renders Third > Second > First inside each section.
- **Accessibility signals observed via Chrome DevTools MCP accessibility tree:** each `<section>` exposes accessible name `"ACTIVE"` / `"COMPLETED"` (region role auto-derived because `aria-labelledby` points at a named heading), and each `<ul>` carries `live="polite" relevant="additions text"`. The `<h2>` text in the DOM remains `"Active"` / `"Completed"` (so screen readers announce words, not letters); `uppercase` Tailwind only transforms the visual.
- **32px vertical gap:** confirmed `visualGap = 32` between the two sections via `getBoundingClientRect`. Tailwind v4's `space-y-8` implementation emits `margin-bottom: 2rem` on all-but-last children (rather than `margin-top` on all-but-first) — either variant satisfies AC #1.
- **Animation behavior:** `.task-row` computed style reports `animation-name: task-row-enter; animation-duration: 0.2s` — the existing keyframe replays on remount when a row moves between `<ul>`s, which is exactly the "consistent animation timing" AC #2 / #3 ask for. No new keyframes added.
- **Reduced-motion path:** the Chrome DevTools MCP surfaced in this session does **not** expose a `prefers-reduced-motion` emulation toggle (`emulate` supports `colorScheme`, `viewport`, `networkConditions`, `cpuThrottlingRate`, `userAgent`, `geolocation` only). The global `@media (prefers-reduced-motion: reduce)` cap rule in `index.css` is inherited unchanged from Story 1.3 and was verified there; no code added by 2.2 affects it. **Reviewer: to manually verify, open Chrome DevTools → Rendering tab → set "Emulate CSS media feature prefers-reduced-motion" to `reduce`, then toggle a task and confirm the row appears instantly in the other section with no fade/slide.**
- **Keyboard focus order:** the DOM order is `input → Add → Active toggles (top-to-bottom, DESC) → Completed toggles (top-to-bottom, DESC)`, and no interactive elements were added in 2.2, so tab order flows naturally from that DOM order. Not explicitly tabbed through in the smoke test.
- **E2E scope:** added `e2e/sections.spec.ts` with two specs (both-sections-render, toggle-back-hides-completed), per the per-story E2E convention. `resetTodos` + `ApiTodo` duplicated inline (third copy); a fixtures extraction lands when Story 3.1 adds the fourth duplicate.
- **Test counts verified:** client 55 pass (was 46; +4 SectionHeader + 5 App = +9), server 28 pass (unchanged), E2E 8 pass (was 6; +2 sections). Lint clean. Prettier clean on all files touched by this story.

### File List

- `client/src/components/SectionHeader.tsx` — **new** — leaf component rendering the `<h2 id={id}>` with typography/color Tailwind classes per UX spec §SectionHeader.
- `client/src/components/SectionHeader.test.tsx` — **new** — 4 tests: h2 tag, id attribute, typography/color classes, children passthrough.
- `client/src/App.tsx` — **modified** — imported `SectionHeader`; derived `activeTodos`/`completedTodos` from `todos`; replaced the single `<section aria-labelledby="tasks-heading">` block with the two-section layout and conditional Completed section; preserved the existing `<p>No tasks yet</p>` placeholder for the zero-todos case.
- `client/src/App.test.tsx` — **modified** — added `withSeed()` helper and `Todo` import; kept the existing 3 tests; added 5 new tests (both-headings, no-completed, all-completed-with-empty-Active-ul, zero-todos-placeholder, order-preservation).
- `e2e/sections.spec.ts` — **new** — Playwright suite with 2 tests covering the section-split render and the toggle-back-hides-Completed flow; duplicated `resetTodos` helper + `ApiTodo` interface inline.
- `_bmad-output/implementation-artifacts/sprint-status.yaml` — **modified** — `2-2-active-and-completed-sections` moved `ready-for-dev → in-progress → review`; `last_updated` to 2026-04-24.
- `_bmad-output/implementation-artifacts/2-2-active-and-completed-sections.md` — **modified** — marked all task/subtask checkboxes [x]; populated Dev Agent Record, File List, and Change Log; flipped Status to `review`.

## Change Log

| Date       | Description                                                                                                                                                                                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-04-24 | Story created from epics.md #Story 2.2 via bmad-create-story context engine; status `ready-for-dev`.                                                                                                                                                                                 |
| 2026-04-24 | Story 2.2 implemented: added `SectionHeader` component + tests, split `App.tsx` into Active + Completed sections with `aria-labelledby` + `aria-live="polite"`, added `App.test.tsx` coverage for the render contract, added `e2e/sections.spec.ts`. All quality gates green. Status set to `review`. |
