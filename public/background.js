/* global browser, chrome */
const ext = typeof browser !== "undefined" ? browser : chrome;
const STORAGE_KEY = "pdd_extracted_orders";
const META_KEY = "pdd_last_sync";
const TRACE_SYNC_KEY = "pdd_trace_sync_status";

let isSyncingTraces = false;
let cancelTraceSyncRequested = false;

async function openOrFocusDashboard() {
  const url = ext.runtime.getURL("dashboard.html");
  const tabs = await ext.tabs.query({ url });
  if (tabs && tabs.length > 0 && tabs[0].id != null) {
    await ext.tabs.update(tabs[0].id, { active: true });
    if (tabs[0].windowId != null) {
      await ext.windows.update(tabs[0].windowId, { focused: true });
    }
    return;
  }
  await ext.tabs.create({ url });
}

if (ext.browserAction && ext.browserAction.onClicked) {
  ext.browserAction.onClicked.addListener(() => {
    openOrFocusDashboard();
  });
}

function parseRawDataFromHtml(html) {
  if (!html || typeof html !== "string") return null;
  const marker = "window.rawData=";
  let searchFrom = 0;
  while (true) {
    const idx = html.indexOf(marker, searchFrom);
    if (idx === -1) return null;
    const start = html.indexOf("{", idx + marker.length);
    if (start === -1) return null;
    let depth = 0;
    let inStr = false;
    let escaped = false;
    for (let i = start; i < html.length; i++) {
      const ch = html[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inStr = !inStr;
        continue;
      }
      if (inStr) continue;
      if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(html.slice(start, i + 1));
          } catch {
            break;
          }
        }
      }
    }
    searchFrom = idx + marker.length;
  }
}

function normalizeTrackingFromStore(rawData, fallbackTrackingNumber) {
  const store = rawData && rawData.store;
  if (!store) return null;
  const shipping = (store.traceData && store.traceData.shipping) || store;
  const rawTraces = Array.isArray(shipping.traces)
    ? shipping.traces
    : Array.isArray(store.traces)
      ? store.traces
      : [];
  if (rawTraces.length === 0) return null;

  const shippingTn = String(
    shipping.trackingNumber || shipping.shippingSn || shipping.mailNo || ""
  ).trim();
  const storeTn = String(
    store.trackingNumber || store.shippingSn || store.mailNo || ""
  ).trim();
  const trackingNumber = String(
    shippingTn || storeTn || fallbackTrackingNumber || ""
  ).trim();
  if (!trackingNumber) return null;

  const domesticTrackingNumber =
    storeTn && storeTn !== trackingNumber
      ? storeTn
      : shipping.transferTrackingNumber
        ? String(shipping.transferTrackingNumber)
        : undefined;

  const traces = rawTraces.map((t) => {
    const info = String(t.info || "");
    const parts = info.split("|");
    const firstAlert =
      Array.isArray(t.trackEvents) && t.trackEvents[0]
        ? String(
            t.trackEvents[0].eventDesc ||
              t.trackEvents[0].jumpDesc ||
              ""
          )
        : undefined;
    return {
      info,
      primaryText: (parts[0] || info).trim(),
      secondaryText: parts[1] ? parts[1].trim() : undefined,
      time: String(t.displayTime || t.time || ""),
      timeStamp: Number(t.timeStamp) || 0,
      status: String(t.status || "OTHER"),
      statusTag: t.statusTag ? String(t.statusTag) : null,
      alertText: firstAlert || undefined,
    };
  });

  const timeoutEvent =
    traces[0] && traces[0].alertText ? traces[0].alertText : undefined;

  return {
    trackingNumber,
    carrierName: String(
      shipping.shippingName || store.shippingName || store.carrierName || ""
    ).trim(),
    domesticTrackingNumber,
    updateTimeout: Boolean(shipping.updateTimeout || store.updateTimeout),
    timeoutMessage: shipping.timeoutMessage
      ? String(shipping.timeoutMessage)
      : timeoutEvent,
    traces,
    _matchTrackingNumbers: Array.from(
      new Set([trackingNumber, storeTn, fallbackTrackingNumber].filter(Boolean))
    ),
    _matchOrderSn: shipping.orderSn ? String(shipping.orderSn) : undefined,
  };
}

