import type { Shop } from "@/content/types";
import { cn } from "@/lib/cn";

/**
 * A shop's own logo on a white tile (most logos are made for white), or its initial
 * (sized to the tile) when no logo file is set. Size it with `className`, e.g. "size-10".
 */
export function ShopLogo({ shop, className }: { shop: Shop; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "@container flex shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line bg-white",
        className,
      )}
    >
      {shop.logoSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shop.logoSrc} alt="" className="h-full w-full object-contain p-[12%]" />
      ) : (
        <span className="text-[50cqi] leading-none font-semibold text-neutral-900">{shop.name.charAt(0)}</span>
      )}
    </span>
  );
}
