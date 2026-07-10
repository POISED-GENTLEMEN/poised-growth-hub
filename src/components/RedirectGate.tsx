import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { normalizePath, REDIRECT_MAP, SHOPIFY_BOUNCE_BACK, SHOPIFY_DOMAIN } from "@/lib/redirects";
import { trackThankYouView } from "@/lib/analytics";
import { logEvent } from "@/lib/diagnostics";

/**
 * Normalizes the current URL (lowercase, trailing slash, legacy redirect map)
 * and fires the `thank_you_view` GA4 event on any /thank-you/ route load.
 * Mounted once inside <BrowserRouter>, above <Routes>.
 *
 * Runs BEFORE React Router resolves the 404 — for any unknown path we ALSO
 * consult the ?from= query param against REDIRECT_MAP so Shopify-forwarded
 * URLs like /pages/essence?from=/pages/essence route to /essence/ instead of
 * falling through to NotFound.
 */
export function RedirectGate() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    // Group C: paths that must be served by Shopify, not Lovable. Bounce
    // back to the myshopify domain so the native collection renders.
    const noTrail =
      location.pathname.toLowerCase().replace(/\/+$/, "") || "/";
    if (SHOPIFY_BOUNCE_BACK.has(noTrail)) {
      const target = `${SHOPIFY_DOMAIN}${location.pathname}${location.search}${location.hash}`;
      logEvent("redirect", "RedirectGate", "shopify bounce-back", { from: location.pathname, target });
      window.location.replace(target);
      return;
    }

    // 1. Try the pathname through the redirect map / prefix rules.
    const { changed, path } = normalizePath(location.pathname);
    if (changed) {
      logEvent("redirect", "RedirectGate", "normalizePath", { from: location.pathname, to: path });
      navigate(path + location.search + location.hash, { replace: true });
      return;
    }

    // Note: `?from=<path>` recovery for Shopify-forwarded 404s is handled in
    // <NotFound /> only. Applying it here would hijack canonical routes whose
    // inbound links use `?from=` as a marketing/analytics tracking param.

    // GA4: thank_you_view on any thank-you route.
    if (/(^|\/)thank-you\/?$/.test(location.pathname)) {
      trackThankYouView(location.pathname);
    }
  }, [location.pathname, location.search, location.hash, navigate]);

  return null;
}

export default RedirectGate;