async function mergeOrders(incomingOrders) {
  if (!Array.isArray(incomingOrders) || incomingOrders.length === 0) {
    return { count: 0 };
  }
  const existingData = await ext.storage.local.get(STORAGE_KEY);
  const existing = Array.isArray(existingData[STORAGE_KEY])
    ? existingData[STORAGE_KEY]
    : [];

  const bySn = new Map();
  for (const order of existing) {
    if (order && order.orderSn) {
      bySn.set(order.orderSn, order);
    }
  }
  for (const order of incomingOrders) {
    if (order && order.orderSn) {
      const prev = bySn.get(order.orderSn);
      const hasUpgradedTracking = Boolean(
        prev && prev.tracking && prev.tracking.trackingNumber
      );
      bySn.set(order.orderSn, {
        ...prev,
        ...order,
        trackingNumber: hasUpgradedTracking
          ? prev.tracking.trackingNumber
          : order.trackingNumber,
        carrierName:
          (prev && prev.tracking && prev.tracking.carrierName) ||
          order.carrierName ||
          (prev ? prev.carrierName : ""),
        trackingUrl: order.trackingUrl || (prev ? prev.trackingUrl : undefined),
        tracking: order.tracking || (prev ? prev.tracking : undefined),
      });
    }
  }

  const merged = Array.from(bySn.values()).sort(
    (a, b) => (b.orderTime || 0) - (a.orderTime || 0)
  );
  await ext.storage.local.set({
    [STORAGE_KEY]: merged,
    [META_KEY]: Date.now(),
  });
  return { count: merged.length };
}

async function mergeTracking(snapshot) {
  if (!snapshot || !snapshot.trackingNumber) return { updated: 0 };
  const existingData = await ext.storage.local.get(STORAGE_KEY);
  const existing = Array.isArray(existingData[STORAGE_KEY])
    ? existingData[STORAGE_KEY]
    : [];

  const matchSet = new Set(
    Array.isArray(snapshot._matchTrackingNumbers)
      ? snapshot._matchTrackingNumbers
      : [snapshot.trackingNumber]
  );
  const matchOrderSn = snapshot._matchOrderSn;

  const cleanSnapshot = {
    trackingNumber: snapshot.trackingNumber,
    carrierName: snapshot.carrierName,
    domesticTrackingNumber: snapshot.domesticTrackingNumber,
    updateTimeout: snapshot.updateTimeout,
    timeoutMessage: snapshot.timeoutMessage,
    traces: snapshot.traces,
  };

  let updated = 0;
  const next = existing.map((order) => {
    const currentTn = String(order.trackingNumber || "").trim();
    const domesticTn = String(
      (order.tracking && order.tracking.domesticTrackingNumber) || ""
    ).trim();
    const matchesTn =
      (currentTn && matchSet.has(currentTn)) ||
      (domesticTn && matchSet.has(domesticTn));
    const matchesOrder = matchOrderSn && order.orderSn === matchOrderSn;
    if (matchesTn || matchesOrder) {
      updated += 1;
      return {
        ...order,
        trackingNumber: cleanSnapshot.trackingNumber || order.trackingNumber,
        carrierName: cleanSnapshot.carrierName || order.carrierName,
        tracking: cleanSnapshot,
      };
    }
    return order;
  });

  if (updated > 0) {
    await ext.storage.local.set({
      [STORAGE_KEY]: next,
      [META_KEY]: Date.now(),
    });
  }
  return { updated };
}

async function setTraceSyncStatus(status) {
  await ext.storage.local.set({ [TRACE_SYNC_KEY]: status });
}

async function findPddTab() {
  const tabs = await ext.tabs.query({
    url: ["https://mobile.yangkeduo.com/*", "https://*.pinduoduo.com/*"],
  });
  const tab = tabs && tabs[0];
  if (!tab || tab.id == null) return null;
  let origin = "https://mobile.pinduoduo.com";
  try {
    if (tab.url) origin = new URL(tab.url).origin;
  } catch {
    // Keep default origin
  }
  return { id: tab.id, origin };
}

function normalizeUrlOrigin(rawUrl, targetOrigin) {
  if (!targetOrigin) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    return `${targetOrigin}${parsed.pathname}${parsed.search}`;
  } catch {
    return rawUrl;
  }
}

async function fetchTrackingHtml(url, pddTab) {
  if (pddTab && pddTab.id != null) {
    const sameOriginUrl = normalizeUrlOrigin(url, pddTab.origin);
    try {
      const res = await ext.tabs.sendMessage(pddTab.id, {
        type: "PDD_FETCH_TRACKING_HTML",
        url: sameOriginUrl,
      });
      if (res && res.html) {
        return { ok: Boolean(res.ok), html: res.html };
      }
    } catch {
      // Tab may have navigated or closed; fall back to background fetch
    }
  }
  const res = await fetch(url, { credentials: "include" });
  const html = await res.text();
  return { ok: res.ok, html };
}

