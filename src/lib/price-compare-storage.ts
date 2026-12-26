import * as React from "react";
import { parsePackUnit } from "@/lib/unit-parser";
import type {
  CompareGroup,
  ScrapedGoodsPayload,
  TrackedSku,
} from "@/types/price-compare";

const GROUPS_KEY = "pdd_compare_groups";
const SKUS_KEY = "pdd_compare_skus";

const NOW = Math.floor(Date.now() / 1000);

export const SAMPLE_COMPARE_GROUPS: CompareGroup[] = [
  {
    id: "cat-litter",
    name: "Cat Litter",
    unitFamily: "weight",
    unit: "kg",
    catIds: [16378],
    createdAt: NOW - 86400 * 14,
  },
  {
    id: "laundry-powder",
    name: "Laundry Powder",
    unitFamily: "weight",
    unit: "kg",
    catIds: [14102],
    createdAt: NOW - 86400 * 10,
  },
];

export const SAMPLE_TRACKED_SKUS: TrackedSku[] = [
  {
    key: "914946238409:1995361367925",
    groupId: "cat-litter",
    goodsId: 914946238409,
    skuId: 1995361367925,
    goodsName:
      "Bentonite Cat Litter - Instant Clumping, Instant Water Absorption",
    brand: "WangChongJi",
    seller: "旺宠纪宠物用品旗舰店",
    isFlagship: true,
    skuSpec: "9.8kg",
    soldTip: "173K+ Sold",
    catId: 16378,
    quantity: 9.8,
    unit: "kg",
    promoLabel: "万人团价",
    multiBuyLabel: "2件9.9折",
    freeShipping: true,
    isOfficial: true,
    ship24h: true,
    services: ["Free Return Shipping", "24-hour shipping", "Speedy Refund"],
    url: "https://mobile.pinduoduo.com/goods.html?goods_id=914946238409",
    currentPrice: 10.6,
    linePrice: 35.56,
    lowestPrice: 9.9,
    lowestAt: NOW - 86400 * 9,
    highestPrice: 16.8,
    lastScrapedAt: NOW - 120,
    history: [
      { ts: NOW - 86400 * 28, price: 16.8, source: "sample" },
      { ts: NOW - 86400 * 21, price: 14.5, source: "sample" },
      { ts: NOW - 86400 * 14, price: 13.9, source: "sample" },
      { ts: NOW - 86400 * 9, price: 9.9, source: "sample" },
      { ts: NOW - 86400 * 5, price: 12.2, source: "sample" },
      { ts: NOW - 86400 * 2, price: 10.9, source: "sample" },
      { ts: NOW - 120, price: 10.6, linePrice: 35.56, promoLabel: "万人团价", source: "sample" },
    ],
  },
  {
    key: "914946238409:1994296759465",
    groupId: "cat-litter",
    goodsId: 914946238409,
    skuId: 1994296759465,
    goodsName:
      "Bentonite Cat Litter - Instant Clumping, Instant Water Absorption",
    brand: "WangChongJi",
    seller: "旺宠纪宠物用品旗舰店",
    isFlagship: true,
    skuSpec: "[Trial Pack]4.8kg scented balls",
    soldTip: "173K+ Sold",
    catId: 16378,
    quantity: 4.8,
    unit: "kg",
    promoLabel: "万人团价",
    multiBuyLabel: "2件9.9折",
    freeShipping: true,
    isOfficial: true,
    ship24h: true,
    services: ["Free Return Shipping", "24-hour shipping", "Speedy Refund"],
    url: "https://mobile.pinduoduo.com/goods.html?goods_id=914946238409",
    currentPrice: 5.79,
    linePrice: 28.01,
    lowestPrice: 5.49,
    lowestAt: NOW - 86400 * 9,
    highestPrice: 9.9,
    lastScrapedAt: NOW - 120,
    history: [
      { ts: NOW - 86400 * 28, price: 9.9, source: "sample" },
      { ts: NOW - 86400 * 21, price: 8.5, source: "sample" },
      { ts: NOW - 86400 * 9, price: 5.49, source: "sample" },
      { ts: NOW - 86400 * 3, price: 6.2, source: "sample" },
      { ts: NOW - 120, price: 5.79, linePrice: 28.01, promoLabel: "万人团价", source: "sample" },
    ],
  },
  {
    key: "882310492110:1902349182736",
    groupId: "cat-litter",
    goodsId: 882310492110,
    skuId: 1902349182736,
    goodsName: "Emily Pets 12kg Value Pack",
    brand: "Emily Pets",
    seller: "PetHome Direct",
    skuSpec: "12kg (6kg×2 bags)",
    soldTip: "42K+ Sold",
    quantity: 12,
    unit: "kg",
    promoLabel: "百亿补贴",
    multiBuyLabel: "Free shipping",
    freeShipping: true,
    isMegaSave: true,
    services: ["Free Return Shipping", "10x back if fake", "Authenticity insurance"],
    url: "https://mobile.pinduoduo.com/goods.html?goods_id=882310492110",
    currentPrice: 11.88,
    linePrice: 39.9,
    lowestPrice: 11.88,
    lowestAt: NOW - 1080,
    highestPrice: 19.9,
    lastScrapedAt: NOW - 1080,
    history: [
      { ts: NOW - 86400 * 20, price: 19.9, source: "sample" },
      { ts: NOW - 86400 * 12, price: 15.2, source: "sample" },
      { ts: NOW - 86400 * 4, price: 12.9, source: "sample" },
      { ts: NOW - 1080, price: 11.88, linePrice: 39.9, promoLabel: "百亿补贴", source: "sample" },
    ],
  },
  {
    key: "771029384756:1712345678901",
    groupId: "cat-litter",
    goodsId: 771029384756,
    skuId: 1712345678901,
    goodsName: "Pidán Mixed Tofu Cat Litter",
    brand: "Pidán",
    seller: "Pidán 官方旗舰店",
    isFlagship: true,
    skuSpec: "10kg Mixed Tofu",
    soldTip: "89K+ Sold",
    quantity: 10,
    unit: "kg",
    promoLabel: "2件9.5折",
    multiBuyLabel: "Official store",
    freeShipping: true,
    isOfficial: true,
    isBrand: true,
    services: ["Official Invoice", "Free Return Shipping", "Authenticity insurance"],
    url: "https://mobile.pinduoduo.com/goods.html?goods_id=771029384756",
    currentPrice: 14.9,
    linePrice: 48.0,
    lowestPrice: 13.5,
    lowestAt: NOW - 86400 * 11,
    highestPrice: 21.0,
    lastScrapedAt: NOW - 3600,
    history: [
      { ts: NOW - 86400 * 24, price: 21.0, source: "sample" },
      { ts: NOW - 86400 * 11, price: 13.5, source: "sample" },
      { ts: NOW - 86400 * 4, price: 15.4, source: "sample" },
      { ts: NOW - 3600, price: 14.9, linePrice: 48.0, promoLabel: "2件9.5折", source: "sample" },
    ],
  },
  {
    key: "661029384711:1612345678001",
    groupId: "laundry-powder",
    goodsId: 661029384711,
    skuId: 1612345678001,
    goodsName: "Tide Deep Clean Laundry Powder",
    brand: "Tide",
    seller: "宝洁官方旗舰店",
    isFlagship: true,
    skuSpec: "3kg + 500g Promo",
    soldTip: "110K+ Sold",
    catId: 14102,
    quantity: 3.5,
    unit: "kg",
    promoLabel: "百亿补贴",
    freeShipping: true,
    isOfficial: true,
    isMegaSave: true,
    isBrand: true,
    ship24h: true,
    services: ["Free Return Shipping", "Official Invoice", "24-hour shipping", "10x back if fake"],
    url: "https://mobile.pinduoduo.com/goods.html?goods_id=661029384711",
    currentPrice: 33.0,
    linePrice: 45.0,
    lowestPrice: 31.15,
    lowestAt: NOW - 86400 * 15,
    highestPrice: 42.0,
    lastScrapedAt: NOW - 7200,
    history: [
      { ts: NOW - 86400 * 25, price: 42.0, source: "sample" },
      { ts: NOW - 86400 * 15, price: 31.15, source: "sample" },
      { ts: NOW - 7200, price: 33.0, linePrice: 45.0, promoLabel: "百亿补贴", source: "sample" },
    ],
  },
];

