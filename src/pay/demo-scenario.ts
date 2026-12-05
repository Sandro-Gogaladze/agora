// The demo story, shared by the /demo storyboard and scripts/demo-mandate.ts. Real products from the
// shops' own catalogs, each from a shop with a stated Tbilisi delivery fee (so it can be paid under a
// mandate): a Songflowers bouquet, Lilat's Raffaello gift box (chocolate only, so "sweets") and an
// 8000 Vintages Saperavi. 75 + 70 + 35.65 = 180.65 ₾ with delivery, inside the 200 ₾ the buyer named.
// If the catalog changes, the first in-stock product of the same shop and kind stands in (see pick()).
//
// The payer is the test bank's first customer (data/payments.json), paying from their current account.

import type { Product } from "../catalog/schema.ts";
import { mandateCategory } from "./registry.ts";

export const DINNER = {
  user_request: "Dinner tonight: flowers, chocolates and wine by 19:00, max 200 ₾",
  categories: ["flowers", "sweets", "wine"],
  max_total_gel: 200,
  picks: [
    { id: "songflowers:31062", merchant_id: "songflowers", category: "flowers", reason: "red roses for the table" },
    { id: "lilat:SAS-001", merchant_id: "lilat", category: "sweets", reason: "Raffaello in a gift box" },
    { id: "8000vintages:3003404", merchant_id: "8000vintages", category: "wine", reason: "a dry Saperavi for dinner" },
  ],
  deliver_at: "today by 19:00",
  area: "Vake, Tbilisi",
};

/** Scenes 3 to 5 run under a second task: flowers and wine for tomorrow. */
export const TOMORROW = {
  user_request: "Tomorrow: flowers for my sister and a bottle of Saperavi, up to 150 lari",
  categories: ["flowers", "wine"],
  max_total_gel: 150,
  picks: [
    { id: "songflowers:30991", merchant_id: "songflowers", category: "flowers", reason: "for your sister" },
    { id: "8000vintages:3005254", merchant_id: "8000vintages", category: "wine", reason: "Saperavi" },
  ],
  deliver_at: "tomorrow 12:00",
  area: "Saburtalo, Tbilisi",
};

export const DEMO_PAYER = { name: "Sandro Gogaladze", phone: "555 000 001", address: "1 Demo Street, Vake, Tbilisi" };

/** The planned product, or the first in-stock one from the same shop and mandate category. */
export function pick(products: Product[], p: { id: string; merchant_id: string; category: string }): Product | undefined {
  const exact = products.find(x => x.id === p.id && x.in_stock !== false);
  if (exact) return exact;
  return products.filter(x => x.merchant_id === p.merchant_id && x.in_stock !== false && mandateCategory(x, x.merchant_id) === p.category)
    .sort((a, b) => a.price.amount - b.price.amount).find(x => x.price.amount >= 25);
}
