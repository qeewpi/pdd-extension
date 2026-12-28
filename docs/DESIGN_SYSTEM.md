# PDD Firefox Extension — Design System & UX Conventions

> **Division of Responsibility:**
> - **Deterministic pipeline (`npm run check`)** enforces mechanical rules (tokens, scale, raw controls, hook order, alignment, symmetry, overflow, and Light/Dark WCAG AA contrast).
> - **This document** owns **UX patterns, product taste, and workflow conventions** that static/geometric checks cannot judge.

## 1. Active Stack & Surfaces
- **UI Library:** Native **Mantine v9** (`@mantine/core`, `@mantine/hooks`, `@mantine/notifications`), `@untitledui/icons`, and **Geist Variable / Geist Mono Variable** configured in [src/theme.ts](../src/theme.ts) (High-Contrast Monochrome Red, `primaryShade: 8`, `defaultRadius: "md"`).
- **Primitive-first (Best-Fit Mantine Component):** For every new feature or UI control, always start with the most conventional, semantically appropriate vanilla Mantine primitive for that context (e.g., `<Chip>` for toggleable filter pills, `<SegmentedControl>` for mutually exclusive mode switches, `<Tabs>` for view sections, `<Badge>` for non-interactive status labels, `<Select>` for larger option sets). **Extend or compose** that primitive only when the feature has a specific requirement the vanilla component does not cover — never repurpose a different primitive to mimic it (e.g., styling `<Button>` as a toggle pill). If you need to diverge from a native Mantine primitive or add a theme override, **inform the user first** so they can weigh the trade-offs.
- **Tabular Numerals:** Use `fontVariantNumeric: "tabular-nums"` (or `.tabular-data`) on order IDs, tracking numbers, counts, dates, unit prices, and totals.

| Surface | Width Target | Notes |
| :--- | :--- | :--- |
| **Firefox Sidebar** (`sidebar.html`) | `340px–460px` (`400px` target) | Compact live extraction & quick-lookup panel docked beside Pinduoduo. |
| **Full-Tab Dashboard** (`dashboard.html`) | `1200px` max-width | Wide data workspace with parcel consolidation, search, price comparison, and CSV/JSON export. |

## 2. UX & Product Conventions
1. **Scalable Navigation (No Horizontal Pill Overflow):**
   - Never use horizontal pill lists for user-created collections that can grow to 20+ items (e.g., **Products**).
   - Use a **Sectioned Sidebar + Slim Icon Rail** hybrid:
     - Expanded: title with count, icon-only **Collapse** button, live search input, and category sections separated by subtle dividers with uniform top padding on every section header (including the first).
     - Collapsed (slim rail): **never hide/erase the sidebar completely** (avoids layout jump). Keep an icon-only **Expand** button pinned at the top with icon/monogram buttons and tooltips.
2. **Conventional Actions & Copy:**
   - Single-item `<Menu.Dropdown>` menus are banned by `npm run lint` (`ui-harmony/no-single-item-menu`) — use a direct 1-click button for a single action.
   - Keep button labels concise (e.g., **`Search Ctrl+K`** and **`Scrape`** rather than wordy phrases like `Quick Jump` or `Scrape Active Tab`).
   - Use clear user-facing terminology (**`Products`** instead of technical terms like `Groups`).
   - **Async Button & Toast Progress:** Never replace a labeled `<Button>`'s label/icon with Mantine's centered `loading` spinner, change its label text (`"Scan Orders"` → `"Scanning..."`), or swap it out for a different button (`Cancel`). Keep the button `disabled` + `aria-busy="true"` at the same width, spin only refresh/sync icons in place (`.pdd-icon-spin`, respects `prefers-reduced-motion`), and route multi-step progress plus `Cancel` into a single live-updating toast notification (`notifications.show` / `notifications.update`).
   - **Toggleable Filter Pills:** Use native Mantine **`<Chip>`** (not `<Button>` with `aria-pressed` + `radius="xl"` / `compact-*`) for selectable/toggleable status and facet filter pills (enforced by `ui-harmony/prefer-chip-for-toggle-pills`).
3. **Data Tables:**
   - Use native column header sorting rather than duplicating separate sort buttons in the toolbar.
   - Left-align data column headers/cells and right-align trailing **Actions** columns (checked by `npm run check:ui`).
   - Support resizable, responsive columns (`useResizableColumns` + `<colgroup>`, `tableLayout: "fixed"`, persisted pixel widths in `localStorage`) that fill 100% of available container width while retaining fixed column widths.
4. **Empty States:**
   - Start unscraped features empty (with an optional **`Load Sample Data`** action) rather than auto-loading fake data.
   - Keep decorative background patterns contained (`overflow: hidden`) so they never bleed behind headers or tab bars.
5. **Visual UI Proposals & Preview Discipline:**
   - Always present visual UI proposals as a **1:1 HTML preview** using the app's exact theme tokens, typography, spacing, and full surrounding context (including Light/Dark toggle and interactive states) — never ASCII/text mockups.
   - **Preview feedback ≠ approval to implement:** Tweaking a preview updates the HTML preview **only**.
   - **Always ask before applying changes** to `src/`, `public/`, or running a production build whenever there is any ambiguity between preview vs. production.

