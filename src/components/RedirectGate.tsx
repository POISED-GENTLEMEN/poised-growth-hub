import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { normalizePath, SHOPIFY_BOUNCE_BACK, SHOPIFY_DOMAIN } from "@/lib/redirects";
import { trackThankYouView } from "@/lib/analytics";

/**
 * Normalizes the current URL (lowercase, trailing slash, legacy redirect map)
 * and fires the `thank_you_view` GA4 event on any /thank-you/ route load.
 * Mounted once inside <BrowserRouter>, above <Routes>.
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
      window.location.replace(
        `${SHOPIFY_DOMAIN}${location.pathname}${location.search}${location.hash}`,
      );
      return;
    }

    const { changed, path } = normalizePath(location.pathname);
    if (changed) {
      navigate(path + location.search + location.hash, { replace: true });
      return;
    }
    // GA4: thank_you_view on any thank-you route.
    if (/(^|\/)thank-you\/?$/.test(location.pathname)) {
      trackThankYouView(location.pathname);
    }
  }, [location.pathname, location.search, location.hash, navigate]);

  return null;
}

export default RedirectGate;

