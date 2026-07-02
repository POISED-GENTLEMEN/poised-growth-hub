## Why `/pages/moms-mentors` doesn't redirect

The redirect isn't automatic. The "Lovable Redirect" theme on `poised-growth-hub-rfqhl.myshopify.com` uses a Liquid snippet with an **explicit path→path map**. Anything not in the map falls through and renders the raw Shopify theme (which is what you're seeing on `/pages/moms-mentors`, and would happen on any other page that isn't listed).

`moms-mentors` was simply never added to the map.

## Fix: complete audit + full redirect map

I pulled the live Shopify sitemap. Below is every non-transactional URL on the store and where it should go on `poisedgentlemen.com`. This becomes the single source of truth for the Liquid snippet.

### Pages
| Shopify path | Redirects to |
|---|---|
| `/pages/moms-mentors` | `/for-moms-mentors/` |
| `/pages/about` | `/about/` |
| `/pages/contact` | `/contact/` |
| `/pages/programs` | `/programs/` |
| `/pages/codex` | `/codex/` |
| `/pages/data-sharing-opt-out` | `/legal/` |

### Collections
| Shopify path | Redirects to |
|---|---|
| `/collections/frontpage` | `/shop/` |
| `/collections/all` | `/shop/` |
| `/collections/essence-collection` | `/essence/` |
| `/collections/essence-collection-mens-cologne-balms` | `/essence/` |
| `/collections/poised-young-gentlemen` | **stay on Shopify** — no Lovable equivalent; this is the actual Young-G product grid the Shop page links to |
| `/collections/bundles-subscribe-save` | **stay on Shopify** — no Lovable equivalent; linked from Shop as the Bundles landing |

### Blogs
All 25+ articles under `/blogs/*` → `/codex/` (catch-all prefix rule).

### Stay on Shopify (transactional / no Lovable equivalent)
- `/products/*` — product detail pages
- `/cart`, `/checkout`, `/checkouts/*` — checkout flow
- The two `poised-young-gentlemen` and `bundles-subscribe-save` collections above

### Catch-all fallback
Any Shopify URL not matched above → redirect to `https://poisedgentlemen.com/`. This makes the site future-proof: if a new `/pages/whatever` gets created in Shopify, it will bounce to Lovable instead of exposing the raw theme.

## What I'll change

### 1. New Liquid snippet (delivered as text for you to paste in Shopify admin)
File: `layout/theme.liquid` in the active Shopify theme.

- Replace the current inline redirect map with the full table above.
- Add a `/blogs/` prefix match → `/codex/`.
- Add the transactional allowlist (`/products/`, `/cart`, `/checkout`, `/checkouts/`, and the two landing collections).
- Add the catch-all `else` → `https://poisedgentlemen.com/`.

Delivered in chat as a copy-pasteable Liquid block with clear comments — no Shopify admin API changes.

### 2. `scripts/audit-shopify-redirects.mjs` (Lovable repo)
- Extend the `REDIRECTS` array to cover every mapping in the table above, including a representative `/blogs/<slug>` and the new `/pages/*` entries.
- Extend the `INFO` array with `/collections/poised-young-gentlemen` and `/collections/bundles-subscribe-save` as **mustStayOnShopify** cases so the audit fails loudly if someone accidentally redirects them later.
- Add an assertion that any *unmapped* `/pages/foo` and `/collections/foo` fall through to `poisedgentlemen.com` (via the catch-all).

### 3. No changes to Lovable app code
No React, no route, no `src/lib/redirects.ts` edits. The Lovable-side legacy map already handles inbound traffic correctly; this fix is entirely on the Shopify side + the audit script that verifies it.

## Verification

After you paste the Liquid snippet into Shopify:
1. Run `node scripts/audit-shopify-redirects.mjs` — must be all green.
2. Manually confirm `/pages/moms-mentors`, `/pages/about`, `/pages/contact`, `/blogs/the-journey-to-poise`, and one random unmapped URL like `/pages/nonexistent` all land on the correct Lovable page.
3. Confirm `/collections/poised-young-gentlemen` and `/products/<any>` still render on Shopify (not redirected).

## Technical notes

The Liquid snippet runs at page render time in Shopify's Liquid engine, uses `{% case request.path %}` + `{% assign %}` for exact matches and `contains` for the `/blogs/` prefix, and emits a `<meta http-equiv="refresh">` + `<script>window.location.replace()</script>` in `<head>` for near-instant client redirect. This is why the map must be exhaustive — anything not matched renders the theme normally.
