## The actual problem (not what I've been chasing)

Product links in the code are correct. `shopifyUrl("/products/<handle>", ...)` returns:

```
https://poised-growth-hub-rfqhl.myshopify.com/products/<handle>?utm_...
```

That URL is fine. What's breaking it is **outside our code**, in Shopify's domain settings:

```text
User clicks product link
      ▼
poised-growth-hub-rfqhl.myshopify.com/products/<handle>
      │  ← Shopify Admin → Domains has "myshopify → poisedgentlemen.com"
      │    forwarding turned ON, path preserved
      ▼
poisedgentlemen.com/products/<handle>
      │  ← src/lib/redirects.ts PREFIX_REDIRECTS: "/products/" → "/shop/"
      ▼
poisedgentlemen.com/shop/     ← user never sees the Shopify product page
```

Every product link — Young-G cards, Essence cards, RelatedProducts, ScentQuiz — hits this same trap. That's why "the links aren't opening on the Shopify side." Shopify's own forwarding is yanking them back to Lovable, and our redirect map then sends them to /shop/.

**This cannot be fixed purely in code.** Whatever we do in the app, the myshopify forward runs before our code ever loads. There are exactly three real options.

## Option 1 — Turn off the myshopify → primary domain forward (recommended)

In Shopify Admin → Settings → Domains → `poised-growth-hub-rfqhl.myshopify.com` → **disable "Redirect all traffic to this domain"** (or set primary domain but uncheck the redirect).

Then in our code:

1. **`src/lib/redirects.ts`** — remove the `"/products/"` entry from `PREFIX_REDIRECTS`. Product URLs will no longer arrive on poisedgentlemen.com, so the redirect isn't needed. Keep `/collections/*` and `/pages/*` prefixes (those are legacy SEO paths and shouldn't render on Shopify).
2. **No component changes needed.** Every existing `shopifyUrl("/products/...")` call now works: it opens the native Shopify product page and stays there.
3. Re-run `scripts/audit-shopify-redirects.mjs` — the `/products/<handle>` INFO row should now land on the myshopify product page (currently it 302s away).

Trade-off: the myshopify subdomain becomes user-visible on product pages. That's the whole point — the user explicitly wants product links on Shopify.

**This requires the store owner to flip one setting in Shopify Admin. I can't do it from here.**

## Option 2 — Route product clicks straight into a Storefront-API checkout

Instead of linking to product pages at all, "Buy" buttons call `createCart({ lines: [{ merchandiseId: variantId, quantity: 1 }] })` via the Storefront API and `window.open(cart.checkoutUrl, "_blank")`. That URL lives on `shop.app` / `checkouts.shopify.com`, which is NOT affected by the domain forward.

Files touched:
- `src/lib/shopify.ts` — add `createCart` helper if not already present.
- `src/pages/Shop.tsx`, `src/pages/Essence.tsx`, `src/components/RelatedProducts.tsx`, `src/components/ScentQuiz.tsx` — replace `<a href={shopifyUrl(...)}>` with an onClick that mints the cart, tracks the GA4 event, then opens checkout.

Trade-off: users skip the product detail page entirely (no gallery, no description, no variant picker). Only appropriate for single-variant SKUs. And it changes purchase UX — worth confirming before I do it.

## Option 3 — Dedicated unproxied subdomain for the storefront

Add e.g. `shop.poisedgentlemen.com` in Shopify Admin, DO NOT set it to redirect, and change `SHOPIFY_BASE` in `src/lib/shopifyLinks.ts` to `https://shop.poisedgentlemen.com`. Product links then open on a same-brand subdomain and never touch either the myshopify forward or our /products/ prefix redirect.

Trade-off: DNS/domain setup in Shopify Admin (still not something I can do from here), but the resulting UX is the cleanest.

## Which do you want?

- **Option 1** if you're okay with product pages showing `poised-growth-hub-rfqhl.myshopify.com` in the address bar (you flip one Shopify setting; I remove the `/products/` prefix redirect).
- **Option 2** if you want everything to stay under poisedgentlemen.com and are okay with "Buy" going straight to checkout (I do all the code; no Shopify Admin change needed).
- **Option 3** if you want a clean `shop.poisedgentlemen.com` (you add the subdomain in Shopify + DNS; I swap one constant).

Tell me the option, and for Options 1 or 3 confirm when the Shopify Admin change is done so I can push code + re-run the audit.
