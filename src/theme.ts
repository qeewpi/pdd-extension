import { Anchor, Tooltip, createTheme } from "@mantine/core";

/**
 * Minimal native Mantine theme — High-Contrast Monochrome Red + Geist Variable.
 * Neutral zinc gray/dark surfaces with crisp canvas/card/border separation.
 * Keep overrides strictly intentional — log any additions in docs/MANTINE_AUDIT.md.
 */
export const mantineTheme = createTheme({
  primaryColor: "red",
  primaryShade: { light: 8, dark: 8 },
  defaultRadius: "md",
  fontFamily:
    '"Geist Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  fontFamilyMonospace:
    '"Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace',
  headings: {
    fontFamily:
      '"Geist Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontWeight: "600",
  },
  fontSizes: {
    xs: "12px",
    sm: "14px",
    md: "16px",
    lg: "18px",
    xl: "24px",
  },
  lineHeights: {
    xs: "1.4",
    sm: "1.45",
    md: "1.5",
    lg: "1.35",
    xl: "1.2",
  },
  colors: {
    gray: [
      "#f7f7f9",
      "#f2f2f4",
      "#e4e4e9",
      "#d8d8df",
      "#a1a1aa",
      "#63636e",
      "#52525b",
      "#3f3f46",
      "#27272a",
      "#09090b",
    ],
    dark: [
      "#fafafa",
      "#d4d4dc",
      "#a8a8b3",
      "#8b8b96",
      "#2e2e36",
      "#27272e",
      "#1e1e23",
      "#131316",
      "#0d0d10",
      "#09090b",
    ],
  },
  components: {
    Anchor: Anchor.extend({
      defaultProps: {
        c: "var(--mantine-color-text)",
        underline: "hover",
      },
    }),
    // WCAG 2.2 SC 1.4.13 defaults: focus-visible + hover trigger, hoverable popup.
    Tooltip: Tooltip.extend({
      defaultProps: {
        events: { hover: true, focus: true, touch: false },
        interactive: true,
      },
    }),
  },
});
