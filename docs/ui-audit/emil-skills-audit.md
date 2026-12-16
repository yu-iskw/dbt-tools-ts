# Emil skills UI audit: `packages/web`

## Goal and scope (restated before coding)

- **Goal:** Audit the motion and interaction craft of `packages/web/src` with Emil Kowalski's design-engineering skills (improve-animations and the emil-design-eng checks), write prioritized, self-contained plans, then implement only the single highest-priority plan.
- **Scope:** `packages/web` only (styles, components, Playwright specs). This document is the only file outside `packages/web` that changes. The Emil skills were read from a temporary clone at `/tmp/emil-skills` and are not vendored into this repository.
- **Verify:** `pnpm install`, `pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm lint:duplicates`, and `pnpm knip`. The repo's own completion gates also apply: `pnpm lint:report`, `pnpm coverage:report`, `pnpm --filter @dbt-tools/web build`, and `pnpm tokens:check`. No `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, or `stylelint-disable` comments.
- **Constraints:** Any motion I touch keeps a `prefers-reduced-motion` path. No new dependencies. Commit and push only, no pull request.

## Method

- Read the Emil skills: `ask-emil`, `emil-design-eng`, `improve-animations` (`SKILL.md`, `AUDIT.md`, `PLAN-TEMPLATE.md`), `review-animations/STANDARDS.md`, `fix-layout-shift`, and `break-ui`.
- Read repo guidance first: `AGENTS.md`, `CLAUDE.md`, `CONTEXT.md`, `.claude/skills/ui-feature-verify/SKILL.md`, and `.claude/skills/dbt-tools-web-e2e/` with its Playwright conventions. The brief referenced `.agents/skills/`; those skills live under `.claude/skills/` (see the inconsistencies section).
- Ran the improve-animations audit as three read-only subagents, following the skill's guidance to split large surfaces: categories 1 to 4, categories 5 to 8, and the emil-design-eng review checklist. I re-read every finding at its `file:line` before accepting it. Downgraded and rejected findings are listed separately below.
- Recon: React 19 and Vite 8. Motion is plain CSS in `packages/web/src/styles/`. There is no motion library. `tokens.css` defines no easing or duration tokens. The only reduced-motion check in the app is `AssetsView.tsx:129`.
- Not measured: dropped frames were not profiled. The drawer curve was measured numerically from sampled frames instead of judged by eye (see Artifacts).

## Prioritized findings

Priority scale from the Emil skill. **HIGH** is feel-breaking: wrong easing on UI, animation on a keyboard or high-frequency action, dropped frames, or `scale(0)`. **MEDIUM** is noticeably off: missing reduced-motion, ungated hover, non-interruptible dynamic UI, or missing press feedback. **LOW** is polish or consolidation.

