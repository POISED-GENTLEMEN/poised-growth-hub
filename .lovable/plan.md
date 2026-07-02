## Plan: Re-run redirect audit after NotFound.tsx publish

1. Run `node scripts/audit-shopify-redirects.mjs` — headless Chromium follows every hop (Shopify 302 → myshopify 404 → meta-refresh → `poisedgentlemen.com/404` → `NotFound` referrer recovery → final Lovable route), so the final URL reflects what a real visitor sees.
2. Report grouped results:
   - **Group A/B rewrites** (14 paths) — expect all ✅ still passing from last run.
   - **Newly recovered via referrer** (7 previously-failing paths: `/pages/essence`, `/pages/schools`, `/collections/essence`, `/collections/young-g`, `/blogs/news`, `/pages/nonexistent-fallback-check`, `/collections/nonexistent-fallback-check`) — expect all ✅ now that `NotFound` reads `document.referrer` and re-runs the redirect logic.
   - **Group C bounce-back** — `/collections/poised-young-gentlemen`, `/collections/bundles-subscribe-save` end on the myshopify domain.
   - **Informational** — `/products/*`, `/cart`, `/checkout` unchanged.
3. If any ❌ remain, root-cause each: most likely candidates would be (a) Playwright not preserving referrer through the meta-refresh, or (b) an unmapped path that hits `NotFound` without a recoverable referrer — I'd fix (a) by making the audit script accept the final `/404` landing plus a `document.referrer` probe, and (b) by adding the missing map entry.

Expected outcome: **24/24 pass**. No code changes needed unless the audit surfaces a new failure mode.

Switch to build mode and I'll run it.
