// A recipe describes ONE website: where its product pages are and how to read them.
// The onboarding assistant writes it (via the admin MCP's analyze_site → save_recipe), the generic
// importer below applies it to every page. No site-specific code.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import type { Importer } from "./types.ts";
import { DATA } from "../lib/paths.ts";
import type { Product } from "../catalog/schema.ts";
import { fetchPage } from "../lib/http.ts";
import { loadVocab, tagProduct } from "../catalog/vocab.ts";
import { shopifyImporter } from "./shopify.ts";
import { jsonLdProducts, firstOffer, inStockFrom, toPrice, metaContent, textLines, labelValuePairs, stripTags, canonicalUrl, unescapeHtml } from "../lib/extract.ts";

export interface Recipe {
  merchant_id: string;
  website: string;                       // origin, e.g. "https://8000vintages.ge"
  discovery: {
    sitemaps?: string[];                 // absolute sitemap URLs (sitemap indexes are followed)
    listing?: { url_template: string; link_pattern: string; max_pages?: number }; // for sites without a sitemap; "{page}" in the template
    include?: string[];                  // regexes on the URL path; a product page must match one (empty = all)
    exclude?: string[];                  // regexes on the URL path
    drop_prefix_pages?: boolean;         // drop URLs that are a prefix of another URL (category pages)
    url_query?: string;                  // added to each product URL when fetching, e.g. "sl=en"
    feed?: { kind: "shopify"; url?: string }; // read the shop's product feed instead of its pages (see shopify.ts)
    // For sites whose product list only loads by script (no sitemap, no links in the HTML) but whose product
    // pages open by number: walk the numbers from `from` to `to` (newest first when from > to). Missing numbers are skipped.
    ids?: { url_template: string; from: number; to: number }; // e.g. { url_template: "https://palitral.ge/product/{id}", from: 6600, to: 1 }
  };
  fields?: { title?: ("og:title" | "jsonld.name" | "h1")[]; title_strip?: string }; // title_strip: regex removed from titles, e.g. " - Shop Name$"
  // For sites without product markup (no JSON-LD): regexes on the page's HTML, the first capture group is the value.
  // Used when a page has no JSON-LD product (then `price` is needed). Missing title/image/description fall back to og: tags.
  // `categories` also applies to pages WITH JSON-LD (e.g. WooCommerce's product_cat-<slug> classes).
  page?: {
    title?: string;
    price?: string;                      // the current price, e.g. "<p class=\"price\">(?:<ins>)?.*?<bdi>([\\d.,]+)"; "8,90" → 8.90
    regular_price?: string;              // the price before a sale (kept as attributes.regular_price when higher)
    in_stock?: string;                   // matches → in stock
    out_of_stock?: string;               // matches → out of stock (checked first)
    sku?: string;                        // the shop's id; otherwise a hash of the URL
    image?: string;
    description?: string;
    categories?: string;                 // each match's capture group, split on spaces and commas, gives slugs mapped like URL segments (category.exact/prefix/suffix), e.g. the product's CSS classes
    attributes?: Record<string, string>; // our key → regex; every match is kept, joined with ", "
  };
  attributes?: Record<string, string>;   // label on the page → our key, e.g. { "Vintage Year": "vintage" }; {} = take none (a site whose only pairs are option pickers)
  category?: {
    base?: string[];                     // e.g. ["wine"]
    base_by_first_segment?: Record<string, string[]>; // e.g. { "otherproducts": ["other"] }
    exact?: Record<string, string>;      // URL segment → category word
    prefix?: Record<string, string>;     // segment starts with … → word
    suffix?: Record<string, string>;     // segment ends with … → word
    // For sites whose product URLs carry no category (e.g. /products/<id>): after the
    // attributes are read, add words when an attribute (our key) exists and matches.
    by_attribute?: { attribute: string; match?: string; add: string[] }[]; // e.g. { attribute: "isbn", match: "^97[89]", add: ["books"] }
    by_title?: { match: string; add: string[] }[];   // words in the product's own title, e.g. { match: "\\b[Dd]ry\\b", add: ["dry"] }
    fallback?: string[];                 // used when nothing above gave a category, e.g. ["other"]
    by_type?: Record<string, string[]>;  // feeds: the shop's product type → our words, e.g. { "Red Wine": ["wine", "red"] }
  };
  currency_default?: string;
  vocab?: string;                        // field vocabulary in data/vocab/<name>.json, e.g. "flowers": tags each product from its own text
  notes?: string;
}

const RECIPES = () => join(DATA, "recipes");

export function loadRecipe(id: string): Recipe | null {
  const f = join(RECIPES(), `${id}.json`);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null;
}

