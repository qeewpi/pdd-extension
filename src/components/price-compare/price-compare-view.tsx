import * as React from "react";
import {
  Alert,
  Badge,
  Box,
  Button,
  Checkbox,
  Divider,
  Group,
  Kbd,
  Modal,
  NavLink,
  NumberInput,
  Paper,
  Progress,
  ScrollArea,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
  ThemeIcon,
  Title,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import {
  notifications,
  notificationsStore,
  type NotificationData,
} from "@mantine/notifications";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronSelectorVertical,
  ChevronUp,
  RefreshCw01,
  SearchLg,
  Tag01,
  Trash01,
} from "@untitledui/icons";
import { ColumnVisibilityMenu } from "@/components/column-visibility-menu";
import { IconButton } from "@/components/icon-button";
import { ExternalProductLink } from "@/components/external-product-link";
import type { DataTableSortDescriptor } from "@/components/data-table";
import { ItemThumb } from "@/components/item-thumb";
import { PaginationFooter } from "@/components/pagination-footer";
import {
  ColumnResizeHandle,
  useResizableColumns,
} from "@/hooks/use-resizable-columns";
import { formatConvertedCny, type CurrencySettings } from "@/lib/currency";
import { usePriceCompare } from "@/lib/price-compare-storage";
import { useTextTranslation } from "@/lib/translate";
import { formatRelativeTime } from "@/lib/unit-parser";
import type { TrackedSku } from "@/types/price-compare";

const PRODUCT_ICONS = ["🧴", "🐱", "🧺", "🧻", "🗑️", "📦", "🧼", "🧽"];
const DEFAULT_CATEGORIES = ["Cleaning", "Pets", "Home", "General"];

type CompareColumnId =
  | "item"
  | "price"
  | "unitPrice"
  | "vsLow"
  | "scraped"
  | "actions";

const COMPARE_COLUMNS: {
  id: CompareColumnId;
  label: string;
  allowsSorting?: boolean;
  minWidth?: number;
  defaultWidth?: number;
  resizable?: boolean;
  align?: "left" | "right";
}[] = [
  { id: "item", label: "Brand / Seller / SKU", minWidth: 260 },
  { id: "price", label: "Total", allowsSorting: true, minWidth: 96 },
  { id: "unitPrice", label: "Unit Price", allowsSorting: true, minWidth: 100 },
  { id: "vsLow", label: "vs Low", allowsSorting: true, minWidth: 88 },
  { id: "scraped", label: "Scraped", minWidth: 88 },
  { id: "actions", label: "Actions", minWidth: 64, resizable: false, align: "right" },
];

const DEFAULT_VISIBLE_COMPARE_COLUMNS: CompareColumnId[] = COMPARE_COLUMNS.map(
  (c) => c.id
);

function PriceHistoryChart({
  values,
  atl,
}: {
  values: number[];
  atl: number;
}) {
  const safeValues =
    values.length > 1 ? values : [values[0] ?? atl, values[0] ?? atl];
  const w = 960;
  const h = 180;
  const px = 12;
  const py = 16;
  const min = Math.min(...safeValues, atl) - 0.8;
  const max = Math.max(...safeValues) + 0.8;
  const span = Math.max(0.01, max - min);
  const x = (i: number) => px + (i / (safeValues.length - 1)) * (w - px * 2);
  const y = (v: number) => h - py - ((v - min) / span) * (h - py * 2);
  const pts = safeValues
    .map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(" ");
  const atlY = y(atl).toFixed(1);
  const lx = x(safeValues.length - 1).toFixed(1);
  const ly = y(safeValues[safeValues.length - 1]).toFixed(1);

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: "100%", height: 176, display: "block" }}
      preserveAspectRatio="none"
      aria-label="Price history chart"
    >
      <line
        x1={px}
        y1={atlY}
        x2={w - px}
        y2={atlY}
        stroke="var(--mantine-color-green-6)"
        strokeWidth="1.5"
        strokeDasharray="5 5"
        opacity="0.7"
      />
      <polyline
        fill="none"
        stroke="var(--mantine-color-red-8)"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={pts}
      />
      <circle cx={lx} cy={ly} r="4.5" fill="var(--mantine-color-red-8)" />
    </svg>
  );
}

interface EnrichedSku extends TrackedSku {
  unitPrice: number;
  vsLow: number;
}

