import * as React from "react";
import { createRoot } from "react-dom/client";
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Container,
  Divider,
  Group,
  Loader,
  MantineProvider,
  Tabs,
  Text,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import { Notifications, notifications } from "@mantine/notifications";
import { RefreshCw01, Trash01 } from "@untitledui/icons";
import { CurrencySettingsMenu } from "@/components/currency-settings-menu";
import { PriceCompareView } from "@/components/price-compare/price-compare-view";
import { DashboardView } from "@/components/surfaces/dashboard-view";
import { LayoutInspector } from "@/components/layout-inspector";
import { ThemeToggle } from "@/components/theme-toggle";
import { useCurrencySettings } from "@/lib/currency";
import { openPddOrdersPage, useExtensionOrders } from "@/lib/extension-storage";
import { isAwaitingTracking } from "@/types/pdd-order";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@mantine/core/styles.css";
import "@mantine/notifications/styles.css";
import { mantineTheme } from "@/theme";

function DashboardApp() {
  const [activeTab, setActiveTab] = React.useState<"orders" | "compare">(() => {
    if (typeof window === "undefined") return "orders";
    const saved = localStorage.getItem("pdd-active-tab");
    return saved === "compare" ? "compare" : "orders";
  });
  React.useEffect(() => {
    localStorage.setItem("pdd-active-tab", activeTab);
  }, [activeTab]);

  const [dark, setDark] = React.useState(() => {
    if (typeof window === "undefined") return false;
    const saved = localStorage.getItem("pdd-theme");
    if (saved === "dark") return true;
    if (saved === "light") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  const {
    settings,
    setCurrency,
    setRateMode,
    setRate,
    resetRate,
    refreshLiveRates,
    isRefreshingRates,
    rateError,
  } = useCurrencySettings();
  const {
    orders,
    isLoaded,
    isSampleData,
    isExtracting,
    extractStatus,
    traceSyncStatus,
    scanOrdersPage,
    clearStoredOrders,
  } = useExtensionOrders();

  const lastNotifiedRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!extractStatus) {
      lastNotifiedRef.current = null;
      return;
    }
    if (
      orders.length === 0 ||
      isSampleData ||
      extractStatus === lastNotifiedRef.current
    ) {
      return;
    }
    lastNotifiedRef.current = extractStatus;
    const lower = extractStatus.toLowerCase();
    const needsPddTab =
      lower.includes("reload the pdd") ||
      lower.includes("no pdd tab") ||
      lower.includes("open mobile.pinduoduo.com");

    notifications.show({
      id: "extract-status",
      message: needsPddTab ? (
        <Group justify="space-between" gap="xs" wrap="nowrap">
          <Text size="sm">{extractStatus}</Text>
          <Button
            size="compact-xs"
            variant="light"
            onClick={() => {
              void openPddOrdersPage();
              notifications.hide("extract-status");
            }}
          >
            Open PDD
          </Button>
        </Group>
      ) : (
        extractStatus
      ),
      autoClose: needsPddTab ? 8000 : 4500,
    });
  }, [extractStatus, orders.length, isSampleData]);

  const isSyncingTraces = Boolean(traceSyncStatus?.running);
  const isBusy = isExtracting || isSyncingTraces;
  const awaitingTrackingCount = React.useMemo(
    () => orders.filter(isAwaitingTracking).length,
    [orders]
  );
  const awaitingSuffix =
    awaitingTrackingCount > 0 ? ` · ${awaitingTrackingCount} awaiting tracking` : "";

  React.useEffect(() => {
    localStorage.setItem("pdd-theme", dark ? "dark" : "light");
  }, [dark]);

  return (
    <MantineProvider
      theme={mantineTheme}
      forceColorScheme={dark ? "dark" : "light"}
    >
      <Notifications position="bottom-right" />
      <Box mih="100vh" bg="var(--mantine-color-body)">
        {/* Sticky Header */}
        <Box
          component="header"
          bg="var(--mantine-color-body)"
          style={{
            position: "sticky",
            top: 0,
            zIndex: 30,
            borderBottom: "1px solid var(--mantine-color-default-border)",
          }}
        >
          <Container size={1200} px="lg" py="sm">
            <Group justify="space-between" wrap="nowrap">
              <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
                <ThemeIcon size="md" radius="md" fw={700}>
                  P
                </ThemeIcon>
                <Text size="sm" fw={600} truncate="end">
                  PDD Orders
                </Text>
              </Group>

              <Group gap="xs" wrap="nowrap">
                <CurrencySettingsMenu
                  currencySettings={settings}
                  onChangeCurrency={setCurrency}
                  onChangeRateMode={setRateMode}
                  onChangeRate={setRate}
                  onResetRate={resetRate}
                  onRefreshRates={refreshLiveRates}
                  isRefreshingRates={isRefreshingRates}
                  rateError={rateError}
                />
                <LayoutInspector />
                <ThemeToggle isDark={dark} onChange={setDark} />
              </Group>
            </Group>
          </Container>
        </Box>

        <Container component="main" size={1200} px="lg" py="lg">
          <Tabs
            value={activeTab}
            onChange={(val) => {
              if (val === "orders" || val === "compare") setActiveTab(val);
            }}
            mb="lg"
          >
            <Tabs.List>
              <Tabs.Tab value="orders">Orders &amp; Parcels</Tabs.Tab>
              <Tabs.Tab value="compare">Price Comparison</Tabs.Tab>
            </Tabs.List>
          </Tabs>

          {activeTab === "compare" ? (
            <PriceCompareView currencySettings={settings} />
          ) : (
            <>
              <Group justify="space-between" gap="sm" wrap="wrap" mb="lg">
                <Group gap="xs" wrap="wrap" style={{ minWidth: 0 }}>
                  {isBusy ? (
                    <>
                      <Loader size="xs" />
                      <Text
                        size="sm"
                        c="dimmed"
                        style={{ fontVariantNumeric: "tabular-nums" }}
                      >
                        {orders.length > 0 && !isSampleData && (
                          <Text span fw={600} c="var(--mantine-color-text)">
                            {orders.length} orders ·{" "}
                          </Text>
                        )}
                        {isSyncingTraces
                          ? traceSyncStatus?.message ??
                            "Syncing tracking timelines…"
                          : extractStatus ?? "Scanning orders page…"}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Badge
                        size="sm"
                        variant="light"
                        color={
                          orders.length === 0 || isSampleData ? "gray" : "green"
                        }
                      >
                        {orders.length === 0
                          ? "No Data"
                          : isSampleData
                            ? "Sample Data"
                            : "Live Synced"}
                      </Badge>
                      <Text
                        size="sm"
                        c="dimmed"
                        style={{ fontVariantNumeric: "tabular-nums" }}
                      >
                        {orders.length === 0
                          ? extractStatus ??
                            "Open Pinduoduo orders in Firefox and click Scan Orders Page"
                          : isSampleData
                            ? "Previewing sample orders"
                            : traceSyncStatus?.message
                              ? `${orders.length} orders · ${traceSyncStatus.message}${awaitingSuffix}`
                              : `${orders.length} orders synced from browser storage${awaitingSuffix}`}
                      </Text>
                    </>
                  )}
                </Group>

                {orders.length > 0 && !isSampleData && (
                  <Group gap="xs" wrap="nowrap">
                    {isSyncingTraces ? (
                      <Button
                        size="sm"
                        variant="subtle"
                        color="gray"
                        onClick={() => {
                          const ext =
                            (
                              globalThis as unknown as {
                                browser?: {
                                  runtime?: {
                                    sendMessage?: (m: unknown) => Promise<unknown>;
                                  };
                                };
                                chrome?: {
                                  runtime?: {
                                    sendMessage?: (m: unknown) => Promise<unknown>;
                                  };
                                };
                              }
                            ).browser ??
                            (
                              globalThis as unknown as {
                                chrome?: {
                                  runtime?: {
                                    sendMessage?: (m: unknown) => Promise<unknown>;
                                  };
                                };
                              }
                            ).chrome;
                          void ext?.runtime?.sendMessage?.({
                            type: "PDD_CANCEL_TRACE_SYNC",
                          });
                        }}
                      >
                        Cancel
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="default"
                        leftSection={<RefreshCw01 size={16} />}
                        loading={isExtracting}
                        onClick={() => void scanOrdersPage(true)}
                      >
                        {isExtracting ? "Scanning..." : "Scan Orders"}
                      </Button>
                    )}

                    <Divider orientation="vertical" />

                    <Tooltip label="Clear saved orders" position="bottom">
                      <ActionIcon
                        size="lg"
                        variant="default"
                        aria-label="Clear saved orders"
                        onClick={() => void clearStoredOrders()}
                      >
                        <Trash01 size={16} />
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                )}
              </Group>

              {isLoaded && (
                <DashboardView
                  orders={orders}
                  currencySettings={settings}
                  onChangeCurrency={setCurrency}
                  onChangeRateMode={setRateMode}
                  onChangeRate={setRate}
                  onResetRate={resetRate}
                  onRefreshRates={refreshLiveRates}
                  isRefreshingRates={isRefreshingRates}
                  rateError={rateError}
                  hideCurrencyMenu
                  onScanOrders={() => void scanOrdersPage(true)}
                  onOpenPddOrders={() => void openPddOrdersPage()}
                  isScanning={isBusy}
                  scanStatus={
                    isSyncingTraces
                      ? traceSyncStatus?.message ?? extractStatus
                      : extractStatus ?? traceSyncStatus?.message ?? null
                  }
                />
              )}
            </>
          )}
        </Container>
      </Box>
    </MantineProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <DashboardApp />
  </React.StrictMode>
);
