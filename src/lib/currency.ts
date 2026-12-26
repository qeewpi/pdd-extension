import * as React from "react";

export type CurrencyCode = "PHP" | "CNY" | "USD" | "SGD" | "MYR" | "EUR";

export type RateSource = "live" | "custom" | "fallback";

export type RateMode = "direct" | "pdd";

export const PDD_MARKUP_PERCENT = 2.2;
export const PDD_MARKUP_MULTIPLIER = 1 + PDD_MARKUP_PERCENT / 100;

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  name: string;
  defaultRateFromCny: number;
}

export const CURRENCY_META: Record<CurrencyCode, CurrencyMeta> = {
  PHP: {
    code: "PHP",
    symbol: "₱",
    name: "Philippine Peso",
    defaultRateFromCny: 9.59,
  },
  CNY: {
    code: "CNY",
    symbol: "¥",
    name: "Chinese Yuan (Original)",
    defaultRateFromCny: 1,
  },
  USD: {
    code: "USD",
    symbol: "$",
    name: "US Dollar",
    defaultRateFromCny: 0.15,
  },
  SGD: {
    code: "SGD",
    symbol: "S$",
    name: "Singapore Dollar",
    defaultRateFromCny: 0.194,
  },
  MYR: {
    code: "MYR",
    symbol: "RM",
    name: "Malaysian Ringgit",
    defaultRateFromCny: 0.622,
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    name: "Euro",
    defaultRateFromCny: 0.14,
  },
};

export const CURRENCY_OPTIONS = Object.values(CURRENCY_META).map((c) => ({
  id: c.code,
  label: `${c.code} (${c.symbol})`,
}));

export interface LiveRatesCache {
  rates: Partial<Record<CurrencyCode, number>>;
  updatedAt: number;
  provider: string;
}

export interface CurrencySettings {
  currency: CurrencyCode;
  rateMode?: RateMode;
  ratesFromCny: Record<CurrencyCode, number>;
  customRatesFromCny?: Partial<Record<CurrencyCode, number>>;
  liveCache?: LiveRatesCache;
}

export interface RateInfo {
  rate: number;
  baseRate: number;
  source: RateSource;
  rateMode: RateMode;
  liveRate?: number;
  liveBaseRate?: number;
  updatedAt?: number;
  provider?: string;
  sourceUrl?: string;
}

const STORAGE_KEY = "pdd-ext-currency-settings";
const LIVE_RATE_TTL_MS = 12 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 6000;
const TARGET_CURRENCIES: CurrencyCode[] = ["PHP", "USD", "SGD", "MYR", "EUR"];
const DEFAULT_RATE_MODE: RateMode = "pdd";

export function applyRateMode(baseRate: number, mode: RateMode): number {
  const adjusted = mode === "pdd" ? baseRate * PDD_MARKUP_MULTIPLIER : baseRate;
  return Number(adjusted.toFixed(4));
}

export function getRateProviderUrl(
  provider: string | undefined,
  currency: CurrencyCode = "PHP"
): string | undefined {
  if (!provider) return undefined;
  if (provider === "currency-api" || provider.includes("fawazahmed0")) {
    return "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/cny.json";
  }
  if (provider.includes("frankfurter")) {
    return `https://api.frankfurter.dev/v1/latest?base=CNY&symbols=${currency}`;
  }
  if (provider.includes("open.er-api")) {
    return "https://open.er-api.com/v6/latest/CNY";
  }
  return undefined;
}

function getDefaultRates(): Record<CurrencyCode, number> {
  return {
    PHP: CURRENCY_META.PHP.defaultRateFromCny,
    CNY: CURRENCY_META.CNY.defaultRateFromCny,
    USD: CURRENCY_META.USD.defaultRateFromCny,
    SGD: CURRENCY_META.SGD.defaultRateFromCny,
    MYR: CURRENCY_META.MYR.defaultRateFromCny,
    EUR: CURRENCY_META.EUR.defaultRateFromCny,
  };
}

function isValidRate(val: unknown): val is number {
  return typeof val === "number" && Number.isFinite(val) && val > 0;
}

