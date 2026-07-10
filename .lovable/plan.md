# One-Click Integration Log Export

Add a lightweight diagnostics page that collects Shopify integration activity and runtime errors in the browser, then exports everything as a single file the user can attach to a refund request.

## What gets captured

1. **Runtime errors** — global `window.onerror` and `unhandledrejection` listeners installed early in `main.tsx`, buffered in memory (last 200 entries) with timestamp, message, stack, and source URL.
2. **Console errors/warnings** — monkey-patched `console.error` / `console.warn` that tees output into the same buffer (last 200 entries) while preserving normal console behavior.
3. **Shopify integration traces** — instrument the existing helpers in `src/lib/shopifyLinks.ts` (`openShopifyBuyByHandle` and the Storefront API fetch) plus `BuyProductButton` to push structured events (handle, variantId resolution, checkout URL, HTTP status, error) into the buffer.
4. **Environment snapshot** — user agent, current URL, viewport, timestamp, build/commit hash if available via `import.meta.env`, and the list of Shopify product handles rendered on the current session.
5. **Redirect history** — capture entries already produced by `RedirectGate` / `NotFound` fallback logic (add a small `logRedirect()` helper wired into those components).

Buffer lives in a single module (`src/lib/diagnostics.ts`) and persists to `sessionStorage` so a hard navigation to Shopify and back doesn't wipe it.

## Export UI

New route `/debug/export` (not linked from the main nav; shareable URL) with:
- Summary counts (errors, warnings, shopify events).
- Scrollable preview of the most recent 50 entries.
- **"Download logs" button** → produces `poised-diagnostics-<ISO timestamp>.json` via a Blob download. JSON contains all buffered sections plus the environment snapshot.
- **"Copy to clipboard"** secondary button for pasting into a support ticket.
- **"Clear"** button to reset the buffer.

Also add a small footer link "Export diagnostics" on the existing `/shop` page so the user can reach it after reproducing an issue.

## Files touched

- `src/lib/diagnostics.ts` (new) — buffer, listeners, `logEvent`, `getSnapshot`, `downloadSnapshot`.
- `src/main.tsx` — initialize diagnostics before React mounts.
- `src/lib/shopifyLinks.ts` — call `logEvent` at each step (resolve handle, fetch variant, redirect).
- `src/components/BuyProductButton.tsx` — log click + outcome.
- `src/components/RedirectGate.tsx`, `src/pages/NotFound.tsx` — log redirect decisions.
- `src/pages/DebugExport.tsx` (new) — the export UI.
- `src/App.tsx` — register `/debug/export` route.
- `src/pages/Shop.tsx` — subtle footer link to the export page.

## Out of scope

- No server-side collection; everything is client-only (no backend changes, no new tables).
- No PII scrubbing beyond not capturing form input values.
- No auto-upload to Lovable support; the user attaches the downloaded file themselves.
