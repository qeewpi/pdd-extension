import * as React from "react";
import { ActionIcon, Tooltip } from "@mantine/core";
import { LayoutGrid01 } from "@untitledui/icons";

const DEBUG_STORAGE_KEY = "pdd-debug";
const INSPECTOR_ATTR = "data-pdd-insp";
const STYLE_ID = "pdd-layout-inspector-style";

function readDebugUnlocked(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const param = params.get("debug");
    if (param === "1" || param === "true") {
      localStorage.setItem(DEBUG_STORAGE_KEY, "1");
      return true;
    }
    if (param === "0" || param === "false") {
      localStorage.removeItem(DEBUG_STORAGE_KEY);
      return false;
    }
    return localStorage.getItem(DEBUG_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

const px = (value: string) => parseFloat(value) || 0;

function formatBox(t: number, r: number, b: number, l: number): string {
  return t === r && r === b && b === l
    ? `${Math.round(t)}px`
    : `${Math.round(t)} ${Math.round(r)} ${Math.round(b)} ${Math.round(l)}px`;
}

function makeOverlayBox(background: string, border: string): HTMLDivElement {
  const div = document.createElement("div");
  div.setAttribute(INSPECTOR_ATTR, "1");
  Object.assign(div.style, {
    position: "fixed",
    pointerEvents: "none",
    zIndex: "2147483646",
    background,
    border,
    boxSizing: "border-box",
    display: "none",
  });
  document.body.appendChild(div);
  return div;
}

function placeBox(el: HTMLDivElement, left: number, top: number, width: number, height: number) {
  Object.assign(el.style, {
    display: "block",
    left: `${left}px`,
    top: `${top}px`,
    width: `${Math.max(0, width)}px`,
    height: `${Math.max(0, height)}px`,
  });
}

function addPill(
  layer: HTMLDivElement,
  text: string,
  x: number,
  y: number,
  background: string,
  color = "#fff"
) {
  const pill = document.createElement("div");
  pill.setAttribute(INSPECTOR_ATTR, "1");
  pill.textContent = text;
  Object.assign(pill.style, {
    position: "fixed",
    left: `${x}px`,
    top: `${y}px`,
    transform: "translate(-50%, -50%)",
    padding: "1px 5px",
    borderRadius: "4px",
    background,
    color,
    font: "600 10px/1.35 ui-monospace, SFMono-Regular, Menlo, monospace",
    whiteSpace: "nowrap",
    boxShadow: "0 1px 4px rgba(0,0,0,0.35)",
    pointerEvents: "none",
  });
  layer.appendChild(pill);
}

function addHorizontalGap(
  layer: HTMLDivElement,
  x1: number,
  x2: number,
  yTop: number,
  yBottom: number,
  isActive: boolean
) {
  const w = x2 - x1;
  if (w < 1) return;
  const h = Math.max(4, yBottom - yTop);
  const midY = yTop + h / 2;

  const band = document.createElement("div");
  band.setAttribute(INSPECTOR_ATTR, "1");
  Object.assign(band.style, {
    position: "fixed",
    left: `${x1}px`,
    top: `${yTop}px`,
    width: `${w}px`,
    height: `${h}px`,
    background: isActive ? "rgba(244, 63, 94, 0.28)" : "rgba(244, 63, 94, 0.14)",
    borderLeft: "1px solid rgba(244, 63, 94, 0.9)",
    borderRight: "1px solid rgba(244, 63, 94, 0.9)",
    boxSizing: "border-box",
    pointerEvents: "none",
  });
  layer.appendChild(band);

  const line = document.createElement("div");
  line.setAttribute(INSPECTOR_ATTR, "1");
  Object.assign(line.style, {
    position: "fixed",
    left: `${x1}px`,
    top: `${midY}px`,
    width: `${w}px`,
    height: "1px",
    background: "rgba(244, 63, 94, 0.95)",
    pointerEvents: "none",
  });
  layer.appendChild(line);

  addPill(layer, `${Math.round(w)}px`, x1 + w / 2, midY, isActive ? "#e11d48" : "rgba(225, 29, 72, 0.92)");
}

function addVerticalGap(
  layer: HTMLDivElement,
  y1: number,
  y2: number,
  xLeft: number,
  xRight: number,
  isActive: boolean
) {
  const h = y2 - y1;
  if (h < 1) return;
  const w = Math.max(4, xRight - xLeft);
  const midX = xLeft + w / 2;

  const band = document.createElement("div");
  band.setAttribute(INSPECTOR_ATTR, "1");
  Object.assign(band.style, {
    position: "fixed",
    left: `${xLeft}px`,
    top: `${y1}px`,
    width: `${w}px`,
    height: `${h}px`,
    background: isActive ? "rgba(244, 63, 94, 0.28)" : "rgba(244, 63, 94, 0.14)",
    borderTop: "1px solid rgba(244, 63, 94, 0.9)",
    borderBottom: "1px solid rgba(244, 63, 94, 0.9)",
    boxSizing: "border-box",
    pointerEvents: "none",
  });
  layer.appendChild(band);

  const line = document.createElement("div");
  line.setAttribute(INSPECTOR_ATTR, "1");
  Object.assign(line.style, {
    position: "fixed",
    left: `${midX}px`,
    top: `${y1}px`,
    width: "1px",
    height: `${h}px`,
    background: "rgba(244, 63, 94, 0.95)",
    pointerEvents: "none",
  });
  layer.appendChild(line);

  addPill(layer, `${Math.round(h)}px`, midX, y1 + h / 2, isActive ? "#e11d48" : "rgba(225, 29, 72, 0.92)");
}

function drawPaddingLabels(
  layer: HTMLDivElement,
  rect: DOMRect,
  bl: number,
  br: number,
  bt: number,
  bb: number,
  pt: number,
  pr: number,
  pb: number,
  pl: number
) {
  const innerL = rect.left + bl;
  const innerT = rect.top + bt;
  const innerR = rect.right - br;
  const innerB = rect.bottom - bb;
  const midX = (innerL + innerR) / 2;
  const midY = (innerT + innerB) / 2;

  if (pt >= 8) addPill(layer, `${Math.round(pt)}`, midX, innerT + pt / 2, "#16a34a");
  if (pb >= 8) addPill(layer, `${Math.round(pb)}`, midX, innerB - pb / 2, "#16a34a");
  if (pl >= 8) addPill(layer, `${Math.round(pl)}`, innerL + pl / 2, midY, "#16a34a");
  if (pr >= 8) addPill(layer, `${Math.round(pr)}`, innerR - pr / 2, midY, "#16a34a");
}

function measureHorizontalGaps(
  layer: HTMLDivElement,
  rects: Array<{ el: Element; r: DOMRect }>,
  cursorX: number,
  cursorY: number
): number | null {
  let hoveredSpace: number | null = null;
  const sorted = [...rects].sort((a, b) => a.r.left - b.r.left);
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i].r;
    const b = sorted[i + 1].r;
    const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (overlapY > 0 && b.left > a.right + 0.5) {
      const top = Math.min(a.top, b.top);
      const bottom = Math.max(a.bottom, b.bottom);
      const active = cursorX >= a.right && cursorX <= b.left && cursorY >= top && cursorY <= bottom;
      addHorizontalGap(layer, a.right, b.left, top, bottom, active);
      if (active) hoveredSpace = Math.round(b.left - a.right);
    }
  }
  return hoveredSpace;
}

