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
  - 9
  - 10
  - 11
  - 12
  - 13
  - 14
inputDocuments:
  - prd.md
  - prd-validation-report.md
---

# UX Design Specification bmad-todo

**Author:** Alpw
**Date:** 2026-03-31

---

<!-- UX design content will be appended sequentially through collaborative workflow steps -->

## Executive Summary

### Project Vision

bmad-todo is a personal task management web application that prioritizes simplicity and reliability over feature breadth. Users create, view, complete, and delete todos through a responsive browser-based interface backed by a persistent REST API. The product scope is intentionally minimal — a focused CRUD experience that works across desktop and mobile without onboarding or explanation. The project also serves as a learning vehicle for the full BMad methodology.

### Target Users

Single user type: a personal user managing their own task list. No authentication or multi-user support in MVP. Users are assumed to have basic web literacy but should need zero instruction to use the app. Usage spans desktop and mobile on modern evergreen browsers (Chrome, Firefox, Safari, Edge).

### Key Design Challenges

- **Instant feedback with graceful failure recovery** — UI actions must feel immediate (< 16ms) while server operations complete in the background (< 500ms). When server operations fail, the UI must revert optimistic changes and communicate the error clearly without disorienting the user.
- **Clear status communication at a glance** — Active and completed todos must be visually distinct and spatially separated so users can scan their list and understand status instantly, even as the list grows.
- **Non-happy-path states that guide, not block** — Empty state (no todos), loading state (fetching data), and error state (operation failure) each need purposeful design that keeps the user oriented and moving forward.

### Design Opportunities

- **Zero-friction first interaction** — No auth, no onboarding, one input field. The time from opening the app to creating the first todo can be seconds, creating an excellent first impression.
- **Satisfying micro-interactions** — Toggle completion, delete, and creation can use subtle animations and transitions to make a simple app feel polished and responsive.
- **Mobile-native simplicity** — The minimal feature set is a natural fit for mobile, allowing a clean touch-optimized experience rather than a cramped desktop adaptation.

## Core User Experience

### Defining Experience

The core experience loop is: **capture a task → work on it → mark it done**. Adding new todos and completing them are the two most frequent and most critical interactions. Every design decision optimizes for these two actions first, everything else second. The app should feel like a natural extension of the user's thought process — think of a task, capture it immediately, check it off when done.

### Platform Strategy

- **Responsive web application** — single codebase serving desktop and mobile equally
- **No platform priority** — designed to work well on both from the start, not adapted from one to the other
- **Modern evergreen browsers** — Chrome, Firefox, Safari, Edge
- **Touch and mouse/keyboard** — both input methods are first-class citizens
- **No offline support** in MVP — requires network connectivity
- **No native app capabilities** — standard web interaction patterns only

### Effortless Interactions

- **Task creation** — single text input, submit on Enter (keyboard) or tap (mobile). No required fields beyond the description. No modals, no multi-step forms, no category selection. Type and go.
- **Task completion** — single tap/click toggle. Immediate visual feedback. The completed task moves to the completed section with clear visual distinction.
- **Task deletion** — single action with no confirmation dialog for individual items. The action is easily reversible by the simplicity of re-creating a task.
- **List scanning** — active and completed sections are visually separated. No scrolling required to understand the state of the list at a glance (for reasonable list sizes).

### Critical Success Moments

- **First visit: empty state to first todo** — the user opens the app, immediately understands what to do, types a task, and sees it appear. This must feel effortless and take under 5 seconds.
- **First completion** — the user taps/clicks a todo to complete it. The visual transition from active to completed should feel satisfying and clearly communicate what happened.
- **Return visit: everything is still there** — the user closes the browser, comes back later, and their list is exactly as they left it. Trust is established through reliable persistence.
- **Error recovery** — if a server operation fails, the user sees a clear, non-alarming indication of what went wrong. The UI doesn't break or leave them in an ambiguous state.

### Experience Principles

1. **Task entry is instant** — from thought to captured todo in one action, zero friction
2. **Completion is satisfying** — toggling a task done feels like checking something off a real list
3. **Status is always obvious** — a glance tells you what's active, what's done, and what needs attention
4. **The app disappears** — no chrome, no learning curve, no cognitive overhead. The interface serves the task list, not itself

## Desired Emotional Response

### Primary Emotional Goals

- **Fun to use** — the app should feel light and enjoyable, not like a chore management tool. Interactions should have a playful quality that makes task management feel less like work.
- **Celebratory on completion** — completing a task is a small win. The app should acknowledge that moment with satisfying visual feedback — not over-the-top, but enough to feel like a reward.
- **Confident and in control** — the user always knows where things stand. No ambiguity about what's active, what's done, or whether their data is safe.

### Emotional Journey Mapping

| Moment                    | Desired Feeling                                          |
| ------------------------- | -------------------------------------------------------- |
| First visit (empty state) | Welcomed, curious, invited to start                      |
| Adding first todo         | Immediate satisfaction — thought captured instantly      |
| Building a list           | Productive, organized, in control                        |
| Completing a task         | Celebratory — a small moment of accomplishment           |
| Returning to the app      | Familiar, trustworthy — everything is where they left it |
| Something goes wrong      | Reassured, not alarmed — clear path to recovery          |

### Micro-Emotions

- **Confidence over confusion** — every element communicates its purpose without explanation
- **Accomplishment over guilt** — completed tasks are celebrated, not hidden; incomplete tasks don't feel like failures
- **Delight over indifference** — small moments of visual pleasure elevate a simple tool into something people enjoy using
- **Calm over anxiety** — the app never makes the user worry about lost data or unclear state

### Design Implications

