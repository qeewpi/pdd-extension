/**
 * Generic UI/UX & Geometric Harmony Checker (Playwright + axe-core)
 *
 * Deterministically verifies rendered visual harmony, symmetry, alignment,
 * overflow, hit-target proportions, and WCAG AA contrast/accessibility
 * across Light & Dark modes on any surface — without feature-specific rules.
 *
 * Usage:
 *   node scripts/check-ui-harmony.mjs            # Check built dist/ surfaces (fails on errors)
 *   node scripts/check-ui-harmony.mjs --report   # Print full report without failing exit code
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core");

const ROOT = process.cwd();
const DIST_DIR = path.resolve(ROOT, "dist");
const REPORT_ONLY = process.argv.includes("--report");

const SURFACES = [
  { name: "Dashboard", path: "/dashboard.html", width: 1280, height: 900 },
  { name: "Sidebar", path: "/sidebar.html", width: 400, height: 800 },
];

const THEMES = ["light", "dark"];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".json": "application/json",
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
      let filePath = path.join(rootDir, safePath === "/" ? "index.html" : safePath);

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end("Not Found");
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

/**
 * In-page geometric harmony & symmetry analyzer (runs inside Playwright page.evaluate).
 */
function analyzeGeometry() {
  const errors = [];
  const warnings = [];

  const isVisible = (el) => {
    if (!el || !(el instanceof Element)) return false;
    const style = window.getComputedStyle(el);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      parseFloat(style.opacity) === 0
    ) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0.5 && rect.height > 0.5;
  };

  const describeEl = (el) => {
    const tag = el.tagName.toLowerCase();
    const role = el.getAttribute("role");
    const aria = el.getAttribute("aria-label");
    const text = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 32);
    const label = aria || text;
    return `${tag}${role ? `[role="${role}"]` : ""}${label ? `("${label}")` : ""}`;
  };

  // 1. Horizontal Page Overflow
  const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
  if (docOverflow > 1) {
    errors.push({
      rule: "no-horizontal-overflow",
      message: `Page overflows viewport horizontally by ${Math.round(docOverflow)}px (scrollWidth=${document.documentElement.scrollWidth}, innerWidth=${window.innerWidth}).`,
    });
  }

  // 2. Same-Row Control Height Symmetry
  // Group visible interactive controls by their direct parent container
  const controlSelector =
    'button, input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), select, [role="combobox"], a[role="button"]';
  const visibleControls = Array.from(document.querySelectorAll(controlSelector)).filter(
    (el) => {
      if (!isVisible(el)) return false;
      // Exclude Mantine Switch internal inputs and tiny inline copy chips inside badges
      if (el.closest(".mantine-Switch-root")) return false;
      return true;
    }
  );

  const byParent = new Map();
  for (const el of visibleControls) {
    const parent = el.parentElement;
    if (!parent) continue;
    if (!byParent.has(parent)) byParent.set(parent, []);
    byParent.get(parent).push(el);
  }

  for (const [parent, controls] of byParent.entries()) {
    if (controls.length < 2) continue;
    const parentStyle = window.getComputedStyle(parent);
    if (
      parentStyle.display !== "flex" &&
      parentStyle.display !== "inline-flex" &&
      parentStyle.display !== "grid"
    ) {
      continue;
    }

    // Group siblings that sit on the same visual row (center-Y within 8px)
    const rows = [];
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      const centerY = r.top + r.height / 2;
      let row = rows.find((grp) => Math.abs(grp.centerY - centerY) <= 8);
      if (!row) {
        row = { centerY, items: [] };
        rows.push(row);
      }
      row.items.push({ el, rect: r });
    }

    for (const row of rows) {
      if (row.items.length < 2) continue;
      const heights = row.items.map((i) => i.rect.height);
      const minH = Math.min(...heights);
      const maxH = Math.max(...heights);
      // Flag sibling controls in the same horizontal row whose heights differ by > 2px
      if (maxH - minH > 2) {
        const minItem = row.items.find((i) => i.rect.height === minH);
        const maxItem = row.items.find((i) => i.rect.height === maxH);
        warnings.push({
          rule: "same-row-height-symmetry",
          message: `Sibling controls in same row have mismatched heights: ${describeEl(minItem.el)} (${Math.round(minH)}px) vs ${describeEl(maxItem.el)} (${Math.round(maxH)}px).`,
        });
      }
    }
  }

  // 3. Table Header-to-Cell Column Alignment
  for (const table of document.querySelectorAll("table")) {
    if (!isVisible(table)) continue;
    const headerRow = table.querySelector("thead tr");
    const firstBodyRow = table.querySelector("tbody tr");
    if (!headerRow || !firstBodyRow) continue;

    const ths = Array.from(headerRow.children).filter(isVisible);
    const tds = Array.from(firstBodyRow.children).filter(isVisible);
    const cols = Math.min(ths.length, tds.length);

    for (let i = 0; i < cols; i++) {
      const thRect = ths[i].getBoundingClientRect();
      const tdRect = tds[i].getBoundingClientRect();
      const thPadLeft = parseFloat(window.getComputedStyle(ths[i]).paddingLeft) || 0;
      const tdPadLeft = parseFloat(window.getComputedStyle(tds[i]).paddingLeft) || 0;
      const thContentLeft = thRect.left + thPadLeft;
      const tdContentLeft = tdRect.left + tdPadLeft;
      const drift = Math.abs(thContentLeft - tdContentLeft);
      if (drift > 2) {
        warnings.push({
          rule: "table-column-alignment",
          message: `Column ${i + 1} (${describeEl(ths[i])}) header content edge (${Math.round(thContentLeft)}px) drifts ${Math.round(drift)}px from cell content edge (${Math.round(tdContentLeft)}px).`,
        });
      }
    }
  }

  // 4. Zero Unintended Interactive Element Overlap
  const interactive = Array.from(
    document.querySelectorAll(
      'button, a[href], input:not([type="hidden"]), select, [role="button"], [role="tab"]'
    )
  ).filter((el) => {
    if (!isVisible(el)) return false;
    // Ignore visually-hidden inputs inside Mantine Switch/Checkbox
    const rect = el.getBoundingClientRect();
    if (rect.width <= 2 || rect.height <= 2) return false;
    if (el.closest(".mantine-Switch-root")) return false;
    return true;
  });

  for (let i = 0; i < interactive.length; i++) {
    const a = interactive[i];
    const ra = a.getBoundingClientRect();
    for (let j = i + 1; j < interactive.length; j++) {
      const b = interactive[j];
      if (a.contains(b) || b.contains(a)) continue;
      const rb = b.getBoundingClientRect();

      const overlapX = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const overlapY = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);

      if (overlapX > 2 && overlapY > 2) {
        errors.push({
          rule: "no-interactive-overlap",
          message: `Interactive elements overlap by ${Math.round(overlapX)}x${Math.round(overlapY)}px: ${describeEl(a)} and ${describeEl(b)}.`,
        });
      }
    }
  }

  // 5. Proportional Icon & Hit-Target Sizing
  for (const el of visibleControls) {
    const r = el.getBoundingClientRect();
    if (r.height < 20 || r.width < 20) {
      warnings.push({
        rule: "min-hit-target",
        message: `Compact interactive target ${describeEl(el)} is ${Math.round(r.width)}x${Math.round(r.height)}px (recommended >= 20px).`,
      });
    }

    const svg = el.querySelector("svg");
    if (svg && isVisible(svg)) {
      const sr = svg.getBoundingClientRect();
      const ratio = sr.height / r.height;
      if (ratio > 0.85) {
        warnings.push({
          rule: "icon-proportion",
          message: `Icon inside ${describeEl(el)} is ${Math.round(sr.height)}px inside a ${Math.round(r.height)}px control (${Math.round(ratio * 100)}% height — cramped padding).`,
        });
      }
    }
  }

  // 6. Icon-Only Button & Tooltip Static Parity Checks
  const allButtons = Array.from(document.querySelectorAll("button")).filter(
    (el) => isVisible(el) && !el.closest(".mantine-Switch-root")
  );
  for (const btn of allButtons) {
    const visibleText = (btn.innerText || "").trim();
    const ariaLabel = btn.getAttribute("aria-label")?.trim() || "";
    const ariaLabelledBy = btn.getAttribute("aria-labelledby")?.trim() || "";
    const nativeTitle = btn.getAttribute("title");

    if (nativeTitle !== null) {
      errors.push({
        rule: "no-native-title-on-button",
        message: `Button ${describeEl(btn)} has native HTML title="${nativeTitle}". Use visible label or <IconButton label="..." />.`,
      });
    }

    if (!visibleText && !ariaLabel && !ariaLabelledBy) {
      errors.push({
        rule: "icon-button-accessible-name",
        message: `Icon-only button ${describeEl(btn)} has no visible text and no aria-label / aria-labelledby.`,
      });
    }

    if (btn.getAttribute("data-icon-button") === "true") {
      const tipLabel = btn.getAttribute("data-tooltip-label") ?? "";
      if (!tipLabel || tipLabel !== ariaLabel) {
        errors.push({
          rule: "icon-button-tooltip-parity",
          message: `<IconButton> ${describeEl(btn)} has mismatched aria-label="${ariaLabel}" vs tooltip label="${tipLabel}".`,
        });
      }
    }
  }

  // 7. Responsive & Resizable Table Invariants
  for (const table of document.querySelectorAll("table")) {
    if (!isVisible(table)) continue;
    const style = window.getComputedStyle(table);
    if (style.tableLayout !== "fixed") {
      errors.push({
        rule: "table-fixed-layout",
        message: `Table ${describeEl(table)} should use table-layout: fixed for deterministic column resizing.`,
      });
    }

    const colgroup = table.querySelector("colgroup");
    const headerRow = table.querySelector("thead tr");
    if (headerRow) {
      const ths = Array.from(headerRow.children).filter(isVisible);
      const cols = colgroup ? Array.from(colgroup.children) : [];
      if (cols.length < ths.length) {
        errors.push({
          rule: "table-colgroup-present",
          message: `Table ${describeEl(table)} has ${ths.length} visible header columns but only ${cols.length} <col> elements in <colgroup>.`,
        });
      }
    }

    const handles = Array.from(
      table.querySelectorAll('thead [role="separator"][aria-orientation="vertical"]')
    );
    if (handles.length === 0) {
      errors.push({
        rule: "table-resizable-handles",
        message: `Table ${describeEl(table)} has no column resize handles ([role="separator"][aria-orientation="vertical"]).`,
      });
    } else {
      for (const h of handles) {
        if (!h.getAttribute("aria-label")?.trim()) {
          errors.push({
            rule: "table-resize-handle-label",
            message: `Column resize handle inside ${describeEl(table)} is missing aria-label.`,
          });
        }
      }
    }

    // Table should expand to fill its scroll container's visible width
    const scroller = table.closest(".mantine-Table-scrollContainer") || table.parentElement;
    if (scroller) {
      const tableW = table.getBoundingClientRect().width;
      const scrollerW = scroller.getBoundingClientRect().width;
      if (tableW + 2 < scrollerW) {
        errors.push({
          rule: "table-fills-container",
          message: `Table ${describeEl(table)} (${Math.round(tableW)}px) does not fill container width (${Math.round(scrollerW)}px).`,
        });
      }
    }

    // Check th/td computed text-align parity and trailing Actions right-alignment
    const firstBodyRow = table.querySelector("tbody tr");
    if (headerRow && firstBodyRow) {
      const ths = Array.from(headerRow.children).filter(isVisible);
      const tds = Array.from(firstBodyRow.children).filter(isVisible);
      const cols = Math.min(ths.length, tds.length);
      for (let i = 0; i < cols; i++) {
        const thText = (ths[i].textContent || "").trim().toLowerCase();
        const thAlign = window.getComputedStyle(ths[i]).textAlign;
        const tdAlign = window.getComputedStyle(tds[i]).textAlign;
        const norm = (a) => (a === "start" ? "left" : a === "end" ? "right" : a);

        if (norm(thAlign) !== norm(tdAlign)) {
          warnings.push({
            rule: "table-column-text-align",
            message: `Column ${i + 1} (${describeEl(ths[i])}) header text-align (${norm(thAlign)}) mismatches cell text-align (${norm(tdAlign)}).`,
          });
        }
        if (thText === "actions" && norm(tdAlign) !== "right") {
          warnings.push({
            rule: "table-actions-right-align",
            message: `Trailing "Actions" column (${describeEl(ths[i])}) should be right-aligned (got ${norm(tdAlign)}).`,
          });
        }
      }
    }

    // Check tabular numerals on currency/percentage table cells
    const numericRe = /(?:[¥$₱€£]\s*\d|\b\d+(?:\.\d+)?%)/;
    for (const td of table.querySelectorAll("tbody td")) {
      if (!isVisible(td)) continue;
      const walker = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const txt = (node.nodeValue || "").trim();
        if (!txt || !numericRe.test(txt)) continue;
        const el = node.parentElement;
        if (!el) continue;
        const fvn = window.getComputedStyle(el).fontVariantNumeric || "";
        if (!fvn.includes("tabular-nums")) {
          warnings.push({
            rule: "tabular-nums-currency",
            message: `Numeric table value "${txt.slice(0, 24)}" should use font-variant-numeric: tabular-nums.`,
          });
          break;
        }
      }
    }
  }

  // 8. Full-Width Alert Banner Alignment
  // Alerts inside content areas (excluding floating toast notifications) should
  // span their parent's inner content width instead of shrinking beside metadata.
  const alerts = Array.from(document.querySelectorAll('[role="alert"]')).filter(
    (el) => {
      if (!isVisible(el)) return false;
      if (el.closest(".mantine-Notifications-root, .mantine-Notification-root")) {
        return false;
      }
      return true;
    }
  );
  for (const alertEl of alerts) {
    const parent = alertEl.parentElement;
    if (!parent) continue;
    const pStyle = window.getComputedStyle(parent);
    const padX =
      (parseFloat(pStyle.paddingLeft) || 0) +
      (parseFloat(pStyle.paddingRight) || 0);
    const parentInnerW = parent.getBoundingClientRect().width - padX;
    const alertW = alertEl.getBoundingClientRect().width;
    if (parentInnerW > 120 && alertW + 4 < parentInnerW) {
      errors.push({
        rule: "alert-full-width",
        message: `Alert ${describeEl(alertEl)} (${Math.round(alertW)}px) does not span its container width (${Math.round(parentInnerW)}px). Stack alerts full-width with uniform padding and alignment.`,
      });
    }
  }

  // 9. Law of Proximity & Vertical Spacing Hierarchy (Generic across repeating items)
  // For any container holding >= 2 visible sibling items that each have a title
  // and subtext (e.g. Timeline items, list rows, stacked cards), the intra-item
  // vertical gap (title -> subtext) must be strictly smaller than the inter-item
  // vertical gap (item -> next item).
  const checkProximity = (container, items) => {
    const visible = items.filter(isVisible);
    if (visible.length < 2) return;

    const first = visible[0];
    const second = visible[1];
    const r1 = first.getBoundingClientRect();
    const r2 = second.getBoundingClientRect();
    // Only check vertically stacked siblings
    if (r2.top < r1.bottom - 2) return;

    const interGap = r2.top - r1.bottom;
    // Flag excessively loose vertical gaps inside compact containers
    if (interGap > 24 && container.closest(".mantine-Timeline-root, .mantine-Collapse-root, [role='dialog']")) {
      warnings.push({
        rule: "proximity-hierarchy",
        message: `Loose inter-item spacing (${Math.round(interGap)}px) inside ${describeEl(container)}. Keep drawer/timeline item gaps compact (<= 16px).`,
      });
    }

    const titleEl = first.querySelector(
      ".mantine-Timeline-itemTitle, h1, h2, h3, h4, h5, h6, [data-title]"
    );
    const bodyEl = first.querySelector(
      ".mantine-Timeline-itemContent, [data-subtitle], p"
    );
    if (!titleEl || !bodyEl || !isVisible(titleEl) || !isVisible(bodyEl)) return;

    const tr = titleEl.getBoundingClientRect();
    const br = bodyEl.getBoundingClientRect();
    if (br.top < tr.bottom - 1) return;
    const intraGap = br.top - tr.bottom;

    if (intraGap >= interGap && interGap > 0) {
      errors.push({
        rule: "proximity-hierarchy",
        message: `Intra-item gap (${Math.round(intraGap)}px) >= inter-item gap (${Math.round(interGap)}px) inside ${describeEl(container)}. Related title/subtext must sit tighter than separate sibling items.`,
      });
    } else if (intraGap > 6) {
      warnings.push({
        rule: "proximity-hierarchy",
        message: `Title-to-subtext gap (${Math.round(intraGap)}px) inside ${describeEl(first)} is loose (recommended <= 4px for clear grouping).`,
      });
    }
  };

  for (const tl of document.querySelectorAll(".mantine-Timeline-root")) {
    if (!isVisible(tl)) continue;
    checkProximity(tl, Array.from(tl.querySelectorAll(":scope > .mantine-Timeline-item")));
  }

  // 10. No Dangling Separator Characters (Generic text hygiene)
  // Flags visible text elements that begin or end with an orphan separator
  // like "· In Transit", "• Item", or "Label |" caused by conditional concat.
  const danglingSepRe = /^(?:[·•|—/]\s+|\s*[·•|—/]\s*$)/;
  const textWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let tNode;
  while ((tNode = textWalker.nextNode())) {
    const raw = tNode.nodeValue || "";
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length === 1) continue;
    if (!danglingSepRe.test(trimmed)) continue;
    const el = tNode.parentElement;
    if (!el || !isVisible(el)) continue;
    if (el.closest("svg, script, style, code, pre")) continue;
    // Skip if element has visible sibling nodes on the same inline line (e.g. a real divider dot between two spans)
    if (tNode.previousSibling && tNode.previousSibling.textContent?.trim()) continue;
    if (tNode.nextSibling && tNode.nextSibling.textContent?.trim() && /^[·•|—/]\s*$/.test(trimmed)) continue;
    errors.push({
      rule: "no-dangling-separator",
      message: `Text "${trimmed.slice(0, 40)}" inside ${describeEl(el)} has a dangling separator. Join optional parts with .filter(Boolean).join(" · ").`,
    });
  }

  // 13. Clipped Interactive Controls (General)
  // Any visible interactive control extending past an ancestor with overflow hidden/clip
  // indicates flex squeeze or missing flex-shrink: 0 / stacking (e.g. toast action buttons).
  const interactiveAll = Array.from(
    document.querySelectorAll('button, a[href], input:not([type="hidden"]), select')
  ).filter((el) => {
    if (!isVisible(el)) return false;
    if (el.closest(".mantine-Switch-root")) return false;
    return true;
  });
  for (const el of interactiveAll) {
    const r = el.getBoundingClientRect();
    let parent = el.parentElement;
    let scrollableX = false;
    let scrollableY = false;
    while (parent && parent !== document.body && parent !== document.documentElement) {
      const ps = window.getComputedStyle(parent);
      if (ps.overflowX === "auto" || ps.overflowX === "scroll") scrollableX = true;
      if (ps.overflowY === "auto" || ps.overflowY === "scroll") scrollableY = true;
      const clipsX =
        !scrollableX && (ps.overflowX === "hidden" || ps.overflowX === "clip");
      const clipsY =
        !scrollableY && (ps.overflowY === "hidden" || ps.overflowY === "clip");
      if (clipsX || clipsY) {
        const pr = parent.getBoundingClientRect();
        const overRight = clipsX ? r.right - pr.right : 0;
        const overLeft = clipsX ? pr.left - r.left : 0;
        const overBottom = clipsY ? r.bottom - pr.bottom : 0;
        if (overRight > 2 || overLeft > 2 || overBottom > 2) {
          errors.push({
            rule: "no-clipped-interactive",
            message: `${describeEl(el)} is clipped by ${Math.round(Math.max(overRight, overLeft, overBottom))}px inside ${describeEl(parent)} (overflow: ${ps.overflowX}/${ps.overflowY}). Add flexShrink: 0, minWidth: 0 on sibling text, or stack the layout.`,
          });
          break;
        }
      }
      parent = parent.parentElement;
    }
  }

  return { errors, warnings };
}

