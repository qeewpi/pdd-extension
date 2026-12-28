# Mantine Migration Customization Audit

This document tracks every place during the Untitled UI → Mantine migration where we had to customize beyond **native Mantine defaults** (`@mantine/core`, `@mantine/hooks`, `@mantine/notifications`).

**Guiding rule:** Prefer native Mantine components, variants, sizes, and theme defaults wherever possible. Only add custom styling or wrappers when required by browser extension constraints, missing native primitives, or existing domain behavior — and log every exception here.

---

## Phase 1: Foundation (`MantineProvider` & `src/theme.ts`)

| Location | Customization | Why | Follow-up |
| --- | --- | --- | --- |
| `src/theme.ts` | `createTheme({ primaryColor: "red", primaryShade: { light: 7, dark: 7 }, defaultRadius: "md", fontFamily, fontFamilyMonospace, headings, fontSizes, lineHeights, colors: { gray, dark }, components: { Anchor } })` | High-Contrast Monochrome Red + Geist Variable / Geist Mono Variable (`xs: 12px` floor, `sm: 14px` body, `xl: 24px` KPIs). Layered dark scale (`#09090b` canvas, `#131316` cards, `#1e1e23` headers, `#2e2e36` borders, `#a8a8b3` muted text). Global `Anchor` default set to `c="var(--mantine-color-text)"` + `underline="hover"` so stacked item links stay neutral and don't look like errors. | Revisit if semantic status colors should also be monochrome. |
| `src/entries/sidebar.tsx`, `src/entries/dashboard.tsx`, `src/main.tsx` | Import `@mantine/core/styles.css` and `@mantine/notifications/styles.css` only | Resolved in Phase 6 — `@/styles/tokens.css` removed from all entrypoints. | Complete |
| `src/entries/dashboard.tsx`, `src/entries/sidebar.tsx` | Temporarily kept `.dark-mode` class toggle during transition | Resolved in Phase 6 — now uses Mantine native `forceColorScheme` / `defaultColorScheme="auto"` only. | Complete |
| `src/entries/dashboard.tsx` | Render `<Notifications position="bottom-right" />` | Native `@mantine/notifications` root mount point for toast messages. | Wire `extractStatus` to `notifications.show()` in Phase 4. |

---

## Phase 2: Shared Domain Components

| Component | Native Mantine Used | Customizations / Notes |
| --- | --- | --- |
| `src/components/order-status-badge.tsx` | `Badge` (`variant="light"`), `Tooltip` | Mapped status keys to native Mantine color names (`yellow`, `blue`, `green`, `red`). Removed custom `h-6` override. |
| `src/components/theme-toggle.tsx` | `Switch` (`size="lg"`, `onLabel`/`offLabel`) | Uses `color="dark.4"` so the track stays neutral in light mode. |
| `src/components/item-thumb.tsx` | `Avatar` with `Package` fallback child | Explicit pixel sizes (`28`, `40`, `64`) and `imageProps={{ loading: "lazy", referrerPolicy: "no-referrer" }}` to preserve PDD image loading behavior. Removed custom image-error state. |
| `src/components/copy-chip.tsx` | `CopyButton`, `Button` (`size="compact-xs"`) | Inline `fontVariantNumeric: "tabular-nums"` for tracking numbers. Keeps `formatReadableCode()` helper. |
| `src/components/column-visibility-menu.tsx` | `Menu` (`closeOnItemClick={false}`), `Checkbox`, `Button` | Uses `pointerEvents: "none"` on `Checkbox` inside `Menu.Item` so clicking the row toggles once cleanly. |
| `src/components/tracking-preview.tsx` | `Timeline`, `Badge`, `Alert`, `Button`, `Collapse`, `UnstyledButton`, `Group`, `Stack`, `Text` | Uses `borderTop`/`borderBottom` with `var(--mantine-color-default-border)` for section dividers, and `fontVariantNumeric: "tabular-nums"` on timestamps. Dropped fixed `w-[112px]`/`w-[96px]` trailing column overrides in favor of native `Group` layout. |
| `src/components/data-table.tsx` | *Migrated in Phase 4* | Rebuilt on native Mantine `Paper`, `Table.ScrollContainer`, `Table`, `UnstyledButton` sort headers, `Badge`, `Group`, `Stack`. Drag-to-resize columns re-added via lightweight `useResizableColumns` + `ColumnResizeHandle` (`<colgroup>`, `tableLayout: "fixed"`, persisted in `localStorage`, no React Aria dependency). |
| `src/components/external-product-link.tsx` | `Anchor`, `VisuallyHidden` | Shared external product link with subtle `ArrowUpRight` (`aria-hidden="true"`, `opacity: 0.55`) and `<VisuallyHidden> (opens in new tab)</VisuallyHidden>` so all 4 product links share one WCAG-friendly implementation. |