export function PriceCompareView({
  currencySettings,
}: {
  currencySettings: CurrencySettings;
}) {
  const fmt = (cny: number) => formatConvertedCny(cny, currencySettings);
  const {
    groups,
    skus,
    isSample,
    status,
    scrapeProgress,
    clearStatus,
    scrapeByQuery,
    cancelScrape,
    updateGroup,
    deleteGroup,
    removeSku,
    removeSkus,
  } = usePriceCompare();

  const [activeGroupId, setActiveGroupId] = React.useState<string>(() => {
    if (typeof window === "undefined") return groups[0]?.id ?? "";
    return localStorage.getItem("pdd-active-product-id") || groups[0]?.id || "";
  });
  React.useEffect(() => {
    if (activeGroupId) {
      localStorage.setItem("pdd-active-product-id", activeGroupId);
    }
  }, [activeGroupId]);

  const [groupSearch, setGroupSearch] = React.useState("");
  const [railOpen, setRailOpen] = React.useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const saved = localStorage.getItem("pdd-sidebar-open");
    return saved === "false" ? false : true;
  });
  React.useEffect(() => {
    localStorage.setItem("pdd-sidebar-open", String(railOpen));
  }, [railOpen]);

  const [search, setSearch] = React.useState("");
  const [activeFilters, setActiveFilters] = React.useState<Set<string>>(
    new Set()
  );
  const [brandFilter, setBrandFilter] = React.useState<string | null>(null);
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  const [selectedRows, setSelectedRows] = React.useState<Set<string>>(
    new Set()
  );
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState<number>(() => {
    if (typeof window === "undefined") return 10;
    const saved = Number(localStorage.getItem("pdd-compare-page-size"));
    return [10, 20, 50].includes(saved) ? saved : 10;
  });
  React.useEffect(() => {
    localStorage.setItem("pdd-compare-page-size", String(pageSize));
  }, [pageSize]);
  const [cmdkOpen, setCmdkOpen] = React.useState(false);
  const [visibleColumns, setVisibleColumns] = React.useState<
    Set<CompareColumnId>
  >(() => {
    if (typeof window === "undefined") {
      return new Set(DEFAULT_VISIBLE_COMPARE_COLUMNS);
    }
    try {
      const saved = localStorage.getItem("pdd-compare-visible-columns");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return new Set(parsed as CompareColumnId[]);
        }
      }
    } catch {
      // ignore
    }
    return new Set(DEFAULT_VISIBLE_COMPARE_COLUMNS);
  });

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "pdd-compare-visible-columns",
        JSON.stringify(Array.from(visibleColumns))
      );
    } catch {
      // ignore
    }
  }, [visibleColumns]);

  const activeColumns = React.useMemo(() => {
    const unit = groups.find((g) => g.id === activeGroupId)?.unit ?? "kg";
    return COMPARE_COLUMNS.filter((c) => visibleColumns.has(c.id)).map((c) =>
      c.id === "unitPrice" ? { ...c, label: `¥/${unit}` } : c
    );
  }, [visibleColumns, groups, activeGroupId]);

  const {
    resizingId,
    startResize,
    resetColumnWidth,
    handleKeyDown,
    getTableMinWidth,
    getColWidth,
  } = useResizableColumns("price-compare", COMPARE_COLUMNS);

  const tableMinWidth = React.useMemo(
    () => Math.max(720, getTableMinWidth(activeColumns, 40)),
    [activeColumns, getTableMinWidth]
  );

  const translationTexts = React.useMemo(() => {
    const out: string[] = [];
    for (const s of skus) {
      if (s.goodsName) out.push(s.goodsName);
      if (s.skuSpec) out.push(s.skuSpec);
      if (s.brand && s.brand !== "PDD Search" && s.brand !== "Unbranded") {
        out.push(s.brand);
      }
      if (s.seller && s.seller !== "PDD Search") {
        out.push(s.seller);
      }
    }
    return out;
  }, [skus]);
  const translation = useTextTranslation(translationTexts);
  const prevTranslatingRef = React.useRef(false);

  React.useEffect(() => {
    if (translation.error) {
      notifications.show({
        id: "translate-status",
        color: "red",
        message: `Translation failed: ${translation.error}`,
      });
    } else if (translation.isTranslating) {
      notifications.show({
        id: "translate-status",
        message: "Translating product and seller names…",
      });
    } else if (prevTranslatingRef.current && translation.enabled) {
      notifications.show({
        id: "translate-status",
        color: "green",
        message: "Translated to English",
      });
    }
    prevTranslatingRef.current = translation.isTranslating;
  }, [translation.isTranslating, translation.error, translation.enabled]);

  const upsertCompareNotification = React.useCallback(
    (data: Omit<NotificationData, "id">) => {
      const state = notificationsStore.getState();
      const exists =
        state.notifications.some((n) => n.id === "compare-status") ||
        state.queue.some((n) => n.id === "compare-status");
      if (exists) {
        notifications.update({ id: "compare-status", ...data });
      } else {
        notifications.show({ id: "compare-status", ...data });
      }
    },
    []
  );

  React.useEffect(() => {
    const isActiveScrape =
      scrapeProgress?.phase === "search" || scrapeProgress?.phase === "enrich";

    if (isActiveScrape && scrapeProgress) {
      const title = scrapeProgress.cancelling
        ? "Cancelling scrape…"
        : scrapeProgress.phase === "search"
          ? "Searching PDD…"
          : `Fetching product details (${scrapeProgress.current}/${scrapeProgress.total})`;
      const pct =
        scrapeProgress.phase === "search" || scrapeProgress.total === 0
          ? 100
          : Math.round((scrapeProgress.current / scrapeProgress.total) * 100);
      const subtitle =
        scrapeProgress.phase === "search"
          ? scrapeProgress.message
          : `${scrapeProgress.query} · ${scrapeProgress.detailed} updated`;

      upsertCompareNotification({
        title,
        message: (
          <Stack gap={6} mt={2}>
            <Group justify="space-between" gap="xs" wrap="nowrap">
              <Text size="xs" c="dimmed" style={{ minWidth: 0 }}>
                {subtitle}
              </Text>
              <Button
                size="compact-xs"
                variant="default"
                disabled={Boolean(scrapeProgress.cancelling)}
                onClick={cancelScrape}
                style={{ flexShrink: 0 }}
              >
                {scrapeProgress.cancelling ? "Cancelling…" : "Cancel"}
              </Button>
            </Group>
            <Progress size="xs" radius="xl" animated value={pct} />
          </Stack>
        ),
        loading: true,
        autoClose: false,
        allowClose: false,
        withCloseButton: false,
        color: undefined,
      });
      return;
    }

    if (!status) return;

    const matchesScrapeTerminal =
      scrapeProgress &&
      scrapeProgress.message === status &&
      (scrapeProgress.phase === "done" ||
        scrapeProgress.phase === "cancelled" ||
        scrapeProgress.phase === "error");

    upsertCompareNotification({
      title: matchesScrapeTerminal
        ? scrapeProgress.phase === "done"
          ? "Scrape complete"
          : scrapeProgress.phase === "cancelled"
            ? "Scrape cancelled"
            : "Scrape failed"
        : undefined,
      message: status,
      loading: false,
      autoClose: 4500,
      allowClose: true,
      withCloseButton: true,
      color: matchesScrapeTerminal
        ? scrapeProgress.phase === "done"
          ? "green"
          : scrapeProgress.phase === "cancelled"
            ? "yellow"
            : "red"
        : undefined,
      onClose: clearStatus,
    });
  }, [status, scrapeProgress, clearStatus, upsertCompareNotification, cancelScrape]);

  const handleToggleTranslation = React.useCallback(() => {
    const next = !translation.enabled;
    translation.toggle();
    notifications.show({
      id: "translate-status",
      message: next
        ? "Showing English translations"
        : "Showing original Chinese",
    });
  }, [translation]);

  const [cmdkQuery, setCmdkQuery] = React.useState("");
  const [scrapeModalOpen, setScrapeModalOpen] = React.useState(false);
  const [scrapeQuery, setScrapeQuery] = React.useState("");
  const [scrapeMin, setScrapeMin] = React.useState<string | number>(5);
  const [scrapeMax, setScrapeMax] = React.useState<string | number>(20);
  const [scrapeAdditionalData, setScrapeAdditionalData] = React.useState(true);
  const [isScrapingQuery, setIsScrapingQuery] = React.useState(false);
  const [editingGroupId, setEditingGroupId] = React.useState<string | null>(
    null
  );
  const [editName, setEditName] = React.useState("");
  const [editCategory, setEditCategory] = React.useState("General");
  const [editIcon, setEditIcon] = React.useState("📦");
  const [confirmDeleteSku, setConfirmDeleteSku] = React.useState<{
    key: string;
    label: string;
  } | null>(null);
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = React.useState<
    string | null
  >(null);
  const [confirmDeleteBulkKeys, setConfirmDeleteBulkKeys] = React.useState<
    string[] | null
  >(null);
  const [sortDescriptor, setSortDescriptor] =
    React.useState<DataTableSortDescriptor>({
      column: "unitPrice",
      direction: "ascending",
    });

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdkOpen((v) => !v);
        setCmdkQuery("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openEditModal = (id: string) => {
    const g = groups.find((x) => x.id === id);
    if (!g) return;
    setEditingGroupId(id);
    setEditName(g.name);
    setEditCategory(g.category || "General");
    setEditIcon(g.icon || "📦");
  };

  const handleSaveEdit = () => {
    if (!editingGroupId) return;
    const trimmed = editName.trim();
    if (trimmed) {
      void updateGroup(editingGroupId, {
        name: trimmed,
        category: editCategory.trim() || "General",
        icon: editIcon,
      });
    }
    setEditingGroupId(null);
  };

  const handleSort = (columnId: CompareColumnId) => {
    setSortDescriptor((prev) => ({
      column: columnId,
      direction:
        prev.column === columnId && prev.direction === "ascending"
          ? "descending"
          : "ascending",
    }));
  };

  const activeGroup =
    groups.find((g) => g.id === activeGroupId) ?? groups[0] ?? null;

  const groupSkus: EnrichedSku[] = React.useMemo(() => {
    if (!activeGroup) return [];
    return skus
      .filter((s) => s.groupId === activeGroup.id)
      .map((s) => ({
        ...s,
        unitPrice: s.quantity > 0 ? s.currentPrice / s.quantity : s.currentPrice,
        vsLow:
          s.lowestPrice > 0
            ? ((s.currentPrice - s.lowestPrice) / s.lowestPrice) * 100
            : 0,
      }));
  }, [skus, activeGroup]);

  const bestSku = React.useMemo(() => {
    if (groupSkus.length === 0) return null;
    return [...groupSkus].sort((a, b) => a.unitPrice - b.unitPrice)[0];
  }, [groupSkus]);

  const availableBrands = React.useMemo(() => {
    const set = new Set<string>();
    for (const s of groupSkus) {
      const b = s.brand?.trim();
      if (b && b !== "PDD Search" && b !== "Unbranded") set.add(b);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [groupSkus]);

  const availableServices = React.useMemo(() => {
    const BUILTIN_DUPES = new Set([
      "free shipping",
      "24-hour shipping",
      "24h shipping",
      "shipping within 24 hours",
    ]);
    const set = new Set<string>();
    for (const s of groupSkus) {
      for (const svc of s.services ?? []) {
        const trimmed = svc.trim();
        if (trimmed && !BUILTIN_DUPES.has(trimmed.toLowerCase())) {
          set.add(trimmed);
        }
      }
    }
    return Array.from(set);
  }, [groupSkus]);

  const toggleFilter = (key: string) => {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const hasActiveFilters = activeFilters.size > 0 || Boolean(brandFilter);

  const filteredRows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = groupSkus.filter((s) => {
      if (
        q &&
        !`${s.brand} ${s.seller} ${s.skuSpec} ${s.goodsName}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      if (brandFilter && s.brand !== brandFilter) return false;
      if (activeFilters.size > 0) {
        let matchedAny = false;
        for (const f of activeFilters) {
          if (f === "freeShipping" && s.freeShipping) {
            matchedAny = true;
            break;
          }
          if (f === "isOfficial" && s.isOfficial) {
            matchedAny = true;
            break;
          }
          if (f === "isMegaSave" && s.isMegaSave) {
            matchedAny = true;
            break;
          }
          if (f === "isBrand" && s.isBrand) {
            matchedAny = true;
            break;
          }
          if (f === "ship24h" && s.ship24h) {
            matchedAny = true;
            break;
          }
          if (
            f !== "freeShipping" &&
            f !== "isOfficial" &&
            f !== "isMegaSave" &&
            f !== "isBrand" &&
            f !== "ship24h" &&
            (s.services ?? []).includes(f)
          ) {
            matchedAny = true;
            break;
          }
        }
        if (!matchedAny) return false;
      }
      return true;
    });
    const col = String(sortDescriptor.column ?? "unitPrice");
    const dir = sortDescriptor.direction === "descending" ? -1 : 1;
    return list.sort((a, b) => {
      if (col === "price") return (a.currentPrice - b.currentPrice) * dir;
      if (col === "vsLow") return (a.vsLow - b.vsLow) * dir;
      return (a.unitPrice - b.unitPrice) * dir;
    });
  }, [groupSkus, search, brandFilter, activeFilters, sortDescriptor]);

  const filteredGroups = React.useMemo(() => {
    const q = groupSearch.trim().toLowerCase();
    return groups.filter((g) => !q || g.name.toLowerCase().includes(q));
  }, [groups, groupSearch]);

  // Reset to page 1 when filters, search, sort, or active product change
  React.useEffect(() => {
    setPage(1);
  }, [activeGroupId, search, activeFilters, brandFilter, sortDescriptor]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const paginatedRows = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, safePage, pageSize]);

  const allSelected =
    paginatedRows.length > 0 &&
    paginatedRows.every((r) => selectedRows.has(r.key));
  const someSelected =
    paginatedRows.some((r) => selectedRows.has(r.key)) && !allSelected;

  const toggleAllRows = () => {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const r of paginatedRows) next.delete(r.key);
      } else {
        for (const r of paginatedRows) next.add(r.key);
      }
      return next;
    });
  };

  const toggleRowSelection = (key: string) => {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectedSku = selectedKey
    ? groupSkus.find((s) => s.key === selectedKey) ?? null
    : null;

  const scrapeModal = (
    <Modal
      opened={scrapeModalOpen}
      onClose={() => setScrapeModalOpen(false)}
      title="Scrape Product Search"
      centered
      size="sm"
    >
      <Stack gap="sm">
        <Text size="xs" c="dimmed">
          Opens PDD search in the background and saves matching listings.
        </Text>
        <TextInput
          data-autofocus
          label="Product / Search Query"
          placeholder="e.g. dishwashing liquid"
          value={scrapeQuery}
          onChange={(e) => setScrapeQuery(e.currentTarget.value)}
        />
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="xs">
          <NumberInput
            label="Min listings"
            min={1}
            max={100}
            value={scrapeMin}
            onChange={setScrapeMin}
          />
          <NumberInput
            label="Max listings"
            min={1}
            max={100}
            value={scrapeMax}
            onChange={setScrapeMax}
          />
        </SimpleGrid>
        <Paper withBorder p="sm" radius="md">
          <Checkbox
            checked={scrapeAdditionalData}
            onChange={(e) => setScrapeAdditionalData(e.currentTarget.checked)}
            label="Verify variations & checkout prices"
            description="Checks each product for selectable variations. Uses the base price only when an item has no variations to select; skips unverified tease prices."
          />
        </Paper>
        <Group justify="flex-end" gap="xs" mt="xs" wrap="wrap">
          <Button
            variant="default"
            size="sm"
            onClick={() => setScrapeModalOpen(false)}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={isScrapingQuery}
            onClick={() => {
              const minVal = Math.max(1, Number(scrapeMin) || 1);
              const maxVal = Math.max(minVal, Number(scrapeMax) || 20);
              setScrapeModalOpen(false);
              setIsScrapingQuery(true);
              void scrapeByQuery(
                scrapeQuery,
                minVal,
                maxVal,
                scrapeAdditionalData
              ).finally(() => {
                setIsScrapingQuery(false);
              });
            }}
          >
            Start Scrape
          </Button>
        </Group>
      </Stack>
    </Modal>
  );

  // Detail View
  if (selectedSku && activeGroup) {
    const isAtl = selectedSku.vsLow <= 0.01;
    return (
      <Stack gap="md">
        <Group justify="space-between" wrap="wrap">
          <Button
            size="sm"
            variant="default"
            leftSection={<ArrowLeft size={16} />}
            onClick={() => setSelectedKey(null)}
          >
            Back to {activeGroup.name}
          </Button>
          <Button
            component="a"
            href={selectedSku.url}
            target="_blank"
            rel="noopener noreferrer"
            size="sm"
            variant="default"
            rightSection={<ArrowUpRight size={16} />}
          >
            Open on PDD
          </Button>
        </Group>

        <Paper withBorder radius="md" p="lg">
          <Stack gap="lg">
            <Group justify="space-between" align="flex-start" wrap="wrap">
              <Stack gap={4} style={{ minWidth: 0 }}>
                <Group gap="xs" wrap="wrap">
                  <Badge size="sm" variant="light" color="gray">
                    {selectedSku.brand}
                  </Badge>
                  <Text
                    size="xs"
                    c="dimmed"
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    goodsID: {selectedSku.goodsId} · skuID: {selectedSku.skuId}
                  </Text>
                </Group>
                <Title order={4}>{selectedSku.skuSpec}</Title>
                <Text size="sm" c="dimmed">
                  {translation.getText(selectedSku.seller)}
                  {selectedSku.soldTip ? ` · ${selectedSku.soldTip}` : ""}
                  {selectedSku.promoLabel ? ` · ${selectedSku.promoLabel}` : ""}
                </Text>
              </Stack>

              <Badge
                size="sm"
                variant="light"
                color={isAtl || selectedSku.vsLow <= 8 ? "green" : "yellow"}
              >
                {isAtl
                  ? "All-Time Low"
                  : `+${selectedSku.vsLow.toFixed(1)}% vs Low`}
              </Badge>
            </Group>

            <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
              <Paper withBorder radius="md" p="sm">
                <Text size="xs" c="dimmed">
                  Current Price
                </Text>
                <Text
                  size="xl"
                  fw={600}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {fmt(selectedSku.currentPrice)}
                </Text>
                <Text
                  size="xs"
                  c="dimmed"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {fmt(selectedSku.unitPrice)}/{selectedSku.unit}
                </Text>
              </Paper>

              <Paper withBorder radius="md" p="sm">
                <Text size="xs" c="dimmed">
                  All-Time Low
                </Text>
                <Text
                  size="xl"
                  fw={600}
                  c="green"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {fmt(selectedSku.lowestPrice)}
                </Text>
                <Text
                  size="xs"
                  c="dimmed"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {fmt(
                    selectedSku.lowestPrice / Math.max(0.01, selectedSku.quantity)
                  )}
                  /{selectedSku.unit}
                </Text>
              </Paper>

              <Paper withBorder radius="md" p="sm">
                <Text size="xs" c="dimmed">
                  Highest Seen
                </Text>
                <Text
                  size="xl"
                  fw={600}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {fmt(selectedSku.highestPrice)}
                </Text>
                <Text
                  size="xs"
                  c="dimmed"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  Line {fmt(selectedSku.linePrice)}
                </Text>
              </Paper>

              <Paper withBorder radius="md" p="sm">
                <Text size="xs" c="dimmed">
                  Last Scraped
                </Text>
                <Text size="xl" fw={600}>
                  {formatRelativeTime(selectedSku.lastScrapedAt)}
                </Text>
                <Text size="xs" c="dimmed">
                  {selectedSku.multiBuyLabel || "Single item"}
                </Text>
              </Paper>
            </SimpleGrid>

            <Paper withBorder radius="md" p="md">
              <Group justify="space-between" mb="xs">
                <Text size="xs" fw={600}>
                  Price History (¥)
                </Text>
                <Text
                  size="xs"
                  c="dimmed"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  Dashed green = All-Time Low (¥
                  {selectedSku.lowestPrice.toFixed(2)})
                </Text>
              </Group>
              <PriceHistoryChart
                values={selectedSku.history.map((p) => p.price)}
                atl={selectedSku.lowestPrice}
              />
            </Paper>
          </Stack>
        </Paper>
      </Stack>
    );
  }

  // Empty State
  if (groups.length === 0) {
    return (
      <Paper withBorder radius="md" px="lg" py={64}>
        <Stack align="center" gap="sm">
          <ThemeIcon size="xl" radius="xl" variant="light">
            <SearchLg size={22} />
          </ThemeIcon>
          <Title order={4}>No price comparisons yet</Title>
          <Text size="sm" c="dimmed" ta="center" maw={440}>
            Open a PDD product page or search results tab and scrape items from
            the extension popup to start comparing unit prices.
          </Text>
          <Button
            mt="xs"
            leftSection={<RefreshCw01 size={16} />}
            onClick={() => {
              setScrapeQuery("");
              setScrapeModalOpen(true);
            }}
          >
            Scrape Product
          </Button>
        </Stack>
        {scrapeModal}
      </Paper>
    );
  }

  return (
    <Paper
      withBorder
      radius="md"
      style={{ display: "flex", minHeight: 520, overflow: "hidden" }}
    >
      {/* Collapsible Product Rail */}
      <Box
        component="aside"
        w={railOpen ? 260 : 56}
        style={{
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          borderRight: "1px solid var(--mantine-color-default-border)",
          transition: "width 150ms ease",
        }}
      >
        {railOpen ? (
          <>
            <Stack
              gap="xs"
              p="sm"
              style={{
                borderBottom: "1px solid var(--mantine-color-default-border)",
              }}
            >
              <Group justify="space-between" wrap="nowrap">
                <Text size="xs" fw={600} tt="uppercase" c="dimmed">
                  Products ({groups.length})
                </Text>
                <IconButton
                  label="Collapse sidebar"
                  customIcon={<ChevronLeft size={14} />}
                  iconExceptionReason="Sidebar collapse control in rail header"
                  variant="default"
                  size="sm"
                  onClick={() => setRailOpen(false)}
                />
              </Group>
              <TextInput
                size="xs"
                aria-label="Search products"
                placeholder="Search products…"
                leftSection={<SearchLg size={14} />}
                value={groupSearch}
                onChange={(e) => setGroupSearch(e.currentTarget.value)}
              />
            </Stack>

            <ScrollArea style={{ flex: 1 }}>
              <Stack gap="xs" p="xs">
                {Array.from(
                  new Set(filteredGroups.map((g) => g.category || "General"))
                ).map((cat, idx) => (
                  <Stack key={cat} gap={2}>
                    {idx > 0 && <Divider my={4} />}
                    <Text size="xs" fw={600} tt="uppercase" c="dimmed" px="xs">
                      {cat}
                    </Text>
                    {filteredGroups
                      .filter((g) => (g.category || "General") === cat)
                      .map((g) => {
                        const active = g.id === activeGroup?.id;
                        const count = skus.filter(
                          (s) => s.groupId === g.id
                        ).length;
                        return (
                          <NavLink
                            key={g.id}
                            active={active}
                            label={g.name}
                            leftSection={
                              g.icon ? (
                                <Text size="sm">{g.icon}</Text>
                              ) : (
                                <Tag01 size={14} />
                              )
                            }
                            rightSection={
                              <Group gap={4} wrap="nowrap">
                                <Badge
                                  variant="light"
                                  size="xs"
                                  color="gray"
                                  style={{ fontVariantNumeric: "tabular-nums" }}
                                >
                                  {count}
                                </Badge>
                                <IconButton
                                  icon="edit"
                                  iconSize={12}
                                  label={`Edit ${g.name}`}
                                  variant="subtle"
                                  size="xs"
                                  color="gray"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditModal(g.id);
                                  }}
                                />
                              </Group>
                            }
                            onClick={() => {
                              setActiveGroupId(g.id);
                              setSelectedKey(null);
                            }}
                          />
                        );
                      })}
                  </Stack>
                ))}
                {filteredGroups.length === 0 && (
                  <Text size="xs" c="dimmed" px="xs" py="sm">
                    No matching products
                  </Text>
                )}
              </Stack>
            </ScrollArea>
          </>
        ) : (
          <Stack align="center" gap="xs" py="sm">
            <IconButton
              label="Expand sidebar"
              customIcon={<ChevronRight size={16} />}
              iconExceptionReason="Sidebar expand control in collapsed slim rail"
              variant="default"
              size="md"
              onClick={() => setRailOpen(true)}
            />
            {groups.map((g) => {
              const active = g.id === activeGroup?.id;
              const count = skus.filter((s) => s.groupId === g.id).length;
              return (
                <IconButton
                  key={g.id}
                  label={`${g.name} (${count})`}
                  tooltipPosition="right"
                  customIcon={
                    <Text size="sm">
                      {g.icon || g.name.charAt(0).toUpperCase()}
                    </Text>
                  }
                  iconExceptionReason="User-selected product emoji or monogram in collapsed rail"
                  variant={active ? "light" : "subtle"}
                  size="md"
                  onClick={() => {
                    setActiveGroupId(g.id);
                    setSelectedKey(null);
                  }}
                />
              );
            })}
          </Stack>
        )}
      </Box>

      {/* Main Comparison Stage */}
      <Stack gap="md" p="lg" style={{ flex: 1, minWidth: 0 }}>
        <Group justify="space-between" wrap="wrap" gap="sm">
          <Group gap="xs" wrap="wrap">
            <Title order={4}>{activeGroup?.name ?? "Price Comparison"}</Title>
            <Text
              size="xs"
              c="dimmed"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {groupSkus.length} SKUs
            </Text>
            {isSample && (
              <Badge size="sm" variant="light" color="gray">
                Sample data
              </Badge>
            )}
          </Group>

          <Group gap="xs" wrap="nowrap">
            <Button
              size="sm"
              variant="default"
              leftSection={<SearchLg size={16} />}
              rightSection={<Kbd size="xs">Ctrl+K</Kbd>}
              onClick={() => {
                setCmdkQuery("");
                setCmdkOpen(true);
              }}
            >
              Search
            </Button>
            <Button
              size="sm"
              disabled={isScrapingQuery}
              aria-busy={isScrapingQuery}
              leftSection={
                <RefreshCw01
                  size={16}
                  className={isScrapingQuery ? "pdd-icon-spin" : undefined}
                />
              }
              onClick={() => {
                setScrapeQuery(activeGroup?.name || "");
                setScrapeModalOpen(true);
              }}
            >
              Scrape
            </Button>
          </Group>
        </Group>

        {/* Best Buy Banner */}
        {bestSku && activeGroup && (
          <Alert color="green" variant="light" radius="md">
            <Group justify="space-between" gap="md" wrap="nowrap">
              <Group gap="xs" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
                <Badge
                  size="sm"
                  color="green"
                  style={{ flexShrink: 0 }}
                >
                  Best Buy
                </Badge>
                <Box style={{ minWidth: 0, flex: 1 }}>
                  <ExternalProductLink
                    href={bestSku.url}
                    fw={600}
                  >
                    {(() => {
                      const hasBrand =
                        bestSku.brand &&
                        bestSku.brand !== "PDD Search" &&
                        bestSku.brand !== "Unbranded";
                      if (hasBrand) {
                        return `${translation.getText(bestSku.brand)} — ${translation.getText(bestSku.skuSpec)}`;
                      }
                      if (
                        bestSku.skuSpec &&
                        bestSku.goodsName &&
                        bestSku.skuSpec.trim() !== bestSku.goodsName.trim()
                      ) {
                        return `${translation.getText(bestSku.skuSpec)} — ${translation.getText(bestSku.goodsName)}`;
                      }
                      return translation.getText(bestSku.skuSpec || bestSku.goodsName);
                    })()}
                  </ExternalProductLink>
                  {bestSku.seller && bestSku.seller !== "PDD Search" && (
                    <Text span size="sm" c="dimmed">
                      {" "}
                      · {translation.getText(bestSku.seller)}
                      {bestSku.promoLabel ? ` · ${bestSku.promoLabel}` : ""}
                    </Text>
                  )}
                </Box>
              </Group>
              <Text
                size="sm"
                fw={600}
                c="green"
                style={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}
              >
                {fmt(bestSku.unitPrice)}/{activeGroup.unit}
              </Text>
            </Group>
          </Alert>
        )}

        {/* Comparison Table Card */}
        <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
          <Group justify="space-between" gap="md" px="md" py="sm" wrap="wrap">
            <Stack gap={2}>
              <Group gap="xs">
                <Title order={5}>{activeGroup?.name ?? "Price Compare"}</Title>
                <Badge variant="light" size="sm">
                  {hasActiveFilters || search.trim()
                    ? `${filteredRows.length} / ${groupSkus.length} SKUs`
                    : `${groupSkus.length} SKUs`}
                </Badge>
              </Group>
              <Text size="xs" c="dimmed">
                Click column headers to sort · Click any row for price history
              </Text>
            </Stack>

            <Group gap="xs" wrap="wrap">
              <SegmentedControl
                size="xs"
                value={translation.enabled ? "en" : "cn"}
                disabled={skus.length === 0}
                onChange={(val) => {
                  if (val === "en" && !translation.enabled) {
                    handleToggleTranslation();
                  } else if (val === "cn" && translation.enabled) {
                    handleToggleTranslation();
                  }
                }}
                data={[
                  { label: "CN", value: "cn" },
                  { label: "EN", value: "en" },
                ]}
              />
              <ColumnVisibilityMenu
                columns={COMPARE_COLUMNS}
                visibleColumns={visibleColumns}
                defaultColumns={DEFAULT_VISIBLE_COMPARE_COLUMNS}
                onChange={setVisibleColumns}
              />
              <TextInput
                size="xs"
                w={220}
                aria-label="Search compared SKUs"
                placeholder="Search brand, seller, SKU…"
                leftSection={<SearchLg size={14} />}
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
              />
            </Group>
          </Group>

          <Divider />

          {/* Filter Chips & Brand Select */}
          <Group gap="xs" px="md" py="xs" wrap="wrap">
            {[
              { key: "freeShipping", label: "Free shipping" },
              { key: "isOfficial", label: "Official" },
              { key: "isMegaSave", label: "Mega Save" },
              { key: "isBrand", label: "Brand" },
              { key: "ship24h", label: "24h shipping" },
              ...availableServices.map((svc) => ({ key: svc, label: svc })),
            ].map((chip) => {
              const active = activeFilters.has(chip.key);
              return (
                <Button
                  key={chip.key}
                  size="compact-xs"
                  variant={active ? "light" : "default"}
                  onClick={() => toggleFilter(chip.key)}
                >
                  {chip.label}
                </Button>
              );
            })}

            {availableBrands.length > 0 && (
              <Select
                size="xs"
                w={160}
                clearable
                aria-label="Filter by brand"
                placeholder="All brands"
                value={brandFilter}
                onChange={setBrandFilter}
                data={availableBrands}
              />
            )}

            {hasActiveFilters && (
              <Button
                size="compact-xs"
                variant="subtle"
                color="gray"
                onClick={() => {
                  setActiveFilters(new Set());
                  setBrandFilter(null);
                }}
              >
                Clear filters
              </Button>
            )}
          </Group>

          {/* Selection Action Bar */}
          {selectedRows.size > 0 && (
            <>
              <Divider />
              <Group
                justify="space-between"
                px="md"
                py="xs"
                bg="var(--mantine-color-default-hover)"
              >
                <Group gap="sm">
                  <Text
                    size="xs"
                    fw={600}
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {selectedRows.size} selected
                  </Text>
                  <Button
                    size="compact-xs"
                    variant="subtle"
                    color="gray"
                    onClick={() => setSelectedRows(new Set())}
                  >
                    Clear
                  </Button>
                </Group>
                <Button
                  size="compact-xs"
                  color="red"
                  variant="light"
                  leftSection={<Trash01 size={14} />}
                  onClick={() =>
                    setConfirmDeleteBulkKeys(Array.from(selectedRows))
                  }
                >
                  Delete
                </Button>
              </Group>
            </>
          )}

          <Divider />

          {filteredRows.length === 0 ? (
            <Stack align="center" gap="xs" py="xl" px="md">
              <ThemeIcon size="lg" radius="xl" variant="light" color="gray">
                <SearchLg size={18} />
              </ThemeIcon>
              <Text size="sm" fw={600}>
                No matching listings
              </Text>
              <Text size="xs" c="dimmed" ta="center" maw={360}>
                Open a PDD product page or search results tab and click Scrape
                to add listings.
              </Text>
            </Stack>
          ) : (
            <Table.ScrollContainer minWidth={tableMinWidth}>
              <Table
                aria-label="Price comparison table"
                highlightOnHover
                verticalSpacing="xs"
                horizontalSpacing="md"
                style={{ width: "100%", tableLayout: "fixed" }}
              >
                <colgroup>
                  <col style={{ width: 40 }} />
                  {activeColumns.map((column) => {
                    const w = getColWidth(column, activeColumns, "item");
                    return (
                      <col
                        key={column.id}
                        style={w !== undefined ? { width: w } : undefined}
                      />
                    );
                  })}
                </colgroup>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th style={{ width: 40 }}>
                      <Checkbox
                        size="xs"
                        checked={allSelected}
                        indeterminate={someSelected}
                        onChange={toggleAllRows}
                        aria-label="Select all rows"
                      />
                    </Table.Th>
                    {activeColumns.map((column) => {
                      const isSorted = sortDescriptor.column === column.id;
                      const canResize = column.resizable !== false;
                      return (
                        <Table.Th
                          key={column.id}
                          style={{
                            position: "relative",
                            minWidth: column.minWidth,
                            textAlign: column.align ?? "left",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                          }}
                        >
                          {column.allowsSorting ? (
                            <UnstyledButton
                              onClick={() => handleSort(column.id)}
                              style={{ width: "100%" }}
                            >
                              <Group gap={4} wrap="nowrap">
                                <Text size="xs" fw={600} c="dimmed" truncate="end">
                                  {column.label}
                                </Text>
                                {isSorted ? (
                                  sortDescriptor.direction === "descending" ? (
                                    <ChevronDown size={14} />
                                  ) : (
                                    <ChevronUp size={14} />
                                  )
                                ) : (
                                  <ChevronSelectorVertical size={14} />
                                )}
                              </Group>
                            </UnstyledButton>
                          ) : (
                            <Text size="xs" fw={600} c="dimmed" truncate="end">
                              {column.id === "actions" ? "" : column.label}
                            </Text>
                          )}
                          {canResize && (
                            <ColumnResizeHandle
                              label={column.label}
                              isResizing={resizingId === column.id}
                              onPointerDown={(e) =>
                                startResize(e, column.id, column.minWidth)
                              }
                              onDoubleClick={() => resetColumnWidth(column.id)}
                              onKeyDown={(e) =>
                                handleKeyDown(e, column.id, column.minWidth)
                              }
                            />
                          )}
                        </Table.Th>
                      );
                    })}
                  </Table.Tr>
                </Table.Thead>

                <Table.Tbody>
                  {paginatedRows.map((item) => {
                    const isBest = bestSku?.key === item.key;
                    const isAtl = item.vsLow <= 0.01;
                    const isChecked = selectedRows.has(item.key);
                    const displayTitle = (() => {
                      const hasBrand =
                        item.brand &&
                        item.brand !== "PDD Search" &&
                        item.brand !== "Unbranded";
                      if (hasBrand) {
                        return `${translation.getText(item.brand)} — ${translation.getText(item.skuSpec)}`;
                      }
                      if (
                        item.skuSpec &&
                        item.goodsName &&
                        item.skuSpec.trim() !== item.goodsName.trim()
                      ) {
                        return `${translation.getText(item.skuSpec)} — ${translation.getText(item.goodsName)}`;
                      }
                      return translation.getText(item.skuSpec || item.goodsName);
                    })();

                    return (
                      <Table.Tr
                        key={item.key}
                        onClick={() => setSelectedKey(item.key)}
                        style={{ cursor: "pointer" }}
                      >
                        <Table.Td onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            size="xs"
                            checked={isChecked}
                            onChange={() => toggleRowSelection(item.key)}
                            aria-label={`Select ${item.skuSpec}`}
                          />
                        </Table.Td>
                        {activeColumns.map((column) => {
                          switch (column.id) {
                            case "item":
                              return (
                                <Table.Td key={column.id}>
                                  <Group gap="sm" wrap="nowrap" align="center">
                                    <ItemThumb
                                      src={item.thumbUrl}
                                      alt={displayTitle || "Product"}
                                      size="lg"
                                    />
                                    <Stack gap={4} style={{ minWidth: 0, flex: 1 }}>
                                      <Tooltip label={displayTitle} openDelay={250}>
                                        <ExternalProductLink
                                          href={item.url}
                                          lineClamp={2}
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          {displayTitle}
                                        </ExternalProductLink>
                                      </Tooltip>
                                      <Text size="xs" c="dimmed">
                                        {translation.getText(item.seller)}
                                        {item.promoLabel
                                          ? ` · ${item.promoLabel}`
                                          : ""}
                                        {item.soldTip ? ` · ${item.soldTip}` : ""}
                                      </Text>
                                      <Group gap={4} wrap="wrap">
                                        {isBest && (
                                          <Badge
                                            size="xs"
                                            variant="light"
                                            color="green"
                                          >
                                            Cheapest
                                          </Badge>
                                        )}
                                        {item.quantity > 0 && item.unit && (
                                          <Badge
                                            size="xs"
                                            variant="light"
                                            color="gray"
                                            style={{
                                              fontVariantNumeric: "tabular-nums",
                                            }}
                                          >
                                            {`${item.quantity}${item.unit}`}
                                          </Badge>
                                        )}
                                        {item.freeShipping && (
                                          <Badge
                                            size="xs"
                                            variant="light"
                                            color="blue"
                                          >
                                            Free shipping
                                          </Badge>
                                        )}
                                        {item.isOfficial && (
                                          <Badge
                                            size="xs"
                                            variant="light"
                                            color="yellow"
                                          >
                                            Official
                                          </Badge>
                                        )}
                                        {item.isMegaSave && (
                                          <Badge
                                            size="xs"
                                            variant="light"
                                            color="red"
                                          >
                                            Mega Save
                                          </Badge>
                                        )}
                                        {item.isBrand && (
                                          <Badge
                                            size="xs"
                                            variant="light"
                                            color="gray"
                                          >
                                            Brand
                                          </Badge>
                                        )}
                                        {item.ship24h && (
                                          <Badge
                                            size="xs"
                                            variant="light"
                                            color="green"
                                          >
                                            24h
                                          </Badge>
                                        )}
                                      </Group>
                                    </Stack>
                                  </Group>
                                </Table.Td>
                              );
                            case "price":
                              return (
                                <Table.Td
                                  key={column.id}
                                  style={{ whiteSpace: "nowrap" }}
                                >
                                  <Text
                                    size="sm"
                                    fw={500}
                                    style={{ fontVariantNumeric: "tabular-nums" }}
                                  >
                                    {fmt(item.currentPrice)}
                                  </Text>
                                  {item.linePrice > item.currentPrice && (
                                    <Text
                                      size="xs"
                                      c="dimmed"
                                      td="line-through"
                                      style={{ fontVariantNumeric: "tabular-nums" }}
                                    >
                                      {fmt(item.linePrice)}
                                    </Text>
                                  )}
                                </Table.Td>
                              );
                            case "unitPrice":
                              return (
                                <Table.Td
                                  key={column.id}
                                  style={{ whiteSpace: "nowrap" }}
                                >
                                  <Text
                                    size="sm"
                                    fw={600}
                                    c={isBest ? "green" : undefined}
                                    style={{ fontVariantNumeric: "tabular-nums" }}
                                  >
                                    {fmt(item.unitPrice)}/{item.unit}
                                  </Text>
                                </Table.Td>
                              );
                            case "vsLow":
                              return (
                                <Table.Td
                                  key={column.id}
                                  style={{ whiteSpace: "nowrap" }}
                                >
                                  <Badge
                                    size="sm"
                                    variant="light"
                                    color={
                                      isAtl || item.vsLow <= 8
                                        ? "green"
                                        : "yellow"
                                    }
                                    style={{ fontVariantNumeric: "tabular-nums" }}
                                  >
                                    {isAtl
                                      ? "Lowest"
                                      : `+${item.vsLow.toFixed(1)}%`}
                                  </Badge>
                                </Table.Td>
                              );
                            case "scraped":
                              return (
                                <Table.Td
                                  key={column.id}
                                  style={{ whiteSpace: "nowrap" }}
                                >
                                  <Text size="xs" c="dimmed">
                                    {formatRelativeTime(item.lastScrapedAt)}
                                  </Text>
                                </Table.Td>
                              );
                            case "actions":
                              return (
                                <Table.Td
                                  key={column.id}
                                  style={{ textAlign: "right" }}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <IconButton
                                    icon="delete"
                                    label={`Remove ${item.skuSpec}`}
                                    variant="subtle"
                                    color="gray"
                                    size="sm"
                                    onClick={() =>
                                      setConfirmDeleteSku({
                                        key: item.key,
                                        label: `${item.brand} — ${item.skuSpec}`,
                                      })
                                    }
                                  />
                                </Table.Td>
                              );
                          }
                        })}
                      </Table.Tr>
                    );
                  })}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
          <PaginationFooter
            totalItems={filteredRows.length}
            noun="SKUs"
            page={safePage}
            pageSize={pageSize}
            pageSizeOptions={[10, 20, 50]}
            onPageChange={setPage}
            onPageSizeChange={(next) => {
              setPageSize(next);
              setPage(1);
            }}
            withDivider
          />
        </Paper>
      </Stack>

      {/* Edit Product Modal */}
      <Modal
        opened={Boolean(editingGroupId)}
        onClose={() => setEditingGroupId(null)}
        title="Edit Product"
        centered
        size="sm"
      >
        <Stack gap="sm">
          <TextInput
            label="Product name"
            value={editName}
            onChange={(e) => setEditName(e.currentTarget.value)}
          />
          <TextInput
            label="Category"
            placeholder="Type or pick a category…"
            value={editCategory}
            onChange={(e) => setEditCategory(e.currentTarget.value)}
          />
          <Group gap={4} wrap="wrap">
            {Array.from(
              new Set([
                ...DEFAULT_CATEGORIES,
                ...groups.map((g) => g.category || "General"),
              ])
            ).map((c) => (
              <Button
                key={c}
                size="compact-xs"
                variant={editCategory === c ? "light" : "default"}
                onClick={() => setEditCategory(c)}
              >
                {c}
              </Button>
            ))}
          </Group>

          <Stack gap={4}>
            <Text size="xs" fw={500}>
              Icon
            </Text>
            <SimpleGrid cols={{ base: 5, xs: 9 }} spacing="xs">
              {PRODUCT_ICONS.map((ic) => (
                <IconButton
                  key={ic}
                  label={`Select icon ${ic}`}
                  customIcon={<Text size="md">{ic}</Text>}
                  iconExceptionReason="Emoji picker option button"
                  variant={editIcon === ic ? "light" : "default"}
                  size="lg"
                  onClick={() => setEditIcon(ic)}
                />
              ))}
              <TextInput
                size="xs"
                aria-label="Custom emoji icon"
                placeholder="+"
                maxLength={8}
                value={PRODUCT_ICONS.includes(editIcon) ? "" : editIcon}
                onChange={(e) => {
                  const val = e.currentTarget.value.trim();
                  if (val) setEditIcon(val);
                }}
              />
            </SimpleGrid>
          </Stack>

          <Group justify="space-between" mt="xs" wrap="wrap" gap="xs">
            <Button
              variant="subtle"
              color="red"
              size="sm"
              leftSection={<Trash01 size={14} />}
              onClick={() => {
                const id = editingGroupId;
                setEditingGroupId(null);
                setConfirmDeleteGroupId(id);
              }}
            >
              Delete
            </Button>
            <Group gap="xs">
              <Button
                variant="default"
                size="sm"
                onClick={() => setEditingGroupId(null)}
              >
                Cancel
              </Button>
              <Button size="sm" onClick={handleSaveEdit}>
                Save
              </Button>
            </Group>
          </Group>
        </Stack>
      </Modal>

      {/* Confirm Delete Product Modal */}
      <Modal
        opened={Boolean(confirmDeleteGroupId)}
        onClose={() => setConfirmDeleteGroupId(null)}
        title="Delete product?"
        centered
        size="sm"
      >
        <Stack gap="md">
          <Text size="sm" c="dimmed" style={{ overflowWrap: "anywhere" }}>
            This will remove{" "}
            <Text span fw={600} c="var(--mantine-color-text)">
              {groups.find((g) => g.id === confirmDeleteGroupId)?.name}
            </Text>{" "}
            and all of its scraped listings.
          </Text>
          <Group justify="flex-end" gap="xs" wrap="wrap">
            <Button
              variant="default"
              size="sm"
              onClick={() => setConfirmDeleteGroupId(null)}
            >
              Cancel
            </Button>
            <Button
              color="red"
              size="sm"
              onClick={() => {
                if (!confirmDeleteGroupId) return;
                const id = confirmDeleteGroupId;
                setConfirmDeleteGroupId(null);
                void deleteGroup(id);
                if (activeGroupId === id) {
                  const next = groups.find((g) => g.id !== id);
                  setActiveGroupId(next?.id ?? "");
                  setSelectedKey(null);
                }
              }}
            >
              Delete
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* Confirm Delete Listing Modal */}
      <Modal
        opened={Boolean(confirmDeleteSku)}
        onClose={() => setConfirmDeleteSku(null)}
        title="Remove listing?"
        centered
        size="sm"
      >
        <Stack gap="md">
          <Text size="sm" c="dimmed" style={{ overflowWrap: "anywhere" }}>
            Remove{" "}
            <Text span fw={600} c="var(--mantine-color-text)">
              {confirmDeleteSku?.label}
            </Text>{" "}
            from this product comparison?
          </Text>
          <Group justify="flex-end" gap="xs" wrap="wrap">
            <Button
              variant="default"
              size="sm"
              onClick={() => setConfirmDeleteSku(null)}
            >
              Cancel
            </Button>
            <Button
              color="red"
              size="sm"
              onClick={() => {
                if (!confirmDeleteSku) return;
                const key = confirmDeleteSku.key;
                setConfirmDeleteSku(null);
                void removeSku(key);
              }}
            >
              Remove
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* Confirm Delete Bulk Listings Modal */}
      <Modal
        opened={Boolean(confirmDeleteBulkKeys)}
        onClose={() => setConfirmDeleteBulkKeys(null)}
        title={`Remove ${confirmDeleteBulkKeys?.length ?? 0} ${
          confirmDeleteBulkKeys?.length === 1 ? "listing" : "listings"
        }?`}
        centered
        size="sm"
      >
        <Stack gap="md">
          <Text size="sm" c="dimmed">
            Remove{" "}
            <Text span fw={600} c="var(--mantine-color-text)">
              {confirmDeleteBulkKeys?.length ?? 0} selected{" "}
              {confirmDeleteBulkKeys?.length === 1 ? "row" : "rows"}
            </Text>{" "}
            from this product comparison?
          </Text>
          <Group justify="flex-end" gap="xs" wrap="wrap">
            <Button
              variant="default"
              size="sm"
              onClick={() => setConfirmDeleteBulkKeys(null)}
            >
              Cancel
            </Button>
            <Button
              color="red"
              size="sm"
              onClick={() => {
                if (!confirmDeleteBulkKeys) return;
                const keys = confirmDeleteBulkKeys;
                setConfirmDeleteBulkKeys(null);
                void removeSkus(keys);
                setSelectedRows(new Set());
              }}
            >
              Remove
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* Scrape Product Modal */}
      {scrapeModal}

      {/* Ctrl+K Quick Jump Modal */}
      <Modal
        opened={cmdkOpen}
        onClose={() => setCmdkOpen(false)}
        withCloseButton={false}
        padding={0}
        size="md"
      >
        <Box
          p="sm"
          style={{
            borderBottom: "1px solid var(--mantine-color-default-border)",
          }}
        >
          <TextInput
            data-autofocus
            aria-label="Jump to product"
            placeholder="Jump to product…"
            leftSection={<SearchLg size={16} />}
            value={cmdkQuery}
            onChange={(e) => setCmdkQuery(e.currentTarget.value)}
          />
        </Box>
        <ScrollArea.Autosize
          mah="min(280px, 50dvh)"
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
          <Stack gap={0} p="xs">
            {groups
              .filter((g) => {
                const q = cmdkQuery.trim().toLowerCase();
                return (
                  !q ||
                  `${g.name} ${g.category || "General"}`
                    .toLowerCase()
                    .includes(q)
                );
              })
              .map((g) => {
                const count = skus.filter((s) => s.groupId === g.id).length;
                return (
                  <NavLink
                    key={g.id}
                    active={g.id === activeGroup?.id}
                    label={g.name}
                    description={g.category || "General"}
                    styles={{
                      body: { minWidth: 0 },
                      label: {
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      },
                      description: {
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      },
                    }}
                    leftSection={<Text size="md">{g.icon || "📦"}</Text>}
                    rightSection={
                      <Badge
                        size="xs"
                        variant="light"
                        color="gray"
                        style={{ fontVariantNumeric: "tabular-nums" }}
                      >
                        {count}
                      </Badge>
                    }
                    onClick={() => {
                      setActiveGroupId(g.id);
                      setSelectedKey(null);
                      setCmdkOpen(false);
                    }}
                  />
                );
              })}
          </Stack>
        </ScrollArea.Autosize>
      </Modal>
    </Paper>
  );
}
