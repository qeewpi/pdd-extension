/**
 * Untitled UI React token reference metadata for the PDD Firefox Extension
 * (mirrors src/styles/theme.css & src/styles/globals.css).
 */

export interface TypeScaleToken {
  token: string;
  utility: string;
  sizePx: number;
  lineHeightPx: number;
  usage: string;
  sample: string;
}

export const TYPOGRAPHY_SCALE: TypeScaleToken[] = [
  {
    token: "--text-xs",
    utility: "text-xs",
    sizePx: 12,
    lineHeightPx: 18,
    usage: "Badges, table column headers, orderSn, trackingNumber, timestamps",
    sample: "261217-617422569871903 · JT5559614652185",
  },
  {
    token: "--text-sm",
    utility: "text-sm",
    sizePx: 14,
    lineHeightPx: 20,
    usage: "Default UI body copy, table cells, sm/md buttons, inputs",
    sample: "115-in-1 Screwdriver Set with Strong Magnet",
  },
  {
    token: "--text-md",
    utility: "text-md",
    sizePx: 16,
    lineHeightPx: 24,
    usage: "Card headings, lg buttons, md inputs, group titles",
    sample: "Consolidated Parcel · J&T Express",
  },
  {
    token: "--text-lg",
    utility: "text-lg",
    sizePx: 18,
    lineHeightPx: 28,
    usage: "Section subheaders, sidebar header title",
    sample: "PDD Orders Extractor",
  },
  {
    token: "--text-xl",
    utility: "text-xl",
    sizePx: 20,
    lineHeightPx: 30,
    usage: "Dashboard page title, EmptyState lg title",
    sample: "PDD Orders Dashboard",
  },
  {
    token: "--text-display-xs",
    utility: "text-display-xs",
    sizePx: 24,
    lineHeightPx: 32,
    usage: "KPI metric totals (paired with tabular-nums)",
    sample: "¥142.85 · 18 Orders",
  },
];

export interface SpacingToken {
  step: string;
  cssExpr: string;
  px: number;
  usage: string;
}

export const SPACING_SCALE: SpacingToken[] = [
  { step: "1", cssExpr: "calc(var(--spacing) * 1)", px: 4, usage: "Base unit; tight badge/icon gap" },
  { step: "1.5", cssExpr: "calc(var(--spacing) * 1.5)", px: 6, usage: "Compact pill & button-group gap" },
  { step: "2", cssExpr: "calc(var(--spacing) * 2)", px: 8, usage: "Sidebar grid gutter, sm button vertical pad" },
  { step: "3", cssExpr: "calc(var(--spacing) * 3)", px: 12, usage: "Sidebar outer padding, compact card padding" },
  { step: "4", cssExpr: "calc(var(--spacing) * 4)", px: 16, usage: "Dashboard grid gutter, standard card padding" },
  { step: "5", cssExpr: "calc(var(--spacing) * 5)", px: 20, usage: "Table card sm horizontal pad, section spacing" },
  { step: "6", cssExpr: "calc(var(--spacing) * 6)", px: 24, usage: "Dashboard outer padding, TableCard header pad" },
  { step: "8", cssExpr: "calc(var(--spacing) * 8)", px: 32, usage: "EmptyState vertical rhythm" },
];

export interface ControlTierSpec {
  component: string;
  sizes: string;
  paddingSpec: string;
  radiusSpec: string;
}

export const CONTROL_TIERS: ControlTierSpec[] = [
  {
    component: "Button (base/buttons)",
    sizes: "sm · md · lg · xl",
    paddingSpec: "sm: px-3 py-2 · md: px-3.5 py-2.5 · lg: px-4 py-2.5",
    radiusSpec: "rounded-lg (8px)",
  },
  {
    component: "Input (base/input)",
    sizes: "sm · md",
    paddingSpec: "sm: px-3 py-2 (text-sm) · md: px-3 py-2 (text-md)",
    radiusSpec: "rounded-lg (8px)",
  },
  {
    component: "Badge / BadgeWithDot (base/badges)",
    sizes: "sm · md · lg",
    paddingSpec: "sm: py-0.5 px-2 · md: py-0.5 px-2.5 · lg: py-1 px-3",
    radiusSpec: "pill-color: rounded-full · color: rounded-md",
  },
  {
    component: "Table (application/table)",
    sizes: "sm · md",
    paddingSpec: "sm: header h-9, cell px-5 py-3 · md: header h-11, cell px-6 py-4",
    radiusSpec: "TableCard: rounded-xl (12px)",
  },
];

export interface SurfaceGridSpec {
  surface: string;
  widthRule: string;
  columns: number;
  outerPaddingPx: number;
  gutterPx: number;
  notes: string;
}

export const SURFACE_GRIDS: SurfaceGridSpec[] = [
  {
    surface: "Toolbar Popup (Optional Launcher)",
    widthRule: "380px fixed",
    columns: 4,
    outerPaddingPx: 12,
    gutterPx: 8,
    notes: "Auto-closes on blur in Firefox; keep strictly for quick status + open Sidebar/Dashboard.",
  },
  {
    surface: "Firefox Sidebar (sidebar_action)",
    widthRule: "340px–460px fluid (400px target)",
    columns: 4,
    outerPaddingPx: 12,
    gutterPx: 8,
    notes: "Primary live extraction workspace docked beside the PDD Orders tab.",
  },
  {
    surface: "Full-Tab Orders Dashboard",
    widthRule: "960px–1200px max-width",
    columns: 12,
    outerPaddingPx: 24,
    gutterPx: 16,
    notes: "Wide data manager with tracking-number consolidation groups, search, and CSV/JSON export.",
  },
];

export interface ColorSwatchSpec {
  name: string;
  token: string;
  bgClass: string;
  role: string;
}

export const COLOR_SWATCHES: ColorSwatchSpec[] = [
  { name: "Primary Surface", token: "--color-bg-primary", bgClass: "bg-primary", role: "Cards, tables, sidebar panels" },
  { name: "Secondary Surface", token: "--color-bg-secondary", bgClass: "bg-secondary", role: "Page canvas, table headers" },
  { name: "Brand Solid (Red)", token: "--color-bg-brand-solid", bgClass: "bg-brand-solid", role: "Primary CTAs, active toggles, PDD accent" },
  { name: "Primary Text", token: "--color-text-primary", bgClass: "bg-fg-primary", role: "Headings, goods titles, totals" },
  { name: "Tertiary Text", token: "--color-text-tertiary", bgClass: "bg-fg-tertiary", role: "Body copy, metadata, descriptions" },
  { name: "Secondary Border", token: "--color-border-secondary", bgClass: "bg-border-secondary", role: "1px card & table dividers" },
  { name: "Success (Delivered)", token: "--color-utility-green-500", bgClass: "bg-utility-green-500", role: "Completed / received orders" },
  { name: "Info (Shipped)", token: "--color-utility-blue-500", bgClass: "bg-utility-blue-500", role: "In-transit orders with tracking #" },
  { name: "Warning (To Ship)", token: "--color-utility-yellow-500", bgClass: "bg-utility-yellow-500", role: "Pending shipment / awaiting tracking" },
  { name: "Consolidated Parcel", token: "--color-utility-purple-500", bgClass: "bg-utility-purple-500", role: "2+ orders sharing one trackingNumber" },
  { name: "Error (Refund/Issue)", token: "--color-utility-red-500", bgClass: "bg-utility-red-500", role: "Refunds, cancelled, extraction errors" },
];
