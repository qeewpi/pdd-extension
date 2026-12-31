import * as React from "react";
import {
  Badge,
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  Group,
  Menu,
  Paper,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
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
  ChevronRight,
  ChevronSelectorVertical,
  ChevronUp,
  Clock,
  Download01,
  File02,
  LayersThree01,
  Package,
  RefreshCw01,
  SearchLg,
  Truck01,
} from "@untitledui/icons";
import { CopyChip } from "@/components/copy-chip";
import { CurrencySettingsMenu } from "@/components/currency-settings-menu";
import { ExternalProductLink } from "@/components/external-product-link";
import {
  DataTable,
  type DataTableColumn,
  type DataTableSortDescriptor,
} from "@/components/data-table";
import { ItemThumb } from "@/components/item-thumb";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { PaginationFooter } from "@/components/pagination-footer";
import { LatestTrackingBar } from "@/components/tracking-preview";
import {
  convertFromCny,
  formatConvertedCny,
  formatMoney,
  getActiveRate,
  type CurrencyCode,
  type CurrencySettings,
  type RateMode,
} from "@/lib/currency";
import {
  formatTraceTime,
  getDaysSinceWarehouseDispatch,
  isDeliveredByTraces,
  isInDestinationCountry,
  isInOriginCountry,
} from "@/lib/tracking";
import {
  formatOrderDate,
  groupOrdersByTracking,
  isAwaitingTracking,
  type PddOrder,
  type PddOrderStatus,
} from "@/types/pdd-order";

type ViewMode = "grouped" | "flat";

type FacetFilter = "in_destination" | "in_origin" | "consolidated";

type GroupSort =
  | "default"
  | "tracking_desc"
  | "created_desc"
  | "created_asc"
  | "amount_desc"
  | "status";

const STATUS_FILTER_OPTIONS: {
  value: PddOrderStatus;
  label: string;
  color: string;
}[] = [
  { value: "to_ship", label: "To Ship", color: "yellow" },
  { value: "shipped", label: "Shipped", color: "blue" },
  { value: "delivered", label: "Delivered", color: "green" },
  { value: "refund", label: "Cancelled", color: "red" },
];

const FACET_FILTER_OPTIONS: {
  value: FacetFilter;
  label: string;
  color: string;
}[] = [
  { value: "in_destination", label: "Destination", color: "blue" },
  { value: "in_origin", label: "Origin", color: "gray" },
  { value: "consolidated", label: "Consolidated", color: "grape" },
];

const ACTIVE_EXCLUDED_STATUSES: PddOrderStatus[] = ["delivered", "refund"];

const GROUP_SORT_DATA: { value: GroupSort; label: string }[] = [
  { value: "default", label: "Consolidated first" },
  { value: "tracking_desc", label: "Latest tracking" },
  { value: "created_desc", label: "Newest orders" },
  { value: "created_asc", label: "Oldest orders" },
  { value: "amount_desc", label: "Highest amount" },
  { value: "status", label: "Order status" },
];

const STATUS_SORT_ORDER: Record<PddOrderStatus, number> = {
  to_ship: 0,
  shipped: 1,
  delivered: 2,
  refund: 3,
};

type OrderColumnId =
  | "item"
  | "store"
  | "carrier"
  | "tracking"
  | "latestTrace"
  | "status"
  | "qty"
  | "amount"
  | "discount"
  | "shipping"
  | "orderDate"
  | "orderSn";

const DEFAULT_VISIBLE_COLUMNS: OrderColumnId[] = [
  "item",
  "status",
  "tracking",
  "latestTrace",
  "orderDate",
];

const ORDER_COLUMNS: DataTableColumn<OrderColumnId>[] = [
  {
    id: "item",
    label: "Item & Store",
    minWidth: 260,
    allowsSorting: true,
  },
  { id: "status", label: "Status", minWidth: 116, allowsSorting: true },
  { id: "tracking", label: "Tracking #", minWidth: 155, allowsSorting: true },
  {
    id: "latestTrace",
    label: "Latest Update",
    minWidth: 200,
    allowsSorting: true,
  },
  { id: "carrier", label: "Carrier", minWidth: 110, allowsSorting: true },
  { id: "store", label: "Store", minWidth: 120, allowsSorting: true },
  {
    id: "qty",
    label: "Qty",
    minWidth: 72,
    align: "right",
    allowsSorting: true,
  },
  {
    id: "amount",
    label: "Amount",
    minWidth: 96,
    align: "right",
    allowsSorting: true,
  },
  {
    id: "discount",
    label: "Saved",
    minWidth: 88,
    align: "right",
    allowsSorting: true,
  },
  {
    id: "shipping",
    label: "Shipping",
    minWidth: 88,
    align: "right",
    allowsSorting: true,
  },
  { id: "orderDate", label: "Order Date", minWidth: 116, allowsSorting: true },
  { id: "orderSn", label: "Order ID", minWidth: 110, allowsSorting: true },
];

export interface DashboardViewProps {
  orders: PddOrder[];
  currencySettings: CurrencySettings;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onChangeRateMode?: (mode: RateMode) => void;
  onChangeRate: (currency: CurrencyCode, rate: number) => void;
  onResetRate: (currency: CurrencyCode) => void;
  onRefreshRates?: (force?: boolean) => Promise<void> | void;
  isRefreshingRates?: boolean;
  rateError?: string | null;
  hideCurrencyMenu?: boolean;
  onScanOrders?: () => void;
  onOpenPddOrders?: () => void;
  isScanning?: boolean;
  scanStatus?: string | null;
}

