---
name: ui-audit
description: >-
  Read-only UI and design-system audit for the PDD Firefox Extension against AGENTS.md and DESIGN_SYSTEM.md.
  Checks same-row height parity, vertical column and badge alignment across stacked rows, proportional padding and icon sizing, corner radii, Light/Dark semantic tokens, tabular-data usage, extension surface grids, and Untitled UI primitive reuse.
  Use whenever the user asks to audit, inspect, review, or check UI layout, badge alignment, spacing, or AGENTS.md compliance, or before invoking ui-fix. Do NOT modify files during an audit.
---

# UI Audit (Read-Only)

Perform a strict, read-only design-system and layout audit of the target UI components against `AGENTS.md` and `DESIGN_SYSTEM.md`.

**Rule:** Never edit, create, or fix application source files during `ui-audit`. Audit first; fixing belongs strictly to `ui-fix`.

## 0. Run Deterministic Checks First
Before manually inspecting files, always run the deterministic UI/UX harmony suite:
1. `npm run lint` — checks raw HTML form controls, hardcoded colors, off-grid arbitrary values, undefined CSS tokens, icon-button accessible names, `jsx-a11y`, and `react-hooks`.
2. `npm run check:ui:report` — checks rendered horizontal overflow, same-row control height symmetry, table header-to-cell column alignment, interactive element overlap, hit-target/icon proportions, and Light/Dark WCAG AA contrast (`axe-core`).

Include any deterministic errors/warnings directly in the report, then focus manual inspection on subjective visual hierarchy, UX clarity, and layout taste that static/geometric rules cannot judge.

## 1. Files to Inspect

Read the relevant surface and shared UI files using line-scoped reads or targeted searches:
- `AGENTS.md` and `docs/DESIGN_SYSTEM.md` (source of truth)
- `src/components/surfaces/dashboard-view.tsx`
- `src/components/surfaces/sidebar-preview.tsx`
- `src/components/tracking-preview.tsx`
- `src/components/copy-chip.tsx`
- `src/components/order-status-badge.tsx`
- Any other files in `src/components/` touched by the current task.

## 2. Audit Checklist

Inspect every surface and component against these 8 criteria:

1. **Same-Row & Cross-Surface Control Height & Typography Parity**
   - Header, toolbar, and action-card controls (`36px` / `h-9`): `Input size="sm"`, `Select size="sm"`, `ButtonGroup size="sm"`, `Button size="sm"` (`text-sm`, `rounded-lg`, `size-4` icons).
   - Inline metadata chips & badges (`24px` / `h-6`): `Badge`, `BadgeWithIcon`, `BadgeWithDot`, `OrderStatusBadge`, `CopyChip`, and inline disclosure toggles (`h-6`).
   - Flag any `size="xs"` (`32px`) header/toolbar button mixed into a `size="sm"` (`36px`) surface, any `32px–36px` `Button` placed inline next to `22px–24px` pills/badges, or inconsistent font size/weight across sibling controls.

2. **Vertical Column, Stacked-Row Rail & Badge Alignment**
   - Across stacked rows within a card (`TableCard` header, tracking preview bar, order rows, or stacked action-card control rows) and across consecutive cards, check whether trailing controls, badges, prices, and chevrons share **aligned vertical column tracks** (fixed column widths or CSS grid columns such as `grid-cols-[minmax(0,1fr)_124px]`).
   - Flag any stacked control rows that rely on unconstrained `flex` natural widths (e.g., an `86px` button stacked above a `132px` select) or any layout where variable-width badges (`Shipped` vs `Delivered` vs `Delayed`), variable-width prices (`₱16.22` vs `₱107.50`), or an optional trailing chevron (`size-4`) shift sibling elements out of vertical alignment.

3. **Proportional Internal Padding & Icon Spacing**
   - Base unit is `4px` (`--spacing`).
   - `24px` chips/badges must have `gap-1` (`4px`) or `gap-1.5` (`6px`) and `size-3` (`12px`) or `size-3.5` (`14px`) icons.
   - `36px` controls use `size-4` (`16px`) icons; `40px+` controls use `size-5` (`20px`).

4. **Proportional Corner Radii**
   - `rounded-md` (`6px`) for `24px` chips/square badges; `rounded-full` for pill badges; `rounded-lg` (`8px`) for `32px–40px` buttons/inputs/selects; `rounded-xl` (`12px`) for cards and `TableCard` containers.

5. **Section & Table Horizontal Edge Alignment**
   - Verify matching horizontal padding (`px-5` on Dashboard `TableCard` headers, tracking bars, and rows; `px-3` on Sidebar cards) so left and right edges align vertically down each container.

6. **Light & Dark Mode Semantic Token Compliance**
   - Ensure only Untitled UI semantic classes (`bg-primary`, `bg-secondary`, `text-primary`, `text-tertiary`, `border-secondary`, `utility-*`) are used.
   - Flag any hardcoded hex colors or light-only/dark-only Tailwind palette utilities (e.g., `bg-white`, `text-slate-700`, `bg-green-100`).

7. **Extension Surface Grid & Tabular Numbers**
   - Sidebar (`400px` target): `.surface-sidebar-grid` (`4` cols, `12px` pad, `8px` gutter).
   - Dashboard (`1200px` max): `.surface-dashboard-grid` (`12` cols, `24px` pad, `16px` gutter).
   - `.tabular-data` must be applied to all order IDs, tracking numbers, item counts, dates, and prices.

8. **Untitled UI Primitive Reuse & Disclosure Defaults**
   - Flag custom buttons/inputs/badges/tables that duplicate `src/components/base/*` or `src/components/application/*`.
   - Flag unintended default collapse/expand state mismatches if specified by the user or surface guidelines.

9. **Notifications, Alerts & Actionable Status Surfaces**
   - **Icon alignment:** Top-align status icons and close buttons (`alignItems: "flex-start"`) on multi-line messages or whenever a `title` / action row is present; center-align only on single-line rows.
   - **Semantic action color:** Never let a tinted action button inside a notification/alert silently inherit `primaryColor` (`red`). Use neutral high-contrast fill for a single primary recovery action, or `variant="default"` for secondary actions (`Cancel`).
   - **Non-repetitive copy:** Do not repeat the same verb/noun across title, body, and button label.
   - **No clipped actions:** Stack multi-line instructions above actions (`<Stack gap="xs">`); for single-line inline layouts, require `flex: 1; minWidth: 0` on text and `flexShrink: 0` on buttons.

## 3. Required Output Format

Always present findings using this structure before any fix is proposed or started:

```markdown
## UI Audit Report

### Summary
- Scope audited: <files>
- Findings: <N critical, N major, N minor>

### Findings
1. **[Severity] <Short Issue Title>** — `file.tsx#Lxx-Lyy`
   - **Rule violated:** <AGENTS.md / DESIGN_SYSTEM.md section>
   - **Observed:** <Exact classes/layout causing the issue>
   - **Recommended fix:** <Exact structural/token change>
```
