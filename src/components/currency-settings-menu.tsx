import * as React from "react";
import {
  Anchor,
  Badge,
  Button,
  Divider,
  Group,
  Popover,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import {
  ArrowUpRight,
  ChevronDown,
  CoinsStacked01,
  RefreshCw01,
} from "@untitledui/icons";
import { IconButton } from "@/components/icon-button";
import {
  CURRENCY_META,
  CURRENCY_OPTIONS,
  PDD_MARKUP_PERCENT,
  getRateInfo,
  type CurrencyCode,
  type CurrencySettings,
  type RateInfo,
  type RateMode,
} from "@/lib/currency";

const CURRENCY_SELECT_DATA = CURRENCY_OPTIONS.map((item) => ({
  value: item.id,
  label: item.label,
}));

const RATE_MODE_DATA: { value: RateMode; label: string }[] = [
  { value: "direct", label: "Direct" },
  { value: "pdd", label: `PDD (+${PDD_MARKUP_PERCENT}%)` },
];

function formatRelativeAge(updatedAt?: number): string {
  if (!updatedAt) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - updatedAt) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function getRateBadgeMeta(rateInfo: RateInfo): {
  triggerLabel: string;
  detailLabel: string;
  color: "green" | "yellow" | "gray";
} {
  if (rateInfo.source === "custom") {
    return { triggerLabel: "Custom", detailLabel: "Custom", color: "yellow" };
  }
  if (rateInfo.source === "fallback") {
    return {
      triggerLabel: rateInfo.rateMode === "pdd" ? "PDD" : "Fallback",
      detailLabel:
        rateInfo.rateMode === "pdd"
          ? `Fallback +${PDD_MARKUP_PERCENT}%`
          : "Fallback",
      color: "gray",
    };
  }
  if (rateInfo.rateMode === "pdd") {
    return {
      triggerLabel: "PDD",
      detailLabel: `PDD +${PDD_MARKUP_PERCENT}%`,
      color: "green",
    };
  }
  return { triggerLabel: "Live", detailLabel: "Live", color: "green" };
}

export interface CurrencySourceLinkProps {
  provider?: string;
  sourceUrl?: string;
}

/**
 * Reusable external link to the active live currency conversion source.
 */
export function CurrencySourceLink({
  provider,
  sourceUrl,
}: CurrencySourceLinkProps) {
  if (!provider) return null;
  if (!sourceUrl) return <>{provider}</>;

  return (
    <Anchor
      href={sourceUrl}
      target="_blank"
      rel="noopener noreferrer"
      size="xs"
      fw={500}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 2,
        verticalAlign: "baseline",
      }}
    >
      {provider}
      <ArrowUpRight size={11} />
    </Anchor>
  );
}

export interface CurrencyRateModeControlProps {
  value: RateMode;
  isCustomOverride?: boolean;
  onChange: (mode: RateMode) => void;
  showCaption?: boolean;
}

/**
 * Reusable 2-option Direct vs PDD (+2.2%) exchange-rate mode toggle.
 * Can be mounted in popovers, modals, sidebars, or settings cards.
 */
export function CurrencyRateModeControl({
  value,
  isCustomOverride = false,
  onChange,
  showCaption = true,
}: CurrencyRateModeControlProps) {
  const caption = isCustomOverride
    ? "Manual rate override active. Pick Direct or PDD to resume live updates."
    : value === "pdd"
      ? `Adds PDD's ~${PDD_MARKUP_PERCENT}% in-app checkout conversion markup on top of the live rate.`
      : "Direct live mid-market rate with no PDD app conversion markup.";

  return (
    <Stack gap={5}>
      <SegmentedControl
        size="xs"
        fullWidth
        aria-label="Exchange rate mode"
        value={isCustomOverride ? "" : value}
        onChange={(next) => {
          if (next === "direct" || next === "pdd") {
            onChange(next);
          }
        }}
        data={RATE_MODE_DATA}
      />
      {showCaption && (
        <Text size="xs" c="dimmed" lh={1.4}>
          {caption}
        </Text>
      )}
    </Stack>
  );
}

export interface CurrencySettingsMenuProps {
  currencySettings: CurrencySettings;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onChangeRateMode?: (mode: RateMode) => void;
  onChangeRate: (currency: CurrencyCode, rate: number) => void;
  onResetRate: (currency: CurrencyCode) => void;
  onRefreshRates?: (force?: boolean) => Promise<void> | void;
  isRefreshingRates?: boolean;
  rateError?: string | null;
}

/**
 * Reusable inner currency settings panel (safe inside Popover, Modal, Drawer, or Card).
 */
