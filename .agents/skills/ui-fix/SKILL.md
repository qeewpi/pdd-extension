---
name: ui-fix
description: >-
  Applies targeted UI fixes for alignment, badge height parity, spacing, corner radii, semantic tokens, and AGENTS.md compliance based on a ui-audit report.
  Use whenever the user asks to fix UI alignment, badge alignment, spacing, proportions, or design-system violations. Always ensures ui-audit has been run first before editing code.
---

# UI Fix

Apply clean, minimal, design-system-compliant fixes for issues identified by `ui-audit`.

## 1. Precondition: Audit First

- Check whether a `ui-audit` report already exists for the target files in the current conversation.
- If **no** audit has been run yet, read and run `.agents/skills/ui-audit/SKILL.md` first and output the audit findings before making code edits.

## 2. Remediation Guidelines

1. **Fix Vertical Column, Stacked-Row Rail & Badge Alignment Structurally**
   - Never rely on unconstrained `flex items-center gap-3` when sibling rows or stacked card sections contain variable-width controls/badges (`Shipped` vs `Delivered` vs `Delayed`, or an `86px` button above a `132px` select) or optional chevrons.
   - For stacked control rows inside action cards or toolbars, use a shared CSS grid rail (e.g. `grid-cols-[minmax(0,1fr)_124px]`) so left and right edges align vertically across rows.
   - Align trailing columns across `TableCard` headers, tracking bars, and order rows using **consistent fixed/min-width grid or flex tracks** (for example: a fixed-width badge slot `w-[104px] flex justify-end`, a fixed-width price/action slot `w-[84px] text-right`, and a consistent `w-5 flex justify-end` chevron track — reserving the chevron slot in header/tracking rows where needed so prices align flush across every row).

2. **Enforce Height, Radius & Typography Parity**
   - Keep inline metadata controls (`Badge`, `OrderStatusBadge`, `CopyChip`, row disclosure toggles) at `24px` (`h-6`) with `rounded-md` (or `rounded-full` for pill badges) and `size-3`/`size-3.5` icons.
   - Keep all header, toolbar, and action-card controls at `36px` (`h-9`, `size="sm"`) with `rounded-lg`, `size-4` icons, and consistent `text-sm` typography (`font-semibold` for buttons, `font-medium` for selects/toggles) — never mix `size="xs"` (`32px`) with `size="sm"` (`36px`) on the same surface.

3. **Use Untitled UI Primitives & Semantic Tokens**
   - Reuse components from `src/components/base/*` and `src/components/application/*` (or add missing ones via `npx untitledui@latest add <component> --yes`).
   - Use only semantic tokens (`bg-primary`, `bg-secondary`, `text-primary`, `text-tertiary`, `border-secondary`, `utility-*`) so both Light Mode and `.dark-mode` render with proper contrast.
   - Apply `.tabular-data` to every numeric ID, tracking number, count, date, and price.

4. **Preserve Unrelated Behavior & Comments**
   - Keep edits strictly scoped to the audited UI defects and user-requested behavior changes.

## 3. Verification (Mandatory)

After completing all edits:
1. Run `npm run typecheck` and `npm run build`.
2. Confirm zero TypeScript, Vite, or Tailwind CSS errors.
3. Cross-check every finding from the `ui-audit` report and verify each one is resolved in the updated code.