| #   | Priority | Category            | Location                                                                                                                                 | Finding (Emil rule broken)                                                                                                                                                                                                                                                 | Plan | Status                                       |
| --- | -------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------------------------------------------- |
| 1   | HIGH     | 2 Easing            | `packages/web/src/styles/app-shell.css:1909`                                                                                             | Mobile nav drawer enters and exits with `cubic-bezier(0.4, 0, 0.2, 1)`, a slow-start standard curve. Rule: entering and exiting UI uses ease-out; the drawer curve is `cubic-bezier(0.32, 0.72, 0, 1)`. No reduced-motion path.                                            | 001  | **Implemented on this branch**               |
| 2   | HIGH     | 5 Performance       | `packages/web/src/styles/app-shell.css:21-24`                                                                                            | Desktop sidebar collapse animates `width`, `padding`, and `gap` over 220ms. Each frame re-lays out the sibling main column. Rule: animate `transform` and `opacity`.                                                                                                       | 005  | Planned; needs layout redesign and profiling |
| 3   | MEDIUM   | 6 Accessibility     | `styles/ui-primitives.css:21,44,147-186`; `styles/app-shell.css:1909`                                                                    | No `prefers-reduced-motion` rule exists in any stylesheet. The spinner rotates, the skeleton shimmers, and toasts slide and scale.                                                                                                                                         | 003  | Planned                                      |
| 4   | MEDIUM   | 3 Physicality       | `styles/app-shell.css:456-481`                                                                                                           | Primary and secondary buttons and workspace pills have no `:active` press feedback. Rule: pressable elements scale to 0.97 on press.                                                                                                                                       | 002  | Planned                                      |
| 5   | MEDIUM   | 6 Accessibility     | `styles/app-shell.css:478-481`; `styles/workspace.css:2740-2743`; `styles/lineage-graph.css:900-903`                                     | `translateY(-1px)` hover lift is not gated by `(hover: hover) and (pointer: fine)`, so it sticks after a tap on touch screens. Rule: gate hover motion.                                                                                                                    | 002  | Planned                                      |
| 6   | MEDIUM   | 8 Jarring change    | `packages/web/src/components/ui/Toast.tsx:34-40,49`                                                                                      | Toasts unmount instantly on the 4s auto-dismiss and on the close button. Rule: an element that disappears needs an exit transition.                                                                                                                                        | 004  | Planned                                      |
| 7   | MEDIUM   | 4 Interruptibility  | `styles/ui-primitives.css:147-186`                                                                                                       | Toast entry uses `animation: toast-enter ... both`, a keyframe. Rule: dynamic UI uses transitions or `@starting-style`. Practical impact is small because each toast mounts once.                                                                                          | 004  | Planned; folded into 004                     |
| 8   | MEDIUM   | 8 Missed            | `components/AppShell/SettingsView.tsx:100`; `components/AnalysisWorkspace/lineage/LineagePanel.tsx:207`; `styles/lineage-graph.css:535`  | Dialogs and the graph context menu mount with no entry motion (no `@starting-style` and no `data-mounted`). Rule: modals and drawers get 200-500ms entry; the context menu scales from its pointer origin.                                                                 | 008  | Planned                                      |
| 9   | MEDIUM   | 1 Purpose           | `components/AnalysisWorkspace/views/AssetsView.tsx:127-134`                                                                              | Selecting a resource, including `⌘K` then Enter, runs `scrollIntoView({ behavior: 'smooth' })`. Rule: no animation on keyboard-initiated actions. Downgraded from HIGH because it is scroll-to-section, and fixing it needs input-modality state passed across components. | 006  | Planned; decision needed                     |
| 10  | LOW      | 2 Easing            | `styles/app-shell.css:22-24`; `styles/workspace.css:53,585`; `styles/lineage-graph.css:1371`                                             | Motion curves and durations are hand-typed. There are 37 `ease` selectors, 3 uses of `cubic-bezier(0.4, 0, 0.2, 1)`, and 34 hover-duration selectors at 120, 140, or 160ms. No shared motion tokens exist. Rule: curves and durations live as tokens.                      | 007  | Planned                                      |
| 11  | LOW      | 6 Accessibility     | `styles/ui-primitives.css:44`                                                                                                            | Skeleton shimmer uses `ease-in-out` on a constant loop. Rule: constant motion uses `linear`.                                                                                                                                                                               | 003  | Planned; folded into 003                     |
| 12  | LOW      | 8 Missed            | `styles/app-shell.css:555-572`                                                                                                           | `.loading-card__pulse` and `@keyframes pulse` are dead CSS. No TSX file uses the class.                                                                                                                                                                                    | 009  | Planned                                      |
| 13  | LOW      | 5 Performance       | `styles/workspace.css:579-585`; `components/AnalysisWorkspace/views/overview/OverviewExecutionContextBand.tsx:107`                       | Thread distribution bar animates `width` over 200ms. Rule: prefer `transform`.                                                                                                                                                                                             | 010  | Planned                                      |
| 14  | LOW      | 8 Missed            | `styles/lineage-graph.css:576-587`; `styles/app-shell.css:1762-1769`; `components/AnalysisWorkspace/timeline/gantt/GanttTooltip.tsx:293` | Graph and chart hover tooltips appear instantly with no entry motion and no show delay. `.tooltip-host` in `ui-primitives.css` is unused in TSX.                                                                                                                           | 011  | Planned                                      |
| 15  | LOW      | Out of motion scope | `components/AnalysisWorkspace/timeline/gantt/GanttLabelResizeHandle.tsx:25-40`; `GanttTimeBrush.tsx:85-89`                               | Drag handlers do not filter by `pointerId`. A second pointer overwrites the drag. The lineage handlers do filter (`LineageGraphSurfaceView.tsx:168`).                                                                                                                      | 012  | Planned; separate ticket                     |

### Checked and clean

