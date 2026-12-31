import * as React from "react";
import { SAMPLE_ORDERS } from "@/data/sample-orders";
import type { PddOrder } from "@/types/pdd-order";

const STORAGE_KEY = "pdd_extracted_orders";
const TRACE_SYNC_KEY = "pdd_trace_sync_status";

export interface TraceSyncStatus {
  running: boolean;
  done: number;
  total: number;
  updated: number;
  message?: string;
}

const PDD_ORDERS_URL =
  "https://mobile.pinduoduo.com/orders.html?type=0&comment_tab=1&combine_orders=1&main_orders=1&refer_page_name=personal&refer_page_id=10001_1797593883960_sul3rmtx85&refer_page_sn=10001";

interface BrowserTab {
  id?: number;
  url?: string;
  windowId?: number;
}

interface BrowserLike {
  storage?: {
    local: {
      get: (keys: string | string[]) => Promise<Record<string, unknown>>;
      remove: (keys: string | string[]) => Promise<void>;
    };
    onChanged?: {
      addListener: (
        cb: (changes: Record<string, { newValue?: unknown }>, area: string) => void
      ) => void;
      removeListener: (
        cb: (changes: Record<string, { newValue?: unknown }>, area: string) => void
      ) => void;
    };
  };
  tabs?: {
    query: (queryInfo: {
      active?: boolean;
      currentWindow?: boolean;
    }) => Promise<BrowserTab[]>;
    sendMessage: (
      tabId: number,
      message: unknown
    ) => Promise<{
      ok?: boolean;
      extractedOrders?: number;
      totalStored?: number;
      updatedTracking?: number;
      reason?: string;
    }>;
    create: (opts: { url: string }) => Promise<unknown>;
    update?: (tabId: number, opts: { active?: boolean }) => Promise<unknown>;
  };
  windows?: {
    update?: (windowId: number, opts: { focused?: boolean }) => Promise<unknown>;
  };
  runtime?: {
    getURL: (path: string) => string;
    sendMessage: (message: unknown) => Promise<unknown>;
  };
}

function getBrowserApi(): BrowserLike | null {
  if (typeof window === "undefined") return null;
  const g = globalThis as unknown as {
    browser?: BrowserLike;
    chrome?: BrowserLike;
  };
  return g.browser ?? g.chrome ?? null;
}

export function openDashboardTab() {
  const api = getBrowserApi();
  if (api?.tabs?.create && api?.runtime?.getURL) {
    void api.tabs.create({ url: api.runtime.getURL("dashboard.html") });
    return;
  }
  window.open("dashboard.html", "_blank", "noopener,noreferrer");
}

function isPddUrl(url?: string): boolean {
  if (!url) return false;
  return url.includes("yangkeduo.com") || url.includes("pinduoduo.com");
}

function isPddOrdersUrl(url?: string): boolean {
  if (!url) return false;
  return isPddUrl(url) && url.includes("orders");
}

export async function openPddOrdersPage() {
  const api = getBrowserApi();
  if (api?.tabs?.query && api?.tabs?.create) {
    const allTabs = await api.tabs.query({});
    const existing =
      allTabs.find((t) => isPddOrdersUrl(t.url)) ??
      allTabs.find((t) => isPddUrl(t.url));
    if (existing?.id != null && api.tabs.update) {
      await api.tabs.update(existing.id, { active: true });
      if (existing.windowId != null && api.windows?.update) {
        await api.windows.update(existing.windowId, { focused: true });
      }
      return;
    }
    await api.tabs.create({ url: PDD_ORDERS_URL });
    return;
  }
  window.open(PDD_ORDERS_URL, "_blank", "noopener,noreferrer");
}

