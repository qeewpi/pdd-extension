# TODO

## Planned Features

### Order Price Conversion Modes (Historical Rate Lookup + Manual Override)
- **Status:** Planned
- **Context:** Live currency conversion rates can differ from the actual exchange rate at the time an order was placed and paid for. At the same time, using a different conversion rate per order introduces discrepancies when comparing orders placed on different dates. Because both perspectives are valid depending on the goal, this should be a **toggleable option** with clear labeling and manual overrides.

#### Design Tradeoffs: Live Rate vs. Historical Rate
- **Live / Current Rate (consistent snapshot):**
  - *Best for:* Comparing relative order value in today's money and keeping a uniform rate across the whole list.
  - *Downside:* Does not reflect what was actually paid historically.
- **Historical Order-Date Rate (accounting accuracy):**
  - *Best for:* Accurate bookkeeping, spending totals, and tracking real cost at the time of purchase.
  - *Downside:* Two identical-priced items bought on different dates show different converted totals, which can look inconsistent without a visible rate/source label.
- **Manual Override (source of truth):**
  - *Best for:* Recording exact bank/card/payment-processor charges (including FX spreads and fees).
  - *Behavior:* Always takes precedence over both live and historical auto-converted values for that specific order.

#### Proposed Implementation
1. **Toggleable Conversion Mode (Settings / Toolbar):**
   - Add a switch or segmented toggle: `Live Rate` vs. `Historical Rate (by order date)`.
   - Default to `Live Rate` until historical lookup is enabled, so existing behavior stays predictable.
2. **Per-Order Data Model:**
   - Preserve the original extracted source price and currency (never overwrite it).
   - Store optional `manualPrice` (and currency / implied rate) when overridden by the user.
   - Store resolved `historicalRate`, `historicalRateDate`, and `rateSource` (`live` | `historical` | `manual`) metadata.
3. **Historical FX Lookup & Caching:**
   - Query a historical FX API using the order's placed/paid date (`YYYY-MM-DD`) — e.g., Frankfurter (free, no key; verify target currency coverage) or a broader provider if needed.
   - Cache fetched `(date, from, to) -> rate` entries in local extension storage so each date is fetched once and remains available offline.
   - Handle weekends/holidays/missing dates by falling back to the nearest prior business day and noting the effective date.
   - Add the chosen API host to extension manifest permissions.
4. **UI Transparency & Controls:**
   - Display a compact indicator/badge (following `AGENTS.md` sizing guidelines) showing whether a price is `Live`, `Historical`, or `Manual`.
   - Show the rate and date used on hover/tooltip or inside the order detail row so per-order discrepancies are immediately understandable.
   - Provide an inline manual price input with a quick reset/revert action back to the auto-converted value.
5. **Totals, Summaries & CSV Export:**
   - Compute totals using the active mode (with manual overrides always winning).
   - Export separate columns in CSV where helpful: original price, converted price, conversion rate used, and rate source (`live` / `historical` / `manual`).
   - Persist all manual overrides and cached historical rates across reloads and subsequent page re-extractions.


### Verify Secondary SKU Variation Group Edge Cases (DOM Fallback)
- **Status:** To Verify
- **Context:** `extractGoodsFromSkuDom()` in [content-script.js](../public/content-script.js) currently selects the **first option** of any non-primary variation group (e.g., `Fragrance Type`) so the displayed price resolves to a single number before looping through the primary group (e.g., `Weight`).
- **Edge cases to verify:**
  - First option in the secondary group is sold out / disabled / unavailable.
  - Price actually varies by the secondary group (e.g., scented vs. unscented, flavor, or bundle tier), not just by weight/size.
  - More than 2 variation groups (e.g., `Color` × `Size` × `Pack`).
  - Auto-opening the SKU variation drawer when `rawData` is `null` and the drawer isn't open yet.


### Update "Include additional data" Toggle Copy
- **Status:** To Do
- **Context:** The tooltip/description text `"Opens each product page sequentially to fetch brand & full services (slower)."` is now outdated since the enrichment pass also auto-opens the SKU drawer and walks variation combinations to fetch individual SKU prices when `window.rawData` is `null`.
- **Action:** Update the UI copy to reflect that it fetches brand, services, and individual SKU variations/prices (and note that it's slower).


### Table Pagination (Price Comparison)
- **Status:** To Do
- Add pagination using Untitled UI's vanilla pagination component instead of rendering all rows at once.


### Table Column Resize UX (All Tables)
- **Status:** To Do
- Double-click a column divider to reset width to `defaultWidth` (or auto-fit content), backed by controlled column width state in React Aria.
- Extend the **Columns** menu **Reset default** action to reset both column visibility and widths.
- Persist custom column widths per table in `localStorage` / extension storage across reloads.