- No `transition: all`.
- No `scale(0)` entries.
- No standalone `ease-in`. `ease-in-out` appears only on infinite loops.
- No `clip-path` animation.
- No UI transition longer than 240ms. The drawer at 240ms is the longest UI transition; the shimmer, pulse, and spinner loops are excluded.
- Pointer capture is present in all four drag handlers.
- Virtual rows set `transform` directly, not through a CSS variable on the parent (`RunsViewResultsTable.tsx:275`).
- The `⌘K` and `/` omnibox (`app-workspace-chrome-internals.tsx:233-245`, `.omnibox-results` at `app-shell.css:2183`) has no animation. That is correct for a keyboard-opened surface.
- No stagger is needed because there are no list or group entrances.

### Rejected or adjusted subagent suggestions

- **Transition `transform` on virtualized rows** (`ExplorerPaneTree.tsx:99`, `RunsViewResultsTable.tsx:275`): rejected. Rows are positioned from scroll offset, so a 150-250ms transition would make scrolling lag.
- **Animate the `⌘K` omnibox open** (`.omnibox-results`): rejected. It opens from the keyboard, and the rule for keyboard-initiated actions is no animation.
- **Desktop sidebar: switch `width` to `transform`**: not a drop-in change. Moving the sidebar with `transform` alone leaves the main column jumping to its final width, so it needs a layout design (see plan 005).
- **Dropping `transition: all` / `scale(0)` / `ease-in` findings**: none were found, so nothing to fix.

## Plans

Each plan is self-contained. An executor needs only the file paths, the target values, and the verification steps listed.

### 001: Mobile nav drawer: drawer easing and reduced motion (implemented)

- **Status:** Done on this branch
- **Severity:** HIGH
- **Category:** 2 Easing, with 6 Accessibility for the reduced-motion path
- **Scope:** `packages/web/src/styles/tokens.css`, `packages/web/src/styles/app-shell.css`, `packages/web/e2e/navigation.spec.ts`

**Problem.** The mobile drawer (`styles/app-shell.css:1896-1914`) uses a stock standard curve for both opening and closing. The curve has zero initial slope, so the drawer barely moves for the first part of the 240ms.

```css
/* packages/web/src/styles/app-shell.css:1909 — current */
transition: transform 240ms cubic-bezier(0.4, 0, 0.2, 1);
```

**Target.** A strong drawer curve from the Emil skills (`--ease-drawer` in AUDIT.md), with a reduced-motion path that removes the slide:

```css
/* packages/web/src/styles/tokens.css, :root (theme-invariant) */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);

/* packages/web/src/styles/app-shell.css, inside @media (width <= 639px) */
transition: transform 240ms var(--ease-drawer);

@media (prefers-reduced-motion: reduce) {
  .app-frame:not(.app-frame--sidebar-collapsed) .app-sidebar,
  .app-frame--sidebar-collapsed .app-sidebar {
    transition: none;
  }
}
```

**Repo conventions.** Theme-invariant values sit in the `:root` block of `tokens.css` (spacing precedent, `tokens.css:86-102`). Reduced-motion checks in TSX use `matchMedia('(prefers-reduced-motion: reduce)')` (`AssetsView.tsx:129`). The drawer is `position: fixed` with `translateX(-100%)` at `app-shell.css:1900-1906`.

**Steps.**

1. Add the `--ease-drawer` token to `tokens.css` `:root`, under a `theme-invariant` comment, between the spacing scale and the typography block.
2. In `app-shell.css`, inside the `(width <= 639px)` block, replace the drawer's `transition` curve with `var(--ease-drawer)`.
3. Directly after that rule, add the nested `prefers-reduced-motion: reduce` block that sets `transition: none` on the same two selectors.
4. Add E2E tests (see Verification).

**Boundaries.** Do not change the desktop sidebar, the markup, or the breakpoint. Do not change the 240ms duration. Do not add a fade for reduced motion; the drawer snaps, which removes the position change.

**Verification.**

- Mechanical: `pnpm --filter @dbt-tools/web build`, `pnpm test:e2e`, `pnpm lint:stylelint`, and `pnpm tokens:check`.
- E2E: at 390px width, the sidebar uses the drawer curve; with `reducedMotion: 'reduce'`, the sidebar is at its open position on the first frame after the hamburger click.
- Feel check: sample the sidebar's `getBoundingClientRect().left` per frame after the hamburger click. The new curve must reach at least 30% of travel within the first 80ms.

