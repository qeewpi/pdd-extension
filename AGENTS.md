# AGENTS.md — PDD Firefox Extension Project Guidelines

## 1. Design System (Single Source of Truth)
- **Deterministic pipeline owns mechanics; [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) owns UX & taste:** Rely on `npm run check` for tokens, scale, symmetry, and a11y; follow `docs/DESIGN_SYSTEM.md` for UX patterns, terminology, empty states, and preview/approval rules.
- **Self-Improving Deterministic Pipeline (Specific + Generalized):** Whenever the user points out a UI issue, visual/symmetry mistake, or design convention to remember, **proactively offer to encode it into the deterministic pipeline** — specific enough to prevent that exact correction from recurring, **and generalized to the underlying design principle** so it protects all future components/features (not just the one component being edited, e.g., spacing/proximity hierarchy across any list or drawer rather than only tracking line items):
  - **Layer 1 ESLint (`eslint-rules/ui-harmony.mjs`)** for static code, token, prop, and a11y rules.
  - **Layer 2 Playwright (`scripts/check-ui-harmony.mjs`)** for rendered geometry, clipping, symmetry, alignment, and contrast checks.
  - **`docs/DESIGN_SYSTEM.md` & `.agents/skills/ui-audit/SKILL.md`** for subjective taste, copy, and UX conventions. Do not duplicate UI principles in `AGENTS.md`.

## 2. Preview & Approval Rule
- **Always use a 1:1 HTML preview** (with Light/Dark mode toggle and full surrounding context — never ASCII/text mockups) for UI previews, and **always ask before applying changes** to `src/`, `public/`, or running a production build. See Section 2 of [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md#2-ux--product-conventions).
- **Keep the active HTML preview in sync:** Whenever the user requests a UI tweak or refinement during review, update the HTML preview first so they can visually inspect the updated result before reviewing code changes.

## 3. Verification, "Pipeline" & Extension Build
- **Terminology — "pipeline":** Whenever the user says **"pipeline"**, they mean the full deterministic CI/CD verification suite (`npm run check`, comprising Layer 1 ESLint `npm run lint`, `npm run typecheck`, `npm run build`, and Layer 2 Playwright + `axe-core` `npm run check:ui`).
- After **any** approved code, UI, token, or extension change (`src/`, `public/`, `vite.config.ts`, or HTML entrypoints), run `npm run check` (which runs `npm run lint`, `npm run typecheck`, `npm run build`, and `npm run check:ui`) to deterministically verify UI/UX harmony, accessibility, zero TypeScript/CSS errors, and keep `dist/` up to date for loading/reloading in Firefox.
  - **Layer 1 (`npm run lint`):** ESLint static UI/UX harmony rules (`eslint-rules/ui-harmony.mjs`), `react-hooks`, and `jsx-a11y`.
  - **Layer 2 (`npm run check:ui`):** Playwright + `axe-core` rendered symmetry, alignment, overflow, hit-target, and Light/Dark WCAG AA contrast checks (`scripts/check-ui-harmony.mjs`).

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
- **Automated GitHub Releases (do NOT commit `.xpi` files):** `dist/`, `release/`, and `*.xpi` stay gitignored. To publish a new release, bump `version` in `public/manifest.json` (and `package.json`), commit & push to `main`, then push a matching `v*` tag (e.g., `git tag v1.0.5; git push origin v1.0.5`). `.github/workflows/release.yml` verifies tag/manifest parity, runs `npm run check`, zips `dist/` with forward-slash entries, and attaches `pdd-extension-<version>.xpi` to a GitHub Release.
- **Installing / Publishing:**
  - *Local Zen Browser (unsigned):* Set `xpinstall.signatures.required` to `false` in `about:config`, then install via `about:addons` → gear icon → **Install Add-on From File...**.
  - *Signed unlisted (AMO):* Rename the `.xpi` to `.zip`, upload to Mozilla Add-ons Developer Hub as **On your own**, and install the returned signed `.xpi`. Bump `version` in `public/manifest.json` (and `package.json`) for each new release.