function normalizeRateMode(raw: unknown): RateMode {
  return raw === "direct" || raw === "pdd" ? raw : DEFAULT_RATE_MODE;
}

function buildEffectiveRates(
  customRates?: Partial<Record<CurrencyCode, number>>,
  liveRates?: Partial<Record<CurrencyCode, number>>,
  rateMode: RateMode = DEFAULT_RATE_MODE
): Record<CurrencyCode, number> {
  const defaults = getDefaultRates();
  const next: Record<CurrencyCode, number> = { ...defaults, CNY: 1 };
  for (const code of TARGET_CURRENCIES) {
    const custom = customRates?.[code];
    const live = liveRates?.[code];
    if (isValidRate(custom)) {
      next[code] = custom;
    } else if (isValidRate(live)) {
      next[code] = applyRateMode(live, rateMode);
    } else {
      next[code] = applyRateMode(defaults[code], rateMode);
    }
  }
  return next;
}

function sanitizeRateMap(
  raw: unknown
): Partial<Record<CurrencyCode, number>> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const out: Partial<Record<CurrencyCode, number>> = {};
  for (const code of TARGET_CURRENCIES) {
    const val = obj[code];
    if (isValidRate(val)) {
      out[code] = val;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function loadInitialSettings(): CurrencySettings {
  const defaults: CurrencySettings = {
    currency: "PHP",
    rateMode: DEFAULT_RATE_MODE,
    ratesFromCny: buildEffectiveRates(undefined, undefined, DEFAULT_RATE_MODE),
  };

  if (typeof window === "undefined") return defaults;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<CurrencySettings>;
    const currency =
      parsed.currency && parsed.currency in CURRENCY_META
        ? parsed.currency
        : "PHP";
    const rateMode = normalizeRateMode(parsed.rateMode);

    const liveCache =
      parsed.liveCache &&
      typeof parsed.liveCache === "object" &&
      typeof parsed.liveCache.updatedAt === "number" &&
      Number.isFinite(parsed.liveCache.updatedAt) &&
      typeof parsed.liveCache.provider === "string"
        ? {
            rates: sanitizeRateMap(parsed.liveCache.rates) ?? {},
            updatedAt: parsed.liveCache.updatedAt,
            provider: parsed.liveCache.provider,
          }
        : undefined;

    let customRatesFromCny = sanitizeRateMap(parsed.customRatesFromCny);
    // Migrate legacy manual edits only from very old settings that had neither liveCache nor rateMode
    if (
      !liveCache &&
      parsed.rateMode === undefined &&
      parsed.customRatesFromCny === undefined &&
      parsed.ratesFromCny &&
      typeof parsed.ratesFromCny === "object"
    ) {
      const legacyDefaults: Record<CurrencyCode, number> = {
        PHP: 8.15,
        CNY: 1,
        USD: 0.14,
        SGD: 0.19,
        MYR: 0.62,
        EUR: 0.13,
      };
      const migrated: Partial<Record<CurrencyCode, number>> = {};
      for (const code of TARGET_CURRENCIES) {
        const legacyRate = parsed.ratesFromCny[code];
        if (
          isValidRate(legacyRate) &&
          Math.abs(legacyRate - legacyDefaults[code]) > 1e-6 &&
          Math.abs(legacyRate - CURRENCY_META[code].defaultRateFromCny) > 1e-6
        ) {
          migrated[code] = legacyRate;
        }
      }
      if (Object.keys(migrated).length > 0) {
        customRatesFromCny = migrated;
      }
    }

    return {
      currency,
      rateMode,
      customRatesFromCny,
      liveCache,
      ratesFromCny: buildEffectiveRates(
        customRatesFromCny,
        liveCache?.rates,
        rateMode
      ),
    };
  } catch {
    return defaults;
  }
}

export function getRateInfo(
  settings: CurrencySettings,
  currency: CurrencyCode = settings.currency
): RateInfo {
  const rateMode = normalizeRateMode(settings.rateMode);
  if (currency === "CNY") {
    return { rate: 1, baseRate: 1, source: "live", rateMode, liveRate: 1, liveBaseRate: 1 };
  }

  const rawLiveRate = settings.liveCache?.rates?.[currency];
  const validLiveBase = isValidRate(rawLiveRate) ? rawLiveRate : undefined;
  const validLiveEffective =
    validLiveBase !== undefined
      ? applyRateMode(validLiveBase, rateMode)
      : undefined;
  const customRate = settings.customRatesFromCny?.[currency];
  const provider = settings.liveCache?.provider;
  const sourceUrl = getRateProviderUrl(provider, currency);

  if (isValidRate(customRate)) {
    return {
      rate: customRate,
      baseRate: validLiveBase ?? CURRENCY_META[currency].defaultRateFromCny,
      source: "custom",
      rateMode,
      liveRate: validLiveEffective,
      liveBaseRate: validLiveBase,
      updatedAt: settings.liveCache?.updatedAt,
      provider,
      sourceUrl,
    };
  }

  if (validLiveBase !== undefined && validLiveEffective !== undefined) {
    return {
      rate: validLiveEffective,
      baseRate: validLiveBase,
      source: "live",
      rateMode,
      liveRate: validLiveEffective,
      liveBaseRate: validLiveBase,
      updatedAt: settings.liveCache?.updatedAt,
      provider,
      sourceUrl,
    };
  }

  const fallbackBase = CURRENCY_META[currency].defaultRateFromCny;
  return {
    rate: applyRateMode(fallbackBase, rateMode),
    baseRate: fallbackBase,
    source: "fallback",
    rateMode,
  };
}

export function getActiveRate(settings: CurrencySettings): number {
  return getRateInfo(settings).rate;
}

export function convertFromCny(
  amountCny: number,
  settings: CurrencySettings
): number {
  return amountCny * getActiveRate(settings);
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode
): string {
  const { symbol } = CURRENCY_META[currency];
  return `${symbol}${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatConvertedCny(
  amountCny: number,
  settings: CurrencySettings
): string {
  return formatMoney(convertFromCny(amountCny, settings), settings.currency);
}

async function fetchJsonWithTimeout(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

function extractTargetRates(
  rawRates: Record<string, unknown>
): Partial<Record<CurrencyCode, number>> {
  const out: Partial<Record<CurrencyCode, number>> = {};
  for (const code of TARGET_CURRENCIES) {
    const val = rawRates[code] ?? rawRates[code.toLowerCase()];
    if (typeof val === "number" && Number.isFinite(val) && val > 0) {
      out[code] = Number(val.toFixed(4));
    }
  }
  return out;
}

/**
 * Fetches live CNY mid-market exchange rates from fawazahmed0/currency-api
 * (via jsDelivr CDN), falling back to api.frankfurter.dev (ECB) and open.er-api.com.
 */
export async function fetchLiveRatesFromCny(): Promise<LiveRatesCache> {
  const providers: Array<{
    name: string;
    url: string;
    parse: (data: unknown) => Partial<Record<CurrencyCode, number>>;
  }> = [
    {
      name: "currency-api",
      url: "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/cny.json",
      parse: (data) => {
        const obj = data as { cny?: Record<string, unknown> };
        if (!obj || !obj.cny) {
          throw new Error("Invalid currency-api response");
        }
        return extractTargetRates(obj.cny);
      },
    },
    {
      name: "frankfurter.dev",
      url: `https://api.frankfurter.dev/v1/latest?base=CNY&symbols=${TARGET_CURRENCIES.join(",")}`,
      parse: (data) => {
        const obj = data as { rates?: Record<string, unknown> };
        if (!obj || !obj.rates) {
          throw new Error("Invalid frankfurter response");
        }
        return extractTargetRates(obj.rates);
      },
    },
    {
      name: "open.er-api.com",
      url: "https://open.er-api.com/v6/latest/CNY",
      parse: (data) => {
        const obj = data as { result?: string; rates?: Record<string, unknown> };
        if (!obj || obj.result === "error" || !obj.rates) {
          throw new Error("Invalid open.er-api response");
        }
        return extractTargetRates(obj.rates);
      },
    },
  ];

  let lastError: unknown = null;
  for (const provider of providers) {
    try {
      const payload = await fetchJsonWithTimeout(provider.url);
      const rates = provider.parse(payload);
      if (Object.keys(rates).length === 0) {
        throw new Error(`No rates returned by ${provider.name}`);
      }
      return {
        rates,
        updatedAt: Date.now(),
        provider: provider.name,
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to fetch live exchange rates");
}

export function useCurrencySettings() {
  const [settings, setSettings] = React.useState<CurrencySettings>(
    loadInitialSettings
  );
  const [isRefreshingRates, setIsRefreshingRates] = React.useState(false);
  const [rateError, setRateError] = React.useState<string | null>(null);
  const inFlightRef = React.useRef<Promise<void> | null>(null);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [settings]);

  React.useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setSettings(loadInitialSettings());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const refreshLiveRates = React.useCallback(async (force = false) => {
    if (inFlightRef.current) return inFlightRef.current;

    const current = loadInitialSettings();
    const ageMs = current.liveCache
      ? Date.now() - current.liveCache.updatedAt
      : Infinity;
    const isLegacyProvider = current.liveCache?.provider === "open.er-api.com";
    const isFresh =
      current.liveCache &&
      Object.keys(current.liveCache.rates).length > 0 &&
      ageMs < LIVE_RATE_TTL_MS &&
      !(isLegacyProvider && ageMs > 60_000);

    if (!force && isFresh) return;

    const task = (async () => {
      setIsRefreshingRates(true);
      setRateError(null);
      try {
        const liveCache = await fetchLiveRatesFromCny();
        setSettings((prev) => ({
          ...prev,
          liveCache,
          ratesFromCny: buildEffectiveRates(
            prev.customRatesFromCny,
            liveCache.rates,
            normalizeRateMode(prev.rateMode)
          ),
        }));
      } catch (err) {
        setRateError(
          err instanceof Error
            ? err.message
            : "Could not reach exchange rate API"
        );
      } finally {
        setIsRefreshingRates(false);
        inFlightRef.current = null;
      }
    })();

    inFlightRef.current = task;
    return task;
  }, []);

  React.useEffect(() => {
    void refreshLiveRates(false);
  }, [refreshLiveRates]);

  const setCurrency = React.useCallback((currency: CurrencyCode) => {
    setSettings((prev) => ({ ...prev, currency }));
  }, []);

  const setRateMode = React.useCallback((rateMode: RateMode) => {
    setSettings((prev) => {
      const nextCustom = { ...(prev.customRatesFromCny ?? {}) };
      delete nextCustom[prev.currency];
      const customRatesFromCny =
        Object.keys(nextCustom).length > 0 ? nextCustom : undefined;
      return {
        ...prev,
        rateMode,
        customRatesFromCny,
        ratesFromCny: buildEffectiveRates(
          customRatesFromCny,
          prev.liveCache?.rates,
          rateMode
        ),
      };
    });
  }, []);

  const setRate = React.useCallback((currency: CurrencyCode, rate: number) => {
    if (currency === "CNY") return;
    if (!Number.isFinite(rate) || rate <= 0) return;
    setSettings((prev) => {
      const customRatesFromCny = {
        ...(prev.customRatesFromCny ?? {}),
        [currency]: rate,
      };
      return {
        ...prev,
        customRatesFromCny,
        ratesFromCny: buildEffectiveRates(
          customRatesFromCny,
          prev.liveCache?.rates,
          normalizeRateMode(prev.rateMode)
        ),
      };
    });
  }, []);

  const resetRate = React.useCallback((currency: CurrencyCode) => {
    if (currency === "CNY") return;
    setSettings((prev) => {
      const nextCustom = { ...(prev.customRatesFromCny ?? {}) };
      delete nextCustom[currency];
      const hasCustom = Object.keys(nextCustom).length > 0;
      const customRatesFromCny = hasCustom ? nextCustom : undefined;
      return {
        ...prev,
        customRatesFromCny,
        ratesFromCny: buildEffectiveRates(
          customRatesFromCny,
          prev.liveCache?.rates,
          normalizeRateMode(prev.rateMode)
        ),
      };
    });
  }, []);

  return {
    settings,
    setCurrency,
    setRateMode,
    setRate,
    resetRate,
    refreshLiveRates,
    isRefreshingRates,
    rateError,
  };
}