export function saveRecipe(r: Recipe) {
  if (!r.merchant_id || !/^[a-z0-9-]+$/.test(r.merchant_id)) throw new Error("merchant_id must be lowercase letters, digits, dashes");
  if (!/^https?:\/\//.test(r.website)) throw new Error("website must be an absolute URL");
  if (!r.discovery?.sitemaps?.length && !r.discovery?.listing && !r.discovery?.feed && !r.discovery?.ids) throw new Error("discovery needs sitemaps, listing, ids or feed");
  if (r.discovery.ids && !r.discovery.ids.url_template.includes("{id}")) throw new Error("discovery.ids.url_template needs {id}");
  const pg = r.page;
  const pageRx = pg ? [pg.title, pg.price, pg.regular_price, pg.in_stock, pg.out_of_stock, pg.sku, pg.image, pg.description, pg.categories, ...Object.values(pg.attributes ?? {})] : [];
  for (const rx of [...(r.discovery.include ?? []), ...(r.discovery.exclude ?? []), ...(r.category?.by_attribute ?? []).map(b => b.match ?? ""), ...(r.category?.by_title ?? []).map(b => b.match), ...pageRx.map(x => x ?? "")]) new RegExp(rx); // throws on a bad regex
  r.website = new URL(r.website).origin;
  mkdirSync(RECIPES(), { recursive: true });
  writeFileSync(join(RECIPES(), `${r.merchant_id}.json`), JSON.stringify(r, null, 2));
}

/** All <loc> URLs from a sitemap or sitemap index (follows up to 50 child sitemaps). */
export async function sitemapUrls(url: string, depth = 0): Promise<string[]> {
  const { status, body } = await fetchPage(url, { ttlHours: 24 });
  if (status !== 200) return [];
  const locs = [...body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1].replace(/&amp;/g, "&"));
  if (/<sitemapindex/i.test(body) && depth < 2) {
    const nested = await Promise.all(locs.slice(0, 50).map(u => sitemapUrls(u, depth + 1)));
    return nested.flat();
  }
  return locs;
}

export function categoryFor(recipe: Recipe, url: string, extraSegments: string[] = []): string[] {
  const c = recipe.category ?? {};
  const segs = new URL(url).pathname.split("/").filter(Boolean).slice(0, -1);
  const base = (segs[0] && c.base_by_first_segment?.[segs[0]]) || c.base || [];
  const out = new Set<string>(base);
  const byLen = (o?: Record<string, string>) => Object.entries(o ?? {}).sort((a, b) => b[0].length - a[0].length);
  for (const s of [...segs, ...extraSegments]) {
    if (c.exact?.[s]) { out.add(c.exact[s]); continue; }
    const p = byLen(c.prefix).find(([k]) => s.startsWith(k));
    const x = byLen(c.suffix).find(([k]) => s.endsWith(k) && s !== k);
    if (p) out.add(p[1]);
    if (x) out.add(x[1]);
  }
  return [...out];
}

/** Category words from the recipe's rules on the product's attributes and its own title (pages and feeds alike). */
export function categoryRules(recipe: Recipe, attributes: Record<string, string>, title: string): string[] {
  const out: string[] = [];
  for (const b of recipe.category?.by_attribute ?? []) {
    const v = attributes[b.attribute];
    if (v !== undefined && (!b.match || new RegExp(b.match).test(v))) out.push(...b.add);
  }
  for (const b of recipe.category?.by_title ?? []) if (new RegExp(b.match).test(title)) out.push(...b.add);
  return out;
}

// Shops often put HTML entities (sometimes escaped twice, "&amp;amp;") and their own name
// ("Bouquet #38 - Monta&Go") into the product name. Keep only the product's own name.
export function cleanTitle(raw: string, siteName?: string): string {
  // Stray punctuation the shop typed before the name (",კაშია") goes too.
  const title = unescapeHtml(unescapeHtml(raw)).replace(/\s+/g, " ").trim().replace(/^[,.;:\s]+/, "");
  if (!siteName) return title;
  const site = unescapeHtml(unescapeHtml(siteName)).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return title.replace(new RegExp(`\\s*[-–—|:]\\s*${site}\\s*$`, "i"), "").trim() || title;
}

/** A price as a page shows it: "8,90&nbsp;₾", "1 250,00", "1,250.00" → a number. */
export function pagePrice(s?: string): number | null {
  if (!s) return null;
  let t = unescapeHtml(stripTags(s)).replace(/[\s  ]/g, "").replace(/[^\d.,]/g, "");
  if (t.includes(",") && t.includes(".")) t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (/,\d{1,2}$/.test(t)) t = t.replace(/,(?=\d{1,2}$)/, ".").replace(/,/g, "");
  else t = t.replace(/,/g, "");
  return toPrice(t);
}

