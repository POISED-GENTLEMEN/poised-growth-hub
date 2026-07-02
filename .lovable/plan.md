## Plan: Re-run redirect audit against the published site

The audit script hits `poised-growth-hub-rfqhl.myshopify.com`, which forwards to `poisedgentlemen.com` — the **published** custom domain, not the preview. So the RedirectGate changes must be published before the audit can reflect them.

### Steps

1. **Confirm publish.** The RedirectGate + `redirects.ts` changes from the last turn are frontend-only, which means they require the user to click **Publish → Update** for `poisedgentlemen.com` to serve them. I'll ask the user to confirm publish is done (or trigger it via `preview_ui--publish` if they want me to).
2. **Run** `node scripts/audit-shopify-redirects.mjs` in the sandbox (headless Chromium, ~2–3 min).
3. **Report**, grouped as before:
   - **Group A/B rewrites** — expect all 14 previously-failing paths now ✅ (land on their mapped Lovable route).
   - **Catch-all fallbacks** — `/pages/nonexistent-fallback-check` should land on `/`, `/collections/nonexistent-fallback-check` on `/shop/`.
   - **Group C bounce-back** — `/collections/poised-young-gentlemen` and `/collections/bundles-subscribe-save` should end on `poised-growth-hub-rfqhl.myshopify.com` (rendering the native Shopify collection).
   - **Informational** — `/products/*`, `/cart`, `/checkout` remain informational only.
4. **List any remaining ❌** with actual URL vs expected, and root-cause each (missing map entry, wrong target, publish not applied, or a Shopify-side domain-forward quirk).

No code changes in this step. If failures surface, remediation is a follow-up plan.
