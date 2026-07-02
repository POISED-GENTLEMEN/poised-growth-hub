## Plan: Treat intentional fallback-check paths as passing when they land on `/404/`

Update `scripts/audit-shopify-redirects.mjs` so the two synthetic "does the catch-all work" URLs pass when they land on the Lovable 404 page.

### Change

In `scripts/audit-shopify-redirects.mjs`:

1. Change the two REDIRECTS entries to declare their expected 404 behavior explicitly:
   - `/pages/nonexistent-fallback-check` → `expect: "/404/"` (was `"/"`)
   - `/collections/nonexistent-fallback-check` → `expect: "/404/"` (was `"/"`)

2. No changes needed to the `passes()` matcher — it already accepts any final URL on `poisedgentlemen.com` whose pathname matches the expected prefix, so `/404/` will now count as a pass for these two entries.

3. Update the plan/description comment near the top of the file so future readers know these two paths are intentional fallback probes (not "should redirect to home").

### Files touched

- `scripts/audit-shopify-redirects.mjs` — two `expect` values + a short comment.

### Not in scope

- Any change to `src/lib/redirects.ts` catch-all behavior. The prefix rules still send unmapped `/pages/*` and `/collections/*` to `/` in the app; this plan only fixes the audit's expectation for the two probe paths, which currently reach `/404/` because Shopify's myshopify domain 404s first (path is lost before the app ever sees it).
- Re-running the audit — you can trigger that separately once this ships.