export interface ScrapeProgress {
  phase: "search" | "enrich" | "done" | "cancelled" | "error";
  query: string;
  current: number;
  total: number;
  detailed: number;
  cancelling?: boolean;
  message: string;
}

interface BrowserLike {
  storage?: {
    local: {
      get: (keys: string[]) => Promise<Record<string, unknown>>;
      set: (items: Record<string, unknown>) => Promise<void>;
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
    query: (q: { active?: boolean; currentWindow?: boolean }) => Promise<Array<{ id?: number; url?: string }>>;
    get?: (tabId: number) => Promise<{ id?: number; url?: string; status?: string }>;
    create?: (opts: { url: string; active?: boolean }) => Promise<{ id?: number; url?: string }>;
    update?: (tabId: number, opts: { url: string }) => Promise<{ id?: number; url?: string }>;
    remove?: (tabId: number) => Promise<void>;
    sendMessage: (
      tabId: number,
      msg: unknown
    ) => Promise<{
      ok?: boolean;
      blocked?: boolean;
      retryable?: boolean;
      needsTab?: boolean;
      goods?: ScrapedGoodsPayload;
      items?: Array<{
        goodsId: number;
        goodsName: string;
        brand?: string;
        seller: string;
        soldTip?: string;
        thumbUrl?: string;
        groupPrice: number;
        freeShipping?: boolean;
        isOfficial?: boolean;
        isBrand?: boolean;
        isMegaSave?: boolean;
        ship24h?: boolean;
        services?: string[];
        url: string;
      }>;
      searchQuery?: string;
      scrapedAt?: number;
      reason?: string;
    }>;
  };
}

function isBlockedPddUrl(url?: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes("login.html") ||
    lower.includes("/login") ||
    lower.includes("verify") ||
    lower.includes("verification") ||
    lower.includes("captcha")
  );
}

async function sleepCancelable(
  ms: number,
  isCancelled: () => boolean
): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (isCancelled()) return false;
    const step = Math.min(150, Math.max(20, end - Date.now()));
    await new Promise((r) => window.setTimeout(r, step));
  }
  return !isCancelled();
}