- **Fun to use** → Clean, airy layout with subtle color and motion. Interactions feel snappy and responsive. The visual design has personality without clutter.
- **Celebratory completion** → Completion toggle triggers a satisfying visual transition — a subtle animation, color shift, or checkmark effect that rewards the action. Simple but noticeable.
- **Avoid overwhelm** → Minimal UI elements on screen. No settings, no menus, no categories in MVP. One input, one list, two sections (active/completed). White space is a feature.
- **Avoid confusion** → Every interactive element has obvious affordance. The input field looks like an input field. Checkboxes look clickable. Delete controls are discoverable but not distracting.

### Emotional Design Principles

1. **Celebrate the small wins** — completing a task gets a moment of visual reward, simple but satisfying
2. **Less is more** — every element earns its place on screen. When in doubt, remove it.
3. **Playful, not silly** — the app has personality and warmth but stays professional and functional
4. **Never alarm** — errors and edge cases are communicated calmly with clear next steps, never with red alerts or alarming language

## UX Pattern Analysis & Inspiration

### Inspiring Products Analysis

**Todoist**

- **Core UX strength:** Task entry is fast and frictionless — type, hit Enter, done. The input field is always prominent and ready.
- **Progressive complexity:** Advanced features (projects, labels, priorities, natural language dates) exist but never block the basic flow. A new user can be productive in seconds.
- **What keeps users coming back:** Reliability and speed. The app loads fast, syncs reliably, and the core loop (add → complete) never has friction.
- **Completion feedback:** Satisfying checkmark animation with a brief visual celebration when tasks are completed.

**Transferable lessons for bmad-todo:**

- The always-visible, always-ready input field pattern
- Task entry via Enter key with no intermediate steps
- Completion animation as a micro-reward
- Clean visual hierarchy that puts the task list front and center

### Transferable UX Patterns

**Input Patterns:**

- **Persistent input field** — the text input is always visible at the top (or a prominent fixed position), not hidden behind a button or modal. Reduces friction to zero for the most common action.
- **Enter to submit** — keyboard submission is the primary path. No need to reach for a button (though a button exists for mobile/discovery).

**List Patterns:**

- **Single-column task list** — tasks in a vertical list with generous touch targets. Each row shows the task text, a completion toggle, and a delete action.
- **Visual completion toggle** — checkbox or circle that animates on tap/click, providing immediate satisfying feedback.

**Feedback Patterns:**

- **Inline task appearance** — new tasks appear in the list immediately with a subtle entrance animation, confirming the action succeeded.
- **Completion transition** — completed tasks get a visual treatment (strikethrough, opacity change, color shift) and move to the completed section with a brief animation.

### Anti-Patterns to Avoid

- **Hidden input** — requiring a "+" button tap before showing the input field adds unnecessary friction to the most frequent action
- **Confirmation dialogs for deletion** — for a simple personal todo, "Are you sure?" dialogs slow down the experience. Tasks are trivial to recreate.
- **Cluttered task rows** — showing metadata (dates, tags, priority) on every row when the app only has a description and completion status
- **Aggressive empty states** — empty states that feel like error pages or guilt trips ("You have nothing to do!") rather than welcoming invitations
- **Toast notification overload** — showing "Task created!" / "Task completed!" toasts for every action. The visual change IS the confirmation.

### Design Inspiration Strategy

**Adopt:**

- Always-visible input field at a prominent position — directly from Todoist's core pattern
- Enter-to-submit as primary keyboard interaction
- Satisfying completion animation as micro-reward
- Clean single-column list layout

**Adapt:**

- Todoist's completion animation is subtle — bmad-todo can be slightly more celebratory given our "fun and celebratory" emotional goal, while staying simple
- Todoist separates completed tasks into a collapsible section — bmad-todo uses a permanently visible completed section for clarity

**Avoid:**

- Any pattern that adds steps between intent and action (modals, confirmation dialogs, hidden inputs)
- Visual complexity that implies features that don't exist
- Feedback mechanisms that interrupt flow (toasts, alerts) when visual state changes suffice

## Design System Foundation

### Design System Choice

**Approach:** Themeable/utility-first design system

A utility-first CSS framework (such as Tailwind CSS) or lightweight component library (such as shadcn/ui, Chakra UI) provides the ideal foundation. The specific framework choice will be made during architecture — this UX specification defines the design intent, not the implementation tool.

### Rationale for Selection

- **Speed with personality** — utility-first approach lets you build fast while maintaining full control over visual identity. No fighting a design system's opinions to achieve the "fun and celebratory" feel.
- **Right-sized for scope** — bmad-todo has a small UI surface area (input field, task list, buttons, sections). A full design system like Material Design would bring overhead without proportional benefit.
- **Customization without cost** — theming and visual adjustments are trivial. Colors, spacing, animations, and typography can be tuned freely to match emotional goals.
- **Learning-friendly** — transparent styling that's easy to understand and modify, supporting the project's goal as a BMad learning vehicle.
- **Responsive by default** — utility-first frameworks have strong responsive design primitives built in, supporting the equal desktop/mobile requirement.

### Implementation Approach

- Use utility classes or design tokens for all styling — no custom CSS unless necessary
- Define a small, focused set of design tokens: colors, spacing scale, typography, border radius, shadows
- Build the few needed components (input, task row, section header, button, empty/loading/error states) from primitives rather than importing a large component library
- Animations and transitions handled via CSS transitions or a lightweight animation utility

### Customization Strategy

- **Color palette** — defined to support the "fun, playful but professional" emotional goal. Warm or vibrant accent colors for interactive elements, neutral backgrounds for readability.
- **Typography** — clean, modern sans-serif. One font family, two weights (regular and semibold). No typographic complexity.
- **Spacing** — generous white space throughout, supporting the "less is more" principle. Comfortable touch targets on mobile (minimum 44px).
- **Border radius** — rounded corners for a friendly, approachable feel. Consistent radius across all elements.
- **Animations** — subtle entrance animations for new tasks, satisfying completion transitions, smooth state changes. All animations under 300ms to feel snappy.