**Done when:** the E2E specs pass, the stylelint and tokens checks pass, and the before and after samples show the faster start.

### 002: Press feedback and gated hover lift on buttons

- **Severity:** MEDIUM (findings 4 and 5)
- **Category:** 3 Physicality and 6 Accessibility
- **Scope:** `styles/app-shell.css:456-481`; the hover-lift lines in `styles/workspace.css:2740-2743` and `styles/lineage-graph.css:900-903`

**Problem.** `.primary-action`, `.secondary-action`, and `.workspace-pill` lift on `:hover` with no press response. The lift is ungated, so on touch devices it sticks after a tap.

**Target.**

```css
@media (hover: hover) and (pointer: fine) {
  .primary-action:hover,
  .secondary-action:hover,
  .workspace-pill:hover {
    transform: translateY(-1px);
  }
}

.primary-action:active,
.secondary-action:active,
.workspace-pill:active {
  transform: scale(0.97);
}
```

The existing `transition: transform 160ms ease` on those selectors stays. Its curve is a hover-color ease, which the decision order allows. `:active` must follow the hover block so press wins while both apply.

**Verification.** Lint with `pnpm lint:stylelint`. Feel check: press and hold a primary button and confirm it shrinks to about 97%. On a touch emulation, tap a button and confirm it does not stay lifted.

### 003: Reduced-motion fallbacks for spinner, shimmer, and toast

- **Severity:** MEDIUM (finding 3), LOW for the shimmer easing (finding 11)
- **Scope:** `styles/ui-primitives.css:7-44,147-186`

**Target.** One block in `ui-primitives.css`, after the keyframes:

```css
@media (prefers-reduced-motion: reduce) {
  .spinner {
    animation: spinner-fade 1400ms ease-in-out infinite;
  }

  .skeleton {
    animation: none;
  }

  .toast {
    animation-name: toast-fade;
  }
}

@keyframes spinner-fade {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.35;
  }
}

@keyframes toast-fade {
  from {
    opacity: 0;
  }
}
```

Also change `.skeleton` to `linear` on the default path (finding 11), since its shimmer is a constant loop. Keep `.spinner` rotation on the default path.

**Verification.** Toggle reduced motion in DevTools (Rendering panel) and confirm the spinner fades and the skeleton stops. Confirm the toast still fades in.

### 004: Toast enter and exit transitions

- **Severity:** MEDIUM (findings 6 and 7)
- **Scope:** `components/ui/Toast.tsx`, `styles/ui-primitives.css:147-186`

**Problem.** Toasts unmount with no exit (`Toast.tsx:34-40`, `:49`). Entry is a keyframe (`ui-primitives.css:186`).

**Target.** Keep an item mounted in a `closing` state for 150ms, then remove it. Use a transition with `@starting-style` for entry:

```css
.toast {
  opacity: 1;
  transform: translateY(0) scale(1);
  transition:
    opacity 220ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 220ms cubic-bezier(0.23, 1, 0.32, 1);
  @starting-style {
    opacity: 0;
    transform: translateY(10px) scale(0.97);
  }
}

.toast[data-state='closing'] {
  opacity: 0;
  transform: translateY(4px) scale(0.97);
  transition-duration: 150ms;
}
```

The 150ms in JS must equal the closing duration in CSS. Use real timers in tests. Do not mock timers or the DOM.

**Verification.** Unit test the state change with a real short wait. E2E: dismiss a toast and confirm it stays in the DOM with `data-state="closing"` for about 150ms.

### 005: Desktop sidebar collapse without layout animation

- **Severity:** HIGH (finding 2), needs profiling before implementation
- **Scope:** `styles/app-shell.css:21-24` and `.app-sidebar--collapsed` at line 28

**Problem.** `width`, `padding`, and `gap` animate on the sidebar. The main column is a flex sibling, so each frame re-lays it out.

**Decision needed before coding.** Profile the lineage graph and the Gantt view while toggling the sidebar with Chrome's Performance panel. If frames drop, choose one of two designs: (a) keep the sidebar at a fixed 280px inside a clipping wrapper and slide it with `transform`, with a width-animated rail for layout; or (b) accept the layout animation and remove `padding` and `gap` from the transition list, since those two are the cheapest to drop. Pick one in the plan before writing code.

**Verification.** Frame timings before and after from the Performance panel during the 220ms collapse.

### 006: Scroll-to-section on keyboard-initiated selection

