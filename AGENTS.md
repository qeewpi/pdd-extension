# AGENTS.md — PDD Firefox Extension Project Guidelines

## 1. Design System (Single Source of Truth)
- **Always follow [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)** for all UI, Untitled UI component usage, spacing, sizing, typography, semantic color tokens (Light/Dark `.dark-mode`), empty states, sidebar patterns, and HTML preview / approval rules.
- Do not duplicate or override UI principles here — update `docs/DESIGN_SYSTEM.md` whenever a new UI standard or correction is learned.

## 2. Preview & Approval Rule
- **Always use a 1:1 HTML preview** (with Light/Dark mode toggle and full surrounding context — never ASCII/text mockups) for UI previews, and **always ask before applying changes** to `src/`, `public/`, or running a production build. See Section 5 of [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md#5-critical-learnings--ui-conventions).
- **Keep the active HTML preview in sync:** Whenever the user requests a UI tweak or refinement during review, update the HTML preview first so they can visually inspect the updated result before reviewing code changes.

## 3. Verification & Extension Build
- After **any** approved code, UI, token, or extension change (`src/`, `public/`, `vite.config.ts`, or HTML entrypoints), always run `npm run typecheck` and `npm run build` to verify zero TypeScript/CSS errors and keep `dist/` up to date for loading/reloading in Firefox.

## 4. Packaging & Publishing (`.xpi`)
- **Output location:** Package built files from `dist/` into `release/pdd-extension-<version>.xpi` (with `manifest.json` at the zip root).
- **Do NOT use PowerShell `Compress-Archive`:** It writes Windows backslashes (`\`) into zip entry paths (e.g., `icons\icon-48.svg`), which breaks asset and icon loading in Firefox/Zen.
- **Required command (PowerShell with forward-slash zip entries):**
  ```powershell
  npm run typecheck; if ($LASTEXITCODE -eq 0) { npm run build }
  Add-Type -AssemblyName System.IO.Compression
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $version = (Get-Content .\public\manifest.json | ConvertFrom-Json).version
  $src = (Resolve-Path .\dist).Path
  New-Item -ItemType Directory -Force -Path .\release | Out-Null
  $out = (Join-Path (Resolve-Path .\release).Path "pdd-extension-$version.xpi")
  Remove-Item $out -ErrorAction SilentlyContinue
  $fs = [System.IO.File]::Open($out, [System.IO.FileMode]::Create)
  $zip = New-Object System.IO.Compression.ZipArchive($fs, [System.IO.Compression.ZipArchiveMode]::Create)
  Get-ChildItem -Path $src -Recurse -File | ForEach-Object {
      $rel = $_.FullName.Substring($src.Length + 1).Replace('\', '/')
      $entry = $zip.CreateEntry($rel, [System.IO.Compression.CompressionLevel]::Optimal)
      $in = $_.OpenRead(); $o = $entry.Open(); $in.CopyTo($o); $o.Dispose(); $in.Dispose()
  }
  $zip.Dispose(); $fs.Dispose()
  ```
- **Installing / Publishing:**
  - *Local Zen Browser (unsigned):* Set `xpinstall.signatures.required` to `false` in `about:config`, then install via `about:addons` → gear icon → **Install Add-on From File...**.
  - *Signed unlisted (AMO):* Rename the `.xpi` to `.zip`, upload to Mozilla Add-ons Developer Hub as **On your own**, and install the returned signed `.xpi`. Bump `version` in `public/manifest.json` (and `package.json`) for each new release.
