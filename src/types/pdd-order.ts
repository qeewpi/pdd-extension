export type PddOrderStatus =
  | "to_ship"
  | "shipped"
  | "delivered"
  | "refund";

export interface PddTrackingEvent {
  /** Raw info string from PDD trace (may contain "English|Chinese") */
  info: string;
  /** Primary display text (English segment when bilingual) */
  primaryText: string;
  /** Optional secondary localized text (Chinese segment when bilingual) */
  secondaryText?: string;
  /** Display timestamp string, e.g. "2026-12-15 19:08:00" */
  time: string;
  /** Unix timestamp in seconds */
  timeStamp: number;
  /** PDD trace status code, e.g. "OTHER" | "ARRIVAL" | "DEPARTURE" | "SIGN" */
  status: string;
  /** Localized PDD status tag, e.g. "运输中" | "清关中" */
  statusTag?: string | null;
  /** Optional stall/event alert text from trackEvents */
  alertText?: string;
}

export interface PddTrackingSnapshot {
  trackingNumber: string;
  carrierName: string;
  /** Domestic first-mile waybill when handed off to a consolidation forwarder */
  domesticTrackingNumber?: string;
  /** Flagged by PDD when carrier updates have stalled */
  updateTimeout?: boolean;
  timeoutMessage?: string;
  traces: PddTrackingEvent[];
}

export interface PddOrderGoods {
  goodsId: number;
  skuId: number;
  goodsName: string;
  spec: string;
  goodsPrice: number;
  goodsNumber: number;
  thumbUrl?: string;
}

export interface PddOrder {
  orderSn: string;
  orderTime: number; // unix seconds
  orderAmount: number;
  discountAmount: number; // cents in PDD rawData, converted to currency unit here
  shippingAmount: number;
  trackingNumber: string;
  carrierName: string;
  trackingUrl?: string;
  orderStatusPrompt: string;
  statusKey: PddOrderStatus;
  mallName: string;
  goods: PddOrderGoods[];
  tracking?: PddTrackingSnapshot;
}

export interface TrackingGroup {
  /** Tracking number, "__UNASSIGNED__" for awaiting shipment, or "__CANCELLED__" for cancelled/refunded without tracking */
  groupKey: string;
  trackingNumber: string | null;
  carrierName: string;
  orders: PddOrder[];
  totalAmount: number;
  totalItems: number;
  isConsolidated: boolean;
  mallNames: string[];
  latestOrderTime: number;
  trackingSnapshot?: PddTrackingSnapshot;
}

export function inferCarrierFromTracking(trackingNumber: string): string {
  const tn = trackingNumber.trim().toUpperCase();
  if (!tn) return "Awaiting Shipment";
  if (tn.startsWith("JT")) return "J&T Express";
  if (tn.startsWith("YT")) return "YTO Express";
  if (tn.startsWith("SF")) return "SF Express";
  if (tn.startsWith("777") || tn.startsWith("773")) return "STO Express";
  if (tn.startsWith("78") || tn.startsWith("75") || tn.startsWith("73")) {
    return "ZTO Express";
  }
  if (tn.startsWith("98") || tn.startsWith("96")) return "China Post";
  if (tn.startsWith("46")) return "Cainiao";
  if (tn.startsWith("791")) return "JetScope";
  return "Express";
}

/**
 * Returns true when an order has no tracking number and is still active
 * (excludes cancelled/refunded orders which are not awaiting tracking).
 */
export function isAwaitingTracking(order: PddOrder): boolean {
  const activeTracking =
    order.tracking?.trackingNumber?.trim() || order.trackingNumber.trim();
  return !activeTracking && order.statusKey !== "refund";
}

/**
 * Groups extracted PDD orders by trackingNumber so consolidated parcels
 * (multiple orders sharing a single tracking number) appear together.
 */
export function groupOrdersByTracking(orders: PddOrder[]): TrackingGroup[] {
  const map = new Map<string, PddOrder[]>();

  for (const order of orders) {
    const activeTracking =
      order.tracking?.trackingNumber?.trim() || order.trackingNumber.trim();
    const key =
      activeTracking ||
      (order.statusKey === "refund" ? "__CANCELLED__" : "__UNASSIGNED__");
    const list = map.get(key) ?? [];
    list.push(order);
    map.set(key, list);
  }

  const groups: TrackingGroup[] = [];

  for (const [groupKey, groupOrders] of map.entries()) {
    const isUnassigned = groupKey === "__UNASSIGNED__";
    const isCancelled = groupKey === "__CANCELLED__";
    const isUntracked = isUnassigned || isCancelled;
    const totalAmount = groupOrders.reduce((sum, o) => sum + o.orderAmount, 0);
    const totalItems = groupOrders.reduce(
      (sum, o) => sum + o.goods.reduce((gSum, g) => gSum + g.goodsNumber, 0),
      0
    );
    const mallNames = Array.from(new Set(groupOrders.map((o) => o.mallName)));
    const latestOrderTime = Math.max(...groupOrders.map((o) => o.orderTime));
    const carrierName = isCancelled
      ? "No Tracking"
      : isUnassigned
        ? "Awaiting Shipment"
        : groupOrders.find((o) => o.carrierName)?.carrierName ||
          inferCarrierFromTracking(groupKey);
    const trackingSnapshot = groupOrders.find((o) => o.tracking)?.tracking;

    groups.push({
      groupKey,
      trackingNumber: isUntracked ? null : groupKey,
      carrierName,
      orders: groupOrders,
      totalAmount,
      totalItems,
      isConsolidated: !isUntracked && groupOrders.length > 1,
      mallNames,
      latestOrderTime,
      trackingSnapshot,
    });
  }

  // Sort: latest tracking event first, then awaiting shipment last, then newest order
  return groups.sort((a, b) => {
    const aTime = a.trackingSnapshot?.traces[0]?.timeStamp ?? 0;
    const bTime = b.trackingSnapshot?.traces[0]?.timeStamp ?? 0;
    if (bTime !== aTime) return bTime - aTime;
    if (!a.trackingNumber && b.trackingNumber) return 1;
    if (a.trackingNumber && !b.trackingNumber) return -1;
    return b.latestOrderTime - a.latestOrderTime;
  });
}

export function formatCurrency(amount: number): string {
  return `¥${amount.toFixed(2)}`;
}

export function formatOrderDate(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  return date.toLocaleDateString("en-CA"); // YYYY-MM-DD
}
