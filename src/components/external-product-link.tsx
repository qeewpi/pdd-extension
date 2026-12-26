import type { AnchorProps } from "@mantine/core";
import { Anchor, VisuallyHidden } from "@mantine/core";
import { ArrowUpRight } from "@untitledui/icons";

export interface ExternalProductLinkProps
  extends Omit<AnchorProps, "href" | "target" | "rel"> {
  href: string;
  children: React.ReactNode;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
}

/**
 * Reusable external product link built on native Mantine Anchor + VisuallyHidden.
 * Visually shows a subtle ↗ cue while announcing "(opens in new tab)" to screen readers.
 */
export function ExternalProductLink({
  href,
  children,
  onClick,
  ...props
}: ExternalProductLinkProps) {
  return (
    <Anchor
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      size="sm"
      fw={500}
      onClick={onClick}
      {...props}
    >
      {children}
      <ArrowUpRight
        size={13}
        aria-hidden="true"
        style={{
          display: "inline",
          marginLeft: 4,
          verticalAlign: "-2px",
          opacity: 0.55,
        }}
      />
      <VisuallyHidden> (opens in new tab)</VisuallyHidden>
    </Anchor>
  );
}