- **Severity:** MEDIUM (finding 9), downgraded from HIGH
- **Scope:** `components/AnalysisWorkspace/views/AssetsView.tsx:127-134`, the omnibox selection path in `app-workspace-chrome-internals.tsx:275-281`

**Problem.** The effect scrolls the section with `behavior: prefersReducedMotion ? 'auto' : 'smooth'`, so a keyboard selection animates a scroll.

**Decision needed.** Option A: keep the smooth scroll (it is navigation, not chrome motion). Option B: pass an `inputModality` value from the omnibox into the view state and use `behavior: 'auto'` for keyboard selections. Option B crosses three components, so it is not a small slice. Recommend Option A unless the maintainer wants strict "no motion on keyboard" behavior.

### 007: Motion tokens: consolidate curves and durations

- **Severity:** LOW (finding 10)
- **Scope:** `styles/tokens.css`, and the `ease` and `cubic-bezier` declarations across `styles/`

**Target.** Add to `tokens.css` `:root`:

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
```

Replace the three `cubic-bezier(0.4, 0, 0.2, 1)` declarations with `--ease-in-out`. Leave hover color transitions on `ease`, which is correct. Do this as its own change after 002 and 003 land, because it touches about 40 selectors.

**Verification.** `pnpm lint:stylelint` and `pnpm tokens:check`. Visual parity is not expected to change except for the sidebar curve.

### 008: Entry motion for dialogs and the graph context menu

- **Severity:** MEDIUM (finding 8)
- **Scope:** `components/AppShell/SettingsView.tsx:100`, `components/AnalysisWorkspace/lineage/LineagePanel.tsx:207`, `styles/lineage-graph.css:535-546`

**Target.** Modals keep `transform-origin: center` (correct per the skill). Use `@starting-style { opacity: 0; transform: scale(0.96); }` with a 200ms transition for dialog panels. The graph context menu takes `transform-origin` from the pointer position through an inline CSS custom property, starts at `scale(0.95)` with `opacity: 0`, and runs 150ms.

**Verification.** Open the settings dialog and confirm it fades and scales in. Open the context menu near a corner and confirm it grows from the pointer.

### 009: Remove dead loading-card pulse CSS

- **Severity:** LOW (finding 12)
- **Scope:** `styles/app-shell.css:555-572`

**Step.** Confirm with `rg "loading-card__pulse"` that no TSX file uses it, then delete `.loading-card__pulse` and `@keyframes pulse`. `knip` does not check CSS, so this is a manual removal.

**Verification.** `pnpm lint:stylelint` and the existing E2E suite.

### 010: Thread distribution bar: animate scale instead of width

- **Severity:** LOW (finding 13)
- **Scope:** `styles/workspace.css:579-585`, `components/AnalysisWorkspace/views/overview/OverviewExecutionContextBand.tsx:107`

**Target.** Set `transform-origin: left` on the fill and drive it with `transform: scaleX(pct)`. This changes markup (inline width becomes an inline scale) and should be its own change.

### 011: Tooltips: entry motion and show delay

- **Severity:** LOW (finding 14)
- **Scope:** `styles/lineage-graph.css:576-587`, `styles/app-shell.css:1762-1769`, and the unused `.tooltip-host` at `styles/ui-primitives.css:70-111`

**Target.** A 125ms `opacity` and `transform: scale(0.97)` entry, with a short show delay on the first tooltip and 0ms when another tooltip is already open. Remove `.tooltip-host` if it stays unused, since `knip` does not check CSS.

### 012: Gantt drag handlers: pointer ID guard (out of motion scope)

- **Severity:** LOW (finding 15), not a motion issue
- **Scope:** `components/AnalysisWorkspace/timeline/gantt/GanttLabelResizeHandle.tsx:25-40`, `GanttTimeBrush.tsx:85-89`

**Target.** Record `pointerId` on pointer down, and in move and up handlers ignore events whose `pointerId` differs. Mirror the pattern at `LineageGraphSurfaceView.tsx:168`. Track as a separate ticket.

## Artifacts

Captured on a 390x844 viewport in headless system Chrome 157 with `reduce` emulated where stated. Sidebar `left` was sampled every animation frame. The percentages are the share of the 280px travel completed, measured from the first frame in which the sidebar moved. The capture harness lives outside the repo and is not committed.

| Open transition                 | Before: `cubic-bezier(0.4, 0, 0.2, 1)` | After: `cubic-bezier(0.32, 0.72, 0, 1)` |
| ------------------------------- | -------------------------------------- | --------------------------------------- |
| Travel completed at 40ms        | 15%                                    | 68%                                     |
| Travel completed at 80ms        | 65%                                    | 93%                                     |
| Travel completed at 160ms       | 96%                                    | 99%                                     |
| Sidebar `left` at 20% anim rate | -213.8px                               | -50.0px                                 |

Plan 001's feel check requires at least 30% of travel within 80ms. The after curve reaches 93% at 80ms.

Reduced motion (`prefers-reduced-motion: reduce` emulated, first measurement after `.app-frame--nav-open` is applied):

- Before: `left` is -280px, so the drawer starts closed and slides over 240ms.
- After: `left` is 0px, with `transition-duration: 0s`.

Files in `/opt/cursor/artifacts/`:

- `emil-drawer-before-motion.json`, `emil-drawer-after-motion.json` (per-frame samples and computed transition values)
- `emil-drawer-before-reduced-motion.json`, `emil-drawer-after-reduced-motion.json`
- `emil-drawer-before-open-mid-transition.png`, `emil-drawer-after-open-mid-transition.png` (captured at 20% animation rate)
- `emil-drawer-before-open-settled.png`, `emil-drawer-after-open-settled.png`

## Reused and added (for plan 001)

**Reused.** The `:root` block of `tokens.css` for the new token (theme-invariant precedent). The existing `(width <= 639px)` block in `app-shell.css` that already owns the drawer. The `.hamburger-btn` trigger and `#app-sidebar` id. The `loadWorkspace` helper from `e2e/helpers/preload.ts`. The `test.describe` layout already used in `e2e/navigation.spec.ts`.

