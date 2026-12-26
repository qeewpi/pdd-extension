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

  return { errors, warnings };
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

        // 2. Run axe-core WCAG AA accessibility & color contrast audit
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
          if (v.impact === "critical" || v.impact === "serious") {
            axeErrors.push(item);
          } else {
            axeWarnings.push(item);
          }
        }

        const errors = [...geo.errors, ...axeErrors];
        const warnings = [...geo.warnings, ...axeWarnings];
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
