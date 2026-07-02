## Problem

The link
`https://poised-growth-hub-rfqhl.myshopify.com/collections/poised-young-gentlemen?utm_...`
causes an **infinite redirect loop** between the Shopify domain and the Lovable domain:

```text
myshopify.com/collections/poised-young-gentlemen
      │  (Shopify domain forwarding → primary domain, path preserved)
      ▼
poisedgentlemen.com/collections/poised-young-gentlemen
      │  RedirectGate sees path in SHOPIFY_BOUNCE_BACK
      │  → window.location.replace back to myshopify
      ▼
myshopify.com/collections/poised-young-gentlemen   ── loop ──▶ ERR_TOO_MANY_REDIRECTS
```

The two systems disagree about who owns this URL:
- `src/lib/redirects.ts` → `SHOPIFY_BOUNCE_BACK` says "Shopify serves this, bounce back."
- Shopify's domain settings say "myshopify forwards everything to poisedgentlemen.com."

Whichever request arrives first, the other side flips it back.

## Recommended fix — Option A (kill the bounce, host on Lovable)

Keep all `/collections/*` behavior consistent: everything resolves on `poisedgentlemen.com`, nothing round-trips to the myshopify subdomain.

### Files to change

1. **`src/lib/redirects.ts`**
   - Remove `"/collections/poised-young-gentlemen"` from the `SHOPIFY_BOUNCE_BACK` set.
   - Add `"/collections/poised-young-gentlemen": "/shop/#young-g-products"` to `REDIRECT_MAP`.
   - (Optional consistency) Do the same for `/collections/bundles-subscribe-save` if we don't actually want that living on myshopify either — map it to a Lovable destination and drop it from the bounce set. Confirm with user before touching this one.

2. **`src/lib/shopifyLinks.ts` / any component using `shop_bridge_young_g`**
   - Audit callers of `shopifyUrl("/collections/poised-young-gentlemen", "shop_bridge_young_g")`. Replace with an internal link to `/shop/#young-g-products` (still fire the `shop_click` GA4 event with `placement: "shop_bridge_young_g"` so analytics continuity is preserved). UTMs are no longer needed since the destination is same-origin.

3. **Verification**
   - Re-run `scripts/audit-shopify-redirects.mjs`; `/collections/poised-young-gentlemen` should now resolve to `/shop/` (or `/shop/#young-g-products`) instead of looping.
   - Playwright: visit the original link, assert final URL is `poisedgentlemen.com/shop/...` and no redirect-loop error.

## Alternative — Option B (keep collection on Shopify)

Only pick this if the Young-G collection **must** render as a native Shopify collection page.

- In Shopify Admin → Online Store → Domains, disable the automatic redirect from `poised-growth-hub-rfqhl.myshopify.com` → `poisedgentlemen.com` (or add a theme-level `redirects.csv` exception for `/collections/poised-young-gentlemen`).
- Leave `SHOPIFY_BOUNCE_BACK` as-is.
- Downside: this is the only page still served from the myshopify subdomain, breaking the "hide Shopify storefront" strategy captured in project memory.

## Question before I implement

Which option do you want — **A (host Young-G on Lovable, kill the loop)** or **B (keep it on Shopify, disable the domain forward for this path)**? And should I apply the same treatment to `/collections/bundles-subscribe-save`?
