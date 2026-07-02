## Plan: Verify Shopify → Lovable redirects

1. Execute `node scripts/audit-shopify-redirects.mjs` in the sandbox (headless Chromium; ~2–3 min for 21 URLs).
2. Parse the ✅/❌ output:
   - **Redirects section** — every mapped path should land on `poisedgentlemen.com` at the expected route.
   - **Info section** — `/collections/poised-young-gentlemen` and `/collections/bundles-subscribe-save` must stay on Shopify; product/cart/checkout are informational.
3. For each ❌, report:
   - the Shopify path,
   - the actual final URL the browser landed on,
   - the expected Lovable route,
   - the likely cause (missing entry in the Liquid map, wrong target, or Liquid snippet not yet pasted into the live theme).
4. Summarize:
   - Pass/fail counts.
   - Whether the full Liquid snippet from the previous turn appears to be live on `poised-growth-hub-rfqhl.myshopify.com` (inferred from whether unmapped paths hit the catch-all vs. render raw Shopify).
   - Concrete next action per failure (add mapping, fix target, or paste snippet into theme).

No code changes in this step — this is verification only. Any mapping fixes surfaced by the audit would be a follow-up plan.