export function useExtensionOrders() {
  const [storedOrders, setStoredOrders] = React.useState<PddOrder[] | null>(null);
  const [traceSyncStatus, setTraceSyncStatus] =
    React.useState<TraceSyncStatus | null>(null);
  const [isLoaded, setIsLoaded] = React.useState(() => !getBrowserApi()?.storage?.local);
  const [isExtracting, setIsExtracting] = React.useState(false);
  const [extractStatus, setExtractStatus] = React.useState<string | null>(null);

  React.useEffect(() => {
    const api = getBrowserApi();
    if (!api?.storage?.local) {
      setIsLoaded(true);
      return;
    }

    let cancelled = false;
    api.storage.local
      .get([STORAGE_KEY, TRACE_SYNC_KEY])
      .then((res) => {
        if (cancelled) return;
        const list = res[STORAGE_KEY];
        if (Array.isArray(list) && list.length > 0) {
          setStoredOrders(list as PddOrder[]);
        }
        const sync = res[TRACE_SYNC_KEY];
        if (sync && typeof sync === "object") {
          setTraceSyncStatus(sync as TraceSyncStatus);
        }
        setIsLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setIsLoaded(true);
      });

    const handleChange = (
      changes: Record<string, { newValue?: unknown }>,
      area: string
    ) => {
      if (area !== "local") return;
      if (STORAGE_KEY in changes) {
        const next = changes[STORAGE_KEY]?.newValue;
        if (Array.isArray(next) && next.length > 0) {
          setStoredOrders(next as PddOrder[]);
        } else {
          setStoredOrders(null);
        }
      }
      if (TRACE_SYNC_KEY in changes) {
        const nextSync = changes[TRACE_SYNC_KEY]?.newValue;
        setTraceSyncStatus(
          nextSync && typeof nextSync === "object"
            ? (nextSync as TraceSyncStatus)
            : null
        );
      }
    };

    api.storage?.onChanged?.addListener(handleChange);
    return () => {
      cancelled = true;
      api.storage?.onChanged?.removeListener(handleChange);
    };
  }, []);

  const [previewSample, setPreviewSample] = React.useState(false);

  const extractFromTab = React.useCallback(
    async (tab: BrowserTab | undefined, autoScroll: boolean) => {
      const api = getBrowserApi();
      if (!api?.tabs?.sendMessage || !tab?.id) return false;
      const res = await api.tabs.sendMessage(tab.id, {
        type: "PDD_EXTRACT_ORDERS",
        autoScroll,
      });

      if (res?.ok) {
        setPreviewSample(false);
        setExtractStatus(
          `Extracted ${res.extractedOrders ?? 0} orders (${res.totalStored ?? 0} saved).`
        );
        return true;
      }
      setExtractStatus(
        res?.reason ||
          "No orders found on this page. Make sure your orders list is loaded and try again."
      );
      return false;
    },
    []
  );

  const extractFromActiveTab = React.useCallback(
    async (autoScroll: boolean) => {
      const api = getBrowserApi();
      if (!api?.tabs?.query || !api?.tabs?.sendMessage) {
        setExtractStatus(
          "Extension required — open this page inside the Firefox add-on to extract."
        );
        return;
      }

      setIsExtracting(true);
      setExtractStatus(null);
      try {
        const tabs = await api.tabs.query({ active: true, currentWindow: true });
        const activeTab = tabs[0];
        if (!activeTab?.id) {
          setExtractStatus(
            "No active browser tab found. Open your Pinduoduo orders page and try again."
          );
          return;
        }

        if (!isPddUrl(activeTab.url)) {
          setExtractStatus(
            "Pinduoduo orders tab isn't open. Click Scan Orders again once the page loads."
          );
          return;
        }

        await extractFromTab(activeTab, autoScroll);
      } catch {
        setExtractStatus(
          "Couldn't reach the PDD tab. Reload it and try again."
        );
      } finally {
        setIsExtracting(false);
      }
    },
    [extractFromTab]
  );

  const scanOrdersPage = React.useCallback(
    async (autoScroll = true) => {
      const api = getBrowserApi();
      if (!api?.tabs?.query || !api?.tabs?.sendMessage) {
        setExtractStatus(
          "Extension required — open this page inside the Firefox add-on to scan."
        );
        return;
      }

      setIsExtracting(true);
      setExtractStatus(null);
      try {
        const activeTabs = await api.tabs.query({
          active: true,
          currentWindow: true,
        });
        const activeTab = activeTabs[0];
        if (activeTab?.id && isPddUrl(activeTab.url)) {
          await extractFromTab(activeTab, autoScroll);
          return;
        }

        const allTabs = await api.tabs.query({});
        const targetTab =
          allTabs.find((t) => isPddOrdersUrl(t.url)) ??
          allTabs.find((t) => isPddUrl(t.url));

        if (!targetTab?.id) {
          setExtractStatus(
            "Pinduoduo orders tab isn't open. Click Scan Orders again once the page loads."
          );
          return;
        }

        await extractFromTab(targetTab, autoScroll);
      } catch {
        setExtractStatus(
          "Couldn't reach the PDD orders tab. Reload it and try again."
        );
      } finally {
        setIsExtracting(false);
      }
    },
    [extractFromTab]
  );

  const clearStoredOrders = React.useCallback(async () => {
    const api = getBrowserApi();
    if (api?.storage?.local) {
      await api.storage.local.remove([STORAGE_KEY, TRACE_SYNC_KEY]);
    }
    setStoredOrders(null);
    setTraceSyncStatus(null);
    setPreviewSample(false);
    setExtractStatus(null);
  }, []);

  const syncAllTraces = React.useCallback(async (force = false) => {
    const api = getBrowserApi();
    if (!api?.runtime?.sendMessage) return;
    await api.runtime.sendMessage({
      type: "PDD_SYNC_ALL_TRACES",
      force,
    });
  }, []);

  const hasStoredOrders = storedOrders !== null && storedOrders.length > 0;
  const isSampleData = !hasStoredOrders && previewSample;
  const orders = hasStoredOrders
    ? storedOrders
    : previewSample
      ? SAMPLE_ORDERS
      : [];

  return {
    orders,
    isLoaded,
    isSampleData,
    isExtracting,
    extractStatus,
    traceSyncStatus,
    extractFromActiveTab,
    scanOrdersPage,
    syncAllTraces,
    clearStoredOrders,
    loadSampleData: () => setPreviewSample(true),
  };
}
