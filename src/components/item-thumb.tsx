import { Avatar } from "@mantine/core";
import { Package } from "@untitledui/icons";

export interface ItemThumbProps {
  src?: string;
  alt: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const AVATAR_SIZE = {
  sm: 28,
  md: 40,
  lg: 64,
} as const;

const ICON_SIZE = {
  sm: 14,
  md: 20,
  lg: 24,
} as const;

/**
 * Product thumbnail built on native Mantine Avatar with Package fallback icon.
 */
export function ItemThumb({
  src,
  alt,
  size = "md",
  className,
}: ItemThumbProps) {
  return (
    <Avatar
      src={src}
      alt={alt}
      size={AVATAR_SIZE[size]}
      radius={size === "sm" ? "sm" : "md"}
      imageProps={{
        loading: "lazy",
        referrerPolicy: "no-referrer",
      }}
      className={className}
    >
      <Package size={ICON_SIZE[size]} />
    </Avatar>
  );
}