**Added.** One token, `--ease-drawer`, in `tokens.css`. A nested `prefers-reduced-motion: reduce` block in `app-shell.css`. A new `describe` block in `e2e/navigation.spec.ts` with a mobile viewport and a reduced-motion variant. No new components, no new dependencies, no markup changes.

## Inconsistencies between documentation and code

1. **Stylelint scope.** `.cursor/rules/design-tokens.mdc` says Stylelint enforces tokens for "colors and radii". `stylelint.config.mjs` (`scale-unlimited/declaration-strict-value`) only covers color-type properties (`color`, `background-color`, `border-color`, `outline-color`, `fill`, `stroke`, and the directional border colors). Radii are not enforced. I followed the config.
2. **Token placement.** `design-tokens.mdc` says new tokens go in both `:root` and `[data-theme="dark"]`. Theme-invariant tokens in `tokens.css` (spacing, typography, radii, leading) live only in `:root`. I followed the code: `--ease-drawer` is theme-invariant and sits in `:root` only.
3. **Raw values.** `design-tokens.mdc` says spacing, typography, and radii use `var(--*)` and never raw `rem` or `px`. Many stylesheets use raw values, for example `.toast` padding `0.9rem 1.1rem` (`ui-primitives.css:176`) and `.skeleton` `border-radius: 10px` (`ui-primitives.css:37`). I followed the local convention for lines I did not touch; my new lines use tokens.
4. **Skill paths.** The brief referenced `.agents/skills/ui-feature-verify` and `.agents/skills/dbt-tools-web-e2e`. Those skills live in `.claude/skills/`. The `.agents/` directory holds only `plugins/marketplace.json`. I used the `.claude/skills/` copies.
5. **Import order.** `src/styles/README.md` lists the stylesheet import order. `src/index.css` matches it. No inconsistency.

## Environment notes

- Node: the repo pins `24.22.1` in `.node-version`. The default shell had Node `22.24.0`, so I installed `24.22.1` with nvm and used it for every command.
- Browser: Playwright is configured to use the system Chrome at `/usr/local/bin/google-chrome` (version 157) when the bundled browser is not installed. No browser download was needed.
- Reduced motion in tests: `test.use({ reducedMotion: 'reduce' })` did not reach the page in this setup (Playwright 1.60 with the `devices['Desktop Chrome']` project). `browser.newContext({ reducedMotion })` and `page.emulateMedia({ reducedMotion })` both worked. The new E2E uses `page.emulateMedia` and asserts that the media query matches, so it cannot pass vacuously. The E2E also waits for `.app-frame--nav-open` before reading the sidebar position, because React applies the class after the click resolves.
