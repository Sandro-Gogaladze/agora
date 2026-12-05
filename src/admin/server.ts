// ADMIN MCP (private, local): paste a shop's website into the onboarding assistant and
// it becomes an agent-ready MCP.
//
//   node src/admin/server.ts
//
// The assistant drives the flow below with these tools. The judgment steps (what is a
// product page, what the labels mean, the delivery rules) happen once per shop; the
// repetitive work (reading thousands of pages politely) is code.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { serveStdio, ToolError, type ToolDef } from "../mcp/stdio.ts";
import { analyzeSite } from "./analyze.ts";
import { fetchPage } from "../lib/http.ts";
import { textLines } from "../lib/extract.ts";
import { loadRecipe, saveRecipe, recipeImporter, type Recipe } from "../importer/recipe.ts";
import { runImport, readJob, isRunning } from "../importer/jobs.ts";
import { loadCatalog, loadMerchants } from "../catalog/store.ts";
import type { Merchant, Product } from "../catalog/schema.ts";
import { DATA, ROOT } from "../lib/paths.ts";

const MERCHANTS_FILE = join(DATA, "merchants.json");
const needRecipe = (id: string): Recipe => {
  const r = loadRecipe(id);
  if (!r) throw new ToolError("NO_RECIPE", `No recipe for ${id}. Run analyze_site, then save_recipe.`);
  return r;
};

function coverage(products: Product[]) {
  const n = products.length || 1;
  const pct = (k: number) => `${Math.round((k / n) * 100)}%`;
  const attrKeys = [...new Set(products.flatMap(p => Object.keys(p.attributes)))];
  return {
    products: products.length,
    title: pct(products.filter(p => p.title).length),
    price: pct(products.filter(p => p.price.amount > 0).length),
    stock_known: pct(products.filter(p => p.in_stock !== null).length),
    in_stock: pct(products.filter(p => p.in_stock).length),
    brand: pct(products.filter(p => p.brand).length),
    images: pct(products.filter(p => p.images.length).length),
    category_beyond_base: pct(products.filter(p => p.category.length > 1).length),
    attributes: Object.fromEntries(attrKeys.map(k => [k, pct(products.filter(p => p.attributes[k]).length)])),
  };
}

const str = (description: string) => ({ type: "string", description });