async function syncAllTraces(options = {}) {
  if (isSyncingTraces) {
    return { ok: true, alreadyRunning: true };
  }
  const force = Boolean(options.force);
  isSyncingTraces = true;
  cancelTraceSyncRequested = false;

  try {
    const existingData = await ext.storage.local.get(STORAGE_KEY);
    const orders = Array.isArray(existingData[STORAGE_KEY])
      ? existingData[STORAGE_KEY]
      : [];

    const pddTab = await findPddTab();
    const defaultOrigin = pddTab ? pddTab.origin : "https://mobile.pinduoduo.com";
    // Deduplicate by trackingNumber
    const targetsByTracking = new Map();
    for (const order of orders) {
      const tn = String(order.trackingNumber || "").trim();
      if (!tn) continue;
      const hasTraces = Boolean(
        order.tracking &&
          Array.isArray(order.tracking.traces) &&
          order.tracking.traces.length > 0
      );
      const isDelivered = order.status === "delivered";
      if (!force && hasTraces && isDelivered) continue;
      if (!targetsByTracking.has(tn)) {
        const url =
          order.trackingUrl ||
          `${defaultOrigin}/goods_express.html?tracking_number=${encodeURIComponent(
            tn
          )}&order_sn=${encodeURIComponent(order.orderSn || "")}`;
        targetsByTracking.set(tn, url);
      }
    }

    const targets = Array.from(targetsByTracking.entries());
    if (targets.length === 0) {
      await setTraceSyncStatus({
        running: false,
        done: 0,
        total: 0,
        updated: 0,
        message: "All tracked parcels are up to date.",
      });
      return { ok: true, done: 0, total: 0, updated: 0 };
    }

    let done = 0;
    let updated = 0;
    await setTraceSyncStatus({
      running: true,
      done: 0,
      total: targets.length,
      updated: 0,
      message: `Syncing 0 of ${targets.length} parcels…`,
    });

    for (const [tn, url] of targets) {
      if (cancelTraceSyncRequested) {
        await setTraceSyncStatus({
          running: false,
          done,
          total: targets.length,
          updated,
          message: `Sync cancelled (${done} of ${targets.length} checked).`,
        });
        return { ok: true, cancelled: true, done, total: targets.length, updated };
      }

      try {
        const res = await fetchTrackingHtml(url, pddTab);
        if (res.ok && res.html) {
          const rawData = parseRawDataFromHtml(res.html);
          const snapshot = normalizeTrackingFromStore(rawData, tn);
          if (snapshot) {
            await mergeTracking(snapshot);
            updated += 1;
          }
        }
      } catch {
        // Continue to next parcel
      }

      done += 1;
      const finalMsg =
        updated > 0
          ? updated === targets.length
            ? `Updated all ${targets.length} parcels.`
            : `${updated} of ${targets.length} parcels updated.`
          : "No parcel tracking data returned — keep a PDD tab open and signed in.";
      await setTraceSyncStatus({
        running: done < targets.length,
        done,
        total: targets.length,
        updated,
        message:
          done < targets.length
            ? `Syncing ${done} of ${targets.length} parcels…`
            : finalMsg,
      });

      if (done < targets.length) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }

    return { ok: true, done, total: targets.length, updated };
  } finally {
    isSyncingTraces = false;
  }
}

ext.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === "PDD_OPEN_DASHBOARD") {
    openOrFocusDashboard().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message.type === "PDD_SAVE_ORDERS") {
    mergeOrders(message.orders).then((res) => {
      // Automatically backfill missing tracking timelines in the background
      syncAllTraces({ force: false }).catch(() => {});
      sendResponse({ ok: true, ...res });
    });
    return true;
  }

  if (message.type === "PDD_SAVE_TRACKING") {
    mergeTracking(message.tracking).then((res) =>
      sendResponse({ ok: true, ...res })
    );
    return true;
  }

  if (message.type === "PDD_SYNC_ALL_TRACES") {
    syncAllTraces({ force: Boolean(message.force) }).then((res) =>
      sendResponse(res)
    );
    return true;
  }

  if (message.type === "PDD_CANCEL_TRACE_SYNC") {
    cancelTraceSyncRequested = true;
    sendResponse({ ok: true });
    return true;
  }

  return false;
});
