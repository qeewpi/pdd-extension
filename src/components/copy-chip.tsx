import { Button, CopyButton } from "@mantine/core";
import { Check, Copy01 } from "@untitledui/icons";

export interface CopyChipProps {
  value: string;
  displayValue?: string;
  label?: string;
  className?: string;
}

function formatReadableCode(raw: string): string {
  const trimmed = raw.trim();
  // Group long unbroken alphanumeric tracking codes (10+ chars, no hyphens) into 4-char blocks
  if (/^[A-Za-z0-9]{10,}$/.test(trimmed)) {
    return trimmed.replace(/(.{4})(?=.)/g, "$1 ");
  }
  return trimmed;
}

/**
 * Inline copy chip built on native Mantine CopyButton + compact Button.
 */
export function CopyChip({
  value,
  displayValue,
  label,
  className,
}: CopyChipProps) {
  return (
    <CopyButton value={value} timeout={1400}>
      {({ copied, copy }) => (
        <Button
          size="compact-xs"
          variant={copied ? "light" : "default"}
          color={copied ? "green" : "gray"}
          leftSection={copied ? <Check size={12} /> : <Copy01 size={12} />}
          onClick={copy}
          aria-label={copied ? "Copied" : `Copy ${label ?? value}`}
          style={{ fontVariantNumeric: "tabular-nums" }}
          className={className}
        >
          {copied ? "Copied" : (displayValue ?? formatReadableCode(value))}
        </Button>
      )}
    </CopyButton>
  );
}
