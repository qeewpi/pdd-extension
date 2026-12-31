import type { PddTrackingEvent, PddTrackingSnapshot } from "@/types/pdd-order";

interface RawPddTrace {
  info?: string;
  time?: string;
  displayTime?: string;
  timeStamp?: number;
  status?: string;
  statusTag?: string | null;
  trackEvents?: Array<{
    eventDesc?: string | null;
    jumpDesc?: string | null;
  }> | null;
}

interface RawPddTrackOrderStore {
  trackingNumber?: string;
  traceData?: {
    shipping?: {
      shippingName?: string;
      trackingNumber?: string;
      updateTimeout?: boolean;
      traces?: RawPddTrace[];
    };
  };
}

/**
 * Splits PDD's pipe-delimited bilingual checkpoint text
 * (e.g. "Vessel berthed awaiting discharge|船舶已经靠泊，等待卸货")
 * into a clean primary English string and an optional secondary string.
 */
export function splitBilingualTraceInfo(info: string): {
  primaryText: string;
  secondaryText?: string;
} {
  const trimmed = info.trim();
  const pipeIndex = trimmed.indexOf("|");
  if (pipeIndex === -1) {
    return { primaryText: trimmed };
  }

  const left = trimmed.slice(0, pipeIndex).trim();
  const right = trimmed.slice(pipeIndex + 1).trim();
  if (!left) return { primaryText: right || trimmed };
  if (!right || left === right) return { primaryText: left };

  return { primaryText: left, secondaryText: right };
}

export function createTrackingEvent(
  input: Pick<
    PddTrackingEvent,
    "info" | "time" | "timeStamp" | "status" | "statusTag" | "alertText"
  >
): PddTrackingEvent {
  const { primaryText, secondaryText } = splitBilingualTraceInfo(input.info);
  return {
    info: input.info,
    primaryText,
    secondaryText,
    time: input.time,
    timeStamp: input.timeStamp,
    status: input.status,
    statusTag: input.statusTag,
    alertText: input.alertText,
  };
}

/**
 * Extracts a normalized PddTrackingSnapshot from PDD's track-order page
 * `window.rawData` payload (matching reference/track-order.htm).
 */
export function parseTraceDataFromRawData(rawData: {
  store?: RawPddTrackOrderStore;
}): PddTrackingSnapshot | null {
  const store = rawData.store;
  const shipping = store?.traceData?.shipping;
  if (!shipping || !shipping.trackingNumber) return null;

  const traces: PddTrackingEvent[] = (shipping.traces ?? []).map((t) => {
    const firstEvent = t.trackEvents?.[0];
    const alertText = firstEvent?.eventDesc
      ? [firstEvent.eventDesc, firstEvent.jumpDesc].filter(Boolean).join(" ")
      : undefined;

    return createTrackingEvent({
      info: t.info ?? "",
      time: t.displayTime || t.time || "",
      timeStamp: t.timeStamp ?? 0,
      status: t.status ?? "OTHER",
      statusTag: t.statusTag ?? null,
      alertText,
    });
  });

  const domesticTrackingNumber =
    store?.trackingNumber && store.trackingNumber !== shipping.trackingNumber
      ? store.trackingNumber
      : undefined;

  return {
    trackingNumber: shipping.trackingNumber,
    carrierName: shipping.shippingName || "Express",
    domesticTrackingNumber,
    updateTimeout: Boolean(shipping.updateTimeout),
    timeoutMessage: traces[0]?.alertText,
    traces,
  };
}

const STATUS_TAG_EN: Record<string, string> = {
  运输中: "In Transit",
  清关中: "Customs",
  已揽件: "Picked Up",
  派送中: "Out for Delivery",
  已签收: "Delivered",
  已发货: "Dispatched",
};

export function formatTraceStatusTag(
  status: string,
  statusTag?: string | null
): string | null {
  if (statusTag && STATUS_TAG_EN[statusTag]) {
    return STATUS_TAG_EN[statusTag];
  }
  switch (status) {
    case "ARRIVAL":
      return "Arrived";
    case "DEPARTURE":
      return "Departed";
    case "CLEARANCE_START":
      return "Customs";
    case "SEND":
      return "Out for Delivery";
    case "SIGN":
      return "Signed";
    case "GOT":
      return "Picked Up";
    default:
      return statusTag ?? null;
  }
}

/**
 * Formats "2026-12-15 19:08:00" as compact "2026-12-15 19:08" (or "Dec 15, 19:08").
 */
export function formatTraceTime(
  timeStr: string,
  variant: "compact" | "short" = "compact"
): string {
  const match = timeStr.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}:\d{2})/);
  if (!match) return timeStr;

  const [, year, month, day, hm] = match;
  if (variant === "compact") {
    return `${year}-${month}-${day} ${hm}`;
  }

  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const mLabel = months[Number.parseInt(month, 10) - 1] ?? month;
  return `${mLabel} ${Number.parseInt(day, 10)}, ${hm}`;
}