/**
 * Live Playwright check that column resize handles actually resize & persist widths.
 */
async function checkResizableTables(page) {
  const errors = [];
  const handle = page
    .locator('table thead [role="separator"][aria-orientation="vertical"]:visible')
    .first();
  if ((await handle.count()) === 0) return errors;

  const th = handle.locator("xpath=ancestor::th[1]");
  const before = (await th.boundingBox())?.width ?? 0;

  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(150);

  const after = (await th.boundingBox())?.width ?? 0;
  if (after <= before + 8) {
    errors.push({
      rule: "table-resize-behavior",
      message: `Resizing column via keyboard did not increase width (${Math.round(before)}px -> ${Math.round(after)}px).`,
    });
  }

  const persisted = await page.evaluate(() =>
    Object.keys(localStorage).some((k) => k.startsWith("pdd-col-widths:"))
  );
  if (!persisted) {
    errors.push({
      rule: "table-resize-persist",
      message: "Resized column width was not persisted to localStorage (pdd-col-widths:*).",
    });
  }

  // Reset via Enter so subsequent checks see clean defaults
  await page.keyboard.press("Enter");
  await page.waitForTimeout(100);
  return errors;
}

/**
 * Static CSS check: fail if any tooltip selector uses :hover without :focus / :focus-visible.
 */
