/* global browser, chrome */
(function () {
  const ext = typeof browser !== "undefined" ? browser : chrome;

  function cloneFromPage(pageWin, value) {
    if (!value) return null;
    const stringify =
      pageWin && pageWin.JSON && typeof pageWin.JSON.stringify === "function"
        ? (v) => pageWin.JSON.stringify(v)
        : (v) => JSON.stringify(v);
    try {
      const jsonStr = stringify(value);
      return jsonStr ? JSON.parse(jsonStr) : null;
    } catch {
      try {
        const len = Number(value.length);
        if (Number.isFinite(len) && len >= 0) {
          const out = [];
          for (let i = 0; i < len; i++) {
            try {
              const itemStr = stringify(value[i]);
              if (itemStr) out.push(JSON.parse(itemStr));
            } catch {
              // Skip unserializable item
            }
          }
          return out;
        }
      } catch {
        // Ignore
      }
      return null;
    }
  }

  function readOrdersFromReact() {
    const bySn = new Map();
    let store = null;
    let pageWin = null;

    const addList = (win, rawList) => {
      const cloned = cloneFromPage(win, rawList);
      if (!Array.isArray(cloned)) return;
      for (const item of cloned) {
        if (item && item.orderSn && !bySn.has(item.orderSn)) {
          bySn.set(item.orderSn, item);
        }
      }
    };

    try {
      pageWin = window.wrappedJSObject || window;
      const candidates = Array.from(
        document.querySelectorAll(
          ".react-base-list, .deal-list-status-new, .orders-content, #main > div, #main, #root, [data-reactroot], body > div"
        )
      ).slice(0, 30);
      if (candidates.length === 0 && document.body) {
        candidates.push(document.body);
      }

      const visited = new Set();
      const queue = [];

      const enqueueFiber = (fiber) => {
        if (fiber && typeof fiber === "object" && !visited.has(fiber)) {
          visited.add(fiber);
          queue.push(fiber);
        }
      };

      for (const el of candidates) {
        const rawEl = el.wrappedJSObject || el;
        if (!rawEl) continue;
        const keys = Object.getOwnPropertyNames(rawEl);
        for (const key of keys) {
          if (
            key.startsWith("__reactFiber$") ||
            key.startsWith("__reactInternalInstance$")
          ) {
            enqueueFiber(rawEl[key]);
          } else if (key.startsWith("__reactContainer$")) {
            const container = rawEl[key];
            enqueueFiber(container && container.current ? container.current : container);
          } else if (key === "_reactRootContainer") {
            const root = rawEl[key];
            enqueueFiber(
              root && root._internalRoot && root._internalRoot.current
                ? root._internalRoot.current
                : null
            );
          }
        }
      }

      let steps = 0;
      while (queue.length > 0 && steps < 4000) {
        const fiber = queue.shift();
        steps++;
        if (!fiber) continue;

        const props = fiber.memoizedProps;
        const state = fiber.memoizedState;
        const stateNode = fiber.stateNode;

        // ReactBaseList stores all paginated orders in component state.list
        if (state && state.list && Number(state.list.length) > 0) {
          addList(pageWin, state.list);
        }
        if (
          stateNode &&
          stateNode.state &&
          stateNode.state.list &&
          Number(stateNode.state.list.length) > 0
        ) {
          addList(pageWin, stateNode.state.list);
        }
        if (props && props.initList && Number(props.initList.length) > 0) {
          addList(pageWin, props.initList);
        }

        if (!store) {
          const foundStore =
            (props && (props.ordersStore || props.resultStore)) ||
            (props &&
              props.value &&
              (props.value.ordersStore || props.value.resultStore)) ||
            (props && props.mobxStores && props.mobxStores.ordersStore) ||
            (stateNode &&
              stateNode.props &&
              (stateNode.props.ordersStore || stateNode.props.resultStore)) ||
            (stateNode &&
              stateNode.context &&
              stateNode.context.mobxStores &&
              stateNode.context.mobxStores.ordersStore) ||
            null;
          if (foundStore && (foundStore.orders || foundStore.currentList)) {
            store = foundStore;
          }
        }

        enqueueFiber(fiber.return);
        enqueueFiber(fiber.child);
        enqueueFiber(fiber.sibling);
      }
    } catch {
      // Ignore React fiber inspection errors and fall back to rawData
    }

    if (store) {
      const currentType = store.currentType;
      if (store.currentList && currentType != null && store.currentList[currentType]) {
        addList(pageWin, store.currentList[currentType]);
      }
      if (store.currentList) {
        for (const key of Object.keys(store.currentList)) {
          addList(pageWin, store.currentList[key]);
        }
      }
      if (store.orders) {
        addList(pageWin, store.orders);
      }
    }

    let loadAll = false;
    try {
      if (store && store.loadAll && store.currentType != null) {
        loadAll = Boolean(store.loadAll[store.currentType]);
      }
    } catch {
      loadAll = false;
    }

    const orders = Array.from(bySn.values());
    return orders.length > 0 ? { orders, loadAll } : null;
  }

  function readOrdersFromStore() {
    return readOrdersFromReact();
  }

  function parseRawDataFromText(text) {
    if (!text) return null;
    const re = /window\.rawData\s*=\s*/g;
    while (true) {
      const m = re.exec(text);
      if (!m) return null;
      const start = text.indexOf("{", m.index + m[0].length);
      if (start === -1) return null;
      let depth = 0;
      let inStr = false;
      let escaped = false;
      for (let i = start; i < text.length; i++) {
        const ch = text[i];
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
              return JSON.parse(text.slice(start, i + 1));
            } catch {
              break;
            }
          }
        }
      }
    }
  }

  function readRawData() {
    try {
      const pageWin = window.wrappedJSObject || window;
      if (pageWin && pageWin.rawData) {
        const cloned = cloneFromPage(pageWin, pageWin.rawData);
        if (cloned) return cloned;
      }
    } catch {
      // Fallback to script tag scan below
    }

    const scripts = document.querySelectorAll("script");
    for (const script of scripts) {
      const parsed = parseRawDataFromText(script.textContent || "");
      if (parsed) return parsed;
    }
    return null;
  }

  function inferStatusKey(order) {
    const prompt = String(order.orderStatusPrompt || "").toLowerCase();
    if (
      prompt.includes("refund") ||
      prompt.includes("退款") ||
      prompt.includes("close") ||
      prompt.includes("cancel")
    ) {
      return "refund";
    }
    if (
      prompt.includes("sign") ||
      prompt.includes("deliver") ||
      prompt.includes("received") ||
      prompt.includes("已签收") ||
      prompt.includes("已完成") ||
      order.orderStatus === 3
    ) {
      return "delivered";
    }
    if (
      (order.trackingNumber && String(order.trackingNumber).trim() !== "") ||
      order.shippingStatus === 1 ||
      prompt.includes("shipped") ||
      prompt.includes("transit") ||
      prompt.includes("待收货") ||
      prompt.includes("已发货")
    ) {
      return "shipped";
    }
    return "to_ship";
  }

  function inferCarrierName(trackingNumber, order) {
    const explicit = String(
      order.shippingName ||
        order.expressName ||
        (order.shipping && order.shipping.shippingName) ||
        ""
    ).trim();
    if (explicit) return explicit;
    const tn = String(trackingNumber || "").trim().toUpperCase();
    if (!tn) return "";
    if (tn.startsWith("JT")) return "J&T Express";
    if (tn.startsWith("YT")) return "YTO Express";
    if (tn.startsWith("SF")) return "SF Express";
    if (tn.startsWith("777") || tn.startsWith("773")) return "STO Express";
    if (tn.startsWith("78") || tn.startsWith("75") || tn.startsWith("73")) return "ZTO Express";
    if (tn.startsWith("98") || tn.startsWith("96")) return "China Post";
    if (tn.startsWith("46")) return "Cainiao";
    if (tn.startsWith("791")) return "JetScope";
    return "Express";
  }

  function extractTrackingUrl(order, trackingNumber) {
    const origin = window.location.origin || "https://mobile.pinduoduo.com";
    const buttons = Array.isArray(order.orderButtons) ? order.orderButtons : [];
    for (const btn of buttons) {
      const url = btn && btn.typeValue && btn.typeValue.url;
      if (typeof url === "string" && url.includes("goods_express.html")) {
        return url.startsWith("http")
          ? url
          : `${origin}/${url.replace(/^\/+/, "")}`;
      }
    }
    const tn = String(trackingNumber || "").trim();
    if (!tn) return undefined;
    const params = new URLSearchParams({
      tracking_number: tn,
      order_sn: String(order.orderSn || ""),
    });
    if (order.shippingId) {
      params.set("shipping_id", String(order.shippingId));
    }
    return `${origin}/goods_express.html?${params.toString()}`;
  }

  function normalizeOrderList(list) {
    if (!Array.isArray(list)) return [];

    return list
      .filter((o) => o && o.orderSn)
      .map((o) => {
        const goods = Array.isArray(o.orderGoods)
          ? o.orderGoods.map((g) => ({
              goodsId: Number(g.goodsId) || 0,
              skuId: Number(g.skuId) || 0,
              goodsName: String(g.goodsName || "Item"),
              spec: String(g.spec || ""),
              goodsPrice: Number(g.goodsPrice) || 0,
              goodsNumber: Number(g.goodsNumber) || 1,
              thumbUrl: g.thumbUrl ? String(g.thumbUrl) : undefined,
            }))
          : [];

        return {
          orderSn: String(o.orderSn),
          orderTime: Number(o.orderTime) || Math.floor(Date.now() / 1000),
          orderAmount: Number(o.orderAmount) || 0,
          discountAmount: (Number(o.discountAmount) || 0) / 100,
          shippingAmount: (Number(o.shippingAmount) || 0) / 100,
          trackingNumber: String(o.trackingNumber || "").trim(),
          carrierName: inferCarrierName(o.trackingNumber, o),
          trackingUrl: extractTrackingUrl(o, o.trackingNumber),
          orderStatusPrompt: String(o.orderStatusPrompt || "").trim(),
          statusKey: inferStatusKey(o),
          mallName: String(
            (o.mall && o.mall.mallName) || o.mallName || "Pinduoduo Store"
          ),
          goods,
        };
      });
  }

  function normalizeOrders(rawData) {
    const list =
      (rawData && rawData.ordersStore && rawData.ordersStore.orders) ||
      (rawData && rawData.store && rawData.store.orders) ||
      [];
    return normalizeOrderList(list);
  }

  function normalizeTracking(rawData) {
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
    const trackingNumber = String(shippingTn || storeTn).trim();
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
        shipping.shippingName || store.shippingName || store.carrierName || "Express"
      ).trim(),
      domesticTrackingNumber,
      updateTimeout: Boolean(shipping.updateTimeout || store.updateTimeout),
      timeoutMessage: shipping.timeoutMessage
        ? String(shipping.timeoutMessage)
        : timeoutEvent,
      traces,
      _matchTrackingNumbers: Array.from(
        new Set([trackingNumber, storeTn].filter(Boolean))
      ),
      _matchOrderSn: shipping.orderSn ? String(shipping.orderSn) : undefined,
    };
  }

  async function scrollAndLoadAllOrders() {
    const maxIterations = 50;
    let stagnantRetries = 0;

    for (let i = 0; i < maxIterations; i++) {
      const before = readOrdersFromStore();
      if (before && before.loadAll) break;

      const prevCount = before ? before.orders.length : 0;

      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: "auto",
      });

      let grew = false;
      for (let check = 0; check < 8; check++) {
        await new Promise((r) => setTimeout(r, 250));
        const after = readOrdersFromStore();
        if (after && after.loadAll) {
          return;
        }
        const nextCount = after ? after.orders.length : 0;
        if (nextCount > prevCount) {
          grew = true;
          break;
        }
      }

      if (!grew) {
        stagnantRetries++;
        if (stagnantRetries >= 2) break;
        // Nudge scroll up slightly then back to bottom once in case the last order page hasn't triggered yet
        window.scrollBy(0, -120);
        await new Promise((r) => setTimeout(r, 150));
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: "auto",
        });
        await new Promise((r) => setTimeout(r, 400));
      } else {
        stagnantRetries = 0;
      }
    }
  }

  async function extractAndSync(options = {}) {
    if (options.autoScroll) {
      await scrollAndLoadAllOrders();
    }

    const storeSnapshot = readOrdersFromStore();
    const rawData = readRawData();
    if (!storeSnapshot && !rawData) {
      return { ok: false, reason: "No PDD rawData found on this page." };
    }

    const orders = storeSnapshot
      ? normalizeOrderList(storeSnapshot.orders)
      : normalizeOrders(rawData);
    const tracking = rawData ? normalizeTracking(rawData) : null;

    let savedCount = 0;
    if (orders.length > 0) {
      const res = await ext.runtime.sendMessage({
        type: "PDD_SAVE_ORDERS",
        orders,
      });
      savedCount = (res && res.count) || orders.length;
    }

    let updatedTracking = 0;
    if (tracking) {
      const res = await ext.runtime.sendMessage({
        type: "PDD_SAVE_TRACKING",
        tracking,
      });
      updatedTracking = (res && res.updated) || 0;
    }

    return {
      ok: true,
      extractedOrders: orders.length,
      totalStored: savedCount,
      updatedTracking,
    };
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function getDialogHeaderText(dialog) {
    if (!dialog) return "";
    const full = dialog.textContent || "";
    const firstKey = dialog.querySelector(".sku-specs-key");
    if (firstKey && firstKey.textContent) {
      const keyIdx = full.indexOf(firstKey.textContent.trim());
      if (keyIdx > 0) return full.slice(0, keyIdx);
    }
    const header = dialog.firstElementChild;
    return (header ? header.textContent : full.slice(0, 350)) || "";
  }

  function parseDialogPrice(dialog) {
    const priceEl = dialog.querySelector('span[role="img"][aria-label*="¥"], span[role="img"][aria-label*="￥"]');
    if (priceEl) {
      const label = priceEl.getAttribute("aria-label") || "";
      const text = label || priceEl.textContent || "";
      const match = text.match(/[¥￥]\s*(\d+(?:\.\d+)?)/);
      if (match) return Number(match[1]);
    }
    const headerText = getDialogHeaderText(dialog);
    const headerMatch = headerText.match(/[¥￥]\s*(\d+(?:\.\d+)?)/);
    return headerMatch ? Number(headerMatch[1]) : 0;
  }

  function isElementVisible(el) {
    let cur = el;
    while (cur && cur !== document.documentElement) {
      try {
        const st = window.getComputedStyle(cur);
        if (st.display === "none" || st.visibility === "hidden" || parseFloat(st.opacity) === 0) {
          return false;
        }
      } catch {
        // Ignore
      }
      cur = cur.parentElement;
    }
    try {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    } catch {
      return true;
    }
  }

  function findSkuDialog() {
    const dialogs = Array.from(
      document.querySelectorAll('div[role="dialog"][aria-modal="true"], div[role="dialog"]')
    );
    const hit = dialogs.find((d) => d.querySelector(".sku-specs-key") && isElementVisible(d));
    if (hit) return hit;
    const keyEl = document.querySelector(".sku-specs-key");
    const parentDialog = keyEl ? keyEl.closest('[role="dialog"], [aria-modal="true"]') || null : null;
    return parentDialog && isElementVisible(parentDialog) ? parentDialog : null;
  }

  function isBlockedUrl(url) {
    const href = String(url || "").toLowerCase();
    return (
      href.includes("login.html") ||
      href.includes("/login") ||
      href.includes("verify") ||
      href.includes("verification") ||
      href.includes("captcha")
    );
  }

  function isBlockedOrLoginPage() {
    return isBlockedUrl(window.location.href);
  }

  function isSkuButtonDisabled(btn) {
    if (!btn) return true;
    if (
      btn.getAttribute("aria-disabled") === "true" ||
      btn.hasAttribute("disabled") ||
      btn.getAttribute("data-disabled") === "true"
    ) {
      return true;
    }
    const cls = String(btn.className || "").toLowerCase();
    if (/\b(disabled|soldout|sold-out|out-of-stock|no-stock)\b/.test(cls)) {
      return true;
    }
    try {
      const style = window.getComputedStyle(btn);
      if (parseFloat(style.opacity) < 0.55 || style.pointerEvents === "none") {
        return true;
      }
    } catch {
      // Ignore computed style errors
    }
    return false;
  }

  function isSkuButtonSelected(btn) {
    if (!btn) return false;
    if (
      btn.getAttribute("aria-checked") === "true" ||
      btn.getAttribute("aria-selected") === "true" ||
      btn.getAttribute("aria-pressed") === "true"
    ) {
      return true;
    }
    const cls = String(btn.className || "").toLowerCase();
    if (/\b(selected|active|checked|current)\b/.test(cls)) {
      return true;
    }
    try {
      const style = window.getComputedStyle(btn);
      const parseRgb = (val) => {
        const m = String(val || "").match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
        return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
      };
      const isReddish = (rgb) => Boolean(rgb && rgb[0] >= 180 && rgb[1] <= 100 && rgb[2] <= 100);

      // PDD highlights the selected SKU chip with red text (#e02e24), red border, or light red bg
      if (isReddish(parseRgb(style.color))) {
        return true;
      }
      const borderStyle = style.borderTopStyle || style.borderStyle || "none";
      if (borderStyle !== "none" && isReddish(parseRgb(style.borderTopColor || style.borderColor))) {
        return true;
      }
      const bgRgb = parseRgb(style.backgroundColor);
      if (
        isReddish(bgRgb) ||
        (bgRgb && bgRgb[0] >= 245 && bgRgb[1] >= 220 && bgRgb[1] < 240 && bgRgb[2] >= 220 && bgRgb[2] < 240)
      ) {
        return true;
      }
    } catch {
      // Ignore computed style errors
    }
    return false;
  }

  function dialogHasUnselectedGroup(dialog) {
    const text = getDialogHeaderText(dialog);
    return /请选择|please select/i.test(text);
  }

  function findOpenSkuButton() {
    const buttons = Array.from(document.querySelectorAll('[role="button"], button'));
    const re = /发起拼单|去拼单|立即拼单|立即购买|Group\s*Buy|Start\s*Group/i;
    return (
      buttons.find(
        (el) => el.tagName !== "A" && re.test((el.textContent || "").trim())
      ) || null
    );
  }

  function yieldImmediate() {
    return new Promise((resolve) => {
      if (typeof MessageChannel !== "undefined") {
        const ch = new MessageChannel();
        ch.port1.onmessage = () => resolve();
        ch.port2.postMessage(0);
      } else {
        setTimeout(resolve, 0);
      }
    });
  }

  function waitForDomCondition(target, checkFn, timeoutMs) {
    try {
      const initial = checkFn();
      if (initial) return Promise.resolve(initial);
    } catch {
      // Ignore
    }
    const remaining = Math.max(0, timeoutMs);
    if (remaining === 0) return Promise.resolve(null);
    return new Promise((resolve) => {
      let settled = false;
      let timer = null;
      let obs = null;
      const done = (val) => {
        if (settled) return;
        settled = true;
        if (obs) obs.disconnect();
        if (timer !== null) clearTimeout(timer);
        resolve(val);
      };
      const check = () => {
        try {
          const val = checkFn();
          if (val) done(val);
        } catch {
          // Ignore transient DOM errors
        }
      };
      const root = target || document.body || document.documentElement;
      if (root && typeof MutationObserver !== "undefined") {
        obs = new MutationObserver(check);
        obs.observe(root, {
          childList: true,
          subtree: true,
          attributes: true,
          characterData: true,
        });
      }
      timer = setTimeout(() => {
        check();
        done(null);
      }, remaining);
    });
  }

  function getDialogPriceSignature(dialog) {
    if (!dialog) return "";
    const price = parseDialogPrice(dialog);
    const header = getDialogHeaderText(dialog)
      .replace(/(?:Selected|已选)\s*[:：][\s\S]*$/i, "")
      .replace(/\s+/g, " ")
      .trim();
    const full = dialog.textContent || "";
    const bannerMatch = full.match(/已享[^)）]{1,40}[)）]?/);
    const banner = bannerMatch ? bannerMatch[0].trim() : "";
    return `${price}|${header}|${banner}`;
  }

  function parseSpecSizeHint(text) {
    if (!text) return null;
    const mul = text.match(/(\d+(?:\.\d+)?)\s*(kg|g|千克|克|斤|l|ml|升|毫升)\s*[*×xX]\s*(\d+)/i);
    const normalize = (v, u) => {
      const unit = u.toLowerCase();
      if (unit === "kg" || unit === "千克") return { qty: v, fam: "w" };
      if (unit === "g" || unit === "克") return { qty: v / 1000, fam: "w" };
      if (unit === "斤") return { qty: v * 0.5, fam: "w" };
      if (unit === "l" || unit === "升") return { qty: v, fam: "v" };
      if (unit === "ml" || unit === "毫升") return { qty: v / 1000, fam: "v" };
      return null;
    };
    if (mul) {
      const n = normalize(Number(mul[1]), mul[2]);
      const mult = Number(mul[3]);
      if (n && mult > 0) return `${n.fam}:${Number((n.qty * mult).toFixed(4))}`;
    }
    const single = text.match(/(\d+(?:\.\d+)?)\s*(kg|g|千克|克|斤|l|ml|升|毫升)/i);
    if (single) {
      const n = normalize(Number(single[1]), single[2]);
      if (n && n.qty > 0) return `${n.fam}:${Number(n.qty.toFixed(4))}`;
    }
    return null;
  }

  async function selectSkuButton(
    btn,
    deadline,
    dialog,
    label,
    isLeaf,
    prevPriceSig,
    expectPriceChange
  ) {
    if (isSkuButtonSelected(btn, dialog, label)) {
      return { selected: true, stalePrice: false };
    }
    btn.click();
    const selBudget = Math.min(500, Math.max(40, deadline - Date.now()));
    await waitForDomCondition(
      dialog,
      () =>
        isSkuButtonSelected(btn, dialog, label) &&
        (!isLeaf || (!dialogHasUnselectedGroup(dialog) && parseDialogPrice(dialog) > 0)),
      selBudget
    );
    if (!isSkuButtonSelected(btn, dialog, label)) {
      return { selected: false, stalePrice: false };
    }
    if (isLeaf && prevPriceSig) {
      const priceBudget = Math.min(
        expectPriceChange ? 1100 : 350,
        Math.max(40, deadline - Date.now())
      );
      await waitForDomCondition(
        dialog,
        () =>
          !dialogHasUnselectedGroup(dialog) &&
          parseDialogPrice(dialog) > 0 &&
          getDialogPriceSignature(dialog) !== prevPriceSig,
        priceBudget
      );
      await yieldImmediate();
      const changed = getDialogPriceSignature(dialog) !== prevPriceSig;
      if (expectPriceChange && !changed) {
        return { selected: true, stalePrice: true };
      }
    } else {
      await yieldImmediate();
    }
    return { selected: true, stalePrice: false };
  }

  async function extractGoodsFromSkuDom() {
    if (isBlockedOrLoginPage()) {
      return { ok: false, blocked: true, reason: "Login or verification required on product page." };
    }
    const goodsId = Number(new URLSearchParams(window.location.search).get("goods_id") || 0);
    if (!goodsId) {
      return { ok: false, reason: "No goods_id found in URL and rawData is null." };
    }

    const deadline = Date.now() + 7000;
    let dialog = findSkuDialog();
    let autoOpened = false;
    if (!dialog) {
      const openBtn = await waitForDomCondition(
        document.body || document.documentElement,
        () => findSkuDialog() || findOpenSkuButton(),
        Math.min(2800, Math.max(200, deadline - Date.now()))
      );
      dialog = findSkuDialog();
      if (!dialog) {
        if (!openBtn) {
          return {
            ok: false,
            retryable: true,
            reason: "rawData is null and no Group Buy / SKU button was found on the page.",
          };
        }
        openBtn.click();
        autoOpened = true;
        dialog = await waitForDomCondition(
          document.body || document.documentElement,
          () => findSkuDialog(),
          Math.min(1800, Math.max(200, deadline - Date.now()))
        );
        if (!dialog) {
          return {
            ok: false,
            retryable: true,
            reason: "Clicked Group Buy button, but the SKU variation drawer did not open.",
          };
        }
      }
    }

    const keyEls = Array.from(dialog.querySelectorAll(".sku-specs-key"));
    const groups = keyEls
      .map((keyEl) => {
        const keyText = (keyEl.textContent || "").trim();
        const listEl = keyEl.nextElementSibling;
        const buttons = listEl
          ? Array.from(
              listEl.querySelectorAll('div[role="button"][aria-label], [role="button"]')
            ).filter(
              (b) =>
                !isSkuButtonDisabled(b) &&
                Boolean((b.getAttribute("aria-label") || b.textContent || "").trim())
            )
          : [];
        return { keyText, buttons };
      })
      .filter((g) => g.buttons.length > 0);

    const thumbEl = dialog.querySelector("img[src]");
    const thumbUrl = thumbEl ? thumbEl.getAttribute("src") || undefined : undefined;
    const skus = [];

    if (groups.length === 0) {
      const headerText = getDialogHeaderText(dialog);
      const hasSelectedVariation = /(?:Selected|已选)\s*[:：]/i.test(headerText);
      if (keyEls.length === 0 && !hasSelectedVariation && !dialogHasUnselectedGroup(dialog)) {
        const basePrice = parseDialogPrice(dialog);
        if (basePrice > 0) {
          skus.push({
            skuId: 1,
            spec: "Default",
            groupPrice: basePrice,
            normalPrice: basePrice,
            oldGroupPrice: basePrice,
            thumbUrl,
            hotSale: false,
          });
        }
      }
      if (autoOpened) {
        const closeBtn = dialog.querySelector('[role="button"][aria-label="关闭弹窗"], [role="button"][aria-label="Close pop-up"]');
        if (closeBtn) closeBtn.click();
      }
      if (skus.length === 0) {
        return { ok: false, reason: "SKU drawer requires selecting variations, but none were found." };
      }
      const domTitleEl = document.querySelector(".enable-select");
      const domTitle = domTitleEl ? (domTitleEl.textContent || "").trim() : "";
      const rawTitle = document.title.replace(/\s*[-–|].*$/, "").trim();
      const goodsName = domTitle || (rawTitle && rawTitle !== "拼多多" ? rawTitle : "");
      return {
        ok: true,
        goods: {
          goodsId,
          goodsName,
          brand: undefined,
          seller: undefined,
          url: window.location.href,
          thumbUrl,
          skus,
          services: [],
          scrapedAt: Math.floor(Date.now() / 1000),
        },
      };
    }

    const MAX_COMBOS = 25;
    let comboCount = 0;
    let lastPriceSig = "";
    let lastSizeHint = null;

    async function walkGroup(groupIdx, labels) {
      if (comboCount >= MAX_COMBOS || Date.now() >= deadline) return;
      const group = groups[groupIdx];
      for (const btn of group.buttons) {
        if (comboCount >= MAX_COMBOS || Date.now() >= deadline) break;
        if (isSkuButtonDisabled(btn)) continue;
        const label = (btn.getAttribute("aria-label") || btn.textContent || "").trim();
        if (!label) continue;
        // Avoid clicking an already-selected option because PDD toggles it off
        const isLeaf = groupIdx === groups.length - 1;
        const fullSpec = [...labels, label].join(" / ");
        const curSizeHint = isLeaf ? parseSpecSizeHint(fullSpec) : null;
        const expectPriceChange = Boolean(
          isLeaf && lastPriceSig && curSizeHint && lastSizeHint && curSizeHint !== lastSizeHint
        );
        const { selected, stalePrice } = await selectSkuButton(
          btn,
          deadline,
          dialog,
          label,
          isLeaf,
          lastPriceSig,
          expectPriceChange
        );
        if (!selected) continue;
        if (isLeaf) {
          if (dialogHasUnselectedGroup(dialog) || stalePrice) continue;
          const price = parseDialogPrice(dialog);
          if (price > 0) {
            comboCount++;
            lastPriceSig = getDialogPriceSignature(dialog);
            lastSizeHint = curSizeHint;
            const curThumbEl = dialog.querySelector("img[src]");
            const skuThumb = curThumbEl ? curThumbEl.getAttribute("src") || thumbUrl : thumbUrl;
            skus.push({
              skuId: comboCount,
              spec: fullSpec,
              groupPrice: price,
              normalPrice: price,
              oldGroupPrice: price,
              thumbUrl: skuThumb,
              hotSale: false,
            });
          }
        } else {
          await walkGroup(groupIdx + 1, [...labels, label]);
        }
      }
    }

    await walkGroup(0, []);

    if (autoOpened) {
      const closeBtn = dialog.querySelector('[role="button"][aria-label="关闭弹窗"], [role="button"][aria-label="Close pop-up"]');
      if (closeBtn) closeBtn.click();
    }

    if (skus.length === 0) {
      return { ok: false, reason: "Could not read any prices from the SKU drawer." };
    }

    const domTitleEl = document.querySelector(".enable-select");
    const domTitle = domTitleEl ? (domTitleEl.textContent || "").trim() : "";
    const rawTitle = document.title.replace(/\s*[-–|].*$/, "").trim();
    const goodsName = domTitle || (rawTitle && rawTitle !== "拼多多" ? rawTitle : "");

    return {
      ok: true,
      goods: {
        goodsId,
        goodsName,
        brand: undefined,
        seller: undefined,
        url: window.location.href,
        thumbUrl,
        skus,
        services: [],
        scrapedAt: Math.floor(Date.now() / 1000),
      },
    };
  }

  function readGoodsFromReact() {
    try {
      const pageWin = window.wrappedJSObject || window;
      const candidates = Array.from(
        document.querySelectorAll("#main > div, #main, #root, [data-reactroot], body > div")
      ).slice(0, 15);
      if (candidates.length === 0 && document.body) candidates.push(document.body);

      const visited = new Set();
      const queue = [];
      const enqueue = (f) => {
        if (f && typeof f === "object" && !visited.has(f)) {
          visited.add(f);
          queue.push(f);
        }
      };

      for (const el of candidates) {
        const rawEl = el.wrappedJSObject || el;
        if (!rawEl) continue;
        for (const key of Object.getOwnPropertyNames(rawEl)) {
          if (key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$")) {
            enqueue(rawEl[key]);
          } else if (key.startsWith("__reactContainer$")) {
            const c = rawEl[key];
            enqueue(c && c.current ? c.current : c);
          }
        }
      }

      let steps = 0;
      while (queue.length > 0 && steps < 2500) {
        const fiber = queue.shift();
        steps++;
        if (!fiber) continue;
        const props = fiber.memoizedProps;
        const stateNode = fiber.stateNode;
        const candidateStores = [
          props && props.goodsStore,
          props && props.store,
          props && props.initDataObj,
          props && props.value && (props.value.goodsStore || props.value.store),
          stateNode && stateNode.props && (stateNode.props.goodsStore || stateNode.props.store),
        ];
        for (const st of candidateStores) {
          if (!st || typeof st !== "object") continue;
          const initObj = st.initDataObj || st;
          const g = initObj && initObj.goods ? initObj.goods : null;
          if (g && g.goodsID && Array.isArray(g.skus) && g.skus.length > 0) {
            return cloneFromPage(pageWin, {
              goods: g,
              mall: initObj.mall || st.mall || {},
            });
          }
        }
        enqueue(fiber.return);
        enqueue(fiber.child);
        enqueue(fiber.sibling);
      }
    } catch {
      // Ignore React fiber inspection errors
    }
    return null;
  }

  function buildGoodsPayload(goods, mall, sourceUrl) {
    const safeMall = mall || {};
    const props = Array.isArray(goods.goodsProperty) ? goods.goodsProperty : [];
    const findProp = (needle) => {
      const hit = props.find(
        (p) => p && typeof p.key === "string" && p.key.toLowerCase().includes(needle)
      );
      return hit && Array.isArray(hit.values) ? String(hit.values[0] || "") : undefined;
    };

    const promoLabel =
      (goods.ui &&
        goods.ui.newPriceSection &&
        typeof goods.ui.newPriceSection.prefix === "string" &&
        goods.ui.newPriceSection.prefix) ||
      goods.skuNewPricePrefix ||
      undefined;

    const rawSkus = Array.isArray(goods.skus) ? goods.skus : [];
    const skus = rawSkus.map((s) => {
      const specs = Array.isArray(s.specs) ? s.specs : [];
      const specText = specs
        .map((sp) => (sp && sp.spec_value ? String(sp.spec_value) : ""))
        .filter(Boolean)
        .join(" / ");
      const yellow = Array.isArray(s.yellowLabelList) ? s.yellowLabelList : [];
      const couponCents = [
        s.directOrderPrice,
        s.afterCouponPrice,
        s.couponPrice,
        s.promoPrice,
        s.activityPrice,
        s.groupPriceAfterCoupon,
      ]
        .map((v) => Number(v))
        .find((v) => Number.isFinite(v) && v > 0);
      const groupPrice = couponCents
        ? couponCents / 100
        : Number(s.skuPrice) > 0
          ? Number(s.skuPrice) / 100
          : Number(s.groupPrice) || 0;
      const oldGroupPrice =
        Number(s.oldGroupPrice) > 0
          ? Number(s.oldGroupPrice) / 100
          : Number(s.skuPrice) > 0 && couponCents
            ? Number(s.skuPrice) / 100
            : Number(s.normalPrice) || groupPrice;
      return {
        skuId: Number(s.skuId || s.skuID || 0),
        spec: specText || String(s.spec || "Default"),
        groupPrice,
        normalPrice: Number(s.normalPrice) || oldGroupPrice,
        oldGroupPrice,
        thumbUrl: s.thumbUrl || goods.thumbUrl || undefined,
        multiBuyLabel:
          yellow[0] && yellow[0].labelText ? String(yellow[0].labelText) : undefined,
        hotSale: Boolean(s.hotSale),
      };
    });

    const mallServiceList =
      goods.mallService && Array.isArray(goods.mallService.service)
        ? goods.mallService.service
        : [];
    const servicePromise = Array.isArray(goods.servicePromise) ? goods.servicePromise : [];
    const serviceTexts = [...mallServiceList, ...servicePromise]
      .map((sp) => (sp && (sp.type || sp.name || sp.desc) ? String(sp.type || sp.name || sp.desc) : ""))
      .filter(Boolean);
    if (goods.quickRefund) {
      serviceTexts.push("Speedy Refund");
    }
    const tagIcons = Array.isArray(goods.tagIcon) ? goods.tagIcon : [];
    const tagIconIds = new Set(tagIcons.map((t) => Number(t && t.id)));
    const tagIconUrls = tagIcons
      .map((t) => (t && t.url ? String(t.url) : ""))
      .join(" ")
      .toLowerCase();
    const allGoodsTagText = [
      promoLabel || "",
      goods.goodsName || "",
      safeMall.mallName || "",
      ...serviceTexts,
    ]
      .join(" ")
      .toLowerCase();

    return {
      ok: true,
      goods: {
        goodsId: Number(goods.goodsID),
        goodsName: String(goods.goodsName || ""),
        catId: Number(goods.catID || goods.catID3 || 0) || undefined,
        brand: findProp("brand"),
        seller: String(safeMall.mallName || "PDD Seller"),
        isFlagship: Boolean(safeMall.isFlagShip),
        soldTip: goods.sideSalesTip ? String(goods.sideSalesTip) : undefined,
        netContent: findProp("net content") || findProp("净含量"),
        promoLabel,
        freeShipping: /free shipping|包邮/.test(allGoodsTagText),
        isOfficial:
          Boolean(safeMall.isFlagShip) ||
          tagIconIds.has(10) ||
          tagIconUrls.includes("/promo/mall/") ||
          /official|官方|旗舰/.test(allGoodsTagText),
        isBrand:
          Boolean(goods.brandId) ||
          tagIconIds.has(90018) ||
          tagIconIds.has(10014) ||
          tagIconUrls.includes("/promo/brand/") ||
          /brand|品牌/.test(allGoodsTagText),
        isMegaSave:
          tagIconIds.has(20001) ||
          tagIconUrls.includes("cd8f2b8a-8011-49e3-a9fe-39b3a050248d") ||
          /mega save|百亿补贴/.test(allGoodsTagText),
        ship24h: /24.?h(?:our)?s?|24小时/.test(allGoodsTagText),
        services: serviceTexts.length > 0 ? Array.from(new Set(serviceTexts)) : undefined,
        url: sourceUrl || window.location.href,
        scrapedAt: Math.floor(Date.now() / 1000),
        skus,
      },
    };
  }

  function hasUnappliedCouponDiscount(goods, skusPayload) {
    if (!goods || !Array.isArray(skusPayload) || skusPayload.length === 0) return false;
    const rawSkus = Array.isArray(goods.skus) ? goods.skus : [];
    const anyDirectPrice = rawSkus.some((s) =>
      [s.directOrderPrice, s.afterCouponPrice, s.couponPrice, s.promoPrice, s.activityPrice, s.groupPriceAfterCoupon].some(
        (v) => Number(v) > 0
      )
    );
    if (anyDirectPrice) return false;
    const promoRaw =
      (goods.ui && goods.ui.newPriceSection && goods.ui.newPriceSection.price) ||
      (Number(goods.minOnSaleGroupPrice) > 0 ? Number(goods.minOnSaleGroupPrice) / 100 : 0);
    const promoNum =
      typeof promoRaw === "number"
        ? promoRaw
        : Number(String(promoRaw || "").replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(promoNum) || promoNum <= 0) return false;
    const minSkuPrice = Math.min(
      ...skusPayload.map((s) => s.groupPrice).filter((p) => Number.isFinite(p) && p > 0)
    );
    return Number.isFinite(minSkuPrice) && promoNum + 0.05 < minSkuPrice;
  }

  async function fetchGoodsFromUrl(url) {
    if (isBlockedUrl(url)) {
      return { ok: false, blocked: true, reason: "Login or verification required." };
    }
    const res = await fetch(url, { credentials: "include" });
    if (isBlockedUrl(res.url)) {
      return { ok: false, blocked: true, reason: "Login or verification required." };
    }
    if (!res.ok) {
      return { ok: false, needsTab: true, reason: `HTTP ${res.status}` };
    }
    const html = await res.text();
    const rawData = parseRawDataFromText(html);
    const initObj =
      (rawData && rawData.store && rawData.store.initDataObj) ||
      (rawData && rawData.initDataObj) ||
      (rawData && rawData.store) ||
      rawData ||
      null;
    const goods = initObj && initObj.goods ? initObj.goods : null;
    if (!goods || !goods.goodsID) {
      return { ok: false, needsTab: true, reason: "rawData not present in HTML." };
    }
    const payload = buildGoodsPayload(goods, (initObj && initObj.mall) || {}, res.url || url);
    if (payload.ok && hasUnappliedCouponDiscount(goods, payload.goods.skus)) {
      return { ok: false, needsTab: true, reason: "Coupon price requires live SKU drawer." };
    }
    return payload;
  }

  async function extractGoodsFromPage() {
    if (isBlockedOrLoginPage()) {
      return { ok: false, blocked: true, reason: "Login or verification required on product page." };
    }
    const rawData = readRawData();
    const initObj =
      (rawData && rawData.store && rawData.store.initDataObj) ||
      (rawData && rawData.initDataObj) ||
      (rawData && rawData.store) ||
      rawData ||
      null;
    let goods = initObj && initObj.goods ? initObj.goods : null;
    let mall = (initObj && initObj.mall) || {};
    if (!goods || !goods.goodsID) {
      const reactData = readGoodsFromReact();
      if (reactData && reactData.goods && reactData.goods.goodsID) {
        goods = reactData.goods;
        mall = reactData.mall || {};
      }
    }
    if (!goods || !goods.goodsID) {
      if (document.readyState === "loading") {
        return { ok: false, retryable: true, reason: "Product page still loading." };
      }
      return extractGoodsFromSkuDom();
    }
    const payload = buildGoodsPayload(goods, mall, window.location.href);
    if (payload.ok && hasUnappliedCouponDiscount(goods, payload.goods.skus)) {
      const domRes = await extractGoodsFromSkuDom();
      if (domRes && domRes.ok && domRes.goods && domRes.goods.skus.length > 0) {
        return {
          ...domRes,
          goods: {
            ...payload.goods,
            skus: domRes.goods.skus,
          },
        };
      }
    }
    return payload;
  }

  function unwrapSearchItem(item) {
    if (!item || typeof item !== "object") return null;
    const candidates = [
      item.itemData,
      item.item_data,
      item.goodsInfo,
      item.goods_info,
      item.goods,
      item.data,
      item,
    ];
    for (const c of candidates) {
      if (c && typeof c === "object" && (c.goodsID || c.goods_id || c.goodsId)) {
        return c;
      }
    }
    return null;
  }

  function collectSearchCandidatesFromObject(root, out, maxDepth = 5) {
    if (!root || typeof root !== "object") return;
    const visited = new Set();
    const stack = [{ node: root, depth: 0 }];
    let steps = 0;
    while (stack.length > 0 && steps < 400) {
      const { node, depth } = stack.pop();
      steps++;
      if (!node || typeof node !== "object" || visited.has(node)) continue;
      visited.add(node);

      if (Array.isArray(node)) {
        for (const item of node) {
          const g = unwrapSearchItem(item);
          if (g) out.push(item);
        }
        continue;
      }

      if (depth >= maxDepth) continue;
      for (const key of Object.keys(node)) {
        const val = node[key];
        if (val && typeof val === "object") {
          stack.push({ node: val, depth: depth + 1 });
        }
      }
    }
  }

  function readSearchItemsFromReact() {
    const out = [];
    let searchKey = "";
    try {
      const pageWin = window.wrappedJSObject || window;
      const candidates = Array.from(
        document.querySelectorAll("#main > div, #main, #root, [data-reactroot], body > div")
      ).slice(0, 20);
      if (candidates.length === 0 && document.body) candidates.push(document.body);

      const visited = new Set();
      const queue = [];
      const enqueue = (f) => {
        if (f && typeof f === "object" && !visited.has(f)) {
          visited.add(f);
          queue.push(f);
        }
      };

      for (const el of candidates) {
        const rawEl = el.wrappedJSObject || el;
        if (!rawEl) continue;
        for (const key of Object.getOwnPropertyNames(rawEl)) {
          if (key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$")) {
            enqueue(rawEl[key]);
          } else if (key.startsWith("__reactContainer$")) {
            const c = rawEl[key];
            enqueue(c && c.current ? c.current : c);
          } else if (key === "_reactRootContainer") {
            const r = rawEl[key];
            enqueue(r && r._internalRoot && r._internalRoot.current ? r._internalRoot.current : null);
          }
        }
      }

      const pushList = (rawList) => {
        if (!rawList || !Number(rawList.length)) return;
        const cloned = cloneFromPage(pageWin, rawList);
        if (!Array.isArray(cloned)) return;
        for (const item of cloned) {
          if (unwrapSearchItem(item)) out.push(item);
        }
      };

      let steps = 0;
      while (queue.length > 0 && steps < 3500) {
        const fiber = queue.shift();
        steps++;
        if (!fiber) continue;

        const props = fiber.memoizedProps;
        const state = fiber.memoizedState;
        const stateNode = fiber.stateNode;

        if (props) {
          if (props.goodsID || props.goods_id || props.goodsId) {
            const cloned = cloneFromPage(pageWin, props);
            if (cloned) out.push(cloned);
          }
          for (const k of ["goods", "item", "itemData", "goodsInfo", "data"]) {
            const v = props[k];
            if (v && typeof v === "object" && (v.goodsID || v.goods_id || v.goodsId || v.itemData || v.goods)) {
              const cloned = cloneFromPage(pageWin, v);
              if (cloned && unwrapSearchItem(cloned)) out.push(cloned);
            }
          }
          for (const k of ["list", "goodsList", "dataList", "items", "searchList"]) {
            if (props[k] && Number(props[k].length) > 0) pushList(props[k]);
          }
          const storeCandidates = [
            props.store,
            props.searchStore,
            props.listStore,
            props.value && (props.value.store || props.value.searchStore),
            stateNode && stateNode.props && stateNode.props.store,
          ];
          for (const st of storeCandidates) {
            if (!st || typeof st !== "object") continue;
            const d = st.data || st.initDataObj || st;
            if (!searchKey && d && (d.searchKey || (d.ssrListData && d.ssrListData.searchKey))) {
              searchKey = String(d.searchKey || d.ssrListData.searchKey || "");
            }
            if (d && d.ssrListData && d.ssrListData.list) pushList(d.ssrListData.list);
            if (d && d.list) pushList(d.list);
            if (d && d.goodsList) pushList(d.goodsList);
            if (st.list) pushList(st.list);
          }
        }

        if (state && state.list && Number(state.list.length) > 0) {
          pushList(state.list);
        }
        if (stateNode && stateNode.state && stateNode.state.list && Number(stateNode.state.list.length) > 0) {
          pushList(stateNode.state.list);
        }

        enqueue(fiber.return);
        enqueue(fiber.child);
        enqueue(fiber.sibling);
      }
    } catch {
      // Ignore React fiber inspection errors
    }
    return { items: out, searchKey };
  }

  function parseSearchPrice(g) {
    for (const raw of [g.priceInfo, g.price_info, g.priceDisplay, g.displayPrice]) {
      if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) return raw;
      if (typeof raw === "string") {
        const m = raw.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
        if (m) {
          const val = Number(m[1]);
          if (Number.isFinite(val) && val > 0) return val;
        }
      }
    }
    const priceCents = Number(g.minGroupPrice || g.min_group_price || g.price || g.group_price || 0);
    if (Number.isFinite(priceCents) && priceCents > 0) return priceCents / 100;
    const fallback = Number(g.groupPrice || g.normalPrice || 0);
    return Number.isFinite(fallback) && fallback > 0 ? fallback : 0;
  }

  function extractSearchResultsFromPage() {
    if (isBlockedOrLoginPage()) {
      return {
        ok: false,
        blocked: true,
        reason: "Login or verification required on PDD search page.",
      };
    }
    const rawData = readRawData();
    const listCandidates = [];

    // Try exact PDD search_result.html rawData paths (stores.store.data.ssrListData.list)
    const tryList = (arr) => {
      if (Array.isArray(arr) && arr.length > 0) listCandidates.push(...arr);
    };
    const storeRoot =
      (rawData && rawData.stores && rawData.stores.store) ||
      (rawData && rawData.store) ||
      null;
    if (storeRoot) {
      tryList(storeRoot.data && storeRoot.data.ssrListData && storeRoot.data.ssrListData.list);
      tryList(storeRoot.data && storeRoot.data.list);
      tryList(storeRoot.dataMap && storeRoot.dataMap["0"] && storeRoot.dataMap["0"].list);
      tryList(storeRoot.initDataObj && storeRoot.initDataObj.goodsList);
      tryList(storeRoot.goodsList);
    }
    if (listCandidates.length === 0 && rawData) {
      collectSearchCandidatesFromObject(rawData, listCandidates);
    }
    let reactSearchKey = "";
    if (listCandidates.length === 0) {
      const reactRes = readSearchItemsFromReact();
      if (reactRes.items.length > 0) {
        listCandidates.push(...reactRes.items);
      }
      reactSearchKey = reactRes.searchKey || "";
    }

    const SERVICE_PATTERNS = [
      { label: "Free Return Shipping", re: /free return shipping|退货包运费|退货包邮/i },
      { label: "Official Invoice", re: /official invoice|正规发票|电子发票/i },
      { label: "Authenticity insurance", re: /authenticity insurance|正品险/i },
      { label: "24-hour shipping", re: /24.?hour shipping|shipping within 24 hours|24小时发货/i },
      { label: "10x back if fake", re: /10x back if fake|假一赔十/i },
      { label: "Speedy Refund", re: /speedy refund|极速退款/i },
    ];

    function parseListingBadges(text, extraTags, trackInfo, iconUrls) {
      const combined = `${text || ""} ${(extraTags || []).join(" ")}`;
      const trackIds = String(trackInfo || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const urls = (iconUrls || []).join(" ").toLowerCase();
      const services = [];
      for (const sp of SERVICE_PATTERNS) {
        if (sp.re.test(combined)) services.push(sp.label);
      }
      return {
        freeShipping:
          trackIds.includes("2&90109") ||
          urls.includes("/promo/conso/") ||
          /free shipping|包邮/i.test(combined),
        isOfficial:
          trackIds.includes("2&10") ||
          urls.includes("/promo/mall/") ||
          /official|官方|旗舰店/i.test(combined),
        isBrand:
          trackIds.includes("2&10014") ||
          urls.includes("11437d6e-854b-44c3-8c73-635d84d61915") ||
          /\bbrand\b|品牌/i.test(combined),
        isMegaSave:
          trackIds.includes("2&20001") ||
          urls.includes("cd8f2b8a-8011-49e3-a9fe-39b3a050248d") ||
          /mega save|百亿补贴/i.test(combined),
        ship24h: /24.?h(?:our)?s?|24小时/i.test(combined),
        services: services.length > 0 ? services : undefined,
      };
    }

    const byGoodsId = new Map();
    for (const item of listCandidates) {
      const g = unwrapSearchItem(item);
      if (!g) continue;
      const goodsId = Number(g.goodsID || g.goods_id || g.goodsId || 0);
      if (!goodsId || byGoodsId.has(goodsId)) continue;
      const groupPrice = parseSearchPrice(g);
      if (groupPrice <= 0) continue;

      const rawTags = [];
      for (const arr of [g.tagList, g.tag_list, g.iconList, g.icon_list, g.promotionTags, g.serviceTagList]) {
        if (Array.isArray(arr)) {
          for (const t of arr) {
            if (typeof t === "string") rawTags.push(t);
            else if (t && (t.text || t.title || t.desc || t.name)) {
              rawTags.push(String(t.text || t.title || t.desc || t.name));
            }
          }
        }
      }
      const goodsName = String(g.goodsName || g.goods_name || g.short_name || g.hd_thumb_title || "").trim();
      const seller = String(g.mallName || g.mall_name || (g.pricePrefixInfo ? `${g.pricePrefixInfo}` : "PDD Search"));
      const iconUrls = Array.isArray(g.prefixIcons)
        ? g.prefixIcons.map((ic) => (ic && ic.url ? String(ic.url) : "")).filter(Boolean)
        : [];
      const badges = parseListingBadges(
        `${goodsName} ${seller} ${g.pricePrefixInfo || ""} ${g.salesTip || g.sales_tip || ""}`,
        rawTags,
        g.titleIconTrackInfo,
        iconUrls
      );

      const rawLinkValue = g.linkURL || g.link_url;
      const rawLink = rawLinkValue
        ? `https://mobile.pinduoduo.com/${String(rawLinkValue).replace(/^\/+/, "")}`
        : `https://mobile.pinduoduo.com/goods.html?goods_id=${goodsId}`;
      const productUrl = (() => {
        try {
          const u = new URL(rawLink);
          const sp = new URL(window.location.href).searchParams;
          const q = sp.get("search_key") || "";
          const pageId = sp.get("page_id") || "";
          if (q && !u.searchParams.has("_x_query")) u.searchParams.set("_x_query", q);
          if (!u.searchParams.has("refer_page_el_sn")) u.searchParams.set("refer_page_el_sn", "99369");
          if (!u.searchParams.has("refer_rn")) u.searchParams.set("refer_rn", "");
          if (!u.searchParams.has("page_from")) u.searchParams.set("page_from", "23");
          if (!u.searchParams.has("refer_page_name")) u.searchParams.set("refer_page_name", "search_result");
          if (pageId && !u.searchParams.has("refer_page_id")) u.searchParams.set("refer_page_id", pageId);
          if (!u.searchParams.has("refer_page_sn")) u.searchParams.set("refer_page_sn", "10015");
          return u.toString();
        } catch {
          return rawLink;
        }
      })();

      byGoodsId.set(goodsId, {
        goodsId,
        goodsName,
        brand: g.brandName || g.brand_name || undefined,
        seller,
        soldTip: g.salesTip || g.sales_tip || undefined,
        thumbUrl: g.imgUrl || g.thumbUrl || g.thumb_url || g.hd_thumb_url || undefined,
        groupPrice,
        ...badges,
        url: productUrl,
      });
    }

    // Fallback: DOM scraping (a[href*="goods_id="], [data-goods-id], or card fiber parent)
    if (byGoodsId.size === 0) {
      const links = Array.from(document.querySelectorAll('a[href*="goods_id="], [data-goods-id], [data-goodsid]'));
      for (const a of links) {
        const href = a.getAttribute("href") || "";
        const idMatch = href.match(/goods_id=(\d+)/);
        const attrId = a.getAttribute("data-goods-id") || a.getAttribute("data-goodsid") || "";
        const goodsId = Number((idMatch && idMatch[1]) || attrId || 0);
        if (!goodsId || byGoodsId.has(goodsId)) continue;
        const text = (a.innerText || "").replace(/\s+/g, " ").trim();
        const priceMatch = text.match(/[¥￥]\s*(\d+(?:\.\d{1,2})?)/);
        if (!priceMatch) continue;
        const img = a.querySelector("img");
        const imgAlts = Array.from(a.querySelectorAll("img"))
          .map((el) => el.getAttribute("alt") || "")
          .filter(Boolean);
        const soldMatch = text.match(/(\d+(?:\.\d+)?[kK万+]*\s*(?:Sold|Total Sold|已拼))/i);
        const badges = parseListingBadges(text, imgAlts);
        byGoodsId.set(goodsId, {
          goodsId,
          goodsName: text.slice(0, 80),
          seller: "PDD Search",
          soldTip: soldMatch ? soldMatch[1] : undefined,
          thumbUrl: img ? img.src : undefined,
          groupPrice: Number(priceMatch[1]),
          ...badges,
          url: `https://mobile.pinduoduo.com/goods.html?goods_id=${goodsId}`,
        });
      }
    }

    const items = Array.from(byGoodsId.values());
    if (items.length === 0) {
      return {
        ok: false,
        reason: "No search result listings found on this page.",
      };
    }

    const urlSearchKey = (() => {
      try {
        return new URL(window.location.href).searchParams.get("search_key") || "";
      } catch {
        return "";
      }
    })();
    const searchQuery =
      urlSearchKey ||
      reactSearchKey ||
      (storeRoot &&
        storeRoot.data &&
        (storeRoot.data.searchKey ||
          (storeRoot.data.ssrListData && storeRoot.data.ssrListData.searchKey))) ||
      "";

    return {
      ok: true,
      items,
      searchQuery: String(searchQuery).trim() || undefined,
      scrapedAt: Math.floor(Date.now() / 1000),
    };
  }

  ext.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message && message.type === "PDD_EXTRACT_SEARCH") {
      try {
        sendResponse(extractSearchResultsFromPage());
      } catch (err) {
        sendResponse({
          ok: false,
          reason: String(err && err.message ? err.message : err),
        });
      }
      return true;
    }

    if (message && message.type === "PDD_FETCH_GOODS" && message.url) {
      fetchGoodsFromUrl(message.url)
        .then((res) => sendResponse(res))
        .catch((err) =>
          sendResponse({
            ok: false,
            needsTab: true,
            reason: String(err && err.message ? err.message : err),
          })
        );
      return true;
    }

    if (message && message.type === "PDD_EXTRACT_GOODS") {
      Promise.resolve()
        .then(() => extractGoodsFromPage())
        .then((res) => sendResponse(res))
        .catch((err) =>
          sendResponse({
            ok: false,
            reason: String(err && err.message ? err.message : err),
          })
        );
      return true;
    }

    if (message && message.type === "PDD_EXTRACT_ORDERS") {
      extractAndSync({ autoScroll: Boolean(message.autoScroll) })
        .then((res) => sendResponse(res))
        .catch((err) =>
          sendResponse({ ok: false, reason: String(err && err.message ? err.message : err) })
        );
      return true;
    }

    if (message && message.type === "PDD_FETCH_TRACKING_HTML" && message.url) {
      fetch(message.url, { credentials: "include" })
        .then(async (res) => {
          const html = await res.text();
          sendResponse({ ok: res.ok, status: res.status, finalUrl: res.url, html });
        })
        .catch((err) =>
          sendResponse({ ok: false, reason: String(err && err.message ? err.message : err) })
        );
      return true;
    }

    return false;
  });
})();
