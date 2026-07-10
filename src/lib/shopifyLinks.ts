// Centralized Shopify outbound URL builder + GA4 click tracker.
// Swap SHOPIFY_BASE to a custom domain post-launch in one place.

import { trackEvent } from "@/lib/analytics";
import { createShopifyCheckout, storefrontApiRequest } from "@/lib/shopify";
import { logEvent } from "@/lib/diagnostics";

export const SHOPIFY_BASE =
  "https://poised-growth-hub-rfqhl.myshopify.com";

/** Per-placement utm_content tag. Snake_case, matched to where the link sits. */
export type ShopPlacement =
  | "home_hero"
  | "home_programs"
  | "essence_hub"
  | "essence_product_card"
  | "young_g_card"
  | "young_g_product_card"
  | "scent_quiz_result"
  | "scent_quiz_cta"
  | "scent_quiz_product"
  | "shop_bridge"
  | "shop_bridge_essence"
  | "shop_bridge_young_g"
  | "shop_bridge_bundles"
  | "codex_cta"
  | "codex_related_product";

/**
 * Build a fully-qualified Shopify URL with our standard UTMs.
 * @param path  Either a path beginning with "/" (e.g. "/products/<handle>")
 *              or an absolute Shopify URL.
 * @param placement  Where the link is shown — drives utm_content.
 */
export function shopifyUrl(path: string, placement: ShopPlacement): string {
  const u = new URL(path.startsWith("http") ? path : SHOPIFY_BASE + path);
  u.searchParams.set("utm_source", "poisedgentlemen.com");
  u.searchParams.set("utm_medium", "referral");
  u.searchParams.set("utm_campaign", "shop_bridge");
  u.searchParams.set("utm_content", placement);
  return u.toString();
}

/**
 * Fire the GA4 `shop_click` event. Pass the same placement string as `section`
 * so GA4 and Shopify (`utm_content`) tell a consistent story.
 */
export function trackShopClick(placement: ShopPlacement, url: string) {
  trackEvent("shop_click", {
    event_category: "outbound",
    event_label: placement,
    section: placement,
    placement,
    destination: url,
    transport_type: "beacon",
  });
}

// -----------------------------------------------------------------------------
// Storefront-API-based product buy flow.
//
// The myshopify domain forwards every path to poisedgentlemen.com, so linking
// to /products/<handle> on Shopify bounces the user back to Lovable and hits
// our /products/ prefix redirect → /shop/. Instead, resolve the product by
// handle, mint a cart via the Storefront API, and open the resulting
// checkoutUrl (shop.app / checkouts.shopify.com) — those domains are genuine
// Shopify surfaces that are NOT affected by the primary-domain forward.
// -----------------------------------------------------------------------------

const PRODUCT_BY_HANDLE_QUERY = `
  query ProductVariantByHandle($handle: String!) {
    productByHandle(handle: $handle) {
      id
      title
      variants(first: 10) {
        edges {
          node {
            id
            availableForSale
          }
        }
      }
    }
  }
`;

/**
 * Resolve a product handle → first available variant ID via the Storefront API.
 * Returns null on any failure (not found, network error, no variants).
 */
async function resolveVariantIdByHandle(handle: string): Promise<string | null> {
  try {
    const data = await storefrontApiRequest(PRODUCT_BY_HANDLE_QUERY, { handle });
    const product = data?.data?.productByHandle;
    if (!product) {
      logEvent("shopify", "shopifyLinks.resolveVariantIdByHandle", "product not found", { handle });
      return null;
    }
    const edges = product.variants?.edges ?? [];
    const available = edges.find((e: { node: { availableForSale: boolean } }) => e.node.availableForSale);
    const variantId = (available?.node?.id ?? edges[0]?.node?.id) ?? null;
    logEvent("shopify", "shopifyLinks.resolveVariantIdByHandle", "resolved", {
      handle, variantId, variantsCount: edges.length,
    });
    return variantId;
  } catch (err) {
    console.error("[shopifyLinks] resolveVariantIdByHandle failed:", handle, err);
    logEvent("error", "shopifyLinks.resolveVariantIdByHandle", "request failed", { handle, error: err });
    return null;
  }
}

/**
 * Open a Shopify-hosted checkout for a single product handle.
 *
 * Flow:
 *   1. Fires the `shop_click` GA4 event (same placement continuity as before).
 *   2. Resolves the first available variant for the handle.
 *   3. Creates a Storefront cart and opens `checkoutUrl` in a new tab.
 *
 * If any step fails, falls back to the legacy `shopifyUrl(...)` link so the
 * user still lands SOMEWHERE — but the primary path stays on Shopify's own
 * checkout surface, which is unaffected by the myshopify → primary forward.
 */
export async function openShopifyBuyByHandle(
  handle: string,
  placement: ShopPlacement,
): Promise<void> {
  // Open a placeholder tab synchronously (before any await) so mobile Safari
  // and popup blockers still allow it. IMPORTANT: do NOT pass "noopener" here
  // — that would make window.open return null and we'd lose the handle we
  // need to rewrite `.location.href` once the async work finishes. The tab
  // is same-origin ("about:blank") for the brief moment we hold it, and we
  // immediately navigate it to a third-party URL; there's no XSS surface.
  const tab = window.open("about:blank", "_blank");

  const fallback = shopifyUrl(`/products/${handle}`, placement);
  trackShopClick(placement, fallback);
  logEvent("shopify", "shopifyLinks.openShopifyBuyByHandle", "click", { handle, placement, fallback });

  const navigate = (url: string) => {
    if (tab && !tab.closed) {
      try {
        // Drop the opener relationship post-navigation for safety.
        tab.opener = null;
      } catch { /* cross-origin — ignore */ }
      tab.location.href = url;
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  try {
    const variantId = await resolveVariantIdByHandle(handle);
    if (!variantId) throw new Error("no variant");
    const checkoutUrl = await createShopifyCheckout([{ variantId, quantity: 1 }]);
    logEvent("shopify", "shopifyLinks.openShopifyBuyByHandle", "checkout minted", { handle, variantId, checkoutUrl });
    navigate(checkoutUrl);
  } catch (err) {
    console.error("[shopifyLinks] openShopifyBuyByHandle failed:", handle, err);
    logEvent("error", "shopifyLinks.openShopifyBuyByHandle", "fell back to product URL", { handle, placement, fallback, error: err });
    // Fall back to the plain product URL. Best-effort — this path hits the
    // myshopify forward, but at least the user goes somewhere real.
    navigate(fallback);
  }
}