function checkCssTooltipRules(stylesDir) {
  const errors = [];
  if (!fs.existsSync(stylesDir)) return errors;

  const files = fs
    .readdirSync(stylesDir, { recursive: true })
    .filter((f) => typeof f === "string" && f.endsWith(".css"));

  for (const rel of files) {
    const full = path.join(stylesDir, rel);
    const content = fs.readFileSync(full, "utf8");
    const selectorBlocks = content.matchAll(/([^{}]+)\{[^{}]*\}/g);
    for (const match of selectorBlocks) {
      const selector = match[1].trim().replace(/\s+/g, " ");
      if (
        /(?:tooltip|\[role=["']?tooltip["']?\])/i.test(selector) &&
        selector.includes(":hover") &&
        !selector.includes(":focus") &&
        !selector.includes(":focus-visible")
      ) {
        errors.push({
          rule: "css-tooltip-hover-only",
          message: `${rel}: Tooltip CSS selector "${selector}" triggers on :hover without :focus / :focus-visible (WCAG 2.2 SC 1.4.13).`,
        });
      }
    }
  }
  return errors;
}

/**
 * Static CSS check: fail if prefers-reduced-motion disables animation on essential
 * progress/spinner indicators (decorative motion may pause; busy indicators must stay visible).
 */
function checkCssReducedMotionSpinners(stylesDir) {
  const errors = [];
  if (!fs.existsSync(stylesDir)) return errors;

  const files = fs
    .readdirSync(stylesDir, { recursive: true })
    .filter((f) => typeof f === "string" && f.endsWith(".css"));

  const reducedMotionRe =
    /@media\s*\([^)]*prefers-reduced-motion\s*:\s*reduce[^)]*\)\s*\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/gi;
  const spinnerSelectorRe = /(?:^|[^a-z])(?:spin|spinner|loader|progress)(?:[^a-z]|$)/i;

  for (const rel of files) {
    const full = path.join(stylesDir, rel);
    const content = fs.readFileSync(full, "utf8");
    for (const block of content.matchAll(reducedMotionRe)) {
      const inner = block[1];
      for (const rule of inner.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const selector = rule[1].trim().replace(/\s+/g, " ");
        const body = rule[2];
        if (spinnerSelectorRe.test(selector) && /\banimation\s*:\s*none\b/i.test(body)) {
          errors.push({
            rule: "css-reduced-motion-spinner",
            message: `${rel}: "${selector}" sets animation: none inside prefers-reduced-motion: reduce. Keep essential progress indicators distinguishable (pause only decorative motion).`,
          });
        }
      }
    }
  }
  return errors;
}

/**
 * Live Playwright check for WCAG 2.2 SC 1.4.13 tooltip behavior on <IconButton> controls:
 *  - Opens on keyboard focus (Tab / focus-visible) with verbatim aria-label match
 *  - Dismisses on Escape without moving focus
 *  - Opens on hover and stays open when moving pointer onto tooltip (hoverable)
 */
async function checkIconButtonTooltips(page) {
  const errors = [];
  const buttons = page.locator('button[data-icon-button="true"]:visible');
  const count = await buttons.count();
  if (count === 0) return errors;

  // Test the first visible <IconButton> thoroughly with real keyboard/pointer events
  const btn = buttons.first();
  const expectedLabel = (await btn.getAttribute("aria-label"))?.trim() || "";
  if (!expectedLabel) {
    errors.push({
      rule: "tooltip-behavior/missing-label",
      message: "First visible <IconButton> is missing aria-label.",
    });
    return errors;
  }

  // 1. Trigger via keyboard focus (Tab from body or direct focus after pressing Tab)
  await page.evaluate(() => {
    const el = document.querySelector('button[data-icon-button="true"]');
    if (el instanceof HTMLElement) el.focus();
  });
  // Dispatch a keyboard-origin focus-visible check using Tab to trigger :focus-visible
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  const tooltip = page.locator('[role="tooltip"]:visible').first();

  try {
    await tooltip.waitFor({ state: "visible", timeout: 1500 });
    const tipText = (await tooltip.innerText()).trim();
    if (tipText !== expectedLabel) {
      errors.push({
        rule: "tooltip-behavior/verbatim-parity",
        message: `<IconButton> tooltip text "${tipText}" does not match aria-label "${expectedLabel}" verbatim.`,
      });
    }
  } catch {
    // Re-try explicitly on the first IconButton in case Tab landed elsewhere
    await btn.focus();
    await page.waitForTimeout(150);
    const activeLabel = await page.evaluate(() =>
      document.activeElement?.getAttribute("aria-label")
    );
    const visibleTip = await page
      .locator('[role="tooltip"]:visible')
      .first()
      .innerText()
      .catch(() => null);
    if (!visibleTip) {
      errors.push({
        rule: "tooltip-behavior/focus-open",
        message: `Tooltip did not open on keyboard focus for <IconButton> "${activeLabel || expectedLabel}".`,
      });
    } else if (visibleTip.trim() !== (activeLabel || expectedLabel)) {
      errors.push({
        rule: "tooltip-behavior/verbatim-parity",
        message: `<IconButton> tooltip text "${visibleTip.trim()}" does not match aria-label "${activeLabel || expectedLabel}" verbatim.`,
      });
    }
  }

  // 2. Dismiss via Escape without moving focus
  const focusedBefore = await page.evaluate(() =>
    document.activeElement?.getAttribute("aria-label")
  );
  if (await page.locator('[role="tooltip"]:visible').count()) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    const stillVisible = await page.locator('[role="tooltip"]:visible').count();
    if (stillVisible > 0) {
      errors.push({
        rule: "tooltip-behavior/escape-dismiss",
        message: `Tooltip did not dismiss on Escape for <IconButton> "${focusedBefore}".`,
      });
    }
    const focusedAfter = await page.evaluate(() =>
      document.activeElement?.getAttribute("aria-label")
    );
    if (focusedBefore && focusedAfter !== focusedBefore) {
      errors.push({
        rule: "tooltip-behavior/escape-keeps-focus",
        message: `Pressing Escape moved focus away from "${focusedBefore}" to "${focusedAfter}".`,
      });
    }
  }

  // 3. Hover trigger + hoverable popup (WCAG 1.4.13)
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(150);
  await btn.hover();
  try {
    await tooltip.waitFor({ state: "visible", timeout: 1500 });
    const box = await tooltip.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(250);
      const stillOpen = await tooltip.isVisible();
      if (!stillOpen) {
        errors.push({
          rule: "tooltip-behavior/hoverable",
          message: `Tooltip closed when moving pointer onto it for <IconButton> "${expectedLabel}".`,
        });
      }
    }
  } catch {
    errors.push({
      rule: "tooltip-behavior/hover-open",
      message: `Tooltip did not open on pointer hover for <IconButton> "${expectedLabel}".`,
    });
  } finally {
    await page.mouse.move(0, 0);
  }

  return errors;
}

