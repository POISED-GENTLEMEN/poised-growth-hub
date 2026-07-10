import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ExternalLink, Loader2 } from "lucide-react";
import { openShopifyBuyByHandle, type ShopPlacement } from "@/lib/shopifyLinks";
import { logEvent } from "@/lib/diagnostics";
import { cn } from "@/lib/utils";

interface BuyProductButtonProps {
  /** Shopify product handle (slug). */
  handle: string;
  /** GA4 placement string. */
  placement: ShopPlacement;
  /** Button label (e.g. "Shop Champion's Crest"). */
  label: string;
  className?: string;
  size?: "default" | "sm" | "lg" | "icon";
  /** aria-label override; defaults to `${label} on Shopify`. */
  ariaLabel?: string;
}

/**
 * "Buy" button that skips the /products/ page and goes straight to a real
 * Shopify checkout (shop.app / checkouts.shopify.com) via the Storefront API.
 * See `openShopifyBuyByHandle` for why this bypass is necessary.
 */
export function BuyProductButton({
  handle,
  placement,
  label,
  className,
  size = "sm",
  ariaLabel,
}: BuyProductButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    if (loading) return;
    setLoading(true);
    logEvent("shopify", "BuyProductButton", "click", { handle, placement, label });
    try {
      await openShopifyBuyByHandle(handle, placement);
    } catch (err) {
      logEvent("error", "BuyProductButton", "openShopifyBuyByHandle threw", { handle, placement, error: err });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      size={size}
      onClick={handleClick}
      disabled={loading}
      aria-label={ariaLabel ?? `${label} on Shopify`}
      className={cn(className)}
    >
      {loading ? (
        <>
          <Loader2 className="ml-0 mr-2 h-4 w-4 animate-spin" />
          Opening…
        </>
      ) : (
        <>
          {label}
          <ExternalLink className="ml-2 h-4 w-4" />
        </>
      )}
    </Button>
  );
}

export default BuyProductButton;
