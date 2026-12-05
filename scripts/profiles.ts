// Build data/profiles.json: one profile per merchant for the onboarding dashboard.
//
//   node scripts/profiles.ts
//
// Facts come from data/merchants.json (read from the shop's pages), the recipe, the latest
// import and the catalog. The homepage and robots.txt are read through the polite fetcher,
// usually from its cache. Run it after every import.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { DATA } from "../src/lib/paths.ts";
import { fetchPage, parseRobots, allowedByRobots, BOT_NAME } from "../src/lib/http.ts";
import { metaContent } from "../src/lib/extract.ts";
import { loadMerchants } from "../src/catalog/store.ts";
import { loadRecipe } from "../src/importer/recipe.ts";
import { readJob } from "../src/importer/jobs.ts";
import type { CatalogFile, Product } from "../src/catalog/schema.ts";
import type { MerchantProfile } from "../src/catalog/profiles.ts";

const PLATFORMS: [RegExp, string][] = [
  [/cdn\.shopify\.com|Shopify\.theme/i, "Shopify"],
  [/wixstatic\.com|_wixCIDX/i, "Wix"],
  [/woocommerce/i, "WooCommerce"],
  [/cs-cart|cscart/i, "CS-Cart"],
  [/catalog\/view\/theme|route=product/i, "OpenCart"],
  [/tildacdn|tilda\.ws/i, "Tilda"],
  [/__NUXT__|\/_nuxt\//i, "Nuxt app"],
  [/__NEXT_DATA__|\/_next\/static/i, "Next.js app"],
  [/wp-content|wp-includes/i, "WordPress"],
];

function platformOf(html: string) {
  const hits = PLATFORMS.filter(([re]) => re.test(html)).map(([, n]) => n);
  if (hits.includes("WooCommerce")) return hits.includes("Next.js app") ? "WooCommerce (Next.js front)" : "WooCommerce";
  return hits[0] ?? "custom";
}

function socialsOf(html: string) {
  const out: Record<string, string> = {};
  for (const m of html.matchAll(/https?:\/\/(?:www\.)?(instagram\.com|facebook\.com|tiktok\.com|wa\.me|t\.me)\/[^"'\s<>)\\]+/gi)) {
    const url = m[0].split("?")[0].replace(/\/$/, "");
    if (/\/(tr|plugins|sharer|share|intent|profile\.php)$/.test(url)) continue;
    const kind = ({ "instagram.com": "instagram", "facebook.com": "facebook", "tiktok.com": "tiktok", "wa.me": "whatsapp", "t.me": "telegram" } as Record<string, string>)[m[1].toLowerCase()];
    if (kind === "whatsapp" && out.whatsapp && out.whatsapp !== url) out.whatsapp_2 ??= url;
    else out[kind] ??= url;
  }
  return out;
}

function logoOf(html: string, base: string) {
  const icon = html.match(/<link[^>]+rel="(?:apple-touch-icon|icon|shortcut icon)"[^>]*href="([^"]+)"/i)?.[1]
    ?? html.match(/<link[^>]+href="([^"]+)"[^>]*rel="(?:apple-touch-icon|icon|shortcut icon)"/i)?.[1];
  const src = metaContent(html, "og:image") ?? icon;
  try { return src ? new URL(src, base).toString() : undefined; } catch { return undefined; }
}

async function robotsInfo(origin: string) {
  const blocked: string[] = [];
  try {
    const r = await fetchPage(`${origin}/robots.txt`, { ttlHours: 24 });
    if (r.status === 200) for (const g of parseRobots(r.body)) {
      if (g.rules.some(x => !x.allow && x.path === "/") && !g.agents.includes("*")) blocked.push(...g.agents);
    }
  } catch { /* no robots.txt */ }
  return { robots_allows_us: await allowedByRobots(`${origin}/`).catch(() => true), crawlers_blocked: blocked.filter(a => a !== BOT_NAME.toLowerCase()) };
}

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

function highlights(products: Product[], n = 6) {
  const pool = products.filter(p => p.images.length && p.in_stock !== false).sort((a, b) => a.price.amount - b.price.amount);
  if (!pool.length) return [];
  const picks = Array.from({ length: Math.min(n, pool.length) }, (_, i) => pool[Math.floor((i + 0.5) * pool.length / Math.min(n, pool.length))]);
  return picks.map(p => ({ id: p.id, title: p.title, price: p.price.amount, currency: p.price.currency, image: p.images[0], url: p.url }));
}

const out: MerchantProfile[] = [];
for (const m of loadMerchants()) {
  const recipe = loadRecipe(m.id);
  const job = readJob(m.id);
  const file = join(DATA, "catalog", `${m.id}.json`);
  const cat: CatalogFile | null = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  const products = cat?.products ?? [];
  const home = await fetchPage(`${m.website}/`).catch(() => null);
  const html = home?.status === 200 ? home.body : "";
  const socials = { ...socialsOf(html), ...(m.socials ?? {}) };
  const prices = products.map(p => p.price.amount).filter(x => x > 0);
  const categories: Record<string, number> = {};
  for (const p of products) for (const c of p.category) categories[c] = (categories[c] ?? 0) + 1;
  const include = recipe?.discovery.include?.join(", ") ?? "";

  out.push({
    id: m.id, name: m.name, name_ka: m.name_ka, website: m.website, logo: html ? logoOf(html, m.website) : undefined,
    sells: m.sells, city: m.city, hours: m.hours, languages: m.languages ?? [], catalog_language: m.catalog_language,
    status: job && (job.state === "importing" || job.state === "discovering") ? "importing" : products.length ? "live" : "not_imported",
    source: {
      kind: "website",
      read_method: products.some(p => p.source.method === "feed") ? "the shop's product feed (Shopify /products.json)"
        : products.some(p => p.source.method === "jsonld+html") ? "product markup (schema.org JSON-LD)"
        : products.some(p => p.source.method === "html") ? "the product pages, read with patterns in the recipe (the site has no product markup)" : "not imported yet",
      platform: html ? platformOf(html) : "unknown",
      pages_read: include.replace(/[\^\\]/g, "") || (recipe?.discovery.listing ? "listing pages" : "whole sitemap"),
      sitemaps: recipe?.discovery.sitemaps ?? [],
      product_pages_found: cat?.stats.discovered ?? job?.total ?? 0,
    },
    permission: await robotsInfo(m.website),
    catalog: {
      products: products.length,
      in_stock: products.filter(p => p.in_stock === true).length,
      out_of_stock: products.filter(p => p.in_stock === false).length,
      stock_unknown: products.filter(p => p.in_stock === null).length,
      with_photos: products.filter(p => p.images.length).length,
      price: prices.length ? { min: Math.min(...prices), median: median(prices), max: Math.max(...prices), currency: products[0].price.currency } : null,
      categories: Object.fromEntries(Object.entries(categories).sort((a, b) => b[1] - a[1])),
      imported_at: cat?.imported_at, discovered: cat?.stats.discovered, skipped: cat?.stats.skipped, errors: cat?.stats.errors,
    },
    highlights: highlights(products),
    delivery: m.delivery ?? [],
    payment: m.payment ?? [],
    order_channels: m.order_channels ?? [{ kind: "website", address: m.website }, ...(m.contact?.phone ? [{ kind: "phone", address: m.contact.phone }] : [])],
    contact: m.contact, socials, policies: m.policies ?? {},
    age_restricted: m.age_restricted, notes: m.notes,
    mcp: { this_shop: `/m/${m.id}/mcp`, all_shops: "/mcp" },
    profile_built_at: new Date().toISOString(),
  });
  console.log(`${m.id}: ${products.length} products, ${out.at(-1)!.source.platform}, ${out.at(-1)!.status}`);
}
writeFileSync(join(DATA, "profiles.json"), JSON.stringify(out, null, 2));
console.log(`saved data/profiles.json (${out.length} merchants)`);