async function launchBrowser() {
  try {
    return await chromium.launch();
  } catch {
    for (const channel of ["chrome", "msedge"]) {
      try {
        return await chromium.launch({ channel });
      } catch {
        // try next installed browser channel
      }
    }
    throw new Error(
      "No Chromium browser available. Run `npx playwright install chromium`."
    );
  }
}

async function run() {
  if (!fs.existsSync(DIST_DIR)) {
    console.error("dist/ directory not found. Run `npm run build` first.");
    process.exit(1);
  }

  const { server, port } = await startStaticServer(DIST_DIR);
  const browser = await launchBrowser();

  let totalErrors = 0;
  let totalWarnings = 0;

  // 0. Static CSS tooltip :hover-without-:focus check
  const stylesDir = path.resolve(ROOT, "src/styles");
  const cssErrors = checkCssTooltipRules(stylesDir);
  if (cssErrors.length > 0) {
    totalErrors += cssErrors.length;
    console.log(`\n[FAIL] CSS Tooltip Rules — ${cssErrors.length} error(s)`);
    for (const err of cssErrors) {
      console.log(`  ERROR [${err.rule}]: ${err.message}`);
    }
  }

  // 0b. Static CSS reduced-motion essential spinner check
  const motionErrors = checkCssReducedMotionSpinners(stylesDir);
  if (motionErrors.length > 0) {
    totalErrors += motionErrors.length;
    console.log(`\n[FAIL] CSS Reduced Motion Rules — ${motionErrors.length} error(s)`);
    for (const err of motionErrors) {
      console.log(`  ERROR [${err.rule}]: ${err.message}`);
    }
  }

  try {
    for (const surface of SURFACES) {
      const surfaceFile = path.join(DIST_DIR, surface.path.replace(/^\//, ""));
      if (!fs.existsSync(surfaceFile)) continue;

      for (const theme of THEMES) {
        const context = await browser.newContext({
          viewport: { width: surface.width, height: surface.height },
          colorScheme: theme,
        });
        const page = await context.newPage();

        // Seed theme in localStorage before app mounts
        await page.addInitScript((t) => {
          localStorage.setItem("pdd-theme", t);
        }, theme);

        await page.goto(`http://127.0.0.1:${port}${surface.path}`, {
          waitUntil: "networkidle",
        });
        // Allow fonts and layout animations to settle
        await page.waitForTimeout(300);

        // 1. Run geometric symmetry & alignment invariants
        const geo = await page.evaluate(analyzeGeometry);

        // 2. Run live WCAG 2.2 SC 1.4.13 tooltip & resizable-table behavior tests (once per surface in light mode)
        const tooltipErrors =
          theme === "light" ? await checkIconButtonTooltips(page) : [];
        const resizeErrors =
          theme === "light" ? await checkResizableTables(page) : [];

        // 3. Run axe-core WCAG AA accessibility & color contrast audit
        await page.addScriptTag({ path: axePath });
        const axeResults = await page.evaluate(async () => {
          return await window.axe.run(document, {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"],
            },
            rules: {
              // Extension surfaces are compact panels/widgets where landmark regions are optional
              region: { enabled: false },
              "page-has-heading-one": { enabled: false },
            },
          });
        });

        // 4. Expand any collapsed in-place disclosure/drawer buttons (up to 3, excluding menus/popovers)
        //    so hidden alerts, metadata rows, and timelines are also audited for geometry.
        const collapsedToggles = page.locator(
          'button[aria-expanded="false"]:not([aria-haspopup]):visible'
        );
        const toggleCount = Math.min(await collapsedToggles.count(), 3);
        const expandedGeo = { errors: [], warnings: [] };
        if (toggleCount > 0) {
          for (let i = 0; i < toggleCount; i++) {
            await collapsedToggles.nth(i).click().catch(() => {});
          }
          await page.waitForTimeout(250);
          const afterExpand = await page.evaluate(analyzeGeometry);
          const seenErr = new Set(geo.errors.map((e) => `${e.rule}:${e.message}`));
          const seenWarn = new Set(
            geo.warnings.map((w) => `${w.rule}:${w.message}`)
          );
          for (const e of afterExpand.errors) {
            if (!seenErr.has(`${e.rule}:${e.message}`)) {
              expandedGeo.errors.push(e);
            }
          }
          for (const w of afterExpand.warnings) {
            if (!seenWarn.has(`${w.rule}:${w.message}`)) {
              expandedGeo.warnings.push(w);
            }
          }
        }

        const axeErrors = [];
        const axeWarnings = [];
        for (const v of axeResults.violations) {
          const item = {
            rule: `a11y/${v.id}`,
            message: `${v.help} (${v.nodes.length} node${v.nodes.length === 1 ? "" : "s"}: ${v.nodes
              .slice(0, 2)
              .map((n) => n.target.join(" "))
              .join(", ")})`,
          };
          if (
            v.impact === "critical" ||
            v.impact === "serious" ||
            v.id === "button-name"
          ) {
            axeErrors.push(item);
          } else {
            axeWarnings.push(item);
          }
        }

        const errors = [
          ...geo.errors,
          ...expandedGeo.errors,
          ...tooltipErrors,
          ...resizeErrors,
          ...axeErrors,
        ];
        const warnings = [
          ...geo.warnings,
          ...expandedGeo.warnings,
          ...axeWarnings,
        ];
        totalErrors += errors.length;
        totalWarnings += warnings.length;

        const badge =
          errors.length > 0 ? "FAIL" : warnings.length > 0 ? "WARN" : "PASS";
        console.log(
          `\n[${badge}] ${surface.name} (${surface.width}x${surface.height}, ${theme}) — ${errors.length} error(s), ${warnings.length} warning(s)`
        );

        for (const err of errors) {
          console.log(`  ERROR [${err.rule}]: ${err.message}`);
        }
        for (const warn of warnings) {
          console.log(`  WARN  [${warn.rule}]: ${warn.message}`);
        }

        await context.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  console.log(
    `\nUI Harmony Summary: ${totalErrors} error(s), ${totalWarnings} warning(s)`
  );

  if (!REPORT_ONLY && totalErrors > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