## Defining User Experience

### Defining Experience

**"Type a task, check it off."**

The defining experience of bmad-todo is the capture-and-complete loop. Users describe it as: "I type what I need to do, and I check it off when it's done." Two actions, zero explanation. This is the interaction that, if nailed, makes everything else follow.

### User Mental Model

Users approach bmad-todo with the mental model of a **physical checklist** — paper and pen. This is one of the most universally understood interaction patterns in existence. No onboarding, no education, no metaphor translation required.

**What users expect:**

- A place to write things down (input field)
- A way to check things off (completion toggle)
- A way to remove things (delete)
- Their list to be there when they come back (persistence)

**Where bmad-todo exceeds the physical model:**

- Adding a task is faster than writing — type and hit Enter
- Organization is automatic — completed items separate themselves
- The completion moment is more satisfying than a pen stroke — visual celebration
- The list never gets lost or damaged — reliable persistence

### Success Criteria

- **Task capture in under 2 seconds** — from thought to captured todo with no intermediate steps
- **Completion feels rewarding** — the toggle animation creates a small moment of accomplishment
- **Zero confusion** — every first-time user succeeds without instruction
- **List is always legible** — active vs. completed status is obvious at a glance regardless of list size
- **Trust is immediate** — data persistence is invisible but reliable. Users never worry about losing their list.

### Pattern Analysis

**Fully established patterns — no novel UX required:**

- Text input with Enter-to-submit (universal web pattern)
- Checkbox/toggle for completion (universal checklist pattern)
- Delete action on list items (universal list management)
- Vertical scrolling list (universal content pattern)
- Active/completed section separation (common task app pattern)

**Our unique twist within familiar patterns:**

- Celebratory completion animation that makes checking off a task feel like a small win
- Empty state that feels welcoming and inviting rather than barren
- Error states that reassure rather than alarm
- Overall tone that makes task management feel fun rather than obligatory

### Experience Mechanics

**1. Task Capture (Add)**

- **Initiation:** Input field is always visible and prominent. Placeholder text invites action (e.g., "What needs to be done?")
- **Interaction:** User types task description, presses Enter (keyboard) or taps submit button (mobile)
- **Feedback:** New task appears immediately at the top of the active list with a subtle entrance animation
- **Completion:** Input field clears, ready for the next task. Focus remains on the input field for rapid sequential entry.

**2. Task Completion (Toggle)**

- **Initiation:** User sees an unchecked circle/checkbox next to each active task
- **Interaction:** Single tap/click on the toggle
- **Feedback:** Satisfying animation — checkmark appears, task text gets strikethrough/opacity treatment, task transitions to the completed section with a brief celebratory animation
- **Completion:** Task is visually in the completed section. The active list updates. No further action needed.

**3. Task Uncomplete (Toggle Back)**

- **Initiation:** User sees a checked circle/checkbox next to each completed task
- **Interaction:** Single tap/click on the toggle
- **Feedback:** Task transitions back to the active section with a subtle animation. Checkmark and strikethrough removed.
- **Completion:** Task is back in the active list, ready to be worked on again.

**4. Task Deletion**

- **Initiation:** Delete control is visible on each task row (icon or button), discoverable but not competing with the completion toggle
- **Interaction:** Single tap/click on delete
- **Feedback:** Task exits with a brief removal animation. No confirmation dialog.
- **Completion:** Task is removed from the list. If it was the last task, empty state appears.

## Visual Design Foundation

### Color System

**Palette Direction:** Cool tones with a vibrant accent for interactive moments

**Primary Colors:**

- **Primary:** Teal/cyan accent (e.g., `#0EA5E9` sky-500 range) — used for the completion toggle, submit button, and interactive highlights. Vibrant enough to feel fun, cool enough to stay calm.
- **Primary Hover:** Deeper teal (e.g., `#0284C7` sky-600) — clear hover state feedback

**Neutral Colors:**

- **Background:** Very light cool gray (e.g., `#F8FAFC` slate-50) — airy, not stark white
- **Surface:** White (`#FFFFFF`) — card/list backgrounds for subtle elevation
- **Text Primary:** Dark cool gray (e.g., `#1E293B` slate-800) — high readability without harsh black
- **Text Secondary:** Medium cool gray (e.g., `#64748B` slate-500) — timestamps, placeholder text, secondary info. Must meet WCAG AA 4.5:1 contrast for small text.
- **Border:** Light cool gray (e.g., `#E2E8F0` slate-200) — subtle separation without visual noise

**Semantic Colors:**

- **Success/Completion:** Soft green (e.g., `#10B981` emerald-500) — completion toggle filled state, celebratory moment
- **Error:** Warm coral (e.g., `#F43F5E` rose-500) — validation errors, server failure states. Noticeable but not alarming at this saturation.
- **Completed text:** Medium gray with reduced opacity (e.g., `#94A3B8` slate-400 + strikethrough) — clearly "done" without disappearing

**Contrast Compliance:**

- All text/background combinations meet WCAG AA minimum (4.5:1 for body text, 3:1 for large text)
- Interactive elements meet 3:1 contrast against adjacent colors

### Typography System

**Font Family:** Friendly rounded sans-serif

- **Primary font:** Inter, Nunito, or equivalent rounded sans-serif (final choice during architecture based on available options)
- **Fallback stack:** system-ui, -apple-system, sans-serif
- **Single font family** — one font, two weights. No typographic complexity.

**Type Scale:**

- **App title:** 24px / 1.2 line-height / semibold (600)
- **Section headers** ("Active", "Completed"): 14px / 1.4 / semibold (600) / uppercase tracking / text-secondary color
- **Task text:** 16px / 1.5 / regular (400) — comfortable reading size on both desktop and mobile
- **Completed task text:** 16px / 1.5 / regular (400) / strikethrough / text-secondary color
- **Timestamp:** 12px / 1.4 / regular (400) / text-secondary color
- **Input placeholder:** 16px / 1.5 / regular (400) / text-secondary color
- **Error message:** 14px / 1.4 / regular (400) / error color
- **Empty state message:** 16px / 1.5 / regular (400) / text-secondary color