function withQuery(url: string, q?: string) {
  if (!q) return url;
  const u = new URL(url);
  for (const [k, v] of new URLSearchParams(q)) u.searchParams.set(k, v);
  return u.toString();
}

export function recipeImporter(recipe: Recipe): Importer {
  if (recipe.discovery.feed?.kind === "shopify") return shopifyImporter(recipe);
  const d = recipe.discovery;
  const vocab = recipe.vocab ? loadVocab(recipe.vocab) : null;
  const inc = (d.include ?? []).map(r => new RegExp(r));
  const exc = (d.exclude ?? []).map(r => new RegExp(r));
  const wanted = (u: string) => {
    const path = new URL(u).pathname;
    return (!inc.length || inc.some(r => r.test(path))) && !exc.some(r => r.test(path));
  };

  // Category slugs from the recipe's page.categories pattern (captured text split on spaces and commas).
  const pageSlugs = (html: string) => recipe.page?.categories
    ? [...html.matchAll(new RegExp(recipe.page.categories, "g"))].map(m => m[1] ?? m[0]).flatMap(s => s.split(/[\s,]+/)).filter(Boolean)
    : [];

  // Pages without product markup: read each field with the recipe's page patterns.
  function fromPage(url: string, html: string, fetchedAt: string): Product | null {
    const p = recipe.page!;
    if (!p.price) return null;
    const first = (rx?: string) => { if (!rx) return undefined; const m = html.match(new RegExp(rx)); return m ? (m[1] ?? m[0]) : undefined; };
    const all = (rx: string) => [...html.matchAll(new RegExp(rx, "g"))].map(m => m[1] ?? m[0]);
    const price = pagePrice(first(p.price));
    if (price === null || price <= 0) return null; // "0.00 ₾" is a placeholder, not a price

    const siteName = metaContent(html, "og:site_name");
    const og = metaContent(html, "og:title");
    const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1];
    const raw = first(p.title) ?? (og && og !== siteName ? og : undefined) ?? (h1 ? stripTags(h1) : undefined);
    if (!raw) return null;
    let title = cleanTitle(stripTags(raw), siteName);
    if (recipe.fields?.title_strip) title = title.replace(new RegExp(recipe.fields.title_strip, "i"), "").trim() || title;

    const attributes: Record<string, string> = {};
    for (const [key, rx] of Object.entries(p.attributes ?? {})) {
      const vs = [...new Set(all(rx).map(v => stripTags(v)).filter(Boolean))];
      if (vs.length) attributes[key] = vs.join(", ");
    }
    const was = pagePrice(first(p.regular_price));
    if (was !== null && was > price) attributes.regular_price = was.toFixed(2);

    const page = (canonicalUrl(html) || url).split(/[?#]/)[0];
    const category = new Set(categoryFor(recipe, page, pageSlugs(html)));
    categoryRules(recipe, attributes, title).forEach(w => category.add(w));
    if (!category.size) (recipe.category?.fallback ?? []).forEach(w => category.add(w));
    const sku = first(p.sku) ?? createHash("sha1").update(page).digest("hex").slice(0, 12);
    const image = first(p.image) ?? metaContent(html, "og:image");
    const description = first(p.description) ?? metaContent(html, "og:description");
    const product: Product = {
      id: `${recipe.merchant_id}:${sku}`,
      merchant_id: recipe.merchant_id,
      source_id: sku,
      url: new URL(page, recipe.website).toString(),
      title,
      category: [...category],
      price: { amount: price, currency: (recipe.currency_default || "GEL") as Product["price"]["currency"] },
      in_stock: p.out_of_stock && new RegExp(p.out_of_stock).test(html) ? false : p.in_stock && new RegExp(p.in_stock).test(html) ? true : null,
      images: image ? [new URL(unescapeHtml(image), recipe.website).toString()] : [],
      attributes,
      description: description ? stripTags(description).slice(0, 600) || undefined : undefined,
      source: { method: "html", fetched_at: fetchedAt },
    };
    return vocab ? tagProduct(product, vocab) : product;
  }

  return {
    merchantId: recipe.merchant_id,

    async discover(limit) {
      let urls: string[] = [];
      for (const s of d.sitemaps ?? []) urls.push(...await sitemapUrls(s));
      if (d.listing) {
        const rx = new RegExp(d.listing.link_pattern, "g");
        for (let page = 1; page <= (d.listing.max_pages ?? 200) && urls.length < limit; page++) {
          const { status, body } = await fetchPage(d.listing.url_template.replace("{page}", String(page)), { ttlHours: 24 });
          if (status !== 200) break;
          const before = urls.length;
          for (const m of body.matchAll(rx)) urls.push(new URL(m[1] ?? m[0], recipe.website).toString());
          urls = [...new Set(urls)];
          if (urls.length === before) break;
        }
      }
      if (d.ids) {
        const { from, to, url_template } = d.ids, step = from > to ? -1 : 1;
        for (let id = from; step < 0 ? id >= to : id <= to; id += step) { urls.push(url_template.replace("{id}", String(id))); if (urls.length >= limit * 2) break; }
      }
      urls = [...new Set(urls.map(u => { const x = new URL(u); x.search = ""; x.hash = ""; return x.toString(); }))]
        .filter(u => u.startsWith(recipe.website) && wanted(u));
      if (d.drop_prefix_pages) {
        const sorted = [...urls].sort();
        const isPrefix = new Set<string>();
        for (let i = 0; i < sorted.length - 1; i++) if (sorted[i + 1].startsWith(sorted[i].endsWith("/") ? sorted[i] : sorted[i] + "/")) isPrefix.add(sorted[i]);
        urls = urls.filter(u => !isPrefix.has(u));
      }
      return urls.slice(0, limit).map(u => withQuery(u, d.url_query));
    },

    parse(url, html, fetchedAt) {
      const ld = jsonLdProducts(html)[0];
      if (!ld) return recipe.page ? fromPage(url, html, fetchedAt) : null;
      const offer = firstOffer(ld);
      const price = toPrice(offer.price ?? offer.lowPrice);
      if (price === null || price <= 0) return null; // a zero price can't be ordered

      const og = metaContent(html, "og:title");
      const siteName = metaContent(html, "og:site_name");
      const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1];
      const sources: Record<string, string | undefined> = {
        "og:title": og && og !== siteName ? og : undefined, "jsonld.name": ld.name ? String(ld.name) : undefined, h1: h1 ? stripTags(h1) : undefined,
      };
      let title = cleanTitle((recipe.fields?.title ?? ["jsonld.name", "og:title", "h1"]).map(k => sources[k]).find(Boolean) ?? String(ld.name), siteName);
      if (recipe.fields?.title_strip) title = title.replace(new RegExp(recipe.fields.title_strip, "i"), "").trim() || title;

      const attributes: Record<string, string> = {};
      const pairs = labelValuePairs(html);
      if (recipe.attributes) { // a map, even an empty one, means "only these labels"; leave it out to take every label/value pair
        const lines = textLines(html);
        for (const [label, key] of Object.entries(recipe.attributes)) {
          const v = pairs.find(([l]) => l === label)?.[1] ?? (() => { const i = lines.indexOf(label); return i >= 0 ? lines[i + 1] : undefined; })();
          if (v && !(v in recipe.attributes)) attributes[key] = v;
        }
      } else {
        for (const [l, v] of pairs.slice(0, 20)) attributes[l.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "_")] = v;
      }

      const page = String(offer.url || canonicalUrl(html) || url.split("?")[0]);
      const category = new Set(categoryFor(recipe, page, pageSlugs(html)));
      categoryRules(recipe, attributes, title).forEach(w => category.add(w));
      if (!category.size) (recipe.category?.fallback ?? []).forEach(w => category.add(w));
      const sku = String(ld.sku ?? ld.productID ?? ld.mpn ?? createHash("sha1").update(page).digest("hex").slice(0, 12));
      const brand = typeof ld.brand === "string" ? ld.brand : ld.brand?.name ?? (typeof ld.manufacturer === "string" ? ld.manufacturer : ld.manufacturer?.name);
      const product: Product = {
        id: `${recipe.merchant_id}:${sku}`,
        merchant_id: recipe.merchant_id,
        source_id: sku,
        url: new URL(page, recipe.website).toString(),
        title,
        brand: brand || undefined,
        category: [...category],
        price: { amount: price, currency: (offer.priceCurrency || recipe.currency_default || "GEL") as Product["price"]["currency"] },
        in_stock: inStockFrom(offer.availability),
        // schema.org allows a URL or an ImageObject (url or contentUrl, e.g. Wix); fall back to og:image.
        images: (() => {
          const fromLd = [].concat(ld.image ?? []).map((i: any) => (typeof i === "string" ? i : i?.url ?? i?.contentUrl)).filter(Boolean) as string[];
          const og = metaContent(html, "og:image");
          return fromLd.length ? fromLd : og ? [og] : [];
        })(),
        attributes,
        description: ld.description ? stripTags(String(ld.description)).slice(0, 600) || undefined : undefined,
        source: { method: "jsonld+html", fetched_at: fetchedAt },
      };
      return vocab ? tagProduct(product, vocab) : product;
    },
  };
}
