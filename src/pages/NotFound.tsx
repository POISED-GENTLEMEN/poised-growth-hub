import { useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { useCanonical } from "@/hooks/useCanonical";
import { useNoindex } from "@/hooks/useNoindex";
import { normalizePath, SHOPIFY_BOUNCE_BACK, SHOPIFY_DOMAIN } from "@/lib/redirects";

// Shopify's 404 template on poised-growth-hub-rfqhl.myshopify.com contains a
// hardcoded <meta http-equiv="refresh" content="0;url=https://poisedgentlemen.com/404">.
// That fires for any unknown handle on the myshopify domain (e.g. /pages/essence),
// so the visitor lands here with the original path lost from the URL — but
// document.referrer still carries the myshopify URL. Recover it, run the same
// redirect logic RedirectGate uses, and forward the user to the correct route.
const SHOPIFY_REFERRER_HOST = "poised-growth-hub-rfqhl.myshopify.com";

function recoverFromReferrer(): string | null {
  if (typeof document === "undefined") return null;
  const ref = document.referrer;
  if (!ref) return null;
  let url: URL;
  try { url = new URL(ref); } catch { return null; }
  if (url.hostname !== SHOPIFY_REFERRER_HOST) return null;
  const originalPath = url.pathname;
  const noTrail = originalPath.toLowerCase().replace(/\/+$/, "") || "/";

  // Group C bounce-back: send back to Shopify to render natively.
  if (SHOPIFY_BOUNCE_BACK.has(noTrail)) {
    return `${SHOPIFY_DOMAIN}${originalPath}${url.search}`;
  }

  // Normal Lovable rewrite (explicit map + prefix catch-alls).
  const { changed, path } = normalizePath(originalPath);
  if (changed) return path + url.search;
  return null;
}

const NotFound = () => {
  useCanonical();
  useNoindex();
  const location = useLocation();
  const [recovering, setRecovering] = useState(true);

  useEffect(() => {
    const target = recoverFromReferrer();
    if (target) {
      window.location.replace(target);
      return;
    }
    setRecovering(false);
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  if (recovering) {
    return <div className="flex min-h-screen items-center justify-center bg-muted" aria-hidden />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted">
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold">404</h1>
        <p className="mb-4 text-xl text-muted-foreground">Oops! Page not found</p>
        <a href="/" className="text-primary underline hover:text-primary/90">
          Return to Home
        </a>
      </div>
    </div>
  );
};

export default NotFound;
