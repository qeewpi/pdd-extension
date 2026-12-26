# PDD Firefox Extension — Untitled UI Design System

> **Single Source of Truth:** All UI, layout, token, spacing, empty-state, sidebar, and preview rules live in this document. `AGENTS.md` defers here.

Built directly on **Untitled UI React** (`untitledui` CLI, React Aria Components, `@untitledui/icons`, and Tailwind CSS v4) with Light + Dark mode tokens (`.dark-mode`) for the **Firefox Sidebar (`sidebar_action`)** and **Full-Tab Dashboard**.

## 1. Installed Untitled UI Components & Tokens
- **Base:** `Button`, `ButtonUtility`, `ButtonGroup`, `Badge`, `BadgeWithDot`, `BadgeWithIcon`, `BadgeGroup`, `Input`, `Select`, `Checkbox`, `Toggle`, `ProgressBar`
- **Application:** `Tabs`, `Table` + `TableCard`, `EmptyState`
- **Tokens & Styles:** [src/styles/theme.css](src/styles/theme.css), [src/styles/globals.css](src/styles/globals.css), [src/styles/typography.css](src/styles/typography.css), and [src/styles/tokens.css](src/styles/tokens.css)
- **Never hand-roll raw HTML controls** (`<button>`, `<input>`, `<select>`, custom button groups) when an Untitled UI primitive exists. Add new primitives via `npx untitledui@latest add <component> --yes`.
- **Default to vanilla Untitled UI:** Conform to Untitled UI's default layout, alignment, spacing, and component behavior as much as possible unless we have a highly specific requirement or it is explicitly stated otherwise — Untitled UI implemented those defaults for a reason. If you ever need to diverge from a native Untitled UI component, **inform the user first before making the change** so they can weigh the trade-offs.

## 2. Surfaces & Grid System
| Surface | Width | Columns | Outer Padding | Gutter |
| :--- | :--- | :--- | :--- | :--- |
| **Firefox Sidebar** (`sidebar_action`) | `340px–460px` (`400px` target) | `4` (`.surface-sidebar-grid`) | `12px` | `8px` |
| **Full-Tab Dashboard** | `960px–1200px` max-width | `12` (`.surface-dashboard-grid`) | `24px` | `16px` |
| **Toolbar Popup** *(launcher)* | `380px` fixed | `4` | `12px` | `8px` |

## 3. Spacing, Sizing, Radii & Typography
- **Base Unit:** `4px` (`--spacing`).
- **Same-Row Height & Typography Parity:**
  - **Header, Toolbar & Action Card Controls (`36px` / `h-9`):** `Input size="sm"`, `Select size="sm"`, `ButtonGroup size="sm"`, and `Button size="sm"` (`36px`, `text-sm`, `rounded-lg`, `size-4` leading icon). Never pair mismatched text sizes, padding, or icon presence on sibling header buttons (e.g., `Quick Jump` vs `Scrape`).
  - **Inline Metadata Chips & Badges (`24px` / `h-6`):** `Badge` (`sm`/`md`), `BadgeWithIcon`, `BadgeWithDot`, `OrderStatusBadge`, and `CopyChip` (`h-6 px-2 py-0.5 text-xs`, `size-3`–`size-3.5` icons, `gap-1`/`gap-1.5`). Never place a `32px–36px` `Button` inline next to `22px–24px` chips.
- **Corner Radii:** `rounded-md` (`6px`) for `24px` chips, `rounded-full` for pill badges, `rounded-lg` (`8px`) for `32px–40px` controls, and `rounded-xl` (`12px`) for cards and `TableCard` containers.
- **Tabular Data:** Apply `.tabular-data` (`font-variant-numeric: tabular-nums`) to all order IDs, tracking numbers, item counts, dates, unit prices, and totals.
- **Edge Alignment:** Match horizontal edges between stacked headers and table cells (`px-5`). Pair left/right stacked controls with a shared CSS grid track (e.g., `grid-cols-[minmax(0,1fr)_124px]`).

## 4. Semantic Color Tokens (Light + Dark Mode)
- Always use Untitled UI semantic color tokens (`bg-primary`, `bg-secondary`, `text-primary`, `text-tertiary`, `border-secondary`, `utility-*`). Never hardcode light-only or dark-only hex colors in components.
- **Verified utility scale pitfall:** Use **`utility-green-*`** (e.g., `border-utility-green-200`, `bg-utility-green-50`, `text-utility-green-700`), **not** `utility-success-*`. Undefined token names silently fall back to `currentColor` (rendering strong black borders in Light Mode and bright white borders in Dark Mode).

