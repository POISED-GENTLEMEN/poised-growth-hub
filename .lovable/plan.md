## Plan: Recover 404s from `?from=` query parameter

Add a query-param recovery path to `src/pages/NotFound.tsx` so any visit to `/404?from=<original-path>` is normalized through the existing redirect map and forwarded to the right Lovable route (or home as a safe fallback).

### Change

In `src/pages/NotFound.tsx`, before the existing referrer-recovery logic runs:

1. On mount, read `from` from `window.location.search` via `URLSearchParams`.
2. If `from` is present and non-empty:
   - Decode it and ensure it starts with `/` (prefix a `/` if missing; ignore absolute URLs — treat only the pathname).
   - If the path (lowercased, trailing slash stripped) is in `SHOPIFY_BOUNCE_BACK`, `window.location.replace` back to `${SHOPIFY_DOMAIN}<path>`.
   - Otherwise call `normalizePath(fromPath)` from `@/lib/redirects`.
     - If `changed` is true → `window.location.replace(path)`.
     - If `changed` is false (unmapped) → `window.location.replace("/")`.
   - Return early so the referrer fallback and 404 UI never render.
3. If `from` is absent, fall through to the current `recoverFromReferrer()` logic, and finally the existing 404 UI when nothing recovers.

Keep the `recovering` state gate so the blank splash renders while we redirect (no 404 flash).

### Why this works

Shopify's 404 template can be updated to append `?from={{ request.path }}` on its meta-refresh URL. Once that ships, every myshopify miss lands here with the original path preserved in the URL — no reliance on `document.referrer`, which meta-refresh strips. Unmapped paths still land somewhere useful (home) instead of a dead-end 404.

### Files touched

- `src/pages/NotFound.tsx` — add `?from=` handler at the top of the effect.

### Not in scope

- Editing the Shopify 404 Liquid template to actually append `?from=...` (that's a Shopify-side change I can walk you through after this ships).
- Changes to `src/lib/redirects.ts` — the existing `normalizePath` + `SHOPIFY_BOUNCE_BACK` already do everything needed.
- Re-running the audit — I'll do that once the Shopify template is updated so the `?from` path is actually exercised end-to-end.