### Spacing & Layout Foundation

**Base Unit:** 8px

**Spacing Scale:**

- `xs`: 4px — tight internal spacing (icon-to-text in a button)
- `sm`: 8px — compact spacing (between inline elements)
- `md`: 16px — standard spacing (between list items, form elements)
- `lg`: 24px — section spacing (between groups of related content)
- `xl`: 32px — major spacing (between page sections)
- `2xl`: 48px — generous spacing (page margins, top/bottom padding)

**Layout Structure:**

- **Max content width:** 640px — centered on desktop, keeping the list readable and not stretched across wide screens
- **Page padding:** 24px (desktop), 16px (mobile)
- **Card/list padding:** 16px internal padding
- **Task row height:** minimum 48px — comfortable touch target exceeding the 44px minimum
- **Task row spacing:** 8px between items — clear separation without wasting space
- **Section gap:** 32px between Active and Completed sections

**Layout Principles:**

- Generous white space throughout — the app should feel open and breathable
- Single column, centered — no sidebars, no multi-column layouts
- Content has room to expand vertically without feeling cramped
- Mobile layout is the same structure, just narrower — no layout shifts between breakpoints

### Accessibility Considerations

- **Color contrast:** All text meets WCAG AA (4.5:1 body, 3:1 large text). Interactive elements meet 3:1 against backgrounds.
- **Touch targets:** Minimum 44px on all interactive elements (completion toggle, delete button, submit button)
- **Focus indicators:** Visible focus rings on all interactive elements for keyboard navigation. Focus ring uses primary color.
- **Color not sole indicator:** Completion status uses strikethrough + opacity + section placement, not just color change. Error states use text messages, not just red color.
- **Reduced motion:** Respect `prefers-reduced-motion` — skip animations for users who prefer it, while maintaining state changes.
- **Font sizing:** Base 16px body text, no text smaller than 12px anywhere in the app.

## Design Direction Decision

### Design Directions Explored

Six visual directions were generated and evaluated as interactive HTML mockups (`ux-design-directions.html`):

1. **Clean Card** — White cards on light gray, subtle shadows, conventional layout
2. **Minimal Flat** — No cards, no shadows, typography-driven
3. **Soft Rounded** — Extra-rounded, playful hover effects, bouncy animations, light blue background
4. **Dark Mode** — Dark background, bright accents, professional tone
5. **Playful Gradient** — Gradient background, glassmorphism cards, bold modern feel
6. **Bordered Sections** — Explicit bordered containers with count badges

### Chosen Direction

**Hybrid of Direction 1 (Clean Card) and Direction 3 (Soft Rounded)**

The final direction combines:

- **From Direction 1:** Clean white card layout on light gray background, subtle shadows, clear visual hierarchy, conventional input + button row, organized section labels
- **From Direction 3:** Extra-rounded corners (14-16px radius), playful hover effects (subtle task slide on hover), bouncy completion animation (scale pop on checkmark), circular completion toggles, friendly typography weight

**Removed from Direction 3:** Decorative emoji in section labels, motivational footer text, task count summary. These conflict with the "app disappears" principle — the interface should serve the list, not editorialize.

### Design Corrections

**Timestamp contrast fix:** Secondary text color across all mockups was too low contrast against backgrounds. The visual foundation is updated:

- On light backgrounds: use `#64748B` (slate-500) instead of `#CBD5E1` (slate-300) for timestamps and secondary text
- Ensures WCAG AA compliance for small text (4.5:1 minimum)

**Timestamp clarification:** Timestamps shown on tasks are **creation timestamps** (per FR6), not due dates. Due dates are not part of MVP. Display format: relative time for recent ("Today, 9:30 AM", "Yesterday") and date for older ("Mar 31").

### Design Rationale

- **Clean Card base** provides familiarity and reliability — users immediately understand the interface without learning a new visual language
- **Soft Rounded personality** adds the "fun and celebratory" feel through rounded corners, playful micro-interactions, and a satisfying completion animation — without making the app feel unserious
- **No decorative text** keeps the focus on the user's tasks, not the app's personality. The fun comes from interaction, not copy.
- **Light blue tinted background** from Direction 3 was appealing but adds visual complexity without functional benefit — sticking with neutral light gray from Direction 1 for simplicity

### Implementation Approach

- White card-based task rows on `#F8FAFC` background
- 14-16px border radius on all cards and interactive elements
- Circular completion toggle with bouncy scale animation on check
- Subtle translateX hover effect on task rows (2-4px shift)
- Input row with text field + "Add" button, consistent with Direction 1 layout
- Section labels in uppercase small text, no decorative elements
- Creation timestamp displayed as secondary text in `#64748B`

## User Journey Flows

### Journey 1: First Visit — Empty State to Productive

**Entry:** User opens the app for the first time

```mermaid
flowchart TD
    A[User opens app] --> B[App fetches data from API]
    B --> C{Data loaded?}
    C -->|Success, empty| D[Display empty state]
    C -->|Loading| E[Display loading state]
    C -->|Error| F[Display error state with retry]
    E --> C
    F -->|Retry| B
    D --> G[Empty state invites user to create first todo]
    G --> H[User focuses input field]
    H --> I[User types task description]
    I --> J[User presses Enter or taps Add]
    J --> K[Task appears immediately in Active section]
    K --> L[Input clears, focus remains on input]
    L --> M{Add more tasks?}
    M -->|Yes| I
    M -->|No| N[User sees active task list]
    N --> O[User taps completion toggle]
    O --> P[Bouncy checkmark animation plays]
    P --> Q[Task transitions to Completed section with strikethrough]
    Q --> R[User closes browser]
    R --> S[User returns later]
    S --> B
    C -->|Success, has data| T[Display existing todos in Active/Completed sections]
```

