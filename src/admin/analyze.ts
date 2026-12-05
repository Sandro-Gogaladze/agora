// analyze_site: look at a website the way a person setting up an import would, and
// return the evidence plus a DRAFT recipe. The onboarding assistant reviews it and saves the final recipe.

import { fetchPage, allowedByRobots, BOT_NAME } from "../lib/http.ts";
import { jsonLdProducts, firstOffer, metaContent, labelValuePairs, toPrice, inStockFrom, unescapeHtml, stripTags } from "../lib/extract.ts";
import { sitemapUrls, type Recipe } from "../importer/recipe.ts";

const CONTENT_SEGMENTS = /^(blog|news|ourblog|about|aboutus|about-us|page-\d+|privacy|terms|faq|contact|contacts|careers|jobs|login|account|cart|checkout|search|tag|author|media|press|events?)$/i;
const POLICY_LINK = /deliver|shipping|მიწოდ|terms|condition|წესები|return|refund|დაბრუნ|faq|contact|კონტაქტ|ფილიალ|payment|გადახდ|about/i;

function robotsSummary(txt: string) {
  const groups: { agents: string[]; rules: string[] }[] = [];
  let cur: { agents: string[]; rules: string[] } | null = null;
  const sitemaps: string[] = [];
  const contentSignals: string[] = [];
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === "sitemap") sitemaps.push(val);
    else if (key === "content-signal") contentSignals.push(val); // the site's stated terms of use, e.g. "search=yes"
    else if (key === "user-agent") { if (!cur || cur.rules.length) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(val); }
    else if ((key === "disallow" || key === "allow") && cur && val) cur.rules.push(`${key === "allow" ? "Allow" : "Disallow"}: ${val}`);
  }
  const star = groups.filter(g => g.agents.includes("*")).flatMap(g => g.rules);
  // Every named crawler that is shut out completely, plus whether ours is.
  const fullyBlocked = [...new Set(groups.filter(g => g.rules.includes("Disallow: /")).flatMap(g => g.agents))];
  const ours = fullyBlocked.some(a => a === "*" || a.toLowerCase() === BOT_NAME.toLowerCase());
  return { sitemaps, rules_for_everyone: star, crawlers_fully_blocked: fullyBlocked, our_crawler_blocked: ours, content_signals: contentSignals };
}

function pickSamples(urls: string[], n: number): string[] {
  // Leaf URLs (not a prefix of another URL), spread across the busiest first path segments.
  const sorted = [...new Set(urls)].sort();
  const leaves = sorted.filter((u, i) => !(sorted[i + 1] ?? "").startsWith(u.endsWith("/") ? u : u + "/"));
  const bySeg = new Map<string, string[]>();
  for (const u of leaves) {
    const seg = new URL(u).pathname.split("/").filter(Boolean)[0] ?? "";
    if (!seg || CONTENT_SEGMENTS.test(seg)) continue;
    bySeg.set(seg, [...(bySeg.get(seg) ?? []), u]);
  }
  const segs = [...bySeg.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, Math.ceil(n / 2));
  const out: string[] = [];
  for (let round = 0; out.length < n && round < 4; round++)
    for (const [, list] of segs) if (list[Math.floor((round + 0.5) * list.length / 4)] && out.length < n) out.push(list[Math.floor((round + 0.5) * list.length / 4)]);
  return [...new Set(out)];
}

