# Installing & Updating the PDD Orders Firefox Add-on

This guide covers how to build, install, use, and update the **PDD Orders & Parcel Tracker** Firefox extension from this repository.

---

## 1. Build the Extension

From the project root (`g:\Projects\pdd-extension`):

```powershell
npm install
npm run typecheck
npm run build
```

This outputs the ready-to-load Firefox extension into `dist/`:
- `dist/manifest.json`
- `dist/sidebar.html`
- `dist/dashboard.html`
- `dist/background.js`
- `dist/content-script.js`
- `dist/icons/` & `dist/assets/`

---

## 2. Install in Firefox (Temporary Add-on)

1. Open Firefox and navigate to:
   ```text
   about:debugging#/runtime/this-firefox
   ```
2. Click **Load Temporary Add-on...**.
3. Browse to `g:\Projects\pdd-extension\dist\manifest.json` and select it.
4. The **PDD Orders** sidebar opens automatically (you can also toggle it anytime with `Ctrl+B`).

---

## 3. Using the Add-on

1. **Open the Sidebar:** Press `Ctrl+B` (or **View → Sidebar → PDD Orders**).
2. **Extract Live Orders:**
   - Navigate to `https://mobile.yangkeduo.com/orders.html` in the active Firefox tab.
   - Click **Extract Page** in the sidebar (enable **Auto-scroll** to scroll down before reading `window.rawData`).
   - Visiting a Pinduoduo order or tracking details page also passively syncs orders and tracking `traces` into `browser.storage.local`.
3. **Open the Full Dashboard:** Click the **PDD** toolbar icon or click **Full View** in the sidebar header to open `dashboard.html` in a tab.
4. **Clear Saved Data:** In the Dashboard header, click **Clear Saved** to reset stored orders back to the built-in sample data.

---

## 4. Updating the Add-on After Code Changes

Whenever you edit source files in `src/` or `public/`:

1. Rebuild `dist/`:
   ```powershell
   npm run typecheck; if ($LASTEXITCODE -eq 0) { npm run build }
   ```
2. Go to `about:debugging#/runtime/this-firefox`.
3. Find **PDD Orders & Parcel Tracker** and click **Reload**.
4. **Refresh open tabs:**
   - Reload any open `mobile.yangkeduo.com` / `pinduoduo.com` tabs so Firefox injects the updated `content-script.js`.
   - Refresh `dashboard.html` if you already had it open.

> **Note:** Your saved orders in `browser.storage.local` are preserved across reloads as long as `browser_specific_settings.gecko.id` (`pdd-orders@local.dev`) in `public/manifest.json` stays unchanged.

---

## 5. Permanent Installation (Persisting Across Firefox Restarts)

Standard Firefox releases unload temporary add-ons when the browser closes. To keep the add-on installed permanently:

- **Option A — Self-distributed signed `.xpi` (works on standard Firefox):**
  1. Package `dist/` into a `.zip` or use Mozilla's `web-ext` CLI (`npx web-ext build --source-dir dist`).
  2. Submit it as an **Unlisted** add-on on Mozilla Add-ons (`addons.mozilla.org`) to receive a signed `.xpi`, then drag-and-drop the `.xpi` into Firefox.
- **Option B — Unsigned `.xpi` (Firefox Developer Edition / Nightly only):**
  1. Open `about:config` and set `xpinstall.signatures.required` to `false`.
  2. Zip the contents of `dist/` (so `manifest.json` is at the zip root), rename the file from `.zip` to `.xpi`, and drag it into Firefox (or install via `about:addons` → gear icon → **Install Add-on From File...**).

---

## 6. Troubleshooting

| Symptom | Fix |
| --- | --- |
| *"Reload the PDD tab and try again."* | Refresh the `mobile.yangkeduo.com` tab so the content script attaches, then click **Extract Page** again. |
| *"Open mobile.yangkeduo.com/orders.html to extract."* | Make sure the active Firefox tab is on `mobile.yangkeduo.com` or `pinduoduo.com` before clicking **Extract Page**. |
| *"No PDD rawData found on this page."* | Navigate to your orders list (`orders.html`) or an order tracking page (`track_order`) where Pinduoduo embeds `window.rawData`. |
| Changes not showing after editing code | Confirm `npm run build` completed without errors, then click **Reload** in `about:debugging`. |