async function sendMessageWithTimeout<T>(
  sendMessage: (tabId: number, msg: unknown) => Promise<T>,
  tabId: number,
  msg: unknown,
  timeoutMs = 9000
): Promise<T> {
  let timer: number | undefined;
  try {
    return await Promise.race([
      sendMessage(tabId, msg),
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => {
          reject(new Error(`Timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      window.clearTimeout(timer);
    }
  }
}

async function waitForTabReady(
  tabsApi: NonNullable<BrowserLike["tabs"]>,
  tabId: number,
  isCancelled: () => boolean,
  timeoutMs = 9000
): Promise<{ ready: boolean; blocked?: boolean; cancelled?: boolean; url?: string }> {
  if (!tabsApi.get) {
    const ok = await sleepCancelable(1000, isCancelled);
    return ok ? { ready: true } : { ready: false, cancelled: true };
  }
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (isCancelled()) return { ready: false, cancelled: true };
    try {
      const info = await tabsApi.get(tabId);
      if (isBlockedPddUrl(info?.url)) {
        return { ready: false, blocked: true, url: info?.url };
      }
      if (info?.status === "complete") {
        return { ready: true, url: info?.url };
      }
    } catch {
      return { ready: false };
    }
    const ok = await sleepCancelable(120, isCancelled);
    if (!ok) return { ready: false, cancelled: true };
  }
  return { ready: true };
}

async function waitForGoodsNavigation(
  tabsApi: NonNullable<BrowserLike["tabs"]>,
  tabId: number,
  expectedGoodsId: number,
  isCancelled: () => boolean,
  timeoutMs = 4500
): Promise<{ ready: boolean; blocked?: boolean; cancelled?: boolean; url?: string }> {
  if (!tabsApi.get) {
    const ok = await sleepCancelable(250, isCancelled);
    return ok ? { ready: true } : { ready: false, cancelled: true };
  }
  const needle = `goods_id=${expectedGoodsId}`;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (isCancelled()) return { ready: false, cancelled: true };
    try {
      const info = await tabsApi.get(tabId);
      if (isBlockedPddUrl(info?.url)) {
        return { ready: false, blocked: true, url: info?.url };
      }
      if (info?.url && info.url.includes(needle)) {
        return { ready: true, url: info.url };
      }
    } catch {
      return { ready: false };
    }
    const ok = await sleepCancelable(80, isCancelled);
    if (!ok) return { ready: false, cancelled: true };
  }
  return { ready: true };
}

function getBrowserApi(): BrowserLike | null {
  if (typeof window === "undefined") return null;
  const g = globalThis as unknown as { browser?: BrowserLike; chrome?: BrowserLike };
  return g.browser ?? g.chrome ?? null;
}

export function usePriceCompare() {
  const [groups, setGroups] = React.useState<CompareGroup[]>([]);
  const [skus, setSkus] = React.useState<TrackedSku[]>([]);
  const [isSample, setIsSample] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);
  const [scrapeProgress, setScrapeProgress] = React.useState<ScrapeProgress | null>(null);
  const cancelScrapeRef = React.useRef(false);
  const isScrapingRef = React.useRef(false);

  React.useEffect(() => {
    const api = getBrowserApi();
    if (!api?.storage?.local) return;
    api.storage.local
      .get([GROUPS_KEY, SKUS_KEY])
      .then((res) => {
        const storedGroups = res[GROUPS_KEY];
        const storedSkus = res[SKUS_KEY];
        if (Array.isArray(storedGroups) && storedGroups.length > 0) {
          setGroups(storedGroups as CompareGroup[]);
          setSkus(Array.isArray(storedSkus) ? (storedSkus as TrackedSku[]) : []);
          setIsSample(false);
        }
      })
      .catch(() => {
        // Stay empty
      });

    const handleChange = (
      changes: Record<string, { newValue?: unknown }>,
      area: string
    ) => {
      if (area !== "local") return;
      if (GROUPS_KEY in changes) {
        const nextG = changes[GROUPS_KEY]?.newValue;
        setGroups(Array.isArray(nextG) ? (nextG as CompareGroup[]) : []);
        setIsSample(false);
      }
      if (SKUS_KEY in changes) {
        const nextS = changes[SKUS_KEY]?.newValue;
        setSkus(Array.isArray(nextS) ? (nextS as TrackedSku[]) : []);
        setIsSample(false);
      }
    };

    api.storage.onChanged?.addListener(handleChange);
    return () => {
      api.storage?.onChanged?.removeListener(handleChange);
    };
  }, []);

  const loadSampleData = React.useCallback(() => {
    setGroups(SAMPLE_COMPARE_GROUPS);
    setSkus(SAMPLE_TRACKED_SKUS);
    setIsSample(true);
    setStatus(null);
  }, []);

  const persist = React.useCallback(async (nextGroups: CompareGroup[], nextSkus: TrackedSku[]) => {
    setGroups(nextGroups);
    setSkus(nextSkus);
    setIsSample(false);
    const api = getBrowserApi();
    if (api?.storage?.local) {
      await api.storage.local.set({
        [GROUPS_KEY]: nextGroups,
        [SKUS_KEY]: nextSkus,
      });
    }
  }, []);

  const saveScrapedGoods = React.useCallback(
    async (payload: ScrapedGoodsPayload, groupName: string) => {
      const cleanName = groupName.trim() || "General";
      let targetGroup = groups.find(
        (g) => g.name.toLowerCase() === cleanName.toLowerCase()
      );
      const nextGroups = [...groups];

      if (!targetGroup) {
        const firstParsed = parsePackUnit(
          payload.skus[0]?.spec,
          payload.netContent,
          payload.goodsName
        );
        targetGroup = {
          id: cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now(),
          name: cleanName,
          unitFamily: firstParsed?.unitFamily ?? "weight",
          unit: firstParsed?.unit ?? "kg",
          catIds: payload.catId ? [payload.catId] : [],
          createdAt: payload.scrapedAt,
        };
        nextGroups.push(targetGroup);
      } else if (payload.catId && !targetGroup.catIds.includes(payload.catId)) {
        targetGroup = { ...targetGroup, catIds: [...targetGroup.catIds, payload.catId] };
        const idx = nextGroups.findIndex((g) => g.id === targetGroup!.id);
        if (idx >= 0) nextGroups[idx] = targetGroup;
      }

      const nextSkus = [...skus];
      for (const s of payload.skus) {
        const key = `${payload.goodsId}:${s.skuId}`;
        const parsed = parsePackUnit(s.spec, payload.netContent, payload.goodsName);
        const qty = parsed?.quantity ?? 1;
        const unit = parsed?.unit ?? targetGroup.unit;
        const existingIdx = nextSkus.findIndex((x) => x.key === key);
        const point = {
          ts: payload.scrapedAt,
          price: s.groupPrice,
          linePrice: s.oldGroupPrice || s.normalPrice,
          promoLabel: payload.promoLabel,
          source: "visit" as const,
        };

        if (existingIdx >= 0) {
          const prev = nextSkus[existingIdx];
          const lowestPrice = Math.min(prev.lowestPrice, s.groupPrice);
          const highestPrice = Math.max(prev.highestPrice, s.groupPrice);
          nextSkus[existingIdx] = {
            ...prev,
            groupId: targetGroup.id,
            currentPrice: s.groupPrice,
            linePrice: s.oldGroupPrice || s.normalPrice || prev.linePrice,
            lowestPrice,
            lowestAt: s.groupPrice <= prev.lowestPrice ? payload.scrapedAt : prev.lowestAt,
            highestPrice,
            lastScrapedAt: payload.scrapedAt,
            history: [...prev.history, point],
          };
        } else {
          nextSkus.push({
            key,
            groupId: targetGroup.id,
            goodsId: payload.goodsId,
            skuId: s.skuId,
            goodsName: payload.goodsName,
            brand: payload.brand || "Unbranded",
            seller: payload.seller,
            isFlagship: payload.isFlagship,
            skuSpec: s.spec,
            thumbUrl: s.thumbUrl,
            soldTip: payload.soldTip,
            catId: payload.catId,
            quantity: qty,
            unit,
            promoLabel: payload.promoLabel,
            multiBuyLabel: s.multiBuyLabel,
            freeShipping: payload.freeShipping,
            isOfficial: payload.isOfficial,
            isBrand: payload.isBrand,
            isMegaSave: payload.isMegaSave,
            ship24h: payload.ship24h,
            services: payload.services,
            url: payload.url,
            currentPrice: s.groupPrice,
            linePrice: s.oldGroupPrice || s.normalPrice,
            lowestPrice: s.groupPrice,
            lowestAt: payload.scrapedAt,
            highestPrice: s.groupPrice,
            lastScrapedAt: payload.scrapedAt,
            history: [point],
          });
        }
      }

      await persist(nextGroups, nextSkus);
      setStatus(`Saved ${payload.skus.length} SKU(s) to ${targetGroup.name}.`);
    },
    [groups, skus, persist]
  );

  const scrapeActiveGoodsTab = React.useCallback(async (groupName: string) => {
    const api = getBrowserApi();
    if (!api?.tabs?.query || !api?.tabs?.sendMessage) {
      setStatus("Open a PDD product page in Firefox to scrape live SKUs.");
      return;
    }
    const tabs = await api.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (!tab?.id || !tab.url || (!tab.url.includes("yangkeduo.com") && !tab.url.includes("pinduoduo.com"))) {
      setStatus("Open a PDD product page first.");
      return;
    }
    try {
      const res = await sendMessageWithTimeout(
        api.tabs.sendMessage,
        tab.id,
        { type: "PDD_EXTRACT_GOODS" },
        9000
      );
      if (res?.ok && res.goods) {
        await saveScrapedGoods(res.goods, groupName);
      } else {
        setStatus(res?.reason || "Could not read product data from this page.");
      }
    } catch {
      setStatus("Timed out or failed reading product data from this page.");
    }
  }, [saveScrapedGoods]);

  const removeSku = React.useCallback(
    async (key: string) => {
      const target = skus.find((s) => s.key === key);
      await persist(groups, skus.filter((s) => s.key !== key));
      setStatus(target ? `Deleted "${target.goodsName}".` : "Deleted 1 listing.");
    },
    [groups, skus, persist]
  );

  const removeSkus = React.useCallback(
    async (keys: string[]) => {
      const keySet = new Set(keys);
      const removedCount = skus.filter((s) => keySet.has(s.key)).length;
      if (removedCount === 0) return;
      await persist(groups, skus.filter((s) => !keySet.has(s.key)));
      setStatus(`Deleted ${removedCount} listing(s).`);
    },
    [groups, skus, persist]
  );

  const scrapeActiveSearchTab = React.useCallback(async (groupName: string) => {
    const api = getBrowserApi();
    if (!api?.tabs?.query || !api?.tabs?.sendMessage) {
      setStatus("Open a PDD search results page in Firefox to scrape.");
      return;
    }
    const tabs = await api.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (!tab?.id || !tab.url || (!tab.url.includes("yangkeduo.com") && !tab.url.includes("pinduoduo.com"))) {
      setStatus("Open a PDD search results page first.");
      return;
    }
    let res: Awaited<ReturnType<NonNullable<BrowserLike["tabs"]>["sendMessage"]>>;
    try {
      res = await sendMessageWithTimeout(
        api.tabs.sendMessage,
        tab.id,
        { type: "PDD_EXTRACT_SEARCH" },
        5000
      );
    } catch {
      setStatus("Timed out or failed reading search results from this page.");
      return;
    }
    if (!res?.ok || !Array.isArray(res.items) || res.items.length === 0) {
      setStatus(res?.reason || "No search listings found on this page.");
      return;
    }
    const rawInput = groupName.trim();
    const urlSearchKey = (() => {
      try {
        return new URL(tab.url).searchParams.get("search_key") || "";
      } catch {
        return "";
      }
    })();
    const detected = (res.searchQuery || urlSearchKey || "").trim();
    const titleCaseDetected = detected
      ? detected.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
      : "";
    const cleanName =
      rawInput && rawInput.toLowerCase() !== "general"
        ? rawInput
        : titleCaseDetected || rawInput || "General";
    const ts = res.scrapedAt ?? Math.floor(Date.now() / 1000);
    let targetGroup = groups.find((g) => g.name.toLowerCase() === cleanName.toLowerCase());
    const nextGroups = [...groups];
    if (!targetGroup) {
      const firstParsed = parsePackUnit(res.items[0].goodsName);
      targetGroup = {
        id: cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now(),
        name: cleanName,
        unitFamily: firstParsed?.unitFamily ?? "weight",
        unit: firstParsed?.unit ?? "kg",
        catIds: [],
        createdAt: ts,
      };
      nextGroups.push(targetGroup);
    }
    const nextSkus = [...skus];
    for (const item of res.items) {
      const key = `${item.goodsId}:0`;
      const parsed = parsePackUnit(item.goodsName);
      const qty = parsed?.quantity ?? 1;
      const unit = parsed?.unit ?? targetGroup.unit;
      const idx = nextSkus.findIndex((s) => s.key === key);
      const point = { ts, price: item.groupPrice, source: "visit" as const };
      if (idx >= 0) {
        const prev = nextSkus[idx];
        nextSkus[idx] = {
          ...prev,
          groupId: targetGroup.id,
          brand: item.brand || prev.brand,
          freeShipping: item.freeShipping ?? prev.freeShipping,
          isOfficial: item.isOfficial ?? prev.isOfficial,
          isBrand: item.isBrand ?? prev.isBrand,
          isMegaSave: item.isMegaSave ?? prev.isMegaSave,
          ship24h: item.ship24h ?? prev.ship24h,
          services: item.services ?? prev.services,
          currentPrice: item.groupPrice,
          lowestPrice: Math.min(prev.lowestPrice, item.groupPrice),
          highestPrice: Math.max(prev.highestPrice, item.groupPrice),
          lastScrapedAt: ts,
          history: [...prev.history, point],
        };
      } else {
        nextSkus.push({
          key,
          groupId: targetGroup.id,
          goodsId: item.goodsId,
          skuId: 0,
          goodsName: item.goodsName,
          brand: item.brand || (item.seller === "PDD Search" ? "" : item.seller),
          seller: item.seller,
          skuSpec: item.goodsName,
          thumbUrl: item.thumbUrl,
          soldTip: item.soldTip,
          freeShipping: item.freeShipping,
          isOfficial: item.isOfficial,
          isBrand: item.isBrand,
          isMegaSave: item.isMegaSave,
          ship24h: item.ship24h,
          services: item.services,
          quantity: qty,
          unit,
          url: item.url,
          currentPrice: item.groupPrice,
          linePrice: item.groupPrice,
          lowestPrice: item.groupPrice,
          lowestAt: ts,
          highestPrice: item.groupPrice,
          lastScrapedAt: ts,
          history: [point],
        });
      }
    }
    await persist(nextGroups, nextSkus);
    setStatus(`Saved ${res.items.length} search listing(s) to ${targetGroup.name}.`);
  }, [groups, skus, persist]);

  const updateGroup = React.useCallback(
    async (
      id: string,
      patch: Partial<Pick<CompareGroup, "name" | "category" | "icon">>
    ) => {
      const target = groups.find((g) => g.id === id);
      const nextGroups = groups.map((g) =>
        g.id === id ? { ...g, ...patch } : g
      );
      await persist(nextGroups, skus);
      const name = (patch.name ?? target?.name ?? "product group").trim();
      setStatus(`Updated ${name}.`);
    },
    [groups, skus, persist]
  );

  const deleteGroup = React.useCallback(
    async (id: string) => {
      const target = groups.find((g) => g.id === id);
      const nextGroups = groups.filter((g) => g.id !== id);
      const nextSkus = skus.filter((s) => s.groupId !== id);
      await persist(nextGroups, nextSkus);
      setStatus(`Deleted ${target?.name ?? "product group"}.`);
    },
    [groups, skus, persist]
  );

  const cancelScrape = React.useCallback(() => {
    if (!isScrapingRef.current) return;
    cancelScrapeRef.current = true;
    setScrapeProgress((prev) =>
      prev
        ? {
            ...prev,
            cancelling: true,
            message: `Cancelling "${prev.query}"…`,
          }
        : prev
    );
  }, []);

  const scrapeByQuery = React.useCallback(
    async (
      query: string,
      minCount: number,
      maxCount: number,
      includeAdditionalData = false
    ) => {
      const cleanQuery = query.trim();
      if (!cleanQuery) {
        const msg = "Enter a product search term first.";
        setStatus(msg);
        setScrapeProgress({
          phase: "error",
          query: "",
          current: 0,
          total: 0,
          detailed: 0,
          message: msg,
        });
        return;
      }
      if (isScrapingRef.current) return;

      const api = getBrowserApi();
      if (!api?.tabs?.create || !api?.tabs?.sendMessage) {
        const msg = "Open in Firefox extension to scrape PDD search results.";
        setStatus(msg);
        setScrapeProgress({
          phase: "error",
          query: cleanQuery,
          current: 0,
          total: 0,
          detailed: 0,
          message: msg,
        });
        return;
      }
      const tabsApi = api.tabs;

      isScrapingRef.current = true;
      cancelScrapeRef.current = false;
      const isCancelled = () => cancelScrapeRef.current;

      const searchUrl = `https://mobile.pinduoduo.com/search_result.html?search_key=${encodeURIComponent(cleanQuery)}&search_type=goods&source=index`;
      const openingMsg = `Opening search results for "${cleanQuery}"…`;
      setStatus(openingMsg);
      setScrapeProgress({
        phase: "search",
        query: cleanQuery,
        current: 0,
        total: 0,
        detailed: 0,
        message: openingMsg,
      });

      let searchTabId: number | undefined;
      let res: Awaited<ReturnType<NonNullable<BrowserLike["tabs"]>["sendMessage"]>> | null = null;
      const trackedTabIds = new Set<number>();
      const cleanupOnUnload = () => {
        for (const id of trackedTabIds) {
          try {
            void tabsApi.remove?.(id);
          } catch {
            // Ignore
          }
        }
      };
      if (typeof window !== "undefined") {
        window.addEventListener("beforeunload", cleanupOnUnload);
      }

      try {
      try {
        const tab = await tabsApi.create!({ url: searchUrl, active: false });
        searchTabId = tab?.id;
        if (searchTabId) trackedTabIds.add(searchTabId);
        if (!searchTabId) {
          const msg = "Could not open PDD search tab.";
          setStatus(msg);
          setScrapeProgress({
            phase: "error",
            query: cleanQuery,
            current: 0,
            total: 0,
            detailed: 0,
            message: msg,
          });
          return;
        }

        const tabReady = await waitForTabReady(tabsApi, searchTabId, isCancelled, 10000);
        if (tabReady.cancelled) {
          const msg = `Cancelled search for "${cleanQuery}".`;
          setStatus(msg);
          setScrapeProgress({
            phase: "cancelled",
            query: cleanQuery,
            current: 0,
            total: 0,
            detailed: 0,
            message: msg,
          });
          return;
        }

        if (tabReady.blocked) {
          const msg = `Login or verification required for "${cleanQuery}". Open Pinduoduo in a tab to verify, then try again.`;
          setStatus(msg);
          setScrapeProgress({
            phase: "error",
            query: cleanQuery,
            current: 0,
            total: 0,
            detailed: 0,
            message: msg,
          });
          return;
        }

        for (let attempt = 0; attempt < 5; attempt++) {
          if (isCancelled()) break;
          try {
            res = await sendMessageWithTimeout(
              tabsApi.sendMessage,
              searchTabId,
              { type: "PDD_EXTRACT_SEARCH" },
              5000
            );
            if (res?.ok && Array.isArray(res.items) && res.items.length > 0) {
              break;
            }
            if (res?.blocked) {
              break;
            }
          } catch {
            // Tab still initializing content script
          }
          if (attempt < 4) {
            const ok = await sleepCancelable(350, isCancelled);
            if (!ok) break;
          }
        }

        if (isCancelled()) {
          const msg = `Cancelled search for "${cleanQuery}".`;
          setStatus(msg);
          setScrapeProgress({
            phase: "cancelled",
            query: cleanQuery,
            current: 0,
            total: 0,
            detailed: 0,
            message: msg,
          });
          return;
        }

        if (!res?.ok || !Array.isArray(res.items) || res.items.length === 0) {
          const msg =
            res?.reason ||
            `No listings found yet for "${cleanQuery}". Open Pinduoduo to verify/check results and try again.`;
          setStatus(msg);
          setScrapeProgress({
            phase: "error",
            query: cleanQuery,
            current: 0,
            total: 0,
            detailed: 0,
            message: msg,
          });
          return;
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? `Search failed for "${cleanQuery}": ${err.message}`
            : `Search failed for "${cleanQuery}".`;
        setStatus(msg);
        setScrapeProgress({
          phase: "error",
          query: cleanQuery,
          current: 0,
          total: 0,
          detailed: 0,
          message: msg,
        });
        return;
      }

      const capped = Math.max(1, maxCount);
        const sliced = res.items.slice(0, capped);
        const titleCaseName = cleanQuery
          .toLowerCase()
          .replace(/\b\w/g, (c) => c.toUpperCase());
        const ts = res.scrapedAt ?? Math.floor(Date.now() / 1000);

        let targetGroup = groups.find(
          (g) => g.name.toLowerCase() === titleCaseName.toLowerCase()
        );
        const nextGroups = [...groups];
        if (!targetGroup) {
          const firstParsed = parsePackUnit(sliced[0].goodsName);
          targetGroup = {
            id:
              titleCaseName.toLowerCase().replace(/[^a-z0-9]+/g, "-") +
              "-" +
              Date.now(),
            name: titleCaseName,
            unitFamily: firstParsed?.unitFamily ?? "weight",
            unit: firstParsed?.unit ?? "kg",
            catIds: [],
            createdAt: ts,
          };
          nextGroups.push(targetGroup);
        }

        const minNote =
          sliced.length < minCount ? ` (below min ${minCount})` : "";
        if (!includeAdditionalData) {
          const nextSkus = [...skus];
          for (const item of sliced) {
            const key = `${item.goodsId}:0`;
            const parsed = parsePackUnit(item.goodsName);
            const qty = parsed?.quantity ?? 1;
            const unit = parsed?.unit ?? targetGroup.unit;
            const idx = nextSkus.findIndex((s) => s.key === key);
            const point = { ts, price: item.groupPrice, source: "visit" as const };
            if (idx >= 0) {
              const prev = nextSkus[idx];
              nextSkus[idx] = {
                ...prev,
                groupId: targetGroup.id,
                goodsName: item.goodsName,
                skuSpec: item.goodsName,
                brand: item.brand || prev.brand,
                freeShipping: item.freeShipping ?? prev.freeShipping,
                isOfficial: item.isOfficial ?? prev.isOfficial,
                isBrand: item.isBrand ?? prev.isBrand,
                isMegaSave: item.isMegaSave ?? prev.isMegaSave,
                ship24h: item.ship24h ?? prev.ship24h,
                services: item.services ?? prev.services,
                currentPrice: item.groupPrice,
                lowestPrice: Math.min(prev.lowestPrice, item.groupPrice),
                highestPrice: Math.max(prev.highestPrice, item.groupPrice),
                lastScrapedAt: ts,
                history: [...prev.history, point],
              };
            } else {
              nextSkus.push({
                key,
                groupId: targetGroup.id,
                goodsId: item.goodsId,
                skuId: 0,
                goodsName: item.goodsName,
                brand: item.brand || (item.seller === "PDD Search" ? "" : item.seller),
                seller: item.seller,
                skuSpec: item.goodsName,
                thumbUrl: item.thumbUrl,
                soldTip: item.soldTip,
                freeShipping: item.freeShipping,
                isOfficial: item.isOfficial,
                isBrand: item.isBrand,
                isMegaSave: item.isMegaSave,
                ship24h: item.ship24h,
                services: item.services,
                quantity: qty,
                unit,
                url: item.url,
                currentPrice: item.groupPrice,
                linePrice: item.groupPrice,
                lowestPrice: item.groupPrice,
                lowestAt: ts,
                highestPrice: item.groupPrice,
                lastScrapedAt: ts,
                history: [point],
              });
            }
          }
          await persist(nextGroups, nextSkus);
          const msg = `Saved ${sliced.length} listing(s) to ${targetGroup.name}${minNote}.`;
          setStatus(msg);
          setScrapeProgress({
            phase: "done",
            query: cleanQuery,
            current: sliced.length,
            total: sliced.length,
            detailed: 0,
            message: msg,
          });
          return;
        }

        // Remove stale unverified skuId:0 placeholders for items we're verifying now
        const scrapedGoodsIds = new Set(sliced.map((item) => item.goodsId));
        const detailedSkus = skus.filter(
          (s) => !(s.skuId === 0 && scrapedGoodsIds.has(s.goodsId))
        );
        let completedCount = 0;
        let detailedCount = 0;
        let blockedCount = 0;
        let failedCount = 0;
        let nextIndex = 0;
        let consecutiveFetchMisses = 0;
        let skipHtmlFetch = false;
        let persistChain: Promise<void> = Promise.resolve();

        const initDetailMsg = `Found ${sliced.length} listing(s). Checking variations (0/${sliced.length})…`;
        setStatus(initDetailMsg);
        setScrapeProgress({
          phase: "enrich",
          query: cleanQuery,
          current: 0,
          total: sliced.length,
          detailed: 0,
          cancelling: isCancelled(),
          message: initDetailMsg,
        });

        // Reusable pool of up to 3 background worker tabs (avoids 20 create/remove cycles)
        const DETAIL_POOL_SIZE = 3;
        const canReuseTabs = Boolean(tabsApi.update);
        const idlePoolTabs: number[] = [];
        let createdPoolCount = 0;
        const tabWaiters: Array<() => void> = [];
        const wakeTabWaiters = (all = false) => {
          if (all) {
            while (tabWaiters.length > 0) tabWaiters.shift()?.();
            return;
          }
          tabWaiters.shift()?.();
        };

        const acquireDetailTab = async (url: string): Promise<number | undefined> => {
          while (idlePoolTabs.length === 0 && createdPoolCount >= DETAIL_POOL_SIZE) {
            if (isCancelled()) return undefined;
            await new Promise<void>((resolve) => tabWaiters.push(resolve));
          }
          if (isCancelled()) return undefined;

          if (idlePoolTabs.length > 0 && canReuseTabs) {
            const reusedId = idlePoolTabs.pop()!;
            try {
              await tabsApi.update!(reusedId, { url });
              return reusedId;
            } catch {
              trackedTabIds.delete(reusedId);
              createdPoolCount = Math.max(0, createdPoolCount - 1);
            }
          }

          createdPoolCount++;
          try {
            const detailTab = await tabsApi.create!({ url, active: false });
            const newId = detailTab?.id;
            if (!newId) {
              createdPoolCount = Math.max(0, createdPoolCount - 1);
              wakeTabWaiters();
              return undefined;
            }
            trackedTabIds.add(newId);
            return newId;
          } catch {
            createdPoolCount = Math.max(0, createdPoolCount - 1);
            wakeTabWaiters();
            return undefined;
          }
        };

        const releaseDetailTab = async (tabId: number | undefined, reusable: boolean) => {
          if (!tabId) {
            wakeTabWaiters(isCancelled());
            return;
          }
          if (reusable && canReuseTabs && !isCancelled()) {
            idlePoolTabs.push(tabId);
            wakeTabWaiters();
            return;
          }
          createdPoolCount = Math.max(0, createdPoolCount - 1);
          trackedTabIds.delete(tabId);
          if (tabsApi.remove) {
            try {
              await tabsApi.remove(tabId);
            } catch {
              // Tab may already be closed
            }
          }
          wakeTabWaiters(isCancelled());
        };

        const fetchSingleItem = async (
          item: (typeof sliced)[number]
        ): Promise<{ goods?: ScrapedGoodsPayload; blocked?: boolean }> => {
          // 1. Fast path: fetch HTML from searchTabId unless CSR pages already proved rawData is null
          if (!skipHtmlFetch && searchTabId && tabsApi.sendMessage) {
            try {
              const fetchRes = await sendMessageWithTimeout(
                tabsApi.sendMessage,
                searchTabId,
                { type: "PDD_FETCH_GOODS", url: item.url },
                3500
              );
              if (fetchRes?.ok && fetchRes.goods) {
                consecutiveFetchMisses = 0;
                return { goods: fetchRes.goods };
              }
              if (fetchRes?.blocked) {
                return { blocked: true };
              }
              consecutiveFetchMisses++;
              if (consecutiveFetchMisses >= 2) {
                skipHtmlFetch = true;
              }
            } catch {
              consecutiveFetchMisses++;
              if (consecutiveFetchMisses >= 2) {
                skipHtmlFetch = true;
              }
            }
          }

          if (isCancelled()) return {};

          // 2. Reusable background tab pool (starts probing at document_end without waiting for images)
          const detailTabId = await acquireDetailTab(item.url);
          if (!detailTabId) return {};

          let slotTimer: number | undefined;
          let tabHealthy = true;
          try {
            const runTabExtract = async (): Promise<{
              goods?: ScrapedGoodsPayload;
              blocked?: boolean;
            }> => {
              const nav = await waitForGoodsNavigation(
                tabsApi,
                detailTabId,
                item.goodsId,
                isCancelled,
                4500
              );
              if (nav.cancelled) return {};
              if (nav.blocked) return { blocked: true };

              const extractDeadline = Date.now() + 9500;
              let contentRetries = 0;
              while (Date.now() < extractDeadline) {
                if (isCancelled()) return {};
                try {
                  const remaining = Math.max(1500, extractDeadline - Date.now());
                  const goodsRes = await sendMessageWithTimeout(
                    tabsApi.sendMessage!,
                    detailTabId,
                    { type: "PDD_EXTRACT_GOODS" },
                    Math.min(8000, remaining)
                  );
                  if (goodsRes?.blocked) {
                    return { blocked: true };
                  }
                  if (goodsRes?.ok && goodsRes.goods) {
                    // Guard against reading the previous product before navigation completed
                    if (goodsRes.goods.goodsId === item.goodsId) {
                      return { goods: goodsRes.goods };
                    }
                  } else if (goodsRes && !goodsRes.retryable) {
                    return {};
                  } else {
                    contentRetries++;
                    if (contentRetries >= 3) return {};
                  }
                } catch {
                  // Content script still injecting at document_end; probe again quickly
                }
                const ok = await sleepCancelable(140, isCancelled);
                if (!ok) return {};
              }
              return {};
            };

            return await Promise.race([
              runTabExtract(),
              new Promise<{ goods?: ScrapedGoodsPayload; blocked?: boolean }>((resolve) => {
                slotTimer = window.setTimeout(() => {
                  tabHealthy = false;
                  resolve({});
                }, 12000);
              }),
            ]);
          } catch {
            tabHealthy = false;
          } finally {
            if (slotTimer !== undefined) {
              window.clearTimeout(slotTimer);
            }
            await releaseDetailTab(detailTabId, tabHealthy);
          }
          return {};
        };

        const applyGoodsResult = (
          item: (typeof sliced)[number],
          goods: ScrapedGoodsPayload
        ): boolean => {
          const placeholderKey = `${item.goodsId}:0`;
          const placeholderIdx = detailedSkus.findIndex((s) => s.key === placeholderKey);
          const prev = placeholderIdx >= 0 ? detailedSkus[placeholderIdx] : null;
          const mergedServices = Array.from(
            new Set([...(item.services ?? []), ...(prev?.services ?? []), ...(goods.services ?? [])])
          );
          const baseFlags = {
            brand: goods.brand || prev?.brand || item.brand || "",
            seller:
              goods.seller ||
              prev?.seller ||
              (item.seller === "PDD Search" || item.seller === "券后" ? "" : item.seller) ||
              "PDD Seller",
            isFlagship: goods.isFlagship ?? prev?.isFlagship,
            soldTip: goods.soldTip || prev?.soldTip || item.soldTip,
            catId: goods.catId ?? prev?.catId,
            promoLabel: goods.promoLabel || prev?.promoLabel,
            freeShipping: Boolean(prev?.freeShipping || item.freeShipping || goods.freeShipping),
            isOfficial: Boolean(prev?.isOfficial || item.isOfficial || goods.isOfficial),
            isBrand: Boolean(prev?.isBrand || item.isBrand || goods.isBrand),
            isMegaSave: Boolean(prev?.isMegaSave || item.isMegaSave || goods.isMegaSave),
            ship24h: Boolean(prev?.ship24h || item.ship24h || goods.ship24h),
            services: mergedServices.length > 0 ? mergedServices : prev?.services,
          };

          const validSkus = Array.isArray(goods.skus)
            ? goods.skus.filter((s) => s.groupPrice && s.groupPrice > 0)
            : [];
          if (validSkus.length > 0) {
            if (placeholderIdx >= 0) detailedSkus.splice(placeholderIdx, 1);
            for (const s of validSkus) {
              const skuKey = `${goods.goodsId}:${s.skuId}`;
              const parsed = parsePackUnit(
                s.spec,
                goods.netContent,
                goods.goodsName,
                item.goodsName
              );
              const qty = parsed?.quantity ?? 1;
              const unit = parsed?.unit ?? targetGroup.unit;
              const displaySpec =
                s.spec === "Default" ? goods.goodsName || item.goodsName : s.spec;
              const point = {
                ts: goods.scrapedAt || ts,
                price: s.groupPrice,
                linePrice: s.oldGroupPrice || s.normalPrice,
                promoLabel: goods.promoLabel,
                source: "visit" as const,
              };
              const existingIdx = detailedSkus.findIndex((x) => x.key === skuKey);
              if (existingIdx >= 0) {
                const ex = detailedSkus[existingIdx];
                detailedSkus[existingIdx] = {
                  ...ex,
                  ...baseFlags,
                  skuSpec: displaySpec,
                  quantity: qty,
                  unit,
                  thumbUrl: s.thumbUrl || ex.thumbUrl,
                  multiBuyLabel: s.multiBuyLabel || ex.multiBuyLabel,
                  currentPrice: s.groupPrice,
                  linePrice: s.oldGroupPrice || s.normalPrice || ex.linePrice,
                  lowestPrice: Math.min(ex.lowestPrice, s.groupPrice),
                  lowestAt: s.groupPrice <= ex.lowestPrice ? point.ts : ex.lowestAt,
                  highestPrice: Math.max(ex.highestPrice, s.groupPrice),
                  lastScrapedAt: point.ts,
                  history: [...ex.history, point],
                };
              } else {
                detailedSkus.push({
                  key: skuKey,
                  groupId: targetGroup.id,
                  goodsId: goods.goodsId,
                  skuId: s.skuId,
                  goodsName: goods.goodsName || item.goodsName,
                  skuSpec: displaySpec,
                  thumbUrl: s.thumbUrl || item.thumbUrl,
                  quantity: qty,
                  unit,
                  multiBuyLabel: s.multiBuyLabel,
                  url: goods.url || item.url,
                  currentPrice: s.groupPrice,
                  linePrice: s.oldGroupPrice || s.normalPrice || s.groupPrice,
                  lowestPrice: s.groupPrice,
                  lowestAt: point.ts,
                  highestPrice: s.groupPrice,
                  lastScrapedAt: point.ts,
                  history: [point],
                  ...baseFlags,
                });
              }
            }
            return true;
          }
          if (
            placeholderIdx >= 0 &&
            prev &&
            (goods.brand || goods.seller || (goods.services && goods.services.length > 0))
          ) {
            detailedSkus[placeholderIdx] = { ...prev, ...baseFlags };
            return true;
          }
          return false;
        };

        const CONCURRENCY = 4;
        let hasUnpersistedDetail = false;
        const workerCount = Math.min(CONCURRENCY, sliced.length);
        const workers = Array.from({ length: workerCount }, async () => {
          while (!isCancelled()) {
            const idx = nextIndex++;
            if (idx >= sliced.length) break;
            const item = sliced[idx];
            const result = await fetchSingleItem(item);
            if (isCancelled()) break;

            if (result.blocked) {
              blockedCount++;
            } else if (result.goods) {
              const updated = applyGoodsResult(item, result.goods);
              if (updated) {
                detailedCount++;
                hasUnpersistedDetail = true;
                if (detailedCount % 4 === 0) {
                  hasUnpersistedDetail = false;
                  const snapshot = [...detailedSkus];
                  persistChain = persistChain.then(() => persist(nextGroups, snapshot));
                }
              } else {
                failedCount++;
              }
            } else {
              failedCount++;
            }

            completedCount++;
            const stepMsg = `Checking variations (${completedCount}/${sliced.length}) · ${detailedCount} verified…`;
            setStatus(stepMsg);
            setScrapeProgress({
              phase: "enrich",
              query: cleanQuery,
              current: completedCount,
              total: sliced.length,
              detailed: detailedCount,
              cancelling: isCancelled(),
              message: stepMsg,
            });
          }
        });

        await Promise.all(workers);
        if (hasUnpersistedDetail) {
          const finalSnapshot = [...detailedSkus];
          persistChain = persistChain.then(() => persist(nextGroups, finalSnapshot));
        } else if (detailedCount === 0 && detailedSkus.length !== skus.length) {
          // Persist removal of stale placeholders if any were cleaned up
          const finalGroups = groups.some((g) => g.id === targetGroup.id)
            ? nextGroups
            : groups;
          const finalSnapshot = [...detailedSkus];
          persistChain = persistChain.then(() => persist(finalGroups, finalSnapshot));
        }
        await persistChain;

        const skipParts: string[] = [];
        if (blockedCount > 0) {
          skipParts.push(`${blockedCount} blocked by login/CAPTCHA`);
        }
        if (failedCount > 0) {
          skipParts.push(`${failedCount} couldn't read variations`);
        }

        if (isCancelled()) {
          const msg = `Cancelled · ${detailedCount}/${sliced.length} listing(s) verified with variations.`;
          setStatus(msg);
          setScrapeProgress({
            phase: "cancelled",
            query: cleanQuery,
            current: completedCount,
            total: sliced.length,
            detailed: detailedCount,
            message: msg,
          });
        } else if (detailedCount === 0) {
          const reasonNote = skipParts.length > 0 ? ` (${skipParts.join(", ")})` : "";
          const msg = `Found ${sliced.length} listing(s), but none could be verified${reasonNote}.`;
          setStatus(msg);
          setScrapeProgress({
            phase: "error",
            query: cleanQuery,
            current: sliced.length,
            total: sliced.length,
            detailed: 0,
            message: msg,
          });
        } else {
          const skippedNote =
            skipParts.length > 0 ? ` · ${skipParts.join(" · ")}` : "";
          const msg = `Verified ${detailedCount}/${sliced.length} listing(s) in ${targetGroup.name}${minNote}${skippedNote}.`;
          setStatus(msg);
          setScrapeProgress({
            phase: "done",
            query: cleanQuery,
            current: sliced.length,
            total: sliced.length,
            detailed: detailedCount,
            message: msg,
          });
        }
      } finally {
        if (typeof window !== "undefined") {
          window.removeEventListener("beforeunload", cleanupOnUnload);
        }
        if (tabsApi.remove) {
          const toClose = Array.from(trackedTabIds);
          trackedTabIds.clear();
          await Promise.all(
            toClose.map((id) =>
              tabsApi.remove!(id).catch(() => {
                // Tab may already be closed
              })
            )
          );
        }
        isScrapingRef.current = false;
      }
    },
    [groups, skus, persist]
  );

  const clearStatus = React.useCallback(() => {
    setStatus(null);
  }, []);

  return {
    groups,
    skus,
    isSample,
    status,
    scrapeProgress,
    clearStatus,
    saveScrapedGoods,
    scrapeActiveGoodsTab,
    scrapeActiveSearchTab,
    scrapeByQuery,
    cancelScrape,
    updateGroup,
    deleteGroup,
    loadSampleData,
    removeSku,
    removeSkus,
  };
}
