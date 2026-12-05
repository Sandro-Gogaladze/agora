/**
 * Merchant pricing: one monthly range, not fixed plans. Each merchant's price is agreed on a call,
 * within the range, from the factors below. Shoppers are always free.
 */
import type { Currency } from "./types";

export const PRICING_CURRENCY: Currency = { code: "USD", symbol: "$", position: "before" };

/** Monthly price range for merchants. */
export const priceRange = { min: 49, max: 149 };

/** What decides where a merchant's price falls in the range. */
export const priceFactors = [
  { title: "Catalog size", body: "How many products we import and keep up to date." },
  { title: "Business size", body: "How many shops, brands or storefronts you run." },
  { title: "What you need", body: "How often we refresh your catalog, the reports you want and how much onboarding help." },
];

/** Included for every merchant, whatever the price. */
export const pricingIncludes = [
  "Every product searchable from every connected assistant",
  "Product cards with your photos, prices and stock",
  "Price and stock checked live on your site before each order",
  "Buyers check out with you: no commission on sales",
  "Onboarding done for you",
  "Visibility reports",
];
