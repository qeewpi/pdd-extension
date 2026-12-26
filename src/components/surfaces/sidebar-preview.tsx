import * as React from "react";
import {
  Badge,
  Box,
  Button,
  Collapse,
  Divider,
  Group,
  Paper,
  Progress,
  ScrollArea,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  ThemeIcon,
  Title,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  CoinsStacked01,
  Download01,
  LayersThree01,
  Package,
  RefreshCw01,
  SearchLg,
  Tag01,
  Truck01,
} from "@untitledui/icons";
import { CopyChip } from "@/components/copy-chip";
import { ItemThumb } from "@/components/item-thumb";
import { OrderStatusBadge } from "@/components/order-status-badge";
import {
  CurrencyRateModeControl,
  CurrencySourceLink,
  getRateBadgeMeta,
} from "@/components/currency-settings-menu";
import { TrackingTimelineDrawer } from "@/components/tracking-preview";
import {
  CURRENCY_OPTIONS,
  formatConvertedCny,
  getRateInfo,
  type CurrencyCode,
  type CurrencySettings,
  type RateMode,
} from "@/lib/currency";
import { usePriceCompare } from "@/lib/price-compare-storage";
import { formatTraceTime } from "@/lib/tracking";
import { groupOrdersByTracking, type PddOrder } from "@/types/pdd-order";

export interface SidebarPreviewProps {
  orders: PddOrder[];
  currencySettings: CurrencySettings;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onChangeRateMode?: (mode: RateMode) => void;
  onOpenDashboard: () => void;
  onOpenPddOrders?: () => void;
  onExtract?: (autoScroll: boolean) => Promise<void> | void;
  isExtracting?: boolean;
  extractStatus?: string | null;
  isSampleData?: boolean;
  maxBodyHeight?: number | string;
}

const CURRENCY_SELECT_DATA = CURRENCY_OPTIONS.map((item) => ({
  value: item.id,
  label: item.label,
}));