export async function analyzeSite(inputUrl: string, sampleCount = 8) {
  const origin = new URL(inputUrl.startsWith("http") ? inputUrl : `https://${inputUrl}`).origin;
  const robotsPage = await fetchPage(`${origin}/robots.txt`, { ttlHours: 24 }).catch(() => null);
  const robots = robotsSummary(robotsPage?.status === 200 ? robotsPage.body : "");

  // Sitemaps: from robots.txt, else the usual places.
  const candidates = robots.sitemaps.length ? robots.sitemaps : [`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`];
  let sitemapUsed: string[] = [];
  let urls: string[] = [];
  let langHint: string | undefined;
  for (const s of candidates) {
    const got = await sitemapUrls(s).catch(() => []);
    if (got.length) {
      sitemapUsed.push(s); urls.push(...got);
      const raw = await fetchPage(s, { ttlHours: 24 }).catch(() => null);
      const en = raw?.body.match(/hreflang="en"\s+href="([^"]+)"/);
      if (en) { const u = new URL(unescapeHtml(en[1])); langHint = u.search ? u.search.slice(1) : u.pathname.split("/")[1] === "en" ? "path:/en/" : undefined; }
    }
  }
  urls = urls.filter(u => { try { return new URL(u).origin === origin; } catch { return false; } });

  // Homepage: links for sites without a sitemap, and policy pages either way.
  const home = await fetchPage(`${origin}/`, { ttlHours: 24 });
  const homeLinks = [...home.body.matchAll(/<a\b[^>]*href="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/gi)]
    .map(m => { try { return { url: new URL(unescapeHtml(m[1]), origin).toString(), text: stripTags(m[2]).slice(0, 60) }; } catch { return null; } })
    .filter((l): l is { url: string; text: string } => !!l && l.url.startsWith(origin));
  if (!urls.length) urls = homeLinks.map(l => l.url.split("#")[0]);
  const policyPages = [...new Map(homeLinks.filter(l => POLICY_LINK.test(l.url + " " + l.text)).map(l => [l.url, l])).values()].slice(0, 12);

  // URL shape.
  const segCount = new Map<string, number>();
  for (const u of urls) { const s = new URL(u).pathname.split("/").filter(Boolean)[0] ?? "(root)"; segCount.set(s, (segCount.get(s) ?? 0) + 1); }
  const topSegments = [...segCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20);

  // Read sample pages.
  const sampleUrls = pickSamples(urls.map(u => u.split("?")[0]), sampleCount);
  const samples = [];
  for (const u0 of sampleUrls) {
    const u = langHint && !langHint.startsWith("path:") ? `${u0}${u0.includes("?") ? "&" : "?"}${langHint}` : u0;
    if (!(await allowedByRobots(u))) { samples.push({ url: u, blocked_by_robots: true }); continue; }
    const p = await fetchPage(u).catch((e: Error) => ({ status: 0, body: "", error: e.message }));
    const ld = p.status === 200 ? jsonLdProducts(p.body)[0] : undefined;
    const offer = ld ? firstOffer(ld) : {};
    samples.push({
      url: u, status: p.status,
      product_jsonld: !!ld,
      jsonld: ld ? { name: ld.name, sku: ld.sku, brand: typeof ld.brand === "string" ? ld.brand : ld.brand?.name, price: toPrice(offer.price), currency: offer.priceCurrency, in_stock: inStockFrom(offer.availability), images: [].concat(ld.image ?? []).length } : undefined,
      og_title: p.status === 200 ? metaContent(p.body, "og:title") : undefined,
      label_value_pairs: p.status === 200 ? labelValuePairs(p.body).slice(0, 25) : [],
    });
  }

  // Draft recipe from the evidence.
  const productSamples = samples.filter((s: any) => s.product_jsonld);
  const catalogSegs = topSegments.filter(([s, n]) => n >= 10 && s !== "(root)" && !CONTENT_SEGMENTS.test(s)).map(([s]) => s);
  const labelCounts = new Map<string, number>();
  for (const s of productSamples as any[]) for (const [l] of s.label_value_pairs) labelCounts.set(l, (labelCounts.get(l) ?? 0) + 1);
  const commonLabels = [...labelCounts.entries()].filter(([, n]) => n >= Math.max(1, Math.ceil(productSamples.length / 2))).map(([l]) => l);
  const ogBetter = (productSamples as any[]).some(s => s.og_title && s.jsonld?.name && s.og_title.length > String(s.jsonld.name).length && s.og_title.includes(String(s.jsonld.name).split(" ")[0]));
  const pathSegs = [...new Set((productSamples as any[]).flatMap(s => new URL(s.url).pathname.split("/").filter(Boolean).slice(0, -1)))];

  const draft: Recipe = {
    merchant_id: new URL(origin).hostname.replace(/^www\./, "").split(".")[0].toLowerCase().replace(/[^a-z0-9-]/g, ""),
    website: origin,
    discovery: {
      ...(sitemapUsed.length ? { sitemaps: sitemapUsed } : { listing: { url_template: `${origin}/products?page={page}`, link_pattern: "href=\"(/products/\\d+[^\"]*)\"", max_pages: 200 } }),
      include: catalogSegs.length ? [`^/(${catalogSegs.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})/`] : [],
      exclude: [],
      drop_prefix_pages: sitemapUsed.length > 0,
      ...(langHint && !langHint.startsWith("path:") ? { url_query: langHint } : {}),
    },
    fields: { title: ogBetter ? ["og:title", "jsonld.name"] : ["jsonld.name", "og:title"] },
    attributes: Object.fromEntries(commonLabels.map(l => [l, l.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "")])),
    category: { base: [], exact: Object.fromEntries(pathSegs.map(s => [s, "TODO: English word or remove"])) },
    currency_default: (productSamples as any[])[0]?.jsonld?.currency || "GEL",
  };

  return {
    origin,
    robots,
    sitemap: { used: sitemapUsed, urls: urls.length, english_version: langHint ?? "not found" },
    top_path_segments: topSegments,
    samples,
    product_pages_in_sample: `${productSamples.length} of ${samples.length}`,
    policy_pages: policyPages,
    draft_recipe: draft,
    next_steps: [
      "Check the samples: do product pages have JSON-LD with price and stock? If none do: a Shopify shop → discovery.feed {kind:'shopify'}; otherwise add recipe.page patterns (regexes on the HTML; read_page with html_around shows the raw HTML around a price or label).",
      "Edit draft_recipe: merchant_id, include/exclude, attribute keys (English, snake_case), category words (translate URL segments; use prefix/suffix for compound segments). Remove TODOs.",
      "read_page the delivery/terms pages in policy_pages, then save_merchant.",
      "save_recipe, then test_recipe and compare 3 products with the live pages.",
      "start_import, check import_status, then get_connection.",
    ],
  };
}