const tools: Record<string, ToolDef> = {
  analyze_site: {
    description: "Step 1. Study a shop's website: robots.txt, sitemap, URL structure, a sample of pages (is there product structured data? which spec labels?), and policy pages. Returns the evidence and a DRAFT recipe for you to review and fix.",
    inputSchema: { type: "object", required: ["url"], properties: { url: str("the shop's website, e.g. https://8000vintages.ge"), samples: { type: "number", description: "pages to sample, default 8" } } },
    run: (a) => analyzeSite(a.url, Math.min(Number(a.samples) || 8, 16)),
  },

  read_page: {
    description: "Read one page's visible text (for delivery terms, returns, payment, or to inspect a product page). With html_around, returns the raw HTML around that text instead (to write recipe.page patterns for a site without product markup). Polite: obeys robots.txt and caches.",
    inputSchema: { type: "object", required: ["url"], properties: { url: str("absolute URL"), max_chars: { type: "number", description: "default 6000" }, html_around: str("optional: text to find in the raw HTML, e.g. the price as shown ('8,90') or a label ('ISBN'); returns up to 3 snippets") } },
    run: async (a) => {
      const p = await fetchPage(a.url);
      if (a.html_around) {
        const snippets: string[] = [];
        for (let i = p.body.indexOf(a.html_around); i >= 0 && snippets.length < 3; i = p.body.indexOf(a.html_around, i + 1200))
          snippets.push(p.body.slice(Math.max(0, i - 800), i + 800).replace(/\s+/g, " "));
        return { url: p.url, status: p.status, html_around: a.html_around, found: snippets.length, snippets };
      }
      const text = textLines(p.body).join("\n");
      const max = Math.min(Number(a.max_chars) || 6000, 20000);
      return { url: p.url, status: p.status, chars: text.length, text: text.slice(0, max) + (text.length > max ? "\n…(truncated)" : "") };
    },
  },

  save_merchant: {
    description: "Step 2. Save the shop's facts that every buyer needs: what it sells, delivery areas/prices/times, payment, age restriction, checkout hand-off, policy links. Only facts read from the site. Creates or replaces the entry.",
    inputSchema: { type: "object", required: ["merchant"], properties: { merchant: { type: "object", description: "Merchant object: id, name, name_ka?, website, sells, city, languages[], catalog_language (language of the imported titles and attributes, e.g. English when the recipe reads the English pages), age_restricted? {min_age, note}, delivery[] {area, price_gel|null, free_over_gel?, eta, note?}, payment[], checkout {kind:'product_page', cart_url?, note?}, contact?, policies? {name: url}" } } },
    run: (a) => {
      const m = a.merchant as Merchant;
      for (const k of ["id", "name", "website", "sells", "city"] as const) if (!m?.[k]) throw new ToolError("INVALID", `merchant.${k} is required`);
      if (!Array.isArray(m.delivery) || !m.delivery.length) throw new ToolError("INVALID", "merchant.delivery needs at least one rule");
      m.checkout = m.checkout ?? { kind: "product_page" };
      m.languages = m.languages ?? [];
      m.payment = m.payment ?? [];
      const all = existsSync(MERCHANTS_FILE) ? loadMerchants().filter(x => x.id !== m.id) : [];
      writeFileSync(MERCHANTS_FILE, JSON.stringify([...all, m], null, 2));
      return { saved: m.id, merchants: all.length + 1 };
    },
  },

  save_recipe: {
    description: "Step 3. Save the recipe that tells the importer where product pages are and how to read them (start from analyze_site's draft_recipe, fixed by you). merchant_id must match save_merchant.",
    inputSchema: { type: "object", required: ["recipe"], properties: { recipe: { type: "object", description: "Recipe: merchant_id, website, discovery {sitemaps[] | listing {url_template with {page}, link_pattern regex, max_pages} | feed {kind:'shopify'} | ids {url_template with {id}, from, to} (product numbers, newest first, when listings load by script), include[], exclude[], drop_prefix_pages, url_query}, fields {title[], title_strip}, attributes {page label: key} ({} = none), page (sites without JSON-LD: regexes on the HTML, first capture group; categories also applies to JSON-LD pages) {title?, price, regular_price?, in_stock?, out_of_stock?, sku?, image?, description?, categories? (captured text split on spaces → slugs mapped like URL segments), attributes {key: regex}}, category {base[], base_by_first_segment, exact, prefix, suffix, by_attribute [{attribute: our key, match?: regex, add: words}], by_title [{match: regex, add: words}], by_type {feed product type: words}, fallback[]}, vocab (data/vocab name, e.g. 'flowers'), currency_default" } } },
    run: (a) => {
      const r = a.recipe as Recipe;
      if (JSON.stringify(r).includes("TODO")) throw new ToolError("INVALID", "The recipe still contains TODO placeholders. Replace or remove them.");
      saveRecipe(r);
      return { saved: r.merchant_id, next: "test_recipe" };
    },
  },

  test_recipe: {
    description: "Step 4. Dry run: find all product URLs with the recipe and read a small, evenly spread sample. Returns the parsed products, what was skipped and field coverage. Compare a few with the live pages before importing.",
    inputSchema: { type: "object", required: ["merchant_id"], properties: { merchant_id: str("id"), sample: { type: "number", description: "pages to read, default 6, max 15" } } },
    run: async (a) => {
      const imp = recipeImporter(needRecipe(a.merchant_id));
      const urls = await imp.discover(100000);
      const n = Math.min(Number(a.sample) || 6, 15, urls.length);
      const picks = Array.from({ length: n }, (_, i) => urls[Math.floor((i + 0.5) * urls.length / n)]);
      const products: Product[] = [], skipped: { url: string; reason: string }[] = [];
      for (const u of picks) {
        try {
          const p = await fetchPage(u);
          if (imp.parseMany) { // a feed page: show a spread of its products
            const many = p.status === 200 ? imp.parseMany(u, p.body, p.fetchedAt) : [];
            if (many.length) products.push(...many.filter((_, i) => i % Math.ceil(many.length / 5) === 0));
            else skipped.push({ url: u, reason: p.status === 200 ? "no products in this feed page" : `HTTP ${p.status}` });
            continue;
          }
          const prod = p.status === 200 ? imp.parse(u, p.body, p.fetchedAt) : null;
          if (prod) products.push(prod); else skipped.push({ url: u, reason: p.status === 200 ? "no product data on page" : `HTTP ${p.status}` });
        } catch (e: any) { skipped.push({ url: u, reason: e.message }); }
      }
      return { product_urls_found: urls.length, est_import_minutes: Math.ceil(urls.length / 60), sample: products, skipped, coverage: coverage(products) };
    },
  },

  start_import: {
    description: "Step 5. Import every product page in the background (about 1 page per second, to be polite). Returns at once; check with import_status. Products become searchable as they're saved (every 25 pages).",
    inputSchema: { type: "object", required: ["merchant_id"], properties: { merchant_id: str("id"), limit: { type: "number", description: "max product pages, default all" } } },
    run: (a) => {
      const id = a.merchant_id;
      if (isRunning(id)) return { already_running: readJob(id) };
      if (!loadMerchants().some(m => m.id === id)) throw new ToolError("NO_MERCHANT", `Save the merchant first (save_merchant ${id}).`);
      const imp = recipeImporter(needRecipe(id));
      runImport(imp, Number(a.limit) || 100000).catch(() => {});
      return { started: id, check: "import_status" };
    },
  },

  import_status: {
    description: "Progress of the latest import for a merchant, plus field coverage of what's in the catalog so far.",
    inputSchema: { type: "object", required: ["merchant_id"], properties: { merchant_id: str("id") } },
    run: (a) => {
      const job = readJob(a.merchant_id);
      if (!job) throw new ToolError("NO_JOB", `No import has run for ${a.merchant_id}.`);
      const running = isRunning(a.merchant_id);
      return { ...job, running, note: !running && job.state !== "done" && job.state !== "failed" ? "Stopped before finishing (no progress for 2+ minutes). Start it again with start_import." : undefined, catalog: coverage(loadCatalog(a.merchant_id)) };
    },
  },

  get_connection: {
    description: "Step 6. How a buyer's assistant connects to this merchant's own MCP (and to the all-shops MCP). Use when the catalog is ready.",
    inputSchema: { type: "object", required: ["merchant_id"], properties: { merchant_id: str("id") } },
    run: (a) => {
      const id = a.merchant_id;
      const server = join(ROOT, "src", "shop", "local.ts");
      return {
        merchant_id: id,
        products_in_catalog: loadCatalog(id).length,
        tools_for_buyers: ["search_catalog", "get_product", "get_merchant", "create_checkout"],
        hosted_urls: { this_shop: `https://<host>/m/${id}/mcp`, all_shops: "https://<host>/mcp", note: "Add as a custom MCP connector. See docs/HOSTING.md." },
        local_mcp_client_config: { mcpServers: { [`shop-${id}`]: { command: process.execPath, args: [server, "--merchant", id] }, "shops-georgia": { command: process.execPath, args: [server] } } },
      };
    },
  },

  list_merchants: {
    description: "All merchants: whether they have a recipe, products in the catalog, latest import.",
    inputSchema: { type: "object", properties: {} },
    run: () => loadMerchants().map(m => ({ id: m.id, name: m.name, website: m.website, recipe: !!loadRecipe(m.id), products: loadCatalog(m.id).length, import: readJob(m.id)?.state ?? "never" })),
  },
};

serveStdio({
  name: "agent-ready-admin",
  version: "0.2.0",
  instructions: [
    "You turn a shop's website into an agent-ready MCP. When the user pastes a website:",
    "1. analyze_site(url). Read the samples. If product pages have no JSON-LD product data: for a Shopify shop use discovery.feed {kind:'shopify'}; otherwise write recipe.page patterns from read_page with html_around (e.g. the price as shown), anchored to the product's own block so related items don't match.",
    "2. read_page the delivery/terms/payment pages from policy_pages, then save_merchant with facts from those pages only (mark anything unknown as 'to confirm').",
    "3. Fix the draft_recipe: a short lowercase merchant_id; include/exclude so only product pages match; English snake_case attribute keys; translate URL segments into English category words (use prefix/suffix for compound segments). Then save_recipe.",
    "4. test_recipe. Check coverage and compare 2–3 sample products against read_page of the live page. Fix the recipe and repeat until it's right.",
    "5. start_import (tell the user how long it will take), then import_status when asked.",
    "6. get_connection, and tell the user how buyers' assistants connect.",
    "Never invent data. Be polite to the site: everything goes through the cached, robots-respecting fetcher.",
  ].join("\n"),
  tools,
});