export function CurrencySettingsPanel({
  currencySettings,
  onChangeCurrency,
  onChangeRateMode,
  onChangeRate,
  onResetRate,
  onRefreshRates,
  isRefreshingRates = false,
  rateError = null,
}: CurrencySettingsMenuProps) {
  const rateInfo = getRateInfo(currencySettings);
  const [rateDraft, setRateDraft] = React.useState(String(rateInfo.rate));

  React.useEffect(() => {
    setRateDraft(String(rateInfo.rate));
  }, [rateInfo.rate, currencySettings.currency]);

  const currency = currencySettings.currency;
  const meta = CURRENCY_META[currency];
  const badgeMeta = getRateBadgeMeta(rateInfo);
  const isPddMode = rateInfo.rateMode === "pdd";

  return (
    <Stack gap="sm">
      <Stack gap={2}>
        <Text size="sm" fw={600}>
          Display Currency
        </Text>
        <Text size="xs" c="dimmed">
          Applies to Orders &amp; Price Comparison. Original CNY (¥) stays stored.
        </Text>
      </Stack>

      <Select
        size="sm"
        aria-label="Display currency"
        value={currency}
        onChange={(val) => {
          if (val) onChangeCurrency(val as CurrencyCode);
        }}
        data={CURRENCY_SELECT_DATA}
        allowDeselect={false}
      />

      {currency !== "CNY" && (
        <>
          <Divider />
          <Stack gap={8}>
            <Group justify="space-between" wrap="nowrap">
              <Group gap={6} wrap="nowrap">
                <Text size="xs" c="dimmed">
                  Exchange rate
                </Text>
                <Badge size="xs" variant="light" color={badgeMeta.color}>
                  {badgeMeta.detailLabel}
                </Badge>
              </Group>

              {onRefreshRates && (
                <IconButton
                  label="Fetch latest live rate"
                  customIcon={<RefreshCw01 size={12} />}
                  iconExceptionReason="Refresh exchange rate action in compact popover header"
                  size="xs"
                  variant="subtle"
                  color="gray"
                  loading={isRefreshingRates}
                  onClick={() => void onRefreshRates(true)}
                />
              )}
            </Group>

            {onChangeRateMode && (
              <CurrencyRateModeControl
                value={rateInfo.rateMode}
                isCustomOverride={rateInfo.source === "custom"}
                onChange={onChangeRateMode}
                showCaption
              />
            )}

            <Group gap="xs" wrap="nowrap">
              <Text
                size="xs"
                fw={500}
                c="dimmed"
                style={{
                  whiteSpace: "nowrap",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                1 CNY =
              </Text>
              <TextInput
                size="sm"
                inputMode="decimal"
                aria-label={`Exchange rate from 1 CNY to ${currency}`}
                value={rateDraft}
                onChange={(e) => {
                  const val = e.currentTarget.value;
                  setRateDraft(val);
                  const parsed = Number.parseFloat(val);
                  if (Number.isFinite(parsed) && parsed > 0) {
                    onChangeRate(currency, parsed);
                  }
                }}
                styles={{
                  input: { fontVariantNumeric: "tabular-nums" },
                }}
                style={{ flex: 1 }}
              />
              <Text size="xs" fw={500} c="dimmed">
                {currency}
              </Text>
            </Group>

            <Group justify="space-between" align="center" gap="xs" wrap="wrap">
              <Text
                size="xs"
                c={rateError ? "red" : "dimmed"}
                style={{
                  minWidth: 0,
                  flex: 1,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {rateError ? (
                  `Live sync failed (${rateError})`
                ) : rateInfo.source === "custom" ? (
                  <>
                    {rateInfo.liveRate
                      ? `Override · ${isPddMode ? "PDD" : "Direct"} is ${rateInfo.liveRate} ${currency}`
                      : `Override · Default is ${meta.defaultRateFromCny} ${currency}`}
                    {rateInfo.provider && (
                      <>
                        {" ("}
                        <CurrencySourceLink
                          provider={rateInfo.provider}
                          sourceUrl={rateInfo.sourceUrl}
                        />
                        {")"}
                      </>
                    )}
                  </>
                ) : rateInfo.source === "live" ? (
                  <>
                    {isPddMode
                      ? `Base ${rateInfo.baseRate} + ${PDD_MARKUP_PERCENT}% · `
                      : ""}
                    Updated {formatRelativeAge(rateInfo.updatedAt)}
                    {rateInfo.provider && (
                      <>
                        {" · "}
                        <CurrencySourceLink
                          provider={rateInfo.provider}
                          sourceUrl={rateInfo.sourceUrl}
                        />
                      </>
                    )}
                  </>
                ) : (
                  `Offline fallback (${rateInfo.baseRate}${isPddMode ? ` + ${PDD_MARKUP_PERCENT}%` : ""} ${currency})`
                )}
              </Text>

              {rateInfo.source === "custom" && (
                <Anchor
                  component="button"
                  type="button"
                  size="xs"
                  fw={500}
                  c="red"
                  style={{ whiteSpace: "nowrap" }}
                  onClick={() => onResetRate(currency)}
                >
                  {rateInfo.liveRate ? "Use live" : "Reset"}
                </Anchor>
              )}
            </Group>
          </Stack>
        </>
      )}
    </Stack>
  );
}

/**
 * Shared currency selector and live/PDD/custom CNY exchange-rate popover.
 */
export function CurrencySettingsMenu(props: CurrencySettingsMenuProps) {
  const { currencySettings } = props;
  const rateInfo = getRateInfo(currencySettings);
  const currency = currencySettings.currency;
  const meta = CURRENCY_META[currency];
  const badgeMeta = getRateBadgeMeta(rateInfo);

  return (
    <Popover
      width={316}
      position="bottom-end"
      shadow="md"
      withArrow
      styles={{ dropdown: { maxWidth: "calc(100vw - 16px)" } }}
    >
      <Popover.Target>
        <Button
          size="sm"
          variant="default"
          leftSection={<CoinsStacked01 size={16} />}
          rightSection={
            <Group gap={6} wrap="nowrap">
              {currency !== "CNY" && (
                <Badge
                  size="xs"
                  variant="dot"
                  color={badgeMeta.color}
                  style={{ pointerEvents: "none" }}
                >
                  {badgeMeta.triggerLabel}
                </Badge>
              )}
              <ChevronDown size={14} />
            </Group>
          }
          aria-label="Currency and exchange rate settings"
        >
          {currency} ({meta.symbol})
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <CurrencySettingsPanel {...props} />
      </Popover.Dropdown>
    </Popover>
  );
}