export function DashboardView({
  orders,
  currencySettings,
  onChangeCurrency,
  onChangeRateMode,
  onChangeRate,
  onResetRate,
  onRefreshRates,
  isRefreshingRates = false,
  rateError = null,
  hideCurrencyMenu = false,
  onScanOrders,
  onOpenPddOrders,
  isScanning = false,
  scanStatus,
}: DashboardViewProps) {
  const [query, setQuery] = React.useState("");
  const [viewMode, setViewMode] = React.useState<ViewMode>("grouped");
  const [hiddenStatuses, setHiddenStatuses] = React.useState<
    Set<PddOrderStatus>
  >(() => new Set());
  const [activeFacets, setActiveFacets] = React.useState<Set<FacetFilter>>(
    () => new Set()
  );
  const [groupSort, setGroupSort] = React.useState<GroupSort>("tracking_desc");
  const [sortDescriptor, setSortDescriptor] = React.useState<
    DataTableSortDescriptor | undefined
  >(undefined);
  const [visibleColumns, setVisibleColumns] = React.useState<
    Set<OrderColumnId>
  >(() => new Set(DEFAULT_VISIBLE_COLUMNS));
  const [collapsedGroups, setCollapsedGroups] = React.useState<
    Record<string, boolean>
  >({});
  const [expandedOrderIds, setExpandedOrderIds] = React.useState<
    Record<string, boolean>
  >({});
  const [expandedTrackingGroups, setExpandedTrackingGroups] = React.useState<
    Record<string, boolean>
  >({});

  const [groupedPage, setGroupedPage] = React.useState(1);
  const [groupedPageSize, setGroupedPageSize] = React.useState<number>(() => {
    if (typeof window === "undefined") return 10;
    const saved = Number(localStorage.getItem("pdd-dashboard-grouped-page-size"));
    return [5, 10, 20].includes(saved) ? saved : 10;
  });
  React.useEffect(() => {
    localStorage.setItem(
      "pdd-dashboard-grouped-page-size",
      String(groupedPageSize)
    );
  }, [groupedPageSize]);

  const [flatPage, setFlatPage] = React.useState(1);
  const [flatPageSize, setFlatPageSize] = React.useState<number>(() => {
    if (typeof window === "undefined") return 10;
    const saved = Number(localStorage.getItem("pdd-dashboard-flat-page-size"));
    return [10, 20, 50].includes(saved) ? saved : 10;
  });
  React.useEffect(() => {
    localStorage.setItem("pdd-dashboard-flat-page-size", String(flatPageSize));
  }, [flatPageSize]);

  const activeRate = getActiveRate(currencySettings);

  const allGroups = React.useMemo(() => groupOrdersByTracking(orders), [orders]);
  const consolidatedTrackingKeys = React.useMemo(
    () =>
      new Set(
        allGroups.filter((g) => g.isConsolidated).map((g) => g.groupKey)
      ),
    [allGroups]
  );
  const trackingSnapshotByGroup = React.useMemo(
    () =>
      new Map(
        allGroups
          .filter((g) => g.trackingSnapshot)
          .map((g) => [g.groupKey, g.trackingSnapshot!])
      ),
    [allGroups]
  );

  const orderMetaBySn = React.useMemo(() => {
    const map = new Map<
      string,
      {
        effectiveStatus: PddOrderStatus;
        isConsolidated: boolean;
        inDestination: boolean;
        inOrigin: boolean;
      }
    >();
    for (const order of orders) {
      const activeTracking =
        order.tracking?.trackingNumber?.trim() || order.trackingNumber.trim();
      const groupKey =
        activeTracking ||
        (order.statusKey === "refund" ? "__CANCELLED__" : "__UNASSIGNED__");
      const snapshot =
        order.tracking ?? trackingSnapshotByGroup.get(groupKey);
      const isDelivered =
        order.statusKey === "delivered" ||
        isDeliveredByTraces(snapshot?.traces);
      const effectiveStatus: PddOrderStatus = isDelivered
        ? "delivered"
        : order.statusKey;
      map.set(order.orderSn, {
        effectiveStatus,
        isConsolidated: consolidatedTrackingKeys.has(groupKey),
        inDestination: isInDestinationCountry(snapshot?.traces),
        inOrigin: isInOriginCountry(snapshot?.traces),
      });
    }
    return map;
  }, [orders, consolidatedTrackingKeys, trackingSnapshotByGroup]);

  const filterCounts = React.useMemo(() => {
    const status: Record<PddOrderStatus, number> = {
      to_ship: 0,
      shipped: 0,
      delivered: 0,
      refund: 0,
    };
    const facets: Record<FacetFilter, number> = {
      in_destination: 0,
      in_origin: 0,
      consolidated: 0,
    };
    for (const meta of orderMetaBySn.values()) {
      status[meta.effectiveStatus] += 1;
      if (meta.inDestination) facets.in_destination += 1;
      if (meta.inOrigin) facets.in_origin += 1;
      if (meta.isConsolidated) facets.consolidated += 1;
    }
    return {
      status,
      facets,
      activeCount: status.to_ship + status.shipped,
    };
  }, [orderMetaBySn]);

  const isAllVisible = hiddenStatuses.size === 0 && activeFacets.size === 0;
  const isActiveOnly =
    hiddenStatuses.size === ACTIVE_EXCLUDED_STATUSES.length &&
    ACTIVE_EXCLUDED_STATUSES.every((s) => hiddenStatuses.has(s)) &&
    activeFacets.size === 0;
  const isToShipOnly =
    hiddenStatuses.size === 3 &&
    !hiddenStatuses.has("to_ship") &&
    activeFacets.size === 0;
  const hasAnyFilter = !isAllVisible || query.trim().length > 0;

  const toggleStatusVisibility = (status: PddOrderStatus) => {
    setHiddenStatuses((prev) => {
      const next = new Set(prev);
      if (next.has(status)) next.delete(status);
      else next.add(status);
      return next;
    });
  };

  const toggleFacet = (facet: FacetFilter) => {
    setActiveFacets((prev) => {
      const next = new Set(prev);
      if (next.has(facet)) next.delete(facet);
      else next.add(facet);
      return next;
    });
  };

  const resetAllFilters = () => {
    setQuery("");
    setHiddenStatuses(new Set());
    setActiveFacets(new Set());
  };

  const filteredOrders = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const wantsDest = activeFacets.has("in_destination");
    const wantsOrigin = activeFacets.has("in_origin");
    const wantsConsolidated = activeFacets.has("consolidated");

    return orders.filter((order) => {
      const meta = orderMetaBySn.get(order.orderSn);
      if (meta) {
        if (hiddenStatuses.has(meta.effectiveStatus)) return false;
        if (wantsConsolidated && !meta.isConsolidated) return false;
        if (wantsDest || wantsOrigin) {
          const matchesLoc =
            (wantsDest && meta.inDestination) || (wantsOrigin && meta.inOrigin);
          if (!matchesLoc) return false;
        }
      }

      if (!q) return true;
      const goodsText = order.goods
        .map((g) => `${g.goodsName} ${g.spec}`)
        .join(" ")
        .toLowerCase();
      return (
        order.orderSn.toLowerCase().includes(q) ||
        order.trackingNumber.toLowerCase().includes(q) ||
        order.mallName.toLowerCase().includes(q) ||
        order.carrierName.toLowerCase().includes(q) ||
        goodsText.includes(q)
      );
    });
  }, [orders, query, hiddenStatuses, activeFacets, orderMetaBySn]);

  const filteredGroups = React.useMemo(
    () => groupOrdersByTracking(filteredOrders),
    [filteredOrders]
  );

  const sortedGroups = React.useMemo(() => {
    if (groupSort === "default") return filteredGroups;

    return [...filteredGroups].sort((a, b) => {
      switch (groupSort) {
        case "tracking_desc": {
          const aTime = a.trackingSnapshot?.traces[0]?.timeStamp ?? 0;
          const bTime = b.trackingSnapshot?.traces[0]?.timeStamp ?? 0;
          if (bTime !== aTime) return bTime - aTime;
          return b.latestOrderTime - a.latestOrderTime;
        }
        case "created_desc":
          return b.latestOrderTime - a.latestOrderTime;
        case "created_asc": {
          const aMin = Math.min(...a.orders.map((o) => o.orderTime));
          const bMin = Math.min(...b.orders.map((o) => o.orderTime));
          return aMin - bMin;
        }
        case "amount_desc":
          return b.totalAmount - a.totalAmount;
        case "status": {
          const aRank = STATUS_SORT_ORDER[a.orders[0]?.statusKey ?? "to_ship"];
          const bRank = STATUS_SORT_ORDER[b.orders[0]?.statusKey ?? "to_ship"];
          if (aRank !== bRank) return aRank - bRank;
          return b.latestOrderTime - a.latestOrderTime;
        }
        default:
          return 0;
      }
    });
  }, [filteredGroups, groupSort]);

  const sortedOrders = React.useMemo(() => {
    if (!sortDescriptor?.column) return filteredOrders;

    const dir = sortDescriptor.direction === "descending" ? -1 : 1;
    return [...filteredOrders].sort((a, b) => {
      switch (sortDescriptor.column) {
        case "item": {
          const aName = a.goods[0]?.goodsName ?? a.mallName;
          const bName = b.goods[0]?.goodsName ?? b.mallName;
          return aName.localeCompare(bName) * dir;
        }
        case "store":
          return a.mallName.localeCompare(b.mallName) * dir;
        case "carrier": {
          const aCarrier = a.carrierName || "";
          const bCarrier = b.carrierName || "";
          if (!aCarrier && !bCarrier) return 0;
          if (!aCarrier) return 1;
          if (!bCarrier) return -1;
          return aCarrier.localeCompare(bCarrier) * dir;
        }
        case "tracking": {
          if (!a.trackingNumber && !b.trackingNumber) return 0;
          if (!a.trackingNumber) return 1;
          if (!b.trackingNumber) return -1;
          return a.trackingNumber.localeCompare(b.trackingNumber) * dir;
        }
        case "latestTrace": {
          const aTime =
            trackingSnapshotByGroup.get(a.trackingNumber)?.traces[0]
              ?.timeStamp ?? 0;
          const bTime =
            trackingSnapshotByGroup.get(b.trackingNumber)?.traces[0]
              ?.timeStamp ?? 0;
          return (aTime - bTime) * dir;
        }
        case "status": {
          const aStatus = a.orderStatusPrompt || a.statusKey;
          const bStatus = b.orderStatusPrompt || b.statusKey;
          return aStatus.localeCompare(bStatus) * dir;
        }
        case "qty": {
          const aQty = a.goods.reduce((sum, g) => sum + g.goodsNumber, 0);
          const bQty = b.goods.reduce((sum, g) => sum + g.goodsNumber, 0);
          return (aQty - bQty) * dir;
        }
        case "amount":
          return (a.orderAmount - b.orderAmount) * dir;
        case "discount":
          return (a.discountAmount - b.discountAmount) * dir;
        case "shipping":
          return (a.shippingAmount - b.shippingAmount) * dir;
        case "orderDate":
          return (a.orderTime - b.orderTime) * dir;
        case "orderSn":
          return a.orderSn.localeCompare(b.orderSn) * dir;
        default:
          return 0;
      }
    });
  }, [filteredOrders, sortDescriptor, trackingSnapshotByGroup]);

  // Reset pagination to page 1 when search, filters, or sort change
  React.useEffect(() => {
    setGroupedPage(1);
    setFlatPage(1);
  }, [query, hiddenStatuses, activeFacets, groupSort, sortDescriptor]);

  const totalGroupedPages = Math.max(
    1,
    Math.ceil(sortedGroups.length / groupedPageSize)
  );
  const safeGroupedPage = Math.min(groupedPage, totalGroupedPages);
  React.useEffect(() => {
    if (groupedPage > totalGroupedPages) setGroupedPage(totalGroupedPages);
  }, [groupedPage, totalGroupedPages]);

  const paginatedGroups = React.useMemo(() => {
    const start = (safeGroupedPage - 1) * groupedPageSize;
    return sortedGroups.slice(start, start + groupedPageSize);
  }, [sortedGroups, safeGroupedPage, groupedPageSize]);

  const totalFlatPages = Math.max(
    1,
    Math.ceil(sortedOrders.length / flatPageSize)
  );
  const safeFlatPage = Math.min(flatPage, totalFlatPages);
  React.useEffect(() => {
    if (flatPage > totalFlatPages) setFlatPage(totalFlatPages);
  }, [flatPage, totalFlatPages]);

  const paginatedOrders = React.useMemo(() => {
    const start = (safeFlatPage - 1) * flatPageSize;
    return sortedOrders.slice(start, start + flatPageSize);
  }, [sortedOrders, safeFlatPage, flatPageSize]);

  const totalSpend = filteredOrders.reduce((s, o) => s + o.orderAmount, 0);
  const allConsolidatedCount = allGroups.filter(
    (g) => g.isConsolidated
  ).length;
  const allPendingTrackingCount = orders.filter(isAwaitingTracking).length;

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleOrderRow = (orderSn: string) => {
    setExpandedOrderIds((prev) => ({ ...prev, [orderSn]: !prev[orderSn] }));
  };

  const toggleTrackingGroup = (groupKey: string) => {
    setExpandedTrackingGroups((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
  };

  const exportData = (format: "json" | "csv") => {
    const payload =
      format === "json"
        ? JSON.stringify(
            {
              currency: currencySettings.currency,
              exchangeRateFromCny: activeRate,
              data:
                viewMode === "grouped"
                  ? filteredGroups.map((g) => ({
                      ...g,
                      convertedTotalAmount: Number(
                        convertFromCny(g.totalAmount, currencySettings).toFixed(2)
                      ),
                    }))
                  : filteredOrders.map((o) => ({
                      ...o,
                      convertedAmount: Number(
                        convertFromCny(o.orderAmount, currencySettings).toFixed(2)
                      ),
                    })),
            },
            null,
            2
          )
        : [
            [
              "trackingNumber",
              "carrierName",
              "consolidatedCount",
              "orderSn",
              "orderDate",
              "status",
              "mallName",
              "goodsName",
              "spec",
              "qty",
              "originalAmountCNY",
              `convertedAmount_${currencySettings.currency}`,
              "exchangeRateFromCNY",
            ].join(","),
            ...filteredOrders.map((o) => {
              const gCount =
                filteredGroups.find(
                  (g) =>
                    g.groupKey === (o.trackingNumber.trim() || "__UNASSIGNED__")
                )?.orders.length ?? 1;
              const goods = o.goods[0];
              const escape = (v: string | number) =>
                `"${String(v).replace(/"/g, '""')}"`;
              return [
                escape(o.trackingNumber || "PENDING"),
                escape(o.carrierName || "Awaiting Shipment"),
                gCount,
                escape(o.orderSn),
                escape(formatOrderDate(o.orderTime)),
                escape(o.orderStatusPrompt),
                escape(o.mallName),
                escape(goods?.goodsName ?? ""),
                escape(goods?.spec ?? ""),
                goods?.goodsNumber ?? 1,
                o.orderAmount.toFixed(2),
                convertFromCny(o.orderAmount, currencySettings).toFixed(2),
                activeRate,
              ].join(",");
            }),
          ].join("\n");

    const blob = new Blob([payload], {
      type: format === "json" ? "application/json" : "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pdd-orders-${viewMode}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Paper withBorder radius="md" shadow="sm" style={{ overflow: "hidden" }}>
      {/* Header */}
      <Group
        justify="space-between"
        gap="md"
        px="lg"
        py="md"
        wrap="wrap"
        style={{ borderBottom: "1px solid var(--mantine-color-default-border)" }}
      >
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
          <ThemeIcon size="lg" radius="md" fw={700}>
            P
          </ThemeIcon>
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Title order={4}>PDD Orders</Title>
            <Text size="xs" c="dimmed" truncate="end">
              Consolidated by tracking number
            </Text>
          </Stack>
        </Group>

        <Group gap="xs" wrap="nowrap">
          {!hideCurrencyMenu && (
            <CurrencySettingsMenu
              currencySettings={currencySettings}
              onChangeCurrency={onChangeCurrency}
              onChangeRateMode={onChangeRateMode}
              onChangeRate={onChangeRate}
              onResetRate={onResetRate}
              onRefreshRates={onRefreshRates}
              isRefreshingRates={isRefreshingRates}
              rateError={rateError}
            />
          )}

          <Menu shadow="md" width={180} position="bottom-end">
            <Menu.Target>
              <Button
                size="sm"
                leftSection={<Download01 size={16} />}
                rightSection={<ChevronDown size={14} />}
                disabled={orders.length === 0}
              >
                Export
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                leftSection={<Download01 size={14} />}
                onClick={() => exportData("csv")}
              >
                Export CSV
              </Menu.Item>
              <Menu.Item
                leftSection={<File02 size={14} />}
                onClick={() => exportData("json")}
              >
                Export JSON
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>

      {/* Body */}
      <Stack gap="md" p="lg">
        {/* KPI Strip */}
        <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing={0}>
            <UnstyledButton
              onClick={() => {
                setHiddenStatuses(new Set());
                setActiveFacets(new Set());
              }}
              px="md"
              py="sm"
              bg={
                isAllVisible
                  ? "var(--mantine-color-default-hover)"
                  : undefined
              }
            >
              <Text size="xs" fw={500} c="dimmed">
                Total Parcels
              </Text>
              <Text
                size="lg"
                fw={600}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {allGroups.length}
              </Text>
            </UnstyledButton>

            <UnstyledButton
              onClick={() => toggleFacet("consolidated")}
              px="md"
              py="sm"
              bg={
                activeFacets.has("consolidated")
                  ? "var(--mantine-color-grape-light)"
                  : undefined
              }
              style={{
                borderLeft: "1px solid var(--mantine-color-default-border)",
              }}
            >
              <Text size="xs" fw={500} c="dimmed">
                Consolidated
              </Text>
              <Text
                size="lg"
                fw={600}
                c="grape"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {allConsolidatedCount}
              </Text>
            </UnstyledButton>

            <UnstyledButton
              onClick={() => {
                setActiveFacets(new Set());
                setHiddenStatuses(
                  isToShipOnly
                    ? new Set()
                    : new Set(["shipped", "delivered", "refund"])
                );
              }}
              px="md"
              py="sm"
              bg={
                isToShipOnly
                  ? "var(--mantine-color-yellow-light)"
                  : undefined
              }
              style={{
                borderLeft: "1px solid var(--mantine-color-default-border)",
              }}
            >
              <Text size="xs" fw={500} c="dimmed">
                Awaiting Tracking
              </Text>
              <Text
                size="lg"
                fw={600}
                c="yellow"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {allPendingTrackingCount}
              </Text>
            </UnstyledButton>

            <Box
              px="md"
              py="sm"
              style={{
                borderLeft: "1px solid var(--mantine-color-default-border)",
              }}
            >
              <Text size="xs" fw={500} c="dimmed">
                Visible Spend
              </Text>
              <Text
                size="lg"
                fw={600}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {formatConvertedCny(totalSpend, currencySettings)}
              </Text>
            </Box>
          </SimpleGrid>
        </Paper>

        {orders.length === 0 ? (
          <Paper withBorder radius="md" py={48} px="lg">
            <Stack align="center" gap="sm">
              <ThemeIcon size="xl" radius="xl" variant="light">
                <Package size={24} />
              </ThemeIcon>
              <Title order={4} ta="center">
                Open PDD Orders Page to Extract
              </Title>
              <Text size="sm" c="dimmed" ta="center" maw={480}>
                Open your Pinduoduo orders page in Firefox, then click Scan
                Orders Page below (or Extract Page in the sidebar) to capture
                and group orders by tracking number.
              </Text>
              <Group gap="xs" mt="xs">
                {onScanOrders && (
                  <Button
                    disabled={isScanning}
                    aria-busy={isScanning}
                    leftSection={
                      <RefreshCw01
                        size={16}
                        className={isScanning ? "pdd-icon-spin" : undefined}
                      />
                    }
                    onClick={onScanOrders}
                  >
                    Scan Orders Page
                  </Button>
                )}
                {onOpenPddOrders && (
                  <Button
                    variant="default"
                    leftSection={<ArrowUpRight size={16} />}
                    onClick={onOpenPddOrders}
                  >
                    Open PDD Orders
                  </Button>
                )}
              </Group>
              {scanStatus && (
                <Text size="xs" c="dimmed" ta="center" mt="xs">
                  {scanStatus}
                </Text>
              )}
            </Stack>
          </Paper>
        ) : (
          <>
            {/* Search, Filter & View Toolbar */}
            <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
              <Group justify="space-between" gap="sm" wrap="wrap" p="sm">
                <Group gap="xs" style={{ flex: 1, minWidth: 240 }} wrap="wrap">
                  <TextInput
                    size="sm"
                    leftSection={<SearchLg size={16} />}
                    value={query}
                    onChange={(e) => setQuery(e.currentTarget.value)}
                    placeholder="Search item, store, tracking #, or order ID..."
                    style={{ flex: 1, minWidth: 200 }}
                  />
                  {viewMode === "grouped" && (
                    <Select
                      size="sm"
                      w={190}
                      leftSection={<ChevronSelectorVertical size={14} />}
                      aria-label="Sort parcels"
                      value={groupSort}
                      onChange={(val) => {
                        if (val) setGroupSort(val as GroupSort);
                      }}
                      data={GROUP_SORT_DATA}
                      allowDeselect={false}
                    />
                  )}
                </Group>

                <SegmentedControl
                  size="sm"
                  value={viewMode}
                  onChange={(val) => setViewMode(val as ViewMode)}
                  data={[
                    {
                      value: "grouped",
                      label: (
                        <Group gap={6} wrap="nowrap">
                          <LayersThree01 size={14} />
                          <span>Grouped</span>
                        </Group>
                      ),
                    },
                    {
                      value: "flat",
                      label: (
                        <Group gap={6} wrap="nowrap">
                          <Package size={14} />
                          <span>All Orders</span>
                        </Group>
                      ),
                    },
                  ]}
                />
              </Group>

              {/* Row 2: Multi-select Status & Facet Filter Chips */}
              <Group
                justify="space-between"
                gap="xs"
                wrap="wrap"
                px="sm"
                py="xs"
                bg="var(--mantine-color-default-hover)"
                style={{
                  borderTop: "1px solid var(--mantine-color-default-border)",
                }}
              >
                <Group gap={6} wrap="wrap" align="center">
                  <Chip
                    size="xs"
                    variant="light"
                    color="gray"
                    checked={isAllVisible}
                    onChange={() => {
                      setHiddenStatuses(new Set());
                      setActiveFacets(new Set());
                    }}
                  >
                    <Group gap={4} wrap="nowrap">
                      <span>All</span>
                      <Text
                        span
                        size="xs"
                        inherit
                        style={{
                          fontVariantNumeric: "tabular-nums",
                          opacity: 0.8,
                        }}
                      >
                        {orders.length}
                      </Text>
                    </Group>
                  </Chip>
                  <Chip
                    size="xs"
                    variant="light"
                    color="blue"
                    checked={isActiveOnly}
                    onChange={() => {
                      setActiveFacets(new Set());
                      setHiddenStatuses(new Set(ACTIVE_EXCLUDED_STATUSES));
                    }}
                  >
                    <Group gap={4} wrap="nowrap">
                      <span>Active only</span>
                      <Text
                        span
                        size="xs"
                        inherit
                        style={{
                          fontVariantNumeric: "tabular-nums",
                          opacity: 0.8,
                        }}
                      >
                        {filterCounts.activeCount}
                      </Text>
                    </Group>
                  </Chip>

                  <Divider orientation="vertical" h={18} my="auto" mx={4} />

                  {STATUS_FILTER_OPTIONS.map((opt) => {
                    const isHidden = hiddenStatuses.has(opt.value);
                    const count = filterCounts.status[opt.value];
                    return (
                      <Chip
                        key={opt.value}
                        size="xs"
                        variant="light"
                        color={opt.color}
                        checked={!isHidden}
                        onChange={() => toggleStatusVisibility(opt.value)}
                      >
                        <Group gap={4} wrap="nowrap">
                          <span>{opt.label}</span>
                          <Text
                            span
                            size="xs"
                            inherit
                            style={{
                              fontVariantNumeric: "tabular-nums",
                              opacity: 0.8,
                            }}
                          >
                            {count}
                          </Text>
                        </Group>
                      </Chip>
                    );
                  })}

                  <Divider orientation="vertical" h={18} my="auto" mx={4} />

                  {FACET_FILTER_OPTIONS.map((opt) => {
                    const isSelected = activeFacets.has(opt.value);
                    const count = filterCounts.facets[opt.value];
                    return (
                      <Chip
                        key={opt.value}
                        size="xs"
                        variant="light"
                        color={opt.color}
                        checked={isSelected}
                        onChange={() => toggleFacet(opt.value)}
                      >
                        <Group gap={4} wrap="nowrap">
                          <span>{opt.label}</span>
                          <Text
                            span
                            size="xs"
                            inherit
                            style={{
                              fontVariantNumeric: "tabular-nums",
                              opacity: 0.8,
                            }}
                          >
                            {count}
                          </Text>
                        </Group>
                      </Chip>
                    );
                  })}
                </Group>

                {hasAnyFilter && (
                  <Button
                    size="compact-xs"
                    variant="subtle"
                    color="gray"
                    onClick={resetAllFilters}
                  >
                    Reset
                  </Button>
                )}
              </Group>
            </Paper>

            {/* Main Data Region */}
            {filteredOrders.length === 0 ? (
              <Paper withBorder radius="md" py={48} px="lg">
                <Stack align="center" gap="sm">
                  <ThemeIcon size="xl" radius="xl" variant="light" color="gray">
                    <SearchLg size={22} />
                  </ThemeIcon>
                  <Title order={4}>No matching orders found</Title>
                  <Text size="sm" c="dimmed" ta="center" maw={420}>
                    Clear your search query or toggle a status filter back on to
                    view captured orders.
                  </Text>
                  <Button
                    mt="xs"
                    size="sm"
                    variant="default"
                    onClick={resetAllFilters}
                  >
                    Reset Filters
                  </Button>
                </Stack>
              </Paper>
            ) : viewMode === "grouped" ? (
              <Stack gap="sm">
                {paginatedGroups.map((group) => {
                  const isCollapsed = Boolean(collapsedGroups[group.groupKey]);
                  const hasTracking = Boolean(
                    group.trackingSnapshot &&
                      group.trackingSnapshot.traces.length > 0
                  );
                  const daysSinceDispatch = getDaysSinceWarehouseDispatch(
                    group.trackingSnapshot?.traces
                  );
                  return (
                    <Paper
                      key={group.groupKey}
                      withBorder
                      radius="md"
                      style={{ overflow: "hidden" }}
                    >
                      {/* Parcel Group Header */}
                      <UnstyledButton
                        w="100%"
                        aria-expanded={!isCollapsed}
                        onClick={() => toggleGroup(group.groupKey)}
                        px="md"
                        py="xs"
                        bg="var(--mantine-color-default-hover)"
                        style={{
                          borderBottom:
                            !isCollapsed || hasTracking
                              ? "1px solid var(--mantine-color-default-border)"
                              : undefined,
                        }}
                      >
                        <Group justify="space-between" gap="sm" wrap="wrap">
                          <Group gap="xs" wrap="wrap" style={{ minWidth: 0 }}>
                            {isCollapsed ? (
                              <ChevronRight size={16} />
                            ) : (
                              <ChevronDown size={16} />
                            )}
                            <Truck01 size={16} />
                            <Text size="sm" fw={600}>
                              {group.carrierName}
                            </Text>

                            {group.trackingNumber ? (
                              <Box onClick={(e) => e.stopPropagation()}>
                                <CopyChip
                                  value={group.trackingNumber}
                                  label="tracking number"
                                />
                              </Box>
                            ) : group.groupKey === "__CANCELLED__" ? (
                              <Badge variant="light" size="sm" color="red">
                                Cancelled
                              </Badge>
                            ) : (
                              <Badge variant="light" size="sm" color="yellow">
                                Pending Tracking
                              </Badge>
                            )}

                            {group.isConsolidated && (
                              <Badge
                                variant="light"
                                size="sm"
                                color="grape"
                                leftSection={<LayersThree01 size={12} />}
                                style={{ fontVariantNumeric: "tabular-nums" }}
                              >
                                {group.orders.length} orders packed
                              </Badge>
                            )}

                            {daysSinceDispatch !== null && (
                              <Badge
                                variant="light"
                                size="sm"
                                color="gray"
                                leftSection={<Clock size={12} />}
                                style={{ fontVariantNumeric: "tabular-nums" }}
                              >
                                {daysSinceDispatch === 0
                                  ? "Dispatched today"
                                  : `${daysSinceDispatch}d since dispatch`}
                              </Badge>
                            )}
                          </Group>

                          <Text
                            size="sm"
                            fw={600}
                            style={{ fontVariantNumeric: "tabular-nums" }}
                          >
                            {formatConvertedCny(
                              group.totalAmount,
                              currencySettings
                            )}
                          </Text>
                        </Group>
                      </UnstyledButton>

                      {/* Latest Tracking Preview */}
                      {hasTracking && group.trackingSnapshot && (
                        <LatestTrackingBar
                          snapshot={group.trackingSnapshot}
                          isExpanded={Boolean(
                            expandedTrackingGroups[group.groupKey]
                          )}
                          onToggle={() => toggleTrackingGroup(group.groupKey)}
                          showBottomBorder={!isCollapsed}
                        />
                      )}

                      {/* Order Rows */}
                      <Collapse expanded={!isCollapsed}>
                        <Stack gap={0}>
                          {group.orders.map((order, idx) => {
                            const goods = order.goods[0];
                            const qty = goods?.goodsNumber ?? 1;
                            const isExpanded = Boolean(
                              expandedOrderIds[order.orderSn]
                            );
                            return (
                              <Box
                                key={order.orderSn}
                                style={{
                                  borderTop:
                                    idx > 0
                                      ? "1px solid var(--mantine-color-default-border)"
                                      : undefined,
                                }}
                              >
                                <UnstyledButton
                                  w="100%"
                                  aria-expanded={isExpanded}
                                  onClick={() => toggleOrderRow(order.orderSn)}
                                  px="md"
                                  py="sm"
                                >
                                  <Group
                                    justify="space-between"
                                    gap="md"
                                    wrap="nowrap"
                                  >
                                    <Group
                                      gap="sm"
                                      wrap="nowrap"
                                      style={{ minWidth: 0, flex: 1 }}
                                    >
                                      <ItemThumb
                                        src={goods?.thumbUrl}
                                        alt={goods?.goodsName || "Order item"}
                                        size="md"
                                      />
                                      <Stack
                                        gap={2}
                                        style={{ minWidth: 0, flex: 1 }}
                                      >
                                        <Group gap="xs" wrap="nowrap">
                                          {qty > 1 && (
                                            <Badge
                                              variant="light"
                                              size="sm"
                                              style={{
                                                flexShrink: 0,
                                                fontVariantNumeric:
                                                  "tabular-nums",
                                              }}
                                            >
                                              ×{qty}
                                            </Badge>
                                          )}
                                          {goods?.goodsId ? (
                                            <ExternalProductLink
                                              href={`https://mobile.pinduoduo.com/goods.html?goods_id=${goods.goodsId}`}
                                              truncate="end"
                                              onClick={(e) =>
                                                e.stopPropagation()
                                              }
                                            >
                                              {goods.goodsName}
                                            </ExternalProductLink>
                                          ) : (
                                            <Text
                                              size="sm"
                                              fw={500}
                                              lineClamp={1}
                                            >
                                              {goods?.goodsName}
                                            </Text>
                                          )}
                                        </Group>
                                        <Text size="xs" c="dimmed" lineClamp={1}>
                                          {order.mallName}
                                          {goods?.spec
                                            ? ` · ${goods.spec}`
                                            : ""}
                                        </Text>
                                      </Stack>
                                    </Group>

                                    <Group
                                      gap="sm"
                                      wrap="nowrap"
                                      style={{ flexShrink: 0 }}
                                    >
                                      <OrderStatusBadge
                                        status={order.statusKey}
                                        label={order.orderStatusPrompt}
                                      />
                                      <Text
                                        size="sm"
                                        fw={600}
                                        ta="right"
                                        miw={80}
                                        style={{
                                          fontVariantNumeric: "tabular-nums",
                                        }}
                                      >
                                        {formatConvertedCny(
                                          order.orderAmount,
                                          currencySettings
                                        )}
                                      </Text>
                                      {isExpanded ? (
                                        <ChevronUp size={16} />
                                      ) : (
                                        <ChevronDown size={16} />
                                      )}
                                    </Group>
                                  </Group>
                                </UnstyledButton>

                                <Collapse expanded={isExpanded}>
                                  <Group
                                    justify="space-between"
                                    gap="sm"
                                    px="md"
                                    py="xs"
                                    wrap="wrap"
                                    bg="var(--mantine-color-default-hover)"
                                    style={{
                                      borderTop:
                                        "1px solid var(--mantine-color-default-border)",
                                    }}
                                  >
                                    <Group gap="xs">
                                      <Text size="xs" c="dimmed">
                                        Order ID
                                      </Text>
                                      <CopyChip
                                        value={order.orderSn}
                                        label="orderSn"
                                      />
                                    </Group>
                                    <Group
                                      gap="md"
                                      style={{
                                        fontVariantNumeric: "tabular-nums",
                                      }}
                                    >
                                      <Text size="xs" c="dimmed">
                                        Qty ×{qty}
                                      </Text>
                                      {currencySettings.currency !== "CNY" && (
                                        <Text size="xs" c="dimmed">
                                          Original{" "}
                                          <Text
                                            span
                                            fw={600}
                                            c="var(--mantine-color-text)"
                                          >
                                            {formatMoney(
                                              order.orderAmount,
                                              "CNY"
                                            )}
                                          </Text>
                                        </Text>
                                      )}
                                      {order.discountAmount > 0 && (
                                        <Text size="xs" c="dimmed">
                                          Saved{" "}
                                          {formatConvertedCny(
                                            order.discountAmount,
                                            currencySettings
                                          )}
                                        </Text>
                                      )}
                                      <Text size="xs" c="dimmed">
                                        Ordered {formatOrderDate(order.orderTime)}
                                      </Text>
                                    </Group>
                                  </Group>
                                </Collapse>
                              </Box>
                            );
                          })}
                        </Stack>
                      </Collapse>
                    </Paper>
                  );
                })}
                <PaginationFooter
                  totalItems={sortedGroups.length}
                  noun="parcels"
                  page={safeGroupedPage}
                  pageSize={groupedPageSize}
                  pageSizeOptions={[5, 10, 20]}
                  onPageChange={setGroupedPage}
                  onPageSizeChange={(next) => {
                    setGroupedPageSize(next);
                    setGroupedPage(1);
                  }}
                  withCard
                />
              </Stack>
            ) : (
              <DataTable
                ariaLabel="All extracted PDD orders"
                title="All Orders"
                badge={`${filteredOrders.length}`}
                description="Focused order list — copy tracking numbers directly or switch to Grouped to inspect parcels"
                columns={ORDER_COLUMNS}
                visibleColumns={visibleColumns}
                defaultVisibleColumns={DEFAULT_VISIBLE_COLUMNS}
                onVisibleColumnsChange={setVisibleColumns}
                items={paginatedOrders}
                getRowId={(order) => order.orderSn}
                sortDescriptor={sortDescriptor}
                onSortChange={setSortDescriptor}
                footer={
                  <PaginationFooter
                    totalItems={sortedOrders.length}
                    noun="orders"
                    page={safeFlatPage}
                    pageSize={flatPageSize}
                    pageSizeOptions={[10, 20, 50]}
                    onPageChange={setFlatPage}
                    onPageSizeChange={(next) => {
                      setFlatPageSize(next);
                      setFlatPage(1);
                    }}
                    withDivider
                  />
                }
                renderCell={(order, column) => {
                  const goods = order.goods[0];
                  const qty = goods?.goodsNumber ?? 1;
                  switch (column.id) {
                    case "item":
                      return (
                        <Group gap="sm" wrap="nowrap" align="flex-start">
                          <ItemThumb
                            src={goods?.thumbUrl}
                            alt={goods?.goodsName || "Order item"}
                            size="md"
                          />
                          <Stack gap={2} style={{ minWidth: 0, flex: 1 }}>
                            <Group gap="xs" wrap="nowrap" align="flex-start">
                              {qty > 1 && (
                                <Badge
                                  variant="light"
                                  size="sm"
                                  style={{
                                    flexShrink: 0,
                                    fontVariantNumeric: "tabular-nums",
                                  }}
                                >
                                  ×{qty}
                                </Badge>
                              )}
                              {goods?.goodsId ? (
                                <ExternalProductLink
                                  href={`https://mobile.pinduoduo.com/goods.html?goods_id=${goods.goodsId}`}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {goods.goodsName}
                                </ExternalProductLink>
                              ) : (
                                <Text size="sm" fw={500}>
                                  {goods?.goodsName}
                                </Text>
                              )}
                            </Group>
                            <Text size="xs" c="dimmed">
                              {order.mallName}
                              {goods?.spec ? ` · ${goods.spec}` : ""}
                            </Text>
                            {order.trackingNumber &&
                              consolidatedTrackingKeys.has(
                                order.trackingNumber
                              ) && (
                                <Box mt={2}>
                                  <Badge variant="light" size="xs" color="grape">
                                    Grouped
                                  </Badge>
                                </Box>
                              )}
                          </Stack>
                        </Group>
                      );
                    case "store":
                      return (
                        <Tooltip
                          label={order.mallName}
                          disabled={!order.mallName}
                        >
                          <Text size="sm" c="dimmed" truncate="end" maw={180}>
                            {order.mallName || "—"}
                          </Text>
                        </Tooltip>
                      );
                    case "carrier":
                      return (
                        <Tooltip
                          label={order.carrierName}
                          disabled={!order.carrierName}
                        >
                          <Text size="sm" c="dimmed" truncate="end" maw={150}>
                            {order.carrierName || "—"}
                          </Text>
                        </Tooltip>
                      );
                    case "tracking":
                      return order.trackingNumber ? (
                        <CopyChip
                          value={order.trackingNumber}
                          label="tracking number"
                        />
                      ) : (
                        <Text size="xs" c="dimmed">
                          —
                        </Text>
                      );
                    case "latestTrace": {
                      const latest = trackingSnapshotByGroup.get(
                        order.trackingNumber
                      )?.traces[0];
                      return latest ? (
                        <Group gap={6} wrap="nowrap" align="flex-start">
                          <Box
                            mt={6}
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: "50%",
                              flexShrink: 0,
                              backgroundColor: "var(--mantine-color-green-6)",
                            }}
                          />
                          <Text size="xs" c="dimmed">
                            {latest.primaryText}{" "}
                            <Text
                              span
                              style={{ fontVariantNumeric: "tabular-nums" }}
                            >
                              · {formatTraceTime(latest.time, "short")}
                            </Text>
                          </Text>
                        </Group>
                      ) : (
                        <Text size="xs" c="dimmed">
                          —
                        </Text>
                      );
                    }
                    case "status":
                      return (
                        <OrderStatusBadge
                          status={order.statusKey}
                          label={order.orderStatusPrompt}
                        />
                      );
                    case "qty": {
                      const totalQty = order.goods.reduce(
                        (sum, g) => sum + g.goodsNumber,
                        0
                      );
                      return (
                        <Text
                          size="sm"
                          c="dimmed"
                          style={{ fontVariantNumeric: "tabular-nums" }}
                        >
                          ×{totalQty}
                        </Text>
                      );
                    }
                    case "amount":
                      return (
                        <Text
                          size="sm"
                          fw={600}
                          style={{ fontVariantNumeric: "tabular-nums" }}
                        >
                          {formatConvertedCny(
                            order.orderAmount,
                            currencySettings
                          )}
                        </Text>
                      );
                    case "discount":
                      return (
                        <Text
                          size="sm"
                          c="dimmed"
                          style={{ fontVariantNumeric: "tabular-nums" }}
                        >
                          {order.discountAmount > 0
                            ? formatConvertedCny(
                                order.discountAmount,
                                currencySettings
                              )
                            : "—"}
                        </Text>
                      );
                    case "shipping":
                      return (
                        <Text
                          size="sm"
                          c="dimmed"
                          style={{ fontVariantNumeric: "tabular-nums" }}
                        >
                          {order.shippingAmount > 0
                            ? formatConvertedCny(
                                order.shippingAmount,
                                currencySettings
                              )
                            : "Free"}
                        </Text>
                      );
                    case "orderDate":
                      return (
                        <Text
                          size="sm"
                          c="dimmed"
                          style={{
                            whiteSpace: "nowrap",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {formatOrderDate(order.orderTime)}
                        </Text>
                      );
                    case "orderSn":
                      return (
                        <CopyChip
                          value={order.orderSn}
                          displayValue={`···${order.orderSn.slice(-6)}`}
                          label="orderSn"
                        />
                      );
                  }
                }}
              />
            )}
          </>
        )}
      </Stack>
    </Paper>
  );
}
