## Situation

You checked Shopify admin → Online Store → Navigation → URL Redirects and none of the 7 entries (`/pages/essence`, `/pages/schools`, `/collections/essence`, `/collections/young-g`, `/blogs/news`, `/pages/nonexistent-fallback-check`, `/collections/nonexistent-fallback-check`) exist there.

That means the `/404/` landing is **not** coming from a manual URL redirect. It's coming from somewhere else. Three real candidates:

1. **Shopify's built-in "not found" behavior on the primary domain.** When the myshopify domain forwards to `poisedgentlemen.com` and the resulting path doesn't match a Shopify resource (page/collection/blog handle) **and** doesn't match a Lovable route on the primary-domain host, the primary domain's server serves its own 404 at `/404/` before `index.html` gets a chance. This is the most likely cause since `poisedgentlemen.com` is served by Lovable, and Lovable's static host may be rewriting unknown `/pages/*`, `/collections/*`, `/blogs/*` to `/404/` instead of falling through to `index.html`.
2. **A theme-level or checkout-level redirect** inside the Shopify theme's `redirects.json` / `theme.liquid` (not visible in the admin URL Redirects UI).
3. **A stale CDN/edge cache** still serving an old `/404/` response for those paths.

## Plan

### Step 1 — Confirm which layer is emitting `/404/`
Run a small diagnostic script (headless curl, no browser) that requests each failing path directly against **both** hosts and prints the raw HTTP status + `Location` header chain:

- `https://poised-growth-hub-rfqhl.myshopify.com/pages/essence`
- `https://poisedgentlemen.com/pages/essence`
- (…and the other 6)

Expected patterns:
- If myshopify returns `302 → poisedgentlemen.com/pages/essence` and poisedgentlemen returns `302 → /404/`: **Lovable/primary-domain host is the culprit** → Step 2a.
- If myshopify returns `302 → poisedgentlemen.com/404/` directly: **Shopify domain-forward rule** is rewriting → Step 2b.
- If poisedgentlemen returns `200` with `index.html` but browser still shows `/404/`: it's a client-side navigation issue → Step 2c.

### Step 2 — Fix based on diagnosis

**2a. Lovable static host isn't falling back to `index.html` for `/pages/*`, `/collections/*`, `/blogs/*`.**
Fix: add SPA fallback config. In Lovable this is done via a `public/_redirects` file (Netlify-style, which Lovable's static host respects):
```
/pages/*        /index.html   200
/collections/*  /index.html   200
/blogs/*        /index.html   200
```
That forces `index.html` to serve for those prefixes, React mounts, `RedirectGate` runs, and the existing `REDIRECT_MAP` + prefix rules handle everything.

**2b. Shopify's primary-domain forward is stripping the path to `/404`.**
This is a Shopify Admin → Settings → Domains setting ("Redirect all traffic to this primary domain"). Nothing to fix in code — you'd need to check the domain forwarding config, but the standard Shopify forward preserves the path, so this is unlikely.

**2c. Client-side.** Unlikely given the URL bar shows `/404/`, but if so, check `NotFound.tsx` isn't rewriting the URL.

### Step 3 — Re-run the audit
Expected: 24/24 pass once the SPA fallback is in place.

## Technical notes

- The `public/_redirects` approach is the standard SPA fallback for static hosts and is idempotent — it only affects paths that don't match a real file.
- No changes needed to `src/lib/redirects.ts` or `RedirectGate.tsx` — those are already correct; they just weren't getting a chance to run.
- I need to run Step 1 in build mode before I know which fix to apply, so please switch to build mode. If Step 1 confirms 2a (most likely), I'll add `public/_redirects` and ask you to republish.

## Deliverable this turn

Approve this plan → switch to build mode → I run the diagnostic and report back with the exact HTTP chain for each of the 7 paths, then apply the appropriate fix.
