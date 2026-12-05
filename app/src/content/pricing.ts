/**
 * Merchant pricing: three tiers set by catalog size (the same ranges as the sign-up form).
 * Shoppers are always free. Draft prices within the earlier $49–$149 range: confirm before launch.
 */
import type { Currency } from "./types";

export const PRICING_CURRENCY: Currency = { code: "USD", symbol: "$", position: "before" };

/** One tier per catalog size. `featured` gets the highlighted card. */
export const priceTiers = [
  { id: "small", name: "Small shop", products: "Up to 1,000 products", price: 49, body: "A single shop with one catalog." },
  { id: "growing", name: "Growing shop", products: "1,000 to 10,000 products", price: 99, body: "A bigger catalog, refreshed more often.", featured: true },
  { id: "large", name: "Large shop", products: "Over 10,000 products", price: 149, body: "Several storefronts or brands, with onboarding help." },
];

/** Included for every merchant, whatever the tier. */
export const pricingIncludes = [
  "Every product discoverable in every connected assistant",
  "Product cards with your photos, prices and stock",
  "Price and stock checked live on your site before each order",
  "Paid end to end, straight to your account: no commission",
  "Pay with Agora on your own checkout: plugin or API key",
  "Onboarding done for you, and visibility reports",
];
