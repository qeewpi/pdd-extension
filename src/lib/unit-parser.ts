import type { UnitFamily } from "@/types/price-compare";

export interface ParsedUnit {
  quantity: number;
  unit: string;
  unitFamily: UnitFamily;
}

const MULTIPLIER_RE =
  /(\d+(?:\.\d+)?)\s*(kg|g|千克|克|斤|l|ml|升|毫升|抽|张|片|包|袋|卷|个|支|只|pcs)\s*[*×xX]\s*(\d+)/i;

const ADDITION_RE =
  /(\d+(?:\.\d+)?)\s*(kg|g|千克|克|斤|l|ml|升|毫升)\s*\+\s*(\d+(?:\.\d+)?)\s*(kg|g|千克|克|斤|l|ml|升|毫升)/i;

const SINGLE_RE =
  /(\d+(?:\.\d+)?)\s*(kg|g|千克|克|斤|l|ml|升|毫升|抽|张|片|包|袋|卷|个|支|只|pcs)/i;

function normalizeUnit(
  value: number,
  rawUnit: string
): ParsedUnit {
  const u = rawUnit.toLowerCase();
  if (u === "kg" || u === "千克") {
    return { quantity: value, unit: "kg", unitFamily: "weight" };
  }
  if (u === "g" || u === "克") {
    return { quantity: value / 1000, unit: "kg", unitFamily: "weight" };
  }
  if (u === "斤") {
    return { quantity: value * 0.5, unit: "kg", unitFamily: "weight" };
  }
  if (u === "l" || u === "升") {
    return { quantity: value, unit: "L", unitFamily: "volume" };
  }
  if (u === "ml" || u === "毫升") {
    return { quantity: value / 1000, unit: "L", unitFamily: "volume" };
  }
  return { quantity: value, unit: "pcs", unitFamily: "count" };
}

/**
 * Best-effort parser for PDD SKU specs / titles / Net Content property.
 * Handles:
 *   - "9.8kg", "[Trial Pack]4.8kg scented balls", "9800g"
 *   - "6kg×2 bags", "2kg*2袋", "100抽*6包"
 *   - "3kg+500g"
 */
export function parsePackUnit(
  ...candidates: (string | undefined | null)[]
): ParsedUnit | null {
  for (const raw of candidates) {
    if (!raw) continue;
    const text = raw.trim();
    if (!text) continue;

    const addMatch = text.match(ADDITION_RE);
    if (addMatch) {
      const a = normalizeUnit(Number(addMatch[1]), addMatch[2]);
      const b = normalizeUnit(Number(addMatch[3]), addMatch[4]);
      if (a.unitFamily === b.unitFamily && a.quantity + b.quantity > 0) {
        return {
          quantity: Number((a.quantity + b.quantity).toFixed(4)),
          unit: a.unit,
          unitFamily: a.unitFamily,
        };
      }
    }

    const mulMatch = text.match(MULTIPLIER_RE);
    if (mulMatch) {
      const base = normalizeUnit(Number(mulMatch[1]), mulMatch[2]);
      const count = Number(mulMatch[3]);
      if (base.quantity > 0 && count > 0) {
        return {
          quantity: Number((base.quantity * count).toFixed(4)),
          unit: base.unit,
          unitFamily: base.unitFamily,
        };
      }
    }

    const singleMatch = text.match(SINGLE_RE);
    if (singleMatch) {
      const parsed = normalizeUnit(Number(singleMatch[1]), singleMatch[2]);
      if (parsed.quantity > 0) {
        return {
          ...parsed,
          quantity: Number(parsed.quantity.toFixed(4)),
        };
      }
    }
  }

  return null;
}

export function formatRelativeTime(unixSeconds: number): string {
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unixSeconds);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
