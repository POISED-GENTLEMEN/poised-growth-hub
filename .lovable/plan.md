## Plan: Add Shopify-legacy path rewrites to `RedirectGate`

Extend `src/lib/redirects.ts` and `src/components/RedirectGate.tsx` so that when a visitor lands on `poisedgentlemen.com` with a legacy Shopify path (because the myshopify domain forwards preserving the path), the app rewrites in-place to the correct Lovable route — and for the two native Shopify collections, bounces the browser back to `myshopify.com`.

### 1. `src/lib/redirects.ts`

**a. Add explicit entries to `REDIRECT_MAP`** (all missing group A/B mappings from the audit):
- `/pages/codex` → `/codex/`
- `/pages/about` → `/about/`
- `/pages/contact` → `/contact/`
- `/pages/programs` → `/programs/`
- `/pages/moms-mentors` → `/for-moms-mentors/`
- `/pages/data-sharing-opt-out` → `/legal/`
- `/pages/essence` → `/essence/`
- `/pages/schools` → `/schools/`
- `/collections/all` → `/shop/`
- `/collections/frontpage` → `/shop/`
- `/collections/essence` → `/essence/`
- `/collections/essence-collection` → `/essence/`
- `/collections/essence-collection-mens-cologne-balms` → `/essence/`
- `/collections/young-g` → `/shop/`

**b. Add prefix rules to `PREFIX_REDIRECTS`** (catch-all so unmapped legacy paths land somewhere sane instead of 404):
- `/blogs/` → `/codex/`
- `/pages/` → `/` (catch-all after explicit entries)
- `/collections/` → `/shop/` (catch-all after explicit entries and after the bounce-back check)

Prefix matching already runs after the explicit map, so specific mappings still win.

**c. New export `SHOPIFY_BOUNCE_BACK`** — set of paths that must be served by Shopify, not Lovable:
```ts
export const SHOPIFY_BOUNCE_BACK = new Set([
  "/collections/poised-young-gentlemen",
  "/collections/bundles-subscribe-save",
]);
export const SHOPIFY_DOMAIN = "https://poised-growth-hub-rfqhl.myshopify.com";
```

`normalizePath` stays purely internal-path-only; the bounce-back is handled in `RedirectGate` because it needs `window.location.replace`.

### 2. `src/components/RedirectGate.tsx`

Before the `normalizePath` call, check:
```ts
const noTrail = location.pathname.toLowerCase().replace(/\/+$/, "") || "/";
if (SHOPIFY_BOUNCE_BACK.has(noTrail)) {
  window.location.replace(`${SHOPIFY_DOMAIN}${location.pathname}${location.search}${location.hash}`);
  return;
}
```
This runs client-side on hydration — the user sees a brief flash of Lovable before the bounce, but the collection ultimately renders from Shopify as required.

### 3. Verify

Run `node scripts/audit-shopify-redirects.mjs` against the **published** site after deploy. Expected results:
- All 14 Group A/B rewrites → ✅ (land on the mapped Lovable route)
- 2 catch-all fallbacks (`/pages/nonexistent-fallback-check`, `/collections/nonexistent-fallback-check`) → ✅ (land on `/` or `/shop/`)
- 2 Group C (`poised-young-gentlemen`, `bundles-subscribe-save`) → ✅ (final URL back on `poised-growth-hub-rfqhl.myshopify.com`)

Note: audit hits the myshopify domain; results depend on that domain forwarding to poisedgentlemen.com preserving path (already confirmed in the last run). No Shopify theme edits needed.

### Out of scope
- No changes to Shopify Liquid theme.
- No changes to product/cart/checkout flow (already correct via Storefront API).
- No SEO/canonical changes — `<RedirectGate>` already uses `replace: true`.
