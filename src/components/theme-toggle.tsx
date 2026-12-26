import { Switch } from "@mantine/core";
import { Moon01, Sun } from "@untitledui/icons";

export interface ThemeToggleProps {
  isDark: boolean;
  onChange: (isDark: boolean) => void;
  className?: string;
}

/** Native Mantine Switch with Sun/Moon labels. */
export function ThemeToggle({ isDark, onChange, className }: ThemeToggleProps) {
  return (
    <Switch
      size="lg"
      color="dark.4"
      checked={isDark}
      onChange={(event) => onChange(event.currentTarget.checked)}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onLabel={<Moon01 size={16} />}
      offLabel={<Sun size={16} />}
      className={className}
    />
  );
}