## 5. Critical Learnings & UI Conventions
1. **Scalable Navigation (No Horizontal Pill Overflow):**
   - Never use horizontal pill badges for user-created lists that can grow to 20+ items (e.g., **Products**).
   - Use a **Sectioned Sidebar + Slim Icon Rail** hybrid:
     - Expanded (`w-64`): `Products (N)`, icon-only **Collapse (`‹`)** button, live `Search products…` input, and category sections separated by `border-t` divider lines.
     - Collapsed (`w-14` slim rail): **Never hide/erase the sidebar completely** (avoids layout jump). Keep an icon-only **Expand (`›`)** button pinned at the top with icon/monogram buttons and tooltips.
   - **Uniform section padding:** Give **every** category section header (including the very first one) identical top padding (`pt-2.5`) above it; don't let the first section inherit a smaller container padding (`p-2`).
2. **Conventional Actions & Editing:**
   - **Never put a single item inside a `⋮` dropdown menu.** Menus require 2+ actions. For a single action like **Edit**, use a direct 1-click hover pencil button (`Edit02`) that swaps with the count badge and opens a clean modal (`name`, `category`, `icon`, `Cancel` / `Save`).
   - Keep button labels concise (e.g., **`Search Ctrl+K`** and **`Scrape`** rather than wordy phrases like `Quick Jump` or `Scrape Active Tab`).
   - Use clear user-facing terminology (**`Products`** instead of technical terms like `Groups`).
3. **Native Table Sorting:**
   - Use Untitled UI `Table` / React Aria `allowsSorting` on column headers (`Total`, `¥/unit`, `vs Low`) instead of duplicating separate sort buttons in the toolbar.
4. **Empty States & Contained Patterns:**
   - Start unscraped features empty (with an optional **`Load Sample Data`** button) rather than auto-loading fake data.
   - Always apply `overflow-hidden` to empty-state containers with background patterns so decorations never bleed behind headers or tab bars. Give each surface a distinct, fitting pattern (e.g., concentric circles for Orders, subtle masked `32px` grid for Price Comparison).
5. **Visual UI Proposals & Preview Discipline:**
   - **1:1 HTML preview by default** using the app's exact design tokens, colors, borders, typography, spacing, and full surrounding context (including Light/Dark toggle and interactive states).
   - **Preview feedback ≠ approval to implement:** Tweaking/refining a preview updates the HTML preview **only**.
   - **Always ask before applying changes** to `src/`, `public/`, or running a production build whenever there is any ambiguity between preview vs. production.
6. **React Hook Order:**
   - Always declare every hook (`useMemo`, `useState`, `useEffect`, etc.) **before** any conditional early returns to prevent React error `#310`.
7. **Table Column & Cell Alignment (Vanilla Untitled UI):**
   - Left-align **all** data column headers and cells (text, numeric/currency with `.tabular-data`, and status/badges) so every column's header and row content sit flush on the exact same left vertical edge, matching vanilla Untitled UI.
   - **Actions** (row delete/utility icons): **right-aligned** with matching header and cell width/padding (`w-16 min-w-16 pl-2 pr-6 text-right`) so icons never crowd the right border.
   - Keep `Table.Head` and `Table.Cell` horizontal padding identical (`px-5` for `sm`, `px-6` for `md`) rather than overriding one side independently.
8. **Resizable Tables, Header Tooltips & Overflow Fades:**
   - **Always enable `resizable`** on data `Table` instances (via `DataTable` or directly on `<Table resizable>`).
   - **Always set `defaultWidth` and `minWidth` per column:** When `resizable` is enabled, React Aria ignores CSS `w-[...]` classes and falls back to equal widths unless `defaultWidth` (e.g., `"42fr"`, `"14fr"`) and a sensible `minWidth` (in px) are specified.
   - **Header tooltips:** `Table.Head` attaches `title={label}` on its truncated label span so hovering any narrowed or truncated column header reveals the full label.
   - **Horizontal overflow fades:** `TableRoot` renders subtle left/right gradient edge fades (`from-bg-primary to-transparent`) whenever the table overflows horizontally, signaling off-screen columns even when the scrollbar sits below the fold.