function measureVerticalGaps(
  layer: HTMLDivElement,
  rects: Array<{ el: Element; r: DOMRect }>,
  cursorX: number,
  cursorY: number
): number | null {
  let hoveredSpace: number | null = null;
  const sorted = [...rects].sort((a, b) => a.r.top - b.r.top);
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i].r;
    const b = sorted[i + 1].r;
    const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    if (overlapX > 0 && b.top > a.bottom + 0.5) {
      const left = Math.max(a.left, b.left);
      const right = Math.min(a.right, b.right);
      const active = cursorY >= a.bottom && cursorY <= b.top && cursorX >= left && cursorX <= right;
      addVerticalGap(layer, a.bottom, b.top, left, right, active);
      if (active) hoveredSpace = Math.round(b.top - a.bottom);
    }
  }
  return hoveredSpace;
}

function drawSiblingSpaces(
  layer: HTMLDivElement,
  container: Element,
  cursorX: number,
  cursorY: number
): number | null {
  const children = Array.from(container.children).filter((child) => {
    if (child.hasAttribute(INSPECTOR_ATTR)) return false;
    const rect = child.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
  if (children.length < 2) return null;

  const rects = children.map((el) => ({ el, r: el.getBoundingClientRect() }));
  const cs = getComputedStyle(container);

  if (cs.display.includes("grid")) {
    const h = measureHorizontalGaps(layer, rects, cursorX, cursorY);
    const v = measureVerticalGaps(layer, rects, cursorX, cursorY);
    return h ?? v;
  }

  if (cs.display.includes("flex")) {
    const isColumn = cs.flexDirection.startsWith("column");
    return isColumn
      ? measureVerticalGaps(layer, rects, cursorX, cursorY)
      : measureHorizontalGaps(layer, rects, cursorX, cursorY);
  }

  // Normal block/flow containers stack children vertically
  return measureVerticalGaps(layer, rects, cursorX, cursorY);
}

function drawDistanceLine(
  layer: HTMLDivElement,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  label: string
) {
  const isHoriz = Math.abs(x2 - x1) >= Math.abs(y2 - y1);
  const line = document.createElement("div");
  line.setAttribute(INSPECTOR_ATTR, "1");
  Object.assign(line.style, {
    position: "fixed",
    left: `${Math.min(x1, x2)}px`,
    top: `${Math.min(y1, y2)}px`,
    width: isHoriz ? `${Math.abs(x2 - x1)}px` : "1.5px",
    height: isHoriz ? "1.5px" : `${Math.abs(y2 - y1)}px`,
    background: "#f43f5e",
    pointerEvents: "none",
  });
  layer.appendChild(line);
  addPill(layer, label, (x1 + x2) / 2, (y1 + y2) / 2, "#e11d48");
}

function drawDistanceBetween(layer: HTMLDivElement, a: DOMRect, b: DOMRect) {
  const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  const midX = overlapX > 0 ? (Math.max(a.left, b.left) + Math.min(a.right, b.right)) / 2 : (a.left + a.right) / 2;
  const midY = overlapY > 0 ? (Math.max(a.top, b.top) + Math.min(a.bottom, b.bottom)) / 2 : (a.top + a.bottom) / 2;

  if (b.top >= a.bottom) {
    drawDistanceLine(layer, midX, a.bottom, midX, b.top, `${Math.round(b.top - a.bottom)}px`);
  } else if (a.top >= b.bottom) {
    drawDistanceLine(layer, midX, b.bottom, midX, a.top, `${Math.round(a.top - b.bottom)}px`);
  }

  if (b.left >= a.right) {
    drawDistanceLine(layer, a.right, midY, b.left, midY, `${Math.round(b.left - a.right)}px`);
  } else if (a.left >= b.right) {
    drawDistanceLine(layer, b.right, midY, a.left, midY, `${Math.round(a.left - b.right)}px`);
  }
}

/**
 * Gated debug-only layout inspector overlay (box model + sibling spacing redlines).
 *
 * Hidden by default. Unlock in the browser by either:
 *   - Opening the dashboard with `?debug=1` (persists to `localStorage["pdd-debug"] = "1"`), or
 *   - Running `localStorage.setItem("pdd-debug", "1")` in DevTools Console and reloading.
 * Lock again with `?debug=0` or `localStorage.removeItem("pdd-debug")`.
 *
 * When unlocked: press `Alt+Shift+P` or click the header icon to toggle; click to pin/unpin; `Esc` to close.
 */
export function LayoutInspector() {
  const [unlocked, setUnlocked] = React.useState<boolean>(readDebugUnlocked);
  const [enabled, setEnabled] = React.useState(false);

  // Sync if localStorage is changed from another tab or DevTools
  React.useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === DEBUG_STORAGE_KEY) {
        const next = event.newValue === "1";
        setUnlocked(next);
        if (!next) setEnabled(false);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Hotkey toggle (only active when debug mode is unlocked)
  React.useEffect(() => {
    if (!unlocked) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === "p") {
        event.preventDefault();
        setEnabled((prev) => !prev);
      } else if (event.key === "Escape") {
        setEnabled(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [unlocked]);

  // Mount/unmount inspection overlays & listeners
  React.useEffect(() => {
    if (!unlocked || !enabled) return;

    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `*:not([${INSPECTOR_ATTR}]) { outline: 1px solid rgba(56, 189, 248, 0.35) !important; }`;
    document.head.appendChild(style);

    const marginBox = makeOverlayBox("rgba(245, 158, 11, 0.18)", "1px dashed rgba(245, 158, 11, 0.9)");
    const paddingBox = makeOverlayBox("rgba(34, 197, 94, 0.22)", "1px solid rgba(34, 197, 94, 0.9)");
    const contentBox = makeOverlayBox("rgba(59, 130, 246, 0.22)", "1px solid rgba(59, 130, 246, 0.9)");

    const guideLayer = document.createElement("div");
    guideLayer.setAttribute(INSPECTOR_ATTR, "1");
    Object.assign(guideLayer.style, {
      position: "fixed",
      inset: "0",
      pointerEvents: "none",
      zIndex: "2147483646",
    });
    document.body.appendChild(guideLayer);

    const tip = document.createElement("div");
    tip.setAttribute(INSPECTOR_ATTR, "1");
    Object.assign(tip.style, {
      position: "fixed",
      pointerEvents: "none",
      zIndex: "2147483647",
      background: "rgba(15, 23, 42, 0.96)",
      color: "#f8fafc",
      font: "11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace",
      padding: "6px 9px",
      borderRadius: "6px",
      border: "1px solid rgba(148, 163, 184, 0.35)",
      boxShadow: "0 8px 20px rgba(0,0,0,0.45)",
      display: "none",
      whiteSpace: "pre",
    });
    document.body.appendChild(tip);

    let lockedEl: Element | null = null;

    const inspect = (target: Element | null, clientX: number, clientY: number) => {
      if (!target || target.hasAttribute(INSPECTOR_ATTR)) return;
      guideLayer.innerHTML = "";

      const r = target.getBoundingClientRect();
      const cs = getComputedStyle(target);

      const mt = px(cs.marginTop);
      const mr = px(cs.marginRight);
      const mb = px(cs.marginBottom);
      const ml = px(cs.marginLeft);
      const bt = px(cs.borderTopWidth);
      const br = px(cs.borderRightWidth);
      const bb = px(cs.borderBottomWidth);
      const bl = px(cs.borderLeftWidth);
      const pt = px(cs.paddingTop);
      const pr = px(cs.paddingRight);
      const pb = px(cs.paddingBottom);
      const pl = px(cs.paddingLeft);

      placeBox(marginBox, r.left - ml, r.top - mt, r.width + ml + mr, r.height + mt + mb);
      placeBox(paddingBox, r.left + bl, r.top + bt, r.width - bl - br, r.height - bt - bb);
      placeBox(
        contentBox,
        r.left + bl + pl,
        r.top + bt + pt,
        r.width - bl - br - pl - pr,
        r.height - bt - bb - pt - pb
      );

      drawPaddingLabels(guideLayer, r, bl, br, bt, bb, pt, pr, pb, pl);

      const spaceInSelf = drawSiblingSpaces(guideLayer, target, clientX, clientY);
      const spaceInParent =
        spaceInSelf === null && target.parentElement
          ? drawSiblingSpaces(guideLayer, target.parentElement, clientX, clientY)
          : null;
      const activeSpace = spaceInSelf ?? spaceInParent;

      const gapLine = cs.gap && cs.gap !== "normal" ? `\ncss gap: ${cs.gap}` : "";
      const spaceLine = activeSpace !== null ? `\nspace: ${activeSpace}px` : "";
      const tag = target.tagName.toLowerCase() + (target.id ? `#${target.id}` : "");
      const pin = lockedEl ? " [PINNED]" : "";

      tip.textContent =
        `${tag}${pin}  ${Math.round(r.width)}×${Math.round(r.height)}px` +
        `\npad: ${formatBox(pt, pr, pb, pl)}` +
        `\nmar: ${formatBox(mt, mr, mb, ml)}` +
        gapLine +
        spaceLine;

      tip.style.display = "block";
      const tx = Math.min(window.innerWidth - tip.offsetWidth - 8, clientX + 14);
      const ty = Math.min(window.innerHeight - tip.offsetHeight - 8, clientY + 14);
      tip.style.left = `${Math.max(8, tx)}px`;
      tip.style.top = `${Math.max(8, ty)}px`;
    };

    const onMouseMove = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target || target.hasAttribute(INSPECTOR_ATTR)) return;
      if (lockedEl) {
        // Keep pinned element highlighted and draw Figma-style distance lines to hovered target
        inspect(lockedEl, event.clientX, event.clientY);
        if (target !== lockedEl) {
          drawDistanceBetween(guideLayer, lockedEl.getBoundingClientRect(), target.getBoundingClientRect());
        }
        return;
      }
      inspect(target, event.clientX, event.clientY);
    };

    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target || target.closest(`[${INSPECTOR_ATTR}="toggle"]`)) return;
      event.preventDefault();
      event.stopPropagation();
      if (lockedEl === target) {
        lockedEl = null;
      } else {
        lockedEl = target;
        inspect(lockedEl, event.clientX, event.clientY);
      }
    };

    document.addEventListener("mousemove", onMouseMove, true);
    document.addEventListener("click", onClick, true);

    return () => {
      document.removeEventListener("mousemove", onMouseMove, true);
      document.removeEventListener("click", onClick, true);
      style.remove();
      marginBox.remove();
      paddingBox.remove();
      contentBox.remove();
      guideLayer.remove();
      tip.remove();
    };
  }, [unlocked, enabled]);

  if (!unlocked) return null;

  return (
    <Tooltip label="Layout Inspector (Alt+Shift+P · click to pin · Esc to exit)">
      <ActionIcon
        data-pdd-insp="toggle"
        size="md"
        variant={enabled ? "light" : "default"}
        color={enabled ? "cyan" : undefined}
        aria-label="Toggle Layout Inspector"
        aria-pressed={enabled}
        onClick={() => setEnabled((prev) => !prev)}
      >
        <LayoutGrid01 size={16} />
      </ActionIcon>
    </Tooltip>
  );
}