**Key UX moments:**

- Empty state must feel welcoming, not barren — clear invitation to create first task
- First task creation must feel instant (< 16ms UI response)
- First completion animation is the "hook" moment — make it satisfying
- Return visit confirms trust — everything persisted exactly as left

### Journey 2: Ongoing Use — Managing a Growing List

**Entry:** User opens app with existing todos

```mermaid
flowchart TD
    A[User opens app] --> B[App fetches data]
    B --> C[Display existing todos: Active + Completed sections]
    C --> D{User intent?}
    D -->|Add task| E[User types in input field]
    E --> F[User presses Enter / taps Add]
    F --> G[New task appears at top of Active with entrance animation]
    G --> H[Input clears, ready for next]
    H --> D
    D -->|Complete task| I[User taps completion toggle on active task]
    I --> J[Checkmark animation + strikethrough]
    J --> K[Task moves to Completed section]
    K --> D
    D -->|Uncomplete task| L[User taps toggle on completed task]
    L --> M[Task moves back to Active section]
    M --> D
    D -->|Delete task| N[User taps delete button on any task]
    N --> O[Task exits with removal animation]
    O --> P{Was last task?}
    P -->|No| D
    P -->|Yes| Q[Empty state appears]
    Q --> D
    D -->|Done| R[User leaves app]
```

**Key UX moments:**

- List loads quickly and is immediately scannable
- All four actions (add, complete, uncomplete, delete) are single-interaction with instant feedback
- Active and Completed sections stay clearly separated regardless of list size
- User can perform rapid sequential actions without waiting

### Journey 3: Invalid Input — Error and Recovery

**Entry:** User attempts to submit empty or whitespace-only input

```mermaid
flowchart TD
    A[User focuses input field] --> B[User presses Enter / taps Add without typing]
    B --> C{Input validation}
    C -->|Empty or whitespace| D[Input field shows error state]
    D --> E[Inline error message appears below input]
    E --> F[User types valid description]
    F --> G[Error state clears as user types]
    G --> H[User presses Enter / taps Add]
    H --> I{Input validation}
    I -->|Valid| J[Task created successfully]
    J --> K[Normal flow resumes]
    I -->|Still invalid| D
```

**Key UX moments:**

- Validation is client-side for immediate feedback — no server round-trip for empty input
- Error state is calm and clear — input border changes color, inline message appears (e.g., "Please enter a task description")
- Error clears automatically as user begins typing — no need to dismiss anything
- No request is sent to the server for invalid input

### Journey 4: Empty List — Last Task Deleted

**Entry:** User deletes or completes all remaining tasks

```mermaid
flowchart TD
    A[User has one remaining active task] --> B{User action?}
    B -->|Delete| C[Task exits with removal animation]
    B -->|Complete| D[Task moves to Completed section]
    C --> E{Any tasks remain?}
    D --> E
    E -->|Completed tasks exist| F[Active section shows mini empty state]
    F --> G[Completed section still visible with completed tasks]
    E -->|No tasks at all| H[Full empty state appears]
    H --> I[Welcoming message invites new task creation]
    I --> J[Input field prominent and ready]
    J --> K[User creates new task]
    K --> L[Empty state transitions to active list]
```

**Key UX moments:**

- Transition to empty state is smooth, not abrupt — the last task animates out, then the empty state fades in
- Two empty state variants: (1) full empty — no tasks at all, welcoming invitation; (2) active-empty — no active tasks but completed tasks still visible
- Empty state keeps the input field prominent — the path forward is always obvious

### Journey Patterns

**Entry pattern:** App always starts with data fetch → loading state → display (empty or populated). Consistent regardless of first visit or return.

**Action pattern:** All user actions follow the same structure: single interaction → immediate UI feedback → background server sync → error recovery if needed.

**Feedback pattern:** Every state change has visual feedback. Task additions have entrance animations, completions have celebratory animations, deletions have exit animations, errors have inline messages.

**Recovery pattern:** Server failures revert optimistic UI changes and show a non-alarming error state. Invalid input shows inline errors that auto-clear on user correction.

### Flow Optimization Principles

- **Zero-step entry:** The input field is always visible and ready — no "new task" button to click first
- **Single-interaction actions:** Every action (add, complete, uncomplete, delete) requires exactly one user interaction
- **Inline feedback:** All feedback appears in context — no toasts, no modals, no separate error pages
- **Automatic cleanup:** Error states clear themselves when the user takes corrective action — no "dismiss" or "close" buttons needed
- **Graceful degradation:** If the server is slow or down, the UI remains responsive through optimistic updates, with clear recovery when sync fails

## Component Strategy

### Design System Components

Since bmad-todo uses a utility-first approach (no pre-built component library), all components are built from design tokens (colors, spacing, typography, border radius) defined in the Visual Foundation. No third-party component library gap analysis needed — everything is custom but simple.

**Foundation primitives used across all components:**

- Design tokens: color palette, spacing scale, typography scale, border radius
- CSS transitions for all animations (no animation library needed)
- Semantic HTML elements as the base for every component

### Custom Components

#### 1. TaskInput

**Purpose:** Primary entry point for creating new todos — the most important component in the app.
**Anatomy:** Text input field + submit button, side by side in a row
**Content:** Placeholder text ("What needs to be done?"), user-typed task description
**Actions:** Type text, submit via Enter key or Add button click/tap
**States:**

