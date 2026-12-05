// Live check: re-read a product's page on the shop's own site, right now, and compare the
// price and stock with the catalog. Used at checkout and when a buyer asks "is it still there?".
//
// Goes through the polite fetcher (robots.txt, 1 request/second per host) and reads the page
// with the shop's own recipe, exactly like the importer does. A short cache means a view that
// re-renders, or two checks in a row, don't hit the shop twice.

import type { Product } from "../catalog/schema.ts";
import { fetchPage } from "../lib/http.ts";
import { loadRecipe, recipeImporter } from "../importer/recipe.ts";

export type LiveStatus = "confirmed" | "price_changed" | "out_of_stock" | "not_checked";

export interface LiveCheck {
  id: string;
  status: LiveStatus;
  price?: { amount: number; currency: string };   // as the shop's page shows it now
  catalog_price: { amount: number; currency: string };
  in_stock?: boolean | null;
  checked_at?: string;                              // when the page was read
  source: string;                                   // the shop's host, e.g. "8000vintages.ge"
  reason?: string;                                  // why it couldn't be checked
}

const LIVE_TTL_HOURS = 5 / 60; // five minutes

function withQuery(url: string, q?: string) {
  if (!q) return url;
  const u = new URL(url);
  for (const [k, v] of new URLSearchParams(q)) u.searchParams.set(k, v);
  return u.toString();
}

export async function checkLive(p: Product): Promise<LiveCheck> {
  const base = { id: p.id, catalog_price: p.price, source: new URL(p.url).host.replace(/^www\./, "") };
  const recipe = loadRecipe(p.merchant_id);
  if (!recipe) return { ...base, status: "not_checked", reason: "no recipe for this shop" };
  try {
    const imp = recipeImporter(recipe);
    // Feed shops (e.g. Shopify) are read from their product endpoint; the rest from the product page.
    const url = imp.liveUrl ? imp.liveUrl(p.url) : withQuery(p.url, recipe.discovery.url_query);
    const page = await fetchPage(url, { ttlHours: LIVE_TTL_HOURS });
    if (page.status === 404 || page.status === 410) return { ...base, status: "out_of_stock", in_stock: false, checked_at: page.fetchedAt, reason: "the product page is gone" };
    if (page.status !== 200) return { ...base, status: "not_checked", reason: `the shop answered ${page.status}` };
    const now = imp.parse(url, page.body, page.fetchedAt);
    if (!now) return { ...base, status: "not_checked", checked_at: page.fetchedAt, reason: "couldn't read the price on the page" };
    const price = now.price;
    const status: LiveStatus = now.in_stock === false ? "out_of_stock"
      : Math.abs(price.amount - p.price.amount) >= 0.01 || price.currency !== p.price.currency ? "price_changed"
      : "confirmed";
    return { ...base, status, price, in_stock: now.in_stock, checked_at: page.fetchedAt };
  } catch (e: any) {
    return { ...base, status: "not_checked", reason: String(e?.message ?? e).slice(0, 120) };
  }
}

/** Check several products at once, giving up on any that take longer than `budgetMs`. */
export async function checkLiveAll(products: Product[], budgetMs = 9000): Promise<Map<string, LiveCheck>> {
  const out = new Map<string, LiveCheck>();
  const timeout = (p: Product) => new Promise<LiveCheck>(r => setTimeout(() => r({
    id: p.id, status: "not_checked", catalog_price: p.price, source: new URL(p.url).host.replace(/^www\./, ""), reason: "the shop's site was slow to answer",
  }), budgetMs));
  const results = await Promise.all(products.map(p => Promise.race([checkLive(p), timeout(p)])));
  for (const r of results) out.set(r.id, r);
  return out;
}
