import type { Product } from "@/content/types";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";
import { ProductArt } from "./ProductArt";

/**
 * The product's own photo, or generated artwork when there is none.
 * "contain" photos (bottles, book covers) sit whole on white; others fill the frame.
 */
export function ProductImage({ product, className }: { product: Product; className?: string }) {
  if (!product.imageSrc) {
    return <ProductArt shape={product.art.shape} variant={product.art.variant} />;
  }
  const contain = product.imageFit === "contain";
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={product.imageSrc}
      alt={product.imageAlt ?? fmt(t.product.imageAlt, { name: product.name })}
      loading="lazy"
      className={cn("h-full w-full", contain ? "bg-white object-contain p-[6%]" : "object-cover", className)}
    />
  );
}