- **Default:** Input with placeholder, Add button in primary color
- **Focused:** Input border changes to primary color, subtle shadow
- **Error:** Input border changes to error color, inline error message appears below ("Please enter a task description")
- **Submitting:** Brief disabled state during optimistic update (< 16ms, may not be perceptible)
  **Variants:** None — single variant, responsive width
  **Accessibility:** `<form>` with `<input type="text">` and `<button type="submit">`. Label via `aria-label` on input. Error message linked via `aria-describedby`. Focus managed: after submit, focus returns to input.
  **Interaction:** Enter key submits on desktop. Add button is the primary tap target on mobile. Input clears on successful submit. Focus remains on input for rapid sequential entry.

#### 2. TaskRow

**Purpose:** Displays a single todo item with its completion toggle, text, timestamp, and delete action.
**Anatomy:** Completion toggle (left) + content area (task text + timestamp, center) + delete button (right), all in a horizontal row on a white card
**Content:** Task description text, creation timestamp in relative format
**Actions:** Toggle completion, delete task
**States:**

- **Default (Active):** White card, primary text color, unchecked circle toggle, subtle shadow
- **Hover:** Card lifts slightly (shadow increase), subtle translateX shift (2-4px right)
- **Completed:** Checked toggle with green fill + checkmark, strikethrough text in secondary color, reduced visual weight
- **Deleting:** Exit animation (fade + slide out)
- **Entering:** Entrance animation (fade + slide in from top)
  **Variants:** Active variant and Completed variant (determined by task completion status)
  **Accessibility:** Each row is a `<li>` within a `<ul>`. Toggle is `<button>` with `aria-label="Mark [task] as complete"` / `"Mark [task] as incomplete"`. Delete is `<button>` with `aria-label="Delete [task]"`. Timestamp uses `<time>` element.
  **Interaction:** Toggle and delete are separate tap/click targets. Both meet 44px minimum touch target. Delete button is always visible (not hidden on hover — mobile has no hover).

#### 3. CompletionToggle

**Purpose:** The core celebratory interaction — marking a task as done.
**Anatomy:** Circular button, 24px diameter, contains checkmark when completed
**Content:** Empty (unchecked) or checkmark icon (checked)
**States:**

- **Unchecked:** Circle with border in `#CBD5E1`, empty interior
- **Unchecked Hover:** Border changes to primary color
- **Checked:** Circle fills with success green (`#10B981`), white checkmark appears with bouncy scale animation (scale 1 → 1.3 → 1)
- **Unchecking:** Reverse animation, green drains, checkmark fades
  **Accessibility:** `<button role="checkbox" aria-checked="true|false">` with `aria-label` including task text.
  **Interaction:** Single click/tap toggles state. Animation duration ~300ms. Respects `prefers-reduced-motion` (instant state change, no animation).

#### 4. SectionHeader

**Purpose:** Labels and visually separates Active and Completed sections.
**Anatomy:** Uppercase text label, left-aligned
**Content:** "ACTIVE" or "COMPLETED"
**States:** Static — no interactive states
**Variants:** None
**Accessibility:** `<h2>` element for section landmark. Screen readers can navigate between sections.
**Interaction:** None — purely informational.

#### 5. EmptyState

**Purpose:** Welcoming invitation when no tasks exist, guiding the user to create their first todo.
**Anatomy:** Centered content area with message text, positioned below the input field
**Content:** Welcoming message (e.g., "No tasks yet — type one above to get started")
**States:**

- **Full empty:** No tasks at all — primary welcoming message
- **Active-empty:** No active tasks, but completed tasks exist — lighter message (e.g., "All caught up!")
- **Entering:** Fade-in animation when last task is removed
- **Exiting:** Fade-out when first task is created
  **Variants:** Full empty and Active-empty
  **Accessibility:** `aria-live="polite"` so screen readers announce the state change. Message is semantic paragraph text.
  **Interaction:** None — the input field above is the call to action.

#### 6. LoadingState

**Purpose:** Indicates data is being fetched from the server on initial load.
**Anatomy:** Centered content area with loading indicator, positioned where the task list will appear
**Content:** Subtle loading animation (skeleton shimmer or simple spinner)
**States:** Single state — loading
**Accessibility:** `aria-live="polite"` with `aria-label="Loading tasks"`. Replaced by task list or empty state when loading completes.
**Interaction:** None.

#### 7. ErrorState

**Purpose:** Communicates server errors calmly and provides a recovery path.
**Anatomy:** Centered content area with error message + retry action
**Content:** Calm error message (e.g., "Couldn't load your tasks — please try again") + Retry button
**States:**

- **Fetch error:** Failed to load tasks on initial load — shows retry button
- **Action error:** A specific operation (create, complete, delete) failed — inline error near the affected task, optimistic update reverted
  **Variants:** Full-page error (fetch failure) and inline error (action failure)
  **Accessibility:** `role="alert"` for error messages. Retry button is focusable and clearly labeled.
  **Interaction:** Retry button triggers a new fetch attempt. Inline errors auto-dismiss after a timeout or on next successful action.

### Component Implementation Strategy

**Build approach:** All components built from semantic HTML + utility classes/design tokens. No component library dependency. Each component is a single, self-contained unit.

**Consistency rules:**

- All border radius: 12-16px (cards), 50% (toggle circle)
- All transitions: 200-300ms ease
- All touch targets: minimum 44px
- All interactive elements: visible focus rings using primary color
- All animations: respect `prefers-reduced-motion`

**Component composition:** The entire app UI is composed from these 7 components:

```
Page
├── TaskInput
├── SectionHeader ("Active")
├── TaskRow[] (active tasks) — or EmptyState (active-empty variant)
├── SectionHeader ("Completed")
├── TaskRow[] (completed tasks)
└── LoadingState / ErrorState (conditional, replaces list during load/error)
```

### Implementation Roadmap

**All components are MVP — no phasing needed.** The app has exactly 7 components and all are required for the core experience. Build order based on dependency:

1. **TaskInput** — needed to create any tasks (core action #1)
2. **TaskRow + CompletionToggle** — needed to display and complete tasks (core action #2)
3. **SectionHeader** — needed to separate active/completed
4. **EmptyState** — needed for first-visit experience
5. **LoadingState** — needed for initial data fetch
6. **ErrorState** — needed for error recovery

## UX Consistency Patterns

### Button Hierarchy

**Primary Action:** Filled button with primary color background (`#0EA5E9`), white text, 12px border radius. Used for: Add button on TaskInput.

- Hover: Darken to `#0284C7`
- Active: Scale down slightly (0.98)
- Disabled: 50% opacity, no pointer events

**Destructive Action:** Transparent background, `#CBD5E1` icon color, no border. Used for: Delete button on TaskRow.

- Hover: Light red background (`#FEE2E2`), icon turns `#F43F5E`
- No disabled state needed

**Toggle Action:** Circular border-only button. Used for: CompletionToggle.

- States defined in CompletionToggle component spec
- Not a traditional button visually, but behaves as one for accessibility

**Rule:** bmad-todo has exactly three interactive actions (add, toggle, delete). No secondary buttons, no tertiary buttons, no button groups. If a future feature needs a new button, follow: primary = affirmative action, destructive = removal action, toggle = state change.

### Feedback Patterns

**Optimistic UI (all actions):**

- UI updates immediately on user action (< 16ms)
- Server request fires in background
- If server succeeds: no additional feedback needed — the UI is already correct
- If server fails: revert UI change + show inline error

**Success feedback — via visual state change only:**

- Task created: new row appears with entrance animation (slide in + fade, 200ms)
- Task completed: checkmark animation + strikethrough + move to Completed (300ms)
- Task uncompleted: reverse animation + move to Active (200ms)
- Task deleted: exit animation (fade + slide out, 200ms)
- No toasts, no banners, no "Success!" messages. The visual change IS the confirmation.

**Error feedback — inline and calm:**

- **Validation error:** Input border turns error color (`#F43F5E`), message appears below input in error color, 14px text. Auto-clears when user begins typing.
- **Server error (action):** Affected task row briefly flashes with subtle error indicator. Optimistic change reverts. Small inline error text appears near the task (e.g., "Couldn't save — try again"). Auto-dismisses after 5 seconds or on next successful action.
- **Server error (fetch):** Full ErrorState component replaces task list. Retry button provided.
- No red alert banners, no modal error dialogs, no alarming language. Tone is always: "Something didn't work, here's how to fix it."

**Loading feedback:**

- Initial load: LoadingState component (skeleton shimmer or subtle spinner)
- Action loading: not visible — optimistic UI means the user never waits
- If server is slow (> 2 seconds), no special indicator — the optimistic UI is already showing the expected result

### Form Patterns

**Task input is the only form in the app.** These patterns apply to it:

**Submission:**

- Enter key submits (desktop primary path)
- Add button submits (mobile primary path, desktop secondary)
- Submission clears input and returns focus to input field
- Empty/whitespace submissions are blocked client-side

**Validation:**

- Validation runs on submit, not on every keystroke
- Single validation rule: input must contain non-whitespace characters
- Error state: input border → error color, inline message below
- Recovery: error clears automatically when user types any character
- No asterisks, no "required" labels — there's only one field and it's obvious

**Input behavior:**

- Placeholder text: "What needs to be done?" in secondary text color
- Placeholder disappears on focus (standard browser behavior)
- No character limit in MVP
- No autocomplete, no suggestions, no rich text

### State Transition Patterns

**All state transitions follow consistent timing and easing:**

| Transition             | Duration | Easing      | Animation                                                                      |
| ---------------------- | -------- | ----------- | ------------------------------------------------------------------------------ |
| Task enters list       | 200ms    | ease-out    | Fade in + slide down from top                                                  |
| Task completes         | 300ms    | ease-in-out | Checkmark pop (scale 1→1.3→1) + text strikethrough + move to Completed section |
| Task uncompletes       | 200ms    | ease-out    | Reverse check + move to Active section                                         |
| Task deletes           | 200ms    | ease-out    | Fade out + slide right                                                         |
| Empty state appears    | 300ms    | ease-out    | Fade in (after last task exit animation completes)                             |
| Empty state disappears | 150ms    | ease-in     | Fade out (before first task entrance animation)                                |
| Error state appears    | 150ms    | ease-out    | Fade in                                                                        |
| Error state clears     | 150ms    | ease-in     | Fade out                                                                       |
| Input error appears    | 150ms    | ease-out    | Fade in + slight slide down                                                    |
| Input error clears     | 100ms    | ease-in     | Fade out                                                                       |

**Reduced motion:** When `prefers-reduced-motion: reduce` is active, all animations are replaced with instant state changes (0ms duration). Visual states still change — only motion is removed.

**Sequencing rule:** When multiple transitions happen together (e.g., last task deleted → empty state appears), they sequence rather than overlap. The exit animation completes before the entrance animation begins. Gap between sequences: 100ms.

### Interaction Patterns

**Hover effects (desktop only):**

- Task row: subtle translateX shift (2-4px right) + shadow increase
- Buttons: color change per button hierarchy above
- No hover effects on mobile — all hover states are visual enhancements, not functional requirements

**Focus management:**

- After task creation: focus returns to input field
- After task deletion: focus moves to the next task in the list, or to the input field if no tasks remain
- Tab order: Input field → Add button → Active task toggles (top to bottom) → Active task delete buttons → Completed task toggles → Completed task delete buttons
- Focus rings: 2px outline in primary color with 2px offset, visible on all interactive elements during keyboard navigation

**Touch targets:**

- All interactive elements: minimum 44px × 44px touch area
- Spacing between adjacent touch targets: minimum 8px to prevent accidental taps
- CompletionToggle visual size is 24px but touch target extends to 44px via padding

## Responsive Design & Accessibility

### Responsive Strategy

**Approach:** Same layout at every breakpoint. bmad-todo's single-column, centered design means no layout shifts, no collapsing sidebars, no reflow. The content area narrows and padding adjusts — that's it.

**Desktop (1024px+):**

- Content centered at max-width 640px
- 24px page padding
- Generous white space around the content column
- Hover effects active on task rows and buttons

**Tablet (768px-1023px):**

- Same layout, same max-width constraint
- 24px page padding
- Touch targets already meet 44px minimum
- Hover effects still active (stylus/trackpad use cases)

**Mobile (320px-767px):**

- Content fills available width
- 16px page padding (reduced from 24px to maximize content space)
- No hover effects — all hover states are visual enhancements only, never functional
- Input field and Add button stack horizontally (same as desktop) — the row fits comfortably at 320px with current sizing

**What stays the same across all breakpoints:**

- Single-column layout, centered
- Component structure and hierarchy
- Typography scale (16px base — no scaling needed)
- Touch target sizes (44px minimum everywhere)
- Animation timing and behavior
- Tab order and focus management

### Breakpoint Strategy

**Two breakpoints, mobile-first:**

| Token  | Min width | Padding | Notes                                            |
| ------ | --------- | ------- | ------------------------------------------------ |
| `base` | 0px       | 16px    | Mobile default — all styles start here           |
| `md`   | 768px     | 24px    | Tablet/desktop — padding increases               |
| `lg`   | 1024px    | 24px    | Desktop — no layout change, hover effects active |

**Why only two functional breakpoints:** The layout doesn't change — only padding adjusts at 768px. The 1024px breakpoint exists only to enable hover effects via `@media (hover: hover)` rather than a width query. This keeps the CSS simple and the experience consistent.

**No tablet-specific layout:** The single-column design at 640px max-width works identically on tablets and desktops. No special adaptation needed.

### Accessibility Strategy

**Compliance target:** WCAG 2.1 AA

This is the industry standard and aligns with the PRD's accessibility requirements. AAA is unnecessary for a personal productivity tool with a simple UI.

**Semantic HTML structure:**

```html
<main>
  <h1>bmad-todo</h1>
  <form> <!-- TaskInput -->
    <input type="text" aria-label="New task description">
    <button type="submit">Add</button>
  </form>
  <section aria-labelledby="active-heading">
    <h2 id="active-heading">Active</h2>
    <ul> <!-- Active task list -->
      <li> <!-- TaskRow -->
        <button role="checkbox" aria-checked="false" aria-label="Complete: [task text]">
        <span>[task text]</span>
        <time datetime="...">[timestamp]</time>
        <button aria-label="Delete: [task text]">
      </li>
    </ul>
  </section>
  <section aria-labelledby="completed-heading">
    <h2 id="completed-heading">Completed</h2>
    <ul> <!-- Completed task list -->
      ...
    </ul>
  </section>
</main>
```

**Keyboard navigation:**

- Tab moves through all interactive elements in logical order
- Enter/Space activates buttons (submit, toggle, delete)
- No custom keyboard shortcuts in MVP — standard browser behavior only
- Skip link not needed — the page has minimal content before the input field

**Screen reader support:**

- `aria-live="polite"` on task list regions — announces when tasks are added, completed, or deleted
- `aria-live="polite"` on empty state — announces when list becomes empty
- `role="alert"` on error messages — announces errors immediately
- `aria-checked` on completion toggles — announces checked/unchecked state
- `aria-label` on all buttons includes task text for context (e.g., "Delete: Buy groceries")

**Color and contrast:**

- All text meets 4.5:1 contrast ratio (AA for normal text)
- Interactive elements meet 3:1 contrast against adjacent colors
- Completion status communicated via strikethrough + section placement + color, not color alone
- Error states communicated via text message + border color, not color alone

**Motion:**

- All animations respect `prefers-reduced-motion: reduce`
- Reduced motion: instant state changes, no animations, visual states still update
- No auto-playing animations, no infinite loops, no parallax

### Testing Strategy

**Responsive testing:**

- Test at 320px, 375px, 768px, 1024px, 1440px widths
- Test on actual iOS Safari and Android Chrome (rendering differences)
- Verify touch targets work at all sizes
- Confirm input/button row doesn't overflow at 320px

**Accessibility testing:**

- Automated: axe-core or similar tool in CI pipeline — catches ~30-40% of issues
- Keyboard: complete all four journeys using only keyboard (Tab, Enter, Space)
- Screen reader: test with VoiceOver (macOS/iOS) — verify task list announcements, error announcements, state changes
- Contrast: verify all color combinations with contrast checker tool
- Reduced motion: enable `prefers-reduced-motion` and verify all interactions still work without animation

### Implementation Guidelines

**CSS approach:**

- Mobile-first: base styles are mobile, `@media (min-width: 768px)` adds tablet/desktop adjustments
- Use `rem` for font sizes, `px` for borders and shadows, `%` or `max-width` for layout
- Use `@media (hover: hover)` for hover effects — don't assume hover capability from screen width
- Use `@media (prefers-reduced-motion: reduce)` to disable animations

**HTML approach:**

- Semantic elements first: `<main>`, `<section>`, `<h1>`-`<h2>`, `<ul>/<li>`, `<form>`, `<button>`, `<time>`
- ARIA only when semantic HTML isn't sufficient (e.g., `aria-checked` on toggle, `aria-live` on dynamic regions)
- No `<div>` soup — every container should have semantic meaning or be a styling wrapper with no ARIA role

**Focus management:**

- Use native focus behavior where possible — don't override browser defaults unnecessarily
- Programmatically move focus only when the DOM changes and the user's context needs to follow (e.g., after deletion, focus the next item)
- Never remove focus outlines globally — style them with the primary color instead
