import * as React from "react";
import { createRoot } from "react-dom/client";
import {
  Badge,
  Box,
  Button,
  Container,
  Divider,
  Group,
  MantineProvider,
  Stack,
  Tabs,
  Text,
  ThemeIcon,
} from "@mantine/core";
import { Notifications, notifications } from "@mantine/notifications";
import { AlertCircle, ArrowUpRight, Check, RefreshCw01 } from "@untitledui/icons";
import { CurrencySettingsMenu } from "@/components/currency-settings-menu";
import { IconButton } from "@/components/icon-button";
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
import "@/styles/motion.css";
import { mantineCssVariablesResolver, mantineTheme } from "@/theme";

function getStatusToastProps(
  message: string,
  toastId: string,
  prefix = ""
) {
  const lower = message.toLowerCase();
  const needsPddTab =
    lower.includes("pinduoduo orders tab isn't open") ||
    lower.includes("no pinduoduo orders tab") ||
    lower.includes("open your pinduoduo orders page") ||
    lower.includes("couldn't reach the pdd") ||
    lower.includes("reload the pdd") ||
    lower.includes("no pdd tab") ||
    lower.includes("open mobile.pinduoduo.com");
  const isUnreachablePdd =
    lower.includes("couldn't reach") || lower.includes("reload");
  const isError =
    lower.includes("no orders found") ||
    lower.includes("could not read") ||
    lower.includes("no active browser tab") ||
    lower.includes("failed") ||
    lower.includes("error");
  const isInfo =
    lower.includes("extension required") ||
    lower.includes("preview mode") ||
    lower.includes("cancel");

  const color = needsPddTab
    ? "orange"
    : isError
      ? "red"
      : isInfo
        ? "gray"
        : "green";
  const icon =
    needsPddTab || isError ? (
      <AlertCircle size={14} />
    ) : isInfo ? undefined : (
      <Check size={14} />
    );
  const autoClose = needsPddTab ? 8000 : isError ? 6000 : 4000;

  const bodyText = needsPddTab
    ? isUnreachablePdd
      ? message
      : "Click Scan Orders again once the page loads."
    : message;

  const textNode = (
    <Text size="sm" style={{ fontVariantNumeric: "tabular-nums" }}>
      {prefix && (
        <Text span fw={600} c="var(--mantine-color-text)">
          {prefix}
        </Text>
      )}
      {bodyText}
    </Text>
  );

  return {
    color,
    icon,
    autoClose,
    withCloseButton: true,
    styles: {
      root: { alignItems: "flex-start" },
      closeButton: { marginTop: 0 },
    },
    ...(needsPddTab
      ? {
          title: isUnreachablePdd
            ? "Couldn't reach Pinduoduo tab"
            : "Pinduoduo orders tab isn't open",
          message: (
            <Stack gap="xs" align="flex-start">
              {textNode}
              <Button
                size="compact-xs"
                variant="filled"
                bg="var(--mantine-color-text)"
                c="var(--mantine-color-body)"
                rightSection={<ArrowUpRight size={12} />}
                style={{ flexShrink: 0 }}
                onClick={() => {
                  void openPddOrdersPage();
                  notifications.hide(toastId);
                }}
              >
                Go to PDD Orders
              </Button>
            </Stack>
          ),
        }
      : { title: undefined, message: textNode }),
  };
}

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

  const isSyncingTraces = Boolean(traceSyncStatus?.running);
  const isBusy = isExtracting || isSyncingTraces;

  const cancelTraceSync = React.useCallback(() => {
    const ext = (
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
    );
    void (ext.browser ?? ext.chrome)?.runtime?.sendMessage?.({
      type: "PDD_CANCEL_TRACE_SYNC",
    });
  }, []);

  const lastNotifiedRef = React.useRef<string | null>(null);
  const progressToastActiveRef = React.useRef(false);

  const showOrUpdateProgressToast = React.useCallback(
    (message: React.ReactNode) => {
      const payload = {
        id: "scan-progress",
        title: undefined,
        loading: true,
        autoClose: false as const,
        withCloseButton: false,
        styles: {
          root: { alignItems: "flex-start" },
          closeButton: { marginTop: 0 },
        },
        message,
      };
      if (progressToastActiveRef.current) {
        notifications.update(payload);
      } else {
        progressToastActiveRef.current = true;
        notifications.show(payload);
      }
    },
    []
  );

  const handleScanOrders = React.useCallback(() => {
    const hasOrders = orders.length > 0 && !isSampleData;
    const prefix = hasOrders ? `${orders.length} orders · ` : "";
    showOrUpdateProgressToast(
      <Text size="sm" style={{ fontVariantNumeric: "tabular-nums" }}>
        {hasOrders && (
          <Text span fw={600} c="var(--mantine-color-text)">
            {prefix}
          </Text>
        )}
        Scanning orders page…
      </Text>
    );
    void scanOrdersPage(true);
  }, [orders.length, isSampleData, showOrUpdateProgressToast, scanOrdersPage]);

  React.useEffect(() => {
    const hasOrders = orders.length > 0 && !isSampleData;
    const prefix = hasOrders ? `${orders.length} orders · ` : "";

    if (isBusy) {
      const messageText = isSyncingTraces
        ? traceSyncStatus?.message ?? "Syncing tracking timelines…"
        : extractStatus ?? "Scanning orders page…";

      showOrUpdateProgressToast(
        <Group justify="space-between" gap="sm" wrap="nowrap">
          <Text
            size="sm"
            style={{ fontVariantNumeric: "tabular-nums", flex: 1, minWidth: 0 }}
          >
            {hasOrders && (
              <Text span fw={600} c="var(--mantine-color-text)">
                {prefix}
              </Text>
            )}
            {messageText}
          </Text>
          {isSyncingTraces && (
            <Button
              size="compact-xs"
              variant="default"
              style={{ flexShrink: 0 }}
              onClick={cancelTraceSync}
            >
              Cancel
            </Button>
          )}
        </Group>
      );
      return;
    }

    if (progressToastActiveRef.current) {
      progressToastActiveRef.current = false;
      const doneMessage =
        extractStatus ?? traceSyncStatus?.message ?? "Sync complete";
      lastNotifiedRef.current = doneMessage;
      notifications.update({
        id: "scan-progress",
        loading: false,
        ...getStatusToastProps(doneMessage, "scan-progress", hasOrders ? prefix : ""),
      });
    }
  }, [
    isBusy,
    isSyncingTraces,
    traceSyncStatus?.message,
    extractStatus,
    orders.length,
    isSampleData,
    cancelTraceSync,
    showOrUpdateProgressToast,
  ]);

  React.useEffect(() => {
    if (!extractStatus) {
      lastNotifiedRef.current = null;
      return;
    }
    if (
      isBusy ||
      progressToastActiveRef.current ||
      extractStatus === lastNotifiedRef.current
    ) {
      return;
    }
    lastNotifiedRef.current = extractStatus;
    notifications.show({
      id: "extract-status",
      ...getStatusToastProps(extractStatus, "extract-status"),
    });
  }, [extractStatus, isBusy]);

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
      cssVariablesResolver={mantineCssVariablesResolver}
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
                      ? "Open Pinduoduo orders in Firefox and click Scan Orders Page"
                      : isSampleData
                        ? "Previewing sample orders"
                        : `${orders.length} orders synced from browser storage${awaitingSuffix}`}
                  </Text>
                </Group>

                {orders.length > 0 && !isSampleData && (
                  <Group gap="xs" wrap="nowrap">
                    <Button
                      size="sm"
                      variant="default"
                      disabled={isBusy}
                      aria-busy={isBusy}
                      leftSection={
                        <RefreshCw01
                          size={16}
                          className={isBusy ? "pdd-icon-spin" : undefined}
                        />
                      }
                      onClick={handleScanOrders}
                    >
                      Scan Orders
                    </Button>

                    <Divider orientation="vertical" />

                    <IconButton
                      icon="delete"
                      label="Clear saved orders"
                      tooltipPosition="bottom"
                      size="lg"
                      variant="default"
                      onClick={() => void clearStoredOrders()}
                    />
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
                  onScanOrders={handleScanOrders}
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