## Phase 3: Sidebar Popup Surface

| Location | Native Mantine Used | Customizations / Notes |
| --- | --- | --- |
| `src/components/surfaces/sidebar-preview.tsx` | `Paper`, `Group`, `Stack`, `SimpleGrid`, `SegmentedControl`, `Button`, `Switch`, `Badge`, `Progress`, `TextInput`, `Select`, `Divider`, `Collapse`, `ScrollArea.Autosize`, `ThemeIcon`, `Tooltip`, `UnstyledButton`, `Title`, `Text` | Zero Untitled UI imports remain. Minor inline styles for extension popup width (`maw={400}`), hairline dividers (`var(--mantine-color-default-border)`), `fontVariantNumeric: "tabular-nums"`, and a 6px status dot inside `Badge`. Replaced custom empty-state component with native `Stack` + `ThemeIcon` + `Title` + `Text`. |
| `src/entries/sidebar.tsx` | `MantineProvider` (`defaultColorScheme="auto"`) | Inline `width: 400, maxHeight: 580, padding: 8` on `<main>` to preserve Firefox popup dimensions. |

## Phase 4: Dashboard Shell & Orders View

| Location | Native Mantine Used | Customizations / Notes |
| --- | --- | --- |
| `src/entries/dashboard.tsx` | `MantineProvider`, `Notifications` (`notifications.show`), `Box`, `Container`, `Group`, `ThemeIcon`, `Tabs`, `Loader`, `Badge`, `Button`, `ActionIcon`, `Divider`, `Tooltip`, `Text` | Zero Untitled UI imports remain. Sticky header uses inline `position: "sticky", top: 0, zIndex: 30, borderBottom`. Notification includes inline `Open PDD` action button when user needs to reload/open the PDD tab. |
| `src/components/surfaces/dashboard-view.tsx` | `Paper`, `Group`, `Stack`, `SimpleGrid`, `ThemeIcon`, `Title`, `Text`, `Popover`, `Menu`, `Select`, `TextInput`, `ActionIcon`, `Button`, `SegmentedControl`, `Badge`, `Anchor`, `Tooltip`, `UnstyledButton`, `Collapse`, `Divider` | Zero Untitled UI or React Aria imports remain. Uses inline `fontVariantNumeric: "tabular-nums"`, hairline borders (`var(--mantine-color-default-border)`), and hover/expanded backgrounds (`var(--mantine-color-default-hover)`). Note: Dropped drag-to-resize columns from `DataTable` in favor of native Mantine `Table.ScrollContainer`. |

## Phase 5: Price Comparison View

| Location | Native Mantine Used | Customizations / Notes |
| --- | --- | --- |
| `src/components/price-compare/price-compare-view.tsx` | `Paper`, `Stack`, `Group`, `SimpleGrid`, `Modal`, `NavLink`, `NumberInput`, `Checkbox`, `SegmentedControl`, `Select`, `TextInput`, `Button`, `ActionIcon`, `Badge`, `Alert`, `Anchor`, `Tooltip`, `Kbd`, `ScrollArea`, `Table.ScrollContainer`, `Table`, `ThemeIcon`, `Title`, `Text`, `Divider`, `notifications.show` | Zero Untitled UI or React Aria imports remain. Replaced 5 hand-rolled modals (`fixed inset-0`) with native `Modal`, custom number/checkbox inputs with `NumberInput`/`Checkbox`, and `ToastNotification` with `@mantine/notifications`. Keeps lightweight SVG `PriceHistoryChart` using Mantine CSS vars (`--mantine-color-green-6`, `--mantine-color-indigo-6`). Dropped column drag-resizing in favor of `Table.ScrollContainer`. |

## Phase 6: Cleanup & Removal of Untitled UI

| Action | Status | Notes |
| --- | --- | --- |
| Remove `src/components/base/`, `application/`, `design-system/`, `foundations/`, `shared-assets/` | Done | Deleted all unused Untitled UI & React Aria source components. |
| Remove `@/styles/tokens.css` & `.dark-mode` sync | Done | Entrypoints now import only `@mantine/core/styles.css` and `@mantine/notifications/styles.css`. |
| Update `src/App.tsx` | Done | Replaced Untitled UI showcase tabs with a minimal native Mantine preview shell (`SidebarPreview` + `DashboardView` + Light/Dark toggle). |
| Uninstall unused React Aria / Untitled UI packages | Done | Kept `@untitledui/icons` since migrated components still use those icon components. |