export function SidebarPreview({
  orders,
  currencySettings,
  onChangeCurrency,
  onChangeRateMode,
  onOpenDashboard,
  onOpenPddOrders,
  onExtract,
  isExtracting,
  extractStatus,
  isSampleData,
  maxBodyHeight = 540,
}: SidebarPreviewProps) {
  const [scanning, setScanning] = React.useState(false);
  const [autoScroll, setAutoScroll] = React.useState(true);
  const [progress, setProgress] = React.useState(100);
  const [activeMode, setActiveMode] = React.useState<"orders" | "compare">(
    "orders"
  );
  const [scrapeGroupName, setScrapeGroupName] = React.useState("");
  const {
    scrapeActiveGoodsTab,
    scrapeActiveSearchTab,
    status: compareStatus,
  } = usePriceCompare();
  const isBusy = isExtracting ?? scanning;
  const [expandedGroups, setExpandedGroups] = React.useState<
    Record<string, boolean>
  >(() => {
    const first = groupOrdersByTracking(orders)[0];
    return first ? { [first.groupKey]: true } : {};
  });
  const [expandedTrackings, setExpandedTrackings] = React.useState<
    Record<string, boolean>
  >({});

  const groups = React.useMemo(() => groupOrdersByTracking(orders), [orders]);
  const consolidatedCount = groups.filter((g) => g.isConsolidated).length;
  const totalSpend = orders.reduce((sum, o) => sum + o.orderAmount, 0);

  const toggleGroup = (groupKey: string) => {
    setExpandedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const toggleTracking = (groupKey: string) => {
    setExpandedTrackings((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
  };

  const handleExtract = () => {
    if (onExtract) {
      void onExtract(autoScroll);
      return;
    }
    setScanning(true);
    setProgress(24);
    window.setTimeout(() => setProgress(72), 350);
    window.setTimeout(() => {
      setProgress(100);
      setScanning(false);
    }, 750);
  };

  const statusLabel = isBusy
    ? "Syncing..."
    : extractStatus
      ? extractStatus
          .replace(/^Tracking synced for\s+/i, "Synced ")
          .replace(/\s+parcels\.?$/i, "")
      : isSampleData
        ? "Sample data"
        : `${groups.length} parcels`;

  return (
    <Paper
      w="100%"
      maw={400}
      radius="md"
      withBorder
      shadow="sm"
      style={{ overflow: "hidden" }}
    >
      {/* Header */}
      <Group
        justify="space-between"
        wrap="nowrap"
        px="sm"
        py="xs"
        style={{ borderBottom: "1px solid var(--mantine-color-default-border)" }}
      >
        <Group gap="xs" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
          <ThemeIcon size="md" radius="md" fw={700}>
            P
          </ThemeIcon>
          <Text size="sm" fw={600} truncate="end">
            PDD Orders
          </Text>
          <Tooltip label="Connected to orders.pinduoduo.com">
            <Badge
              variant="dot"
              color="green"
              size="xs"
              aria-label="Connected to orders.pinduoduo.com"
              style={{ flexShrink: 0 }}
            >
              Live
            </Badge>
          </Tooltip>
        </Group>

        <Button
          size="compact-sm"
          variant="subtle"
          color="gray"
          rightSection={<ArrowUpRight size={14} />}
          onClick={onOpenDashboard}
          style={{ flexShrink: 0, marginRight: -8 }}
        >
          Full View
        </Button>
      </Group>

      {/* Scrollable Body */}
      <ScrollArea.Autosize
        mah={maxBodyHeight}
        type="auto"
        scrollbars="y"
        styles={{
          content: {
            width: "100%",
            minWidth: 0,
            maxWidth: "100%",
            display: "block",
          },
        }}
      >
        <Stack gap="sm" p="sm">
          {/* Mode Tabs */}
          <SegmentedControl
            fullWidth
            size="xs"
            value={activeMode}
            onChange={(val) => setActiveMode(val as "orders" | "compare")}
            aria-label="Popup mode"
            data={[
              { label: "Orders", value: "orders" },
              { label: "Price Compare", value: "compare" },
            ]}
          />

          {/* Orders Mode Controls */}
          {activeMode === "orders" && (
            <Paper withBorder radius="md" p="sm">
              <Stack gap="sm">
                <SimpleGrid cols={2} spacing="xs">
                  <Button
                    size="sm"
                    fullWidth
                    leftSection={<RefreshCw01 size={16} />}
                    loading={isBusy}
                    onClick={handleExtract}
                  >
                    {isBusy ? "Scanning..." : "Extract Page"}
                  </Button>
                  <Button
                    size="sm"
                    variant="default"
                    fullWidth
                    leftSection={<Download01 size={16} />}
                    onClick={onOpenDashboard}
                  >
                    CSV
                  </Button>
                </SimpleGrid>

                <Divider />

                <Group justify="space-between" wrap="wrap" gap="xs">
                  <Switch
                    size="sm"
                    checked={autoScroll}
                    onChange={(e) => setAutoScroll(e.currentTarget.checked)}
                    label="Auto-scroll"
                  />
                  <Tooltip
                    label={extractStatus ?? statusLabel}
                    disabled={!extractStatus}
                  >
                    <Badge
                      variant="light"
                      color="green"
                      size="sm"
                      maw={180}
                      style={{ minWidth: 0, maxWidth: "100%" }}
                      leftSection={
                        <Box
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: "50%",
                            backgroundColor: "var(--mantine-color-green-6)",
                          }}
                        />
                      }
                    >
                      {statusLabel}
                    </Badge>
                  </Tooltip>
                </Group>

                {isBusy &&
                  (() => {
                    const match = extractStatus?.match(/(\d+)\s+of\s+(\d+)/i);
                    const parsedPct =
                      match && Number(match[2]) > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (Number(match[1]) / Number(match[2])) * 100
                            )
                          )
                        : null;
                    return (
                      <Stack gap={6}>
                        <Text size="xs" c="dimmed">
                          {extractStatus ?? "Reading ordersStore..."}
                        </Text>
                        <Progress
                          size="sm"
                          value={
                            parsedPct !== null
                              ? parsedPct
                              : onExtract
                                ? 100
                                : progress
                          }
                          animated={parsedPct === null && Boolean(onExtract)}
                        />
                      </Stack>
                    );
                  })()}
              </Stack>
            </Paper>
          )}

          {/* Price Compare Mode Controls */}
          {activeMode === "compare" && (
            <Paper withBorder radius="md" p="sm">
              <Stack gap="sm">
                <TextInput
                  size="sm"
                  label="Product name"
                  description="Auto-detected from search if left blank."
                  value={scrapeGroupName}
                  onChange={(e) => setScrapeGroupName(e.currentTarget.value)}
                  placeholder="e.g. Hada Labo Lotion"
                />
                <SimpleGrid cols={2} spacing="xs">
                  <Button
                    size="sm"
                    fullWidth
                    leftSection={<Tag01 size={16} />}
                    onClick={() => void scrapeActiveGoodsTab(scrapeGroupName)}
                  >
                    Product Page
                  </Button>
                  <Button
                    size="sm"
                    variant="default"
                    fullWidth
                    leftSection={<SearchLg size={16} />}
                    onClick={() => void scrapeActiveSearchTab(scrapeGroupName)}
                  >
                    Search Results
                  </Button>
                </SimpleGrid>
                <Text size="xs" c="dimmed">
                  {compareStatus ??
                    "Choose Product Page to scrape all variants from a listing, or Search Results to compare multiple listings."}
                </Text>
              </Stack>
            </Paper>
          )}

          {/* Summary Card */}
          <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
            <SimpleGrid cols={2} spacing={0}>
              <Box px="sm" py="xs" style={{ minWidth: 0 }}>
                <Text size="xs" c="dimmed">
                  Parcels
                </Text>
                <Group gap={6} mt={2} wrap="wrap">
                  <Text
                    size="sm"
                    fw={600}
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {groups.length}
                  </Text>
                  {consolidatedCount > 0 && (
                    <Text size="xs" fw={500} c="grape">
                      ({consolidatedCount} grouped)
                    </Text>
                  )}
                </Group>
              </Box>
              <Box
                px="sm"
                py="xs"
                style={{
                  minWidth: 0,
                  borderLeft: "1px solid var(--mantine-color-default-border)",
                }}
              >
                <Text size="xs" c="dimmed">
                  Total Spend
                </Text>
                <Text
                  size="sm"
                  fw={600}
                  mt={2}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {formatConvertedCny(totalSpend, currencySettings)}
                </Text>
              </Box>
            </SimpleGrid>

            <Divider />

            <Stack gap="xs" px="sm" py="xs">
              <Group justify="space-between" wrap="wrap" gap="xs">
                <Stack gap={0} style={{ minWidth: 0, flex: 1 }}>
                  <Text size="xs" c="dimmed">
                    Display currency
                  </Text>
                  {currencySettings.currency !== "CNY" && (() => {
                    const info = getRateInfo(currencySettings);
                    const badge = getRateBadgeMeta(info);
                    return (
                      <Text
                        size="xs"
                        c="dimmed"
                        style={{ fontVariantNumeric: "tabular-nums" }}
                      >
                        1 CNY = {info.rate} {currencySettings.currency} · {badge.detailLabel}
                        {info.provider && (
                          <>
                            {" · "}
                            <CurrencySourceLink
                              provider={info.provider}
                              sourceUrl={info.sourceUrl}
                            />
                          </>
                        )}
                      </Text>
                    );
                  })()}
                </Stack>
                <Select
                  size="xs"
                  w={128}
                  aria-label="Display currency"
                  leftSection={<CoinsStacked01 size={14} />}
                  value={currencySettings.currency}
                  onChange={(val) => {
                    if (val) onChangeCurrency(val as CurrencyCode);
                  }}
                  data={CURRENCY_SELECT_DATA}
                  allowDeselect={false}
                />
              </Group>

              {currencySettings.currency !== "CNY" && onChangeRateMode && (() => {
                const info = getRateInfo(currencySettings);
                return (
                  <CurrencyRateModeControl
                    value={info.rateMode}
                    isCustomOverride={info.source === "custom"}
                    onChange={onChangeRateMode}
                    showCaption={false}
                  />
                );
              })()}
            </Stack>
          </Paper>

          {/* Tracking Groups */}
          {groups.length === 0 ? (
            <Paper withBorder radius="md" px="sm" py="xl">
              <Stack align="center" gap="xs">
                <ThemeIcon size="xl" radius="xl" variant="light">
                  <Package size={22} />
                </ThemeIcon>
                <Title order={5} ta="center">
                  No Orders Captured Yet
                </Title>
                <Text size="xs" c="dimmed" ta="center" maw={260}>
                  Open your PDD orders page, then click Extract Page above.
                </Text>
                {onOpenPddOrders && (
                  <Button
                    mt="xs"
                    size="xs"
                    variant="default"
                    leftSection={<ArrowUpRight size={14} />}
                    onClick={onOpenPddOrders}
                  >
                    Open PDD Orders
                  </Button>
                )}
              </Stack>
            </Paper>
          ) : (
            <Stack gap="xs">
              {groups.map((group) => {
                const open = Boolean(expandedGroups[group.groupKey]);
                const trackingOpen = Boolean(expandedTrackings[group.groupKey]);
                const leadGoods = group.orders[0]?.goods[0];
                const leadItem = leadGoods?.goodsName ?? "";
                const extraCount = group.orders.length - 1;
                const latestTrace = group.trackingSnapshot?.traces[0];

                return (
                  <Paper
                    key={group.groupKey}
                    withBorder
                    radius="md"
                    style={{ overflow: "hidden" }}
                  >
                    <Stack gap="xs" p="sm">
                      {/* Row 1: Carrier + Consolidated Badge + Total */}
                      <Group justify="space-between" wrap="nowrap" gap="xs">
                        <Group gap={6} wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
                          <Truck01 size={14} style={{ flexShrink: 0 }} />
                          <Text size="sm" fw={600} truncate="end">
                            {group.carrierName}
                          </Text>
                          {group.isConsolidated && (
                            <Badge
                              variant="light"
                              color="grape"
                              size="sm"
                              leftSection={<LayersThree01 size={12} />}
                              style={{
                                flexShrink: 0,
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {group.orders.length} in box
                            </Badge>
                          )}
                        </Group>
                        <Text
                          size="sm"
                          fw={600}
                          style={{
                            flexShrink: 0,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {formatConvertedCny(
                            group.totalAmount,
                            currencySettings
                          )}
                        </Text>
                      </Group>

                      {/* Row 2: Focused Item Preview */}
                      <Group gap="xs" wrap="nowrap" align="center">
                        <ItemThumb
                          src={leadGoods?.thumbUrl}
                          alt={leadItem || "Order item"}
                          size="sm"
                        />
                        <Text
                          size="xs"
                          c="dimmed"
                          lineClamp={2}
                          style={{ minWidth: 0, flex: 1 }}
                        >
                          {extraCount > 0
                            ? `${leadItem} (+${extraCount} more)`
                            : leadItem}
                        </Text>
                      </Group>

                      {/* Row 3: Latest Tracking Checkpoint Preview */}
                      {latestTrace && (
                        <Paper bg="var(--mantine-color-default-hover)" radius="sm" p="xs">
                          <UnstyledButton
                            w="100%"
                            style={{ minWidth: 0, display: "block" }}
                            aria-expanded={trackingOpen}
                            onClick={() => toggleTracking(group.groupKey)}
                          >
                            <Group justify="space-between" wrap="nowrap" gap="xs">
                              <Group
                                gap={6}
                                wrap="nowrap"
                                style={{ minWidth: 0, flex: 1 }}
                              >
                                <Box
                                  style={{
                                    width: 6,
                                    height: 6,
                                    borderRadius: "50%",
                                    flexShrink: 0,
                                    backgroundColor:
                                      "var(--mantine-color-green-6)",
                                  }}
                                />
                                <Text
                                  size="xs"
                                  fw={500}
                                  c="green"
                                  truncate="end"
                                  style={{ minWidth: 0, flex: 1 }}
                                >
                                  {latestTrace.primaryText}
                                </Text>
                              </Group>
                              <Text
                                size="xs"
                                c="dimmed"
                                style={{
                                  flexShrink: 0,
                                  fontVariantNumeric: "tabular-nums",
                                }}
                              >
                                {formatTraceTime(latestTrace.time, "short")}
                              </Text>
                            </Group>
                          </UnstyledButton>
                        </Paper>
                      )}

                      {/* Row 4: Tracking CopyChip + Status / Expand Controls */}
                      <Group justify="space-between" wrap="wrap" gap="xs">
                        {group.trackingNumber ? (
                          <CopyChip
                            value={group.trackingNumber}
                            label="tracking number"
                          />
                        ) : (
                          <Badge variant="light" size="sm" color="yellow">
                            Pending tracking
                          </Badge>
                        )}

                        <Group gap={6} wrap="nowrap">
                          {group.trackingSnapshot?.updateTimeout && (
                            <Badge variant="light" size="sm" color="yellow">
                              Delayed
                            </Badge>
                          )}

                          {group.isConsolidated ? (
                            <Button
                              variant="subtle"
                              size="compact-xs"
                              color="gray"
                              aria-expanded={open}
                              rightSection={
                                open ? (
                                  <ChevronUp size={14} />
                                ) : (
                                  <ChevronDown size={14} />
                                )
                              }
                              onClick={() => toggleGroup(group.groupKey)}
                            >
                              {open ? "Hide" : "Items"}
                            </Button>
                          ) : (
                            <OrderStatusBadge
                              status={group.orders[0].statusKey}
                            />
                          )}
                        </Group>
                      </Group>

                      {/* Consolidated Items Drawer */}
                      <Collapse expanded={open}>
                        <Divider my="xs" />
                        <Stack gap={6}>
                          {group.orders.map((order) => {
                            const goods = order.goods[0];
                            const qty = goods?.goodsNumber ?? 1;
                            return (
                              <Group
                                key={order.orderSn}
                                justify="space-between"
                                wrap="nowrap"
                                gap="xs"
                              >
                                <Group
                                  gap="xs"
                                  wrap="nowrap"
                                  style={{ minWidth: 0, flex: 1 }}
                                >
                                  <ItemThumb
                                    src={goods?.thumbUrl}
                                    alt={goods?.goodsName ?? "Order item"}
                                    size="sm"
                                  />
                                  {qty > 1 && (
                                    <Badge
                                      variant="light"
                                      size="xs"
                                      style={{
                                        flexShrink: 0,
                                        fontVariantNumeric: "tabular-nums",
                                      }}
                                    >
                                      ×{qty}
                                    </Badge>
                                  )}
                                  <Text
                                    size="xs"
                                    lineClamp={1}
                                    style={{ minWidth: 0, flex: 1 }}
                                  >
                                    {goods?.goodsName}
                                  </Text>
                                </Group>
                                <Text
                                  size="xs"
                                  fw={500}
                                  c="dimmed"
                                  style={{
                                    flexShrink: 0,
                                    fontVariantNumeric: "tabular-nums",
                                  }}
                                >
                                  {formatConvertedCny(
                                    order.orderAmount,
                                    currencySettings
                                  )}
                                </Text>
                              </Group>
                            );
                          })}
                        </Stack>
                      </Collapse>
                    </Stack>

                    {/* Tracking Timeline Drawer */}
                    <Collapse expanded={trackingOpen}>
                      {group.trackingSnapshot && (
                        <TrackingTimelineDrawer
                          snapshot={group.trackingSnapshot}
                          compact
                        />
                      )}
                    </Collapse>
                  </Paper>
                );
              })}
            </Stack>
          )}
        </Stack>
      </ScrollArea.Autosize>
    </Paper>
  );
}
