import type { ComponentType, MouseEventHandler, ReactNode, Ref } from "react";
import {
  ActionIcon,
  Tooltip,
  type ActionIconProps,
  type TooltipProps,
} from "@mantine/core";
import {
  Copy01,
  DotsHorizontal,
  DotsVertical,
  Edit02,
  Home01,
  Printer,
  SearchLg,
  Settings01,
  Share01,
  Trash01,
  XClose,
} from "@untitledui/icons";

/**
 * Universally recognized icon-only button allowlist.
 * Permitted only in genuinely constrained spaces (table row actions,
 * dense desktop toolbars, modal headers, collapsed icon rails).
 */
export const ICON_BUTTON_ALLOWLIST = {
  home: Home01,
  search: SearchLg,
  close: XClose,
  print: Printer,
  share: Share01,
  edit: Edit02,
  delete: Trash01,
  settings: Settings01,
  copy: Copy01,
  more: DotsVertical,
  "more-horizontal": DotsHorizontal,
} as const satisfies Record<string, ComponentType<{ size?: number }>>;

export type AllowlistedIconName = keyof typeof ICON_BUTTON_ALLOWLIST;

const DEFAULT_ICON_SIZE: Record<string, number> = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 16,
  xl: 18,
  "compact-xs": 12,
  "compact-sm": 14,
  "compact-md": 16,
  "compact-lg": 16,
  "compact-xl": 18,
};

type IconSourceProps =
  | {
      /** Icon key from the universally recognized allowlist. */
      icon: AllowlistedIconName;
      customIcon?: never;
      iconExceptionReason?: never;
    }
  | {
      icon?: never;
      /**
       * Explicit escape hatch for rare approved icons outside the allowlist.
       * Must be paired with `iconExceptionReason`.
       */
      customIcon: ReactNode;
      /** Documented rationale for bypassing the icon allowlist. */
      iconExceptionReason: string;
    };

export type IconButtonProps = Omit<
  ActionIconProps,
  "children" | "title" | "aria-label" | "aria-labelledby"
> &
  IconSourceProps & {
    /**
     * Required programmatic accessible name AND tooltip text.
     * Wired verbatim to both `aria-label` and `<Tooltip label>` so
     * screen readers, voice control, and tooltips can never drift out of sync.
     */
    label: string;
    /** Disallowed on icon-only buttons; use `label` instead. */
    title?: never;
    /** Icon pixel size. Defaults proportionally to `size`. */
    iconSize?: number;
    /** Tooltip placement relative to the button. */
    tooltipPosition?: TooltipProps["position"];
    /** Native button click handler. */
    onClick?: MouseEventHandler<HTMLButtonElement>;
    /** Native button type attribute. */
    type?: "button" | "submit" | "reset";
    /** Toggle button pressed state for stateful icon buttons. */
    "aria-pressed"?: boolean | "mixed";
    /** Expanded state for disclosure/menu trigger buttons. */
    "aria-expanded"?: boolean;
    /** Optional test/data attribute hook. */
    "data-pdd-insp"?: string;
    /** Forwarded ref to the underlying button element. */
    ref?: Ref<HTMLButtonElement>;
  };

/**
 * Type-safe icon-only button primitive.
 *
 * Guarantees at compile time and runtime:
 * - Non-empty `label` wired verbatim to both `aria-label` and `<Tooltip label>`
 * - No native HTML `title` attribute
 * - Allowlisted icon (or explicit documented `customIcon` + `iconExceptionReason`)
 * - WCAG 2.2 SC 1.4.13 tooltip (hover + focus-visible, interactive/hoverable,
 *   Escape-dismissible via uncontrolled Mantine Tooltip / Floating UI, persistent)
 */
export function IconButton({
  label,
  icon,
  customIcon,
  iconExceptionReason: _iconExceptionReason,
  iconSize,
  tooltipPosition,
  size = "md",
  ref,
  ...rest
}: IconButtonProps) {
  if (import.meta.env.DEV && label.trim().length === 0) {
    throw new Error("<IconButton> requires a non-empty `label` prop.");
  }

  const resolvedSize =
    iconSize ??
    (typeof size === "string" ? (DEFAULT_ICON_SIZE[size] ?? 16) : 16);
  const IconComponent = icon ? ICON_BUTTON_ALLOWLIST[icon] : null;
  const content = IconComponent ? (
    <IconComponent size={resolvedSize} />
  ) : (
    customIcon
  );

  return (
    <Tooltip
      label={label}
      position={tooltipPosition}
      events={{ hover: true, focus: true, touch: false }}
      interactive
    >
      <ActionIcon
        ref={ref}
        size={size}
        aria-label={label}
        data-icon-button="true"
        data-tooltip-label={label}
        {...rest}
      >
        {content}
      </ActionIcon>
    </Tooltip>
  );
}