## 3. Deterministic UI/UX Harmony Pipeline
Mechanical UI/UX hygiene, symmetry, alignment, and WCAG AA contrast are enforced automatically via `prebuild` (`npm run lint && npm run typecheck` before every `npm run build`) and `npm run check` (`npm run build && npm run check:ui`):

- **Layer 1 — Static Code & Token Discipline (`npm run lint`):**
  - Custom generic plugin [eslint-rules/ui-harmony.mjs](../eslint-rules/ui-harmony.mjs) + [eslint.config.mjs](../eslint.config.mjs):
    - `ui-harmony/no-raw-form-controls` — use UI library primitives instead of raw `<button>`, `<input>`, `<select>`, `<textarea>`.
    - `ui-harmony/no-hardcoded-colors` — enforce semantic tokens / CSS variables for Light & Dark symmetry.
    - `ui-harmony/no-arbitrary-scale-values` — enforce `4px` spatial rhythm and type/radius scale discipline.
    - `ui-harmony/no-undefined-css-tokens` — validate `utility-*` classes and `var(--*)` CSS custom properties against `src/styles/*.css` and `--mantine-*`.
    - `ui-harmony/icon-button-accessible-name` — require `aria-label` or `aria-labelledby` (never native `title`) on icon-only buttons.
    - `ui-harmony/use-icon-button-primitive` — require `<IconButton>` ([src/components/icon-button.tsx](../src/components/icon-button.tsx)) instead of raw `<ActionIcon>` so `label` ↔ `aria-label` ↔ `<Tooltip label>` parity, the icon allowlist (with explicit `customIcon` + `iconExceptionReason` escape hatch), and WCAG 2.2 SC 1.4.13 tooltips are enforced at compile time.
    - `ui-harmony/no-native-title-on-interactive` — ban native HTML `title` attributes on buttons and links.
    - `ui-harmony/tooltip-a11y-parity` — reject `focus: false` / `interactive={false}` overrides on `<Tooltip>` and enforce verbatim `label` ↔ child `aria-label` parity.
    - `ui-harmony/no-single-item-menu` — reject `<Menu.Dropdown>` containing only one static `<Menu.Item>`.
    - `ui-harmony/typography-hierarchy` — use `<Title order={1..6}>` instead of raw `<h1>`–`<h6>` and keep inline `fontSize` on the type ramp.
    - `ui-harmony/prefer-chip-for-toggle-pills` — use native Mantine `<Chip>` instead of styling `<Button>` with `aria-pressed` and pill sizing/radius.
  - Plus `eslint-plugin-react-hooks` (prevents hook-order `#310`) and `eslint-plugin-jsx-a11y`.
- **Layer 2 — Rendered Geometry, Contrast & Tooltip Behavior (`npm run check:ui`):**
  - Playwright + `axe-core` suite in [scripts/check-ui-harmony.mjs](../scripts/check-ui-harmony.mjs) sweeps Dashboard (`1280×900`) and Sidebar (`400×800`) in both Light & Dark modes:
    - Static CSS check rejecting tooltip rules triggered solely by `:hover` without `:focus` / `:focus-visible`
    - Zero horizontal viewport overflow
    - Same-row interactive control height symmetry (`<= 2px`)
    - Table `<th>`-to-`<td>` vertical column edge alignment (`<= 2px`)
    - Zero unintended interactive element overlap
    - Hit-target (`>= 20px`) & icon proportion sanity
    - Icon-only button accessible-name, no-native-`title`, and `<IconButton>` verbatim tooltip parity
    - Live WCAG 2.2 SC 1.4.13 tooltip behavior checks (opens on keyboard focus, dismisses via `Escape` keeping focus, opens on hover and stays open when hovered)
    - Responsive & resizable table invariants (`table-layout: fixed`, `<colgroup>` parity, fills container width, labeled `[role="separator"]` resize handles, live keyboard resize + `localStorage` persistence + `Enter` reset)
    - Table header-to-cell `text-align` parity, right-aligned trailing `Actions` column, and `tabular-nums` on currency/percentage cells
    - WCAG 2.1 A/AA accessibility and color contrast (`axe-core`, including `button-name` enforced as an error)
  - Automated CI workflow in [.github/workflows/ci.yml](../.github/workflows/ci.yml) runs `npm run check` on every push to `main` and pull request.
- **Adding New Rules (Rule of Thumb):**
  1. Static code/token/prop/a11y rule → add to [eslint-rules/ui-harmony.mjs](../eslint-rules/ui-harmony.mjs) & enable in [eslint.config.mjs](../eslint.config.mjs).
  2. Rendered layout/symmetry/contrast/surface rule → add to [scripts/check-ui-harmony.mjs](../scripts/check-ui-harmony.mjs).
  3. Subjective UX/copy/workflow convention → document in Section 2 of this file (and optionally `.agents/skills/ui-audit/SKILL.md`).
  4. Verify with `npm run check`.
