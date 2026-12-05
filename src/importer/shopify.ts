// Shopify shops publish their whole catalog as JSON: /products.json?limit=250&page=N (250 products
// per request) and /products/<handle>.js for one product. A recipe with
// `discovery.feed: { kind: "shopify" }` is imported from that feed instead of from product pages:
// a few requests for the whole shop, with price, regular price, stock per variant, photos,
// producer and the shop's own product type. Generic: the shop's types map to our categories
// through the recipe (category.by_type), not through code.

import { createHash } from "node:crypto";
import type { Importer } from "./types.ts";
import type { Product } from "../catalog/schema.ts";
import { fetchPage } from "../lib/http.ts";
import { stripTags } from "../lib/extract.ts";
import { cleanTitle, categoryRules, type Recipe } from "./recipe.ts";
import { loadVocab, tagProduct } from "../catalog/vocab.ts";

const PAGE_SIZE = 250;

interface ShopifyVariant { price: string | number; compare_at_price?: string | number | null; available?: boolean; title?: string }
interface ShopifyProduct {
  id: number; title: string; handle: string; vendor?: string;
  product_type?: string; type?: string; tags?: string[] | string; body_html?: string; description?: string;
  images?: ({ src?: string } | string)[]; options?: ({ name: string; values?: string[] } | string)[];
  variants: ShopifyVariant[];
}

const snake = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "");

export function shopifyImporter(recipe: Recipe): Importer {
  const origin = recipe.website;
  const feed = recipe.discovery.feed?.url ?? `${origin}/products.json`;
  const vocab = recipe.vocab ? loadVocab(recipe.vocab) : null;
  const byType = recipe.category?.by_type ?? {};

  // `cents`: the .js endpoint gives prices in cents, products.json in currency units.
  function toProduct(sp: ShopifyProduct, fetchedAt: string, cents: boolean): Product | null {
    if (!sp?.handle || !Array.isArray(sp.variants) || !sp.variants.length) return null;
    const num = (v: unknown) => { const n = typeof v === "number" ? v : parseFloat(String(v ?? "")); return Number.isFinite(n) ? (cents ? n / 100 : n) : null; };
    const vs = sp.variants.map(v => ({ price: num(v.price), was: num(v.compare_at_price), available: v.available }));
    const known = vs.filter(v => v.price != null && v.price > 0);
    if (!known.length) return null;
    const avail = known.filter(v => v.available !== false);
    const pick = (avail.length ? avail : known).reduce((a, b) => (b.price! < a.price! ? b : a));
    const type = String(sp.product_type ?? sp.type ?? "").trim();
    const category = new Set<string>([...(recipe.category?.base ?? []), ...(type ? byType[type] ?? [type.toLowerCase()] : recipe.category?.fallback ?? [])]);
    const attributes: Record<string, string> = {};
    for (const o of sp.options ?? []) {
      if (typeof o === "string" || !o.values || o.values.length !== 1 || /^title$/i.test(o.name)) continue; // only facts, not choices
      attributes[snake(o.name)] = o.values[0];
    }
    if (pick.was != null && pick.was > pick.price!) attributes.regular_price = pick.was.toFixed(2);
    const title = cleanTitle(sp.title);
    categoryRules(recipe, attributes, title).forEach(w => category.add(w));
    const images = (sp.images ?? []).map(i => (typeof i === "string" ? i : i?.src)).filter((x): x is string => !!x)
      .map(u => (u.startsWith("//") ? "https:" + u : u));
    const text = sp.body_html ?? sp.description ?? "";
    const product: Product = {
      id: `${recipe.merchant_id}:${sp.id ?? createHash("sha1").update(sp.handle).digest("hex").slice(0, 12)}`,
      merchant_id: recipe.merchant_id,
      source_id: String(sp.id ?? sp.handle),
      url: `${origin}/products/${sp.handle}`,
      title,
      brand: sp.vendor || undefined,
      category: [...category],
      price: { amount: pick.price!, currency: (recipe.currency_default || "GEL") as Product["price"]["currency"] },
      in_stock: avail.length > 0,
      images: images.slice(0, 4),
      attributes,
      description: text ? stripTags(text).slice(0, 600) || undefined : undefined,
      source: { method: "feed", fetched_at: fetchedAt },
    };
    return vocab ? tagProduct(product, vocab) : product;
  }

  return {
    merchantId: recipe.merchant_id,

    // The "pages" of a feed import are the feed's pages; each holds up to 250 products.
    async discover(limit) {
      const pages: string[] = [];
      for (let n = 1; n <= 200 && pages.length * PAGE_SIZE < limit; n++) {
        const url = `${feed}?limit=${PAGE_SIZE}&page=${n}`;
        const { status, body } = await fetchPage(url, { ttlHours: 6 });
        if (status !== 200) break;
        let count = 0;
        try { count = (JSON.parse(body).products ?? []).length; } catch { break; }
        if (!count) break;
        pages.push(url);
        if (count < PAGE_SIZE) break;
      }
      return pages;
    },

    parseMany(_url, body, fetchedAt) {
      try {
        return (JSON.parse(body).products ?? []).map((sp: ShopifyProduct) => toProduct(sp, fetchedAt, false)).filter(Boolean) as Product[];
      } catch { return []; }
    },

    // One product, as /products/<handle>.js returns it (used for live checks).
    parse(_url, body, fetchedAt) {
      try {
        const j = JSON.parse(body);
        return toProduct(j.product ?? j, fetchedAt, !j.product);
      } catch { return null; }
    },

    liveUrl: (productUrl) => `${productUrl.replace(/[?#].*$/, "").replace(/\/$/, "")}.js`,
  };
}
