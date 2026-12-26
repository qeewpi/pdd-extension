import * as React from "react";

const CACHE_KEY = "pdd-translation-cache-v1";
const ENABLED_KEY = "pdd-translate-enabled";
const CJK_REGEX = /[\u4e00-\u9fff]/;

export function hasChinese(text: string): boolean {
  return CJK_REGEX.test(text);
}

function loadCache(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveCache(cache: Record<string, string>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchGoogleTranslation(text: string): Promise<string> {
  const url =
    "https://translate.googleapis.com/translate_a/single?client=gtx&sl=zh-CN&tl=en&dt=t&q=" +
    encodeURIComponent(text);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Translation request failed (${res.status})`);
  }
  const data = await res.json();
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    return text;
  }
  const translated = data[0]
    .map((part: unknown) => (Array.isArray(part) && typeof part[0] === "string" ? part[0] : ""))
    .join("")
    .trim();
  return translated || text;
}

export async function translateMissingTexts(
  texts: string[],
  existingCache: Record<string, string>,
  onProgress?: (updated: Record<string, string>) => void
): Promise<Record<string, string>> {
  const uniqueMissing = Array.from(
    new Set(
      texts
        .map((t) => t.trim())
        .filter((t) => t.length > 0 && hasChinese(t) && !existingCache[t])
    )
  );

  if (uniqueMissing.length === 0) {
    return existingCache;
  }

  const updated = { ...existingCache };
  const CONCURRENCY = 5;

  for (let i = 0; i < uniqueMissing.length; i += CONCURRENCY) {
    const chunk = uniqueMissing.slice(i, i + CONCURRENCY);
    const results = await Promise.allSettled(
      chunk.map(async (source) => {
        const translated = await fetchGoogleTranslation(source);
        return { source, translated };
      })
    );

    let changed = false;
    for (const result of results) {
      if (result.status === "fulfilled") {
        updated[result.value.source] = result.value.translated;
        changed = true;
      }
    }

    if (changed) {
      saveCache(updated);
      onProgress?.({ ...updated });
    }
  }

  return updated;
}

export function useTextTranslation(texts: string[]) {
  const [enabled, setEnabled] = React.useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(ENABLED_KEY) === "true";
  });
  const [cache, setCache] = React.useState<Record<string, string>>(() => loadCache());
  const [isTranslating, setIsTranslating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(ENABLED_KEY, enabled ? "true" : "false");
  }, [enabled]);

  React.useEffect(() => {
    if (!enabled || texts.length === 0) return;

    const hasMissing = texts.some((t) => {
      const trimmed = t.trim();
      return trimmed.length > 0 && hasChinese(trimmed) && !cache[trimmed];
    });

    if (!hasMissing) return;

    let cancelled = false;
    setIsTranslating(true);
    setError(null);

    translateMissingTexts(texts, cache, (updated) => {
      if (!cancelled) {
        setCache(updated);
      }
    })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Translation failed");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsTranslating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, texts, cache]);

  const toggle = React.useCallback(() => {
    setEnabled((prev) => !prev);
  }, []);

  const getText = React.useCallback(
    (text?: string): string => {
      if (!text) return "";
      if (!enabled) return text;
      return cache[text.trim()] ?? text;
    },
    [enabled, cache]
  );

  const formatWithParen = React.useCallback(
    (text?: string): string => {
      if (!text) return "";
      if (!enabled) return text;
      const trimmed = text.trim();
      const translated = cache[trimmed];
      if (!translated || translated === trimmed) return text;
      return `${text} (${translated})`;
    },
    [enabled, cache]
  );

  return {
    enabled,
    isTranslating,
    error,
    toggle,
    getText,
    formatWithParen,
  };
}