/**
 * Returns whole days elapsed since the "Package dispatched from warehouse"
 * tracking event, or null if no matching event with a valid timestamp exists.
 */
export function getDaysSinceWarehouseDispatch(
  traces: PddTrackingEvent[] | undefined,
  nowMs: number = Date.now()
): number | null {
  if (!traces?.length) return null;

  const dispatchTrace = traces.find((t) =>
    /dispatched from warehouse/i.test(`${t.primaryText} ${t.info}`)
  );
  if (!dispatchTrace) return null;

  let eventMs = Number.NaN;
  if (dispatchTrace.timeStamp > 0) {
    eventMs =
      dispatchTrace.timeStamp > 1e12
        ? dispatchTrace.timeStamp
        : dispatchTrace.timeStamp * 1000;
  } else if (dispatchTrace.time) {
    eventMs = Date.parse(dispatchTrace.time.replace(" ", "T"));
  }

  if (!Number.isFinite(eventMs)) return null;

  const diffDays = Math.floor((nowMs - eventMs) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

/**
 * Returns true when the carrier flagged a tracking update delay AND the parcel
 * has already been dispatched from the warehouse (since delay counting starts
 * on the day of dispatch).
 */
export function isTrackingDelayed(
  snapshot: PddTrackingSnapshot | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!snapshot?.updateTimeout) return false;
  return getDaysSinceWarehouseDispatch(snapshot.traces, nowMs) !== null;
}

/**
 * Returns the latest tracking event timestamp in unix seconds, or 0 if none.
 */
export function getLatestTraceTimestamp(
  traces: PddTrackingEvent[] | undefined
): number {
  if (!traces?.length) return 0;
  let max = 0;
  for (const t of traces) {
    let ts = t.timeStamp > 0 ? t.timeStamp : 0;
    if (ts > 1e12) ts = Math.floor(ts / 1000);
    if (!ts && t.time) {
      const parsed = Date.parse(t.time.replace(" ", "T"));
      if (Number.isFinite(parsed)) ts = Math.floor(parsed / 1000);
    }
    if (ts > max) max = ts;
  }
  return max;
}

const CHINA_ORIGIN_REGEX =
  /\[china\]|\bchina\b|中国|大陆集运仓|customs declaration/i;

const PH_LOCATION_REGEX =
  /\[philippines\]|\bphilippines\b|菲律宾|\bmanila\b|马尼拉|\bquezon\b|\bmakati\b|\btaguig\b|\bpasig\b|\bpasay\b|\bcebu\b|\bdavao\b|\bcaloocan\b|\bparanaque\b|\bparañaque\b|\blas pinas\b|\blas piñas\b|\bmandaluyong\b|\bmarikina\b|\bvalenzuela\b|\bmuntinlupa\b|\bcavite\b|\blaguna\b|\bbulacan\b|\brizal\b|\bpampanga\b|\bbatangas\b|\biloilo\b|\bbacolod\b|\bzamboanga\b|\bcagayan de oro\b/i;

const STILL_IN_TRANSIT_TO_DEST_REGEX =
  /in transit to destination country|目的地马尼拉|海运开始运输/i;

/**
 * Returns true if the parcel's tracking history indicates it has already
 * arrived in the destination country, and its latest checkpoint is not still
 * in the origin country.
 */
export function isInDestinationCountry(
  traces: PddTrackingEvent[] | undefined
): boolean {
  if (!traces?.length) return false;

  const latest = traces[0];
  const latestText = `${latest.primaryText} ${latest.secondaryText ?? ""} ${latest.info}`;
  if (
    CHINA_ORIGIN_REGEX.test(latestText) ||
    STILL_IN_TRANSIT_TO_DEST_REGEX.test(latestText)
  ) {
    return false;
  }

  return traces.some((t) => {
    const text = `${t.primaryText} ${t.secondaryText ?? ""} ${t.info}`;
    if (
      CHINA_ORIGIN_REGEX.test(text) ||
      STILL_IN_TRANSIT_TO_DEST_REGEX.test(text)
    ) {
      return false;
    }
    return PH_LOCATION_REGEX.test(text);
  });
}

const DELIVERED_TRACE_REGEX =
  /received by customer|signed for|successfully delivered|\bdelivered\b|已签收/i;

/**
 * Returns true if the parcel's latest tracking checkpoint indicates delivery.
 */
export function isDeliveredByTraces(
  traces: PddTrackingEvent[] | undefined
): boolean {
  if (!traces?.length) return false;
  const latest = traces[0];
  if (latest.status === "SIGN" || latest.statusTag === "已签收") return true;
  const text = `${latest.primaryText} ${latest.secondaryText ?? ""} ${latest.info}`;
  return DELIVERED_TRACE_REGEX.test(text);
}

/**
 * Returns true if the parcel has tracking traces and has not yet arrived in
 * the destination country (still in origin country / en route).
 */
export function isInOriginCountry(
  traces: PddTrackingEvent[] | undefined
): boolean {
  if (!traces?.length) return false;
  return !isInDestinationCountry(traces);
}
