import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { normalizePath, REDIRECT_MAP, SHOPIFY_BOUNCE_BACK, SHOPIFY_DOMAIN } from "@/lib/redirects";
import { trackThankYouView } from "@/lib/analytics";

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
      window.location.replace(
        `${SHOPIFY_DOMAIN}${location.pathname}${location.search}${location.hash}`,
      );
      return;
    }

    // 1. Try the pathname through the redirect map / prefix rules.
    const { changed, path } = normalizePath(location.pathname);
    if (changed) {
      navigate(path + location.search + location.hash, { replace: true });
      return;
    }

    // 2. Fallback: consult ?from=<path> against REDIRECT_MAP before React
    //    Router falls through to <NotFound />. This catches Shopify-forwarded
    //    URLs where the original path is preserved as a query param.
    const params = new URLSearchParams(location.search);
    const fromRaw = params.get("from");
    if (fromRaw && fromRaw.trim()) {
      let fromPath: string;
      try {
        const decoded = decodeURIComponent(fromRaw.trim());
        if (/^https?:\/\//i.test(decoded)) {
          try { fromPath = new URL(decoded).pathname; } catch { fromPath = ""; }
        } else {
          fromPath = decoded.startsWith("/") ? decoded : `/${decoded}`;
        }
      } catch {
        fromPath = "";
      }
      if (fromPath) {
        const fromNoTrail =
          fromPath.toLowerCase().replace(/\/+$/, "") || "/";
        if (SHOPIFY_BOUNCE_BACK.has(fromNoTrail)) {
          window.location.replace(`${SHOPIFY_DOMAIN}${fromPath}`);
          return;
        }
        if (REDIRECT_MAP[fromNoTrail]) {
          navigate(REDIRECT_MAP[fromNoTrail], { replace: true });
          return;
        }
        const fromNorm = normalizePath(fromPath);
        if (fromNorm.changed && fromNorm.path !== location.pathname) {
          navigate(fromNorm.path, { replace: true });
          return;
        }
      }
    }

    // GA4: thank_you_view on any thank-you route.
    if (/(^|\/)thank-you\/?$/.test(location.pathname)) {
      trackThankYouView(location.pathname);
    }
  }, [location.pathname, location.search, location.hash, navigate]);

  return null;
}

export default RedirectGate;

