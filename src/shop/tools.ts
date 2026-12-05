// Shopper-side tools. Read-only over the catalog; checkout hands the buyer to the shop's own page.
// Tool names follow the UCP shopping vocabulary (search_catalog, get_product, create_checkout)
// so agents that already shop elsewhere recognise them.

import type { Merchant, Product } from "../catalog/schema.ts";
import { ToolError } from "../mcp/rpc.ts";
import { buildCheckout } from "./checkout.ts";
import { checkLiveAll } from "./live.ts";
import { searchProducts } from "./search.ts";
import { paymentStatus, paymentStatusForCheckout, startPayment } from "../pay/orders.ts";

export interface Ctx { products: Product[]; merchants: Merchant[]; scope?: string }

// How the recommendation should read, repeated in results because clients cache the server instructions.
const WRITING = "Write it for a non-expert, in the buyer's language: short and plain, about 150–200 words. One sentence answering the request, one bullet per pick (linked name, price, shop, what it's like, who it suits), your top pick and why, then one line on delivery and how to buy. No tables, ids or technical words.";

// After the cards: the answer the buyer reads is the text written before show_products, and the cards
// sit below it. Models tend to answer again under the cards, which puts the cards in the middle.
const SHOWN = "Your text before this call is visible to the buyer, and these cards sit right below it, where they can add to a basket, choose delivery or pickup, and pay. Your reply is complete: end your turn now, with no further text. Anything you write now would appear under the cards and repeat your answer. If the buyer uses the basket, it reaches you as context next turn.";

// What the cards need to know about a shop: its name, free delivery threshold in Tbilisi, 18+.
function shopInfo(m: Merchant) {
  const free = m.delivery.find(d => /tbilisi/i.test(d.area) && d.free_over_gel != null)?.free_over_gel;
  return { name: m.name, ...(free != null ? { free_over_gel: free } : {}), ...(m.age_restricted ? { age_restricted: true } : {}) };
}

// Attribute keys that say most about a product, where today's shops have them; any other key a shop
// gives follows, so a new kind of shop's details show up too.
const TELLING = ["grape", "region", "vintage", "volume", "colour", "technology", "publisher", "year", "language", "isbn", "flowers", "colours", "stems", "arrangement", "includes", "occasion"];

function summary(p: Product) {
  const a = p.attributes;
  const keys = [...TELLING.filter(k => a[k]), ...Object.keys(a).filter(k => a[k] && !TELLING.includes(k))].slice(0, 8);
  const key = keys.map(k => `${k}: ${String(a[k]).slice(0, 60)}`).join(", ");
  return {
    id: p.id, merchant_id: p.merchant_id, title: p.title, ...(p.title_en && p.title_en !== p.title ? { title_en: p.title_en } : {}),
    brand: p.brand, category: p.category, price: p.price, in_stock: p.in_stock, details: key || undefined, url: p.url,
    image: p.images[0],
  };
}

export const TOOLS = {
  search_catalog: {
    description: "Search products from Georgian shops' own websites (the shops and their catalog languages are in the server instructions; get_merchant says what each sells). Understands English and Georgian in either script, and small typos; the shop's catalog language still works best. Returns text for you to compare, with `total` matches and `facets` (price range, categories, shops); to show the buyer cards, call show_products with your final picks. Prices are what the shop's site showed at the time in `fetched_at`.",
    inputSchema: { type: "object", properties: {
      query: { type: "string", description: "free text in English or Georgian: what the buyer wants, a product name, a brand or a product code" },
      merchant_id: { type: "string", description: "limit to one shop (the ids are in the server instructions)" },
      category: { type: "string", description: "a category word as the shop uses it (get_merchant lists each shop's categories)" },
      attributes: { type: "object", description: "filters on product attributes, e.g. {\"colour\": \"red\", \"year\": \">=2020\"}. Text matches if it contains the value; numbers accept <, <=, >, >=. get_merchant lists a shop's attribute keys (some shops also carry English tags whatever their catalog language)." },
      min_price: { type: "number" }, max_price: { type: "number", description: "in the product's currency (usually GEL). With both min and max, products near the middle come first" },
      in_stock_only: { type: "boolean", description: "default true" },
      sort: { type: "string", enum: ["relevance", "price_low", "price_high", "vintage_old", "vintage_new"], description: "default relevance; vintage_* only for products that have a vintage" },
      limit: { type: "number", description: "default 10, max 30" },
      offset: { type: "number", description: "skip this many results, for the next page" } } },
    run(ctx: Ctx, a: any) {
      const r = searchProducts(ctx.products, a);
      const inStockOnly = a.in_stock_only !== false;
      // Nothing found: say why it might be, so the assistant can retry well instead of guessing.
      const searched = ctx.merchants.filter(m => !a.merchant_id || m.id === a.merchant_id);
      const hint = r.total ? undefined :
        "No matches. Try fewer words or filters, or keywords in each shop's catalog language: " +
        searched.map(m => `${m.id} = ${m.catalog_language ?? "unknown"}`).join("; ") + (inStockOnly ? " (in_stock_only is on)." : ".");
      const shops = new Set([...r.hits.map(p => p.merchant_id), ...r.facets.shops.map(([id]) => id)]);
      return {
        count: r.hits.length,
        total: r.total,
        ...(Number(a.offset) ? { offset: Number(a.offset) } : {}),
        results: r.hits.map(summary),
        shops: Object.fromEntries(ctx.merchants.filter(m => shops.has(m.id)).map(m => [m.id, m.name])),
        facets: r.facets,
        ...(r.expanded && Object.keys(r.expanded).length ? { also_matched: r.expanded } : {}),
        ...(hint ? { hint } : {}),
        // Repeated in every result because clients cache tool descriptions: the buyer should read
        // the answer first and see the cards below it, and a chat draws the cards where they're called.
        ...(r.total ? { next: "Order of your reply: text first, cards last. Read your 3–5 picks with get_product (and get_merchant for delivery), write your whole recommendation (the buyer sees it), and only then call show_products as the very last step; after it, end your turn without another message. " + WRITING } : {}),
      };
    },
  },

  show_products: {
    description: "Show the buyer your 3–5 best picks as product cards with a basket and checkout (delivery or pickup, then payment). Call it ONCE, as the LAST step of your reply, after you've written your whole recommendation (read each pick's details with get_product first). The text you write before this call is shown to the buyer, and the cards appear right below it. Best first; not for intermediate searches. After it, end your turn: no second message, no summary.",
    inputSchema: { type: "object", required: ["ids"], properties: {
      ids: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 5, description: "product ids from search_catalog, best first (3–5)" },
      reasons: { type: "array", items: { type: "string" }, maxItems: 5, description: "one short line per id, same order, saying why it's a pick, shown on its card, in the buyer's language and plain words, e.g. 'Best value', 'Arrives today', 'Lightest of the three'. At most ~40 characters each." },
      heading: { type: "string", description: "short heading for the cards, in the buyer's language, e.g. 'Gifts under 50 ₾'" },
      layout: { type: "string", enum: ["cards", "compare"], description: "'compare' shows the picks side by side, attribute by attribute (use it when the buyer asks to compare); default 'cards'" },
      search: { type: "object", description: "the search_catalog arguments that found these picks (query, merchant_id, category, min_price, max_price), so the buyer can browse all the matches" } } },
    run(ctx: Ctx, a: any) {
      const ids: string[] = (Array.isArray(a.ids) ? a.ids : [a.ids]).filter(Boolean).slice(0, 5);
      const reasons: unknown[] = Array.isArray(a.reasons) ? a.reasons : [];
      const picks = ids.map((id, i) => ({ p: ctx.products.find(p => p.id === id), reason: reasons[i] ? String(reasons[i]).slice(0, 80) : undefined }))
        .filter((x): x is { p: Product; reason: string | undefined } => !!x.p);
      if (!picks.length) throw new ToolError("NOT_FOUND", "None of those ids are in the catalog. Use ids returned by search_catalog.");
      const shown = new Set(picks.map(x => x.p.merchant_id));
      const s = a.search && typeof a.search === "object" ? a.search : undefined;
      return {
        picks: true,
        heading: a.heading ? String(a.heading).slice(0, 80) : undefined,
        layout: a.layout === "compare" ? "compare" : "cards",
        count: picks.length,
        // What the cards draw (attributes feed the compare view). The written recommendation came
        // from get_product before this call, so the shop's long description isn't needed here.
        results: picks.map(({ p, reason }) => ({
          ...summary(p),
          ...(reason ? { reason } : {}),
          attributes: p.attributes,
        })),
        shops: Object.fromEntries(ctx.merchants.filter(m => shown.has(m.id)).map(m => [m.id, m.name])),
        merchants: Object.fromEntries(ctx.merchants.filter(m => shown.has(m.id)).map(m => [m.id, shopInfo(m)])),
        ...(s ? { search: searchEcho(ctx, s) } : {}),
        next: SHOWN,
      };
    },
    // The model reads only this (the cards get the data above): a short list and a clear stop, so it
    // doesn't answer a second time under the cards.
    modelText: (out: any) => [
      `Shown to the buyer as ${out.count} product card${out.count === 1 ? "" : "s"}, directly below the text you wrote before this call:`,
      ...out.results.map((r: any, i: number) => `${i + 1}. ${r.title} — ${r.price.amount} ${r.price.currency === "GEL" ? "₾" : r.price.currency}, ${out.shops[r.merchant_id] ?? r.merchant_id}${r.reason ? ` (${r.reason})` : ""}`),
      SHOWN,
    ].join("\n"),
  },

  check_availability: {
    description: "Check products right now on the shop's own website: the current price and whether it's in stock, compared with our catalog. Use it when the buyer asks whether something is still available or still costs the same. create_checkout already does this for the items it prepares.",
    inputSchema: { type: "object", required: ["ids"], properties: {
      ids: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 8, description: "product ids from search_catalog" } } },
    openWorld: true,
    async run(ctx: Ctx, a: any) {
      const ids: string[] = (Array.isArray(a.ids) ? a.ids : [a.ids]).filter(Boolean).slice(0, 8);
      const ps = ids.map(id => ctx.products.find(p => p.id === id)).filter((p): p is Product => !!p);
      if (!ps.length) throw new ToolError("NOT_FOUND", "None of those ids are in the catalog. Use ids returned by search_catalog.");
      const live = await checkLiveAll(ps);
      return { checks: ps.map(p => ({ title: p.title, url: p.url, ...live.get(p.id)! })) };
    },
  },

  get_product: {
    description: "Everything known about one product: all attributes, images, description, product page, and when it was read from the shop's site.",
    inputSchema: { type: "object", required: ["id"], properties: { id: { type: "string", description: "from search_catalog" } } },
    run(ctx: Ctx, a: any) {
      const p = ctx.products.find(x => x.id === a.id);
      if (!p) throw new ToolError("NOT_FOUND", `No product ${a.id}`);
      return { ...p, merchant_name: ctx.merchants.find(m => m.id === p.merchant_id)?.name,
        next: "When you've read your picks, write your whole recommendation, then call show_products as the very last step (the cards appear below your text; after it, end your turn without another message). " + WRITING };
    },
  },

  get_merchant: {
    description: "A shop's delivery prices and times, payment, age restrictions, contact and policy links.",
    inputSchema: { type: "object", required: ["merchant_id"], properties: { merchant_id: { type: "string" } } },
    run(ctx: Ctx, a: any) {
      const m = ctx.merchants.find(x => x.id === a.merchant_id);
      if (!m) throw new ToolError("NOT_FOUND", `No merchant ${a.merchant_id}`);
      const mine = ctx.products.filter(p => p.merchant_id === m.id);
      const count = (xs: string[]) => Object.entries(xs.reduce<Record<string, number>>((acc, x) => ((acc[x] = (acc[x] ?? 0) + 1), acc), {})).sort((a, b) => b[1] - a[1]);
      return {
        ...m,
        products_in_catalog: mine.length,
        in_stock: mine.filter(p => p.in_stock).length,
        categories: count(mine.flatMap(p => p.category)).slice(0, 20),
        attribute_keys: count(mine.flatMap(p => Object.keys(p.attributes))).map(([k]) => k),
        last_read: mine.map(p => p.source.fetched_at).sort().at(-1),
      };
    },
  },

  create_checkout: {
    description: "Prepare the order. Returns, per shop: the items with price and stock checked live on the shop's own site, the delivery cost and an arrival estimate for the buyer's city, whether the shop offers pickup and where, the details the shop's checkout asks for, totals across shops, and how to finish: payment, the shop's own product pages, or a ready-written WhatsApp order for shops that take orders on WhatsApp (the buyer presses send). The buyer sees it as an order card below your text, where they choose delivery or pickup, fill in the shop's details and continue to payment: call it last, after a sentence or two on what you're preparing. Nothing is ordered or charged by this tool.",
    inputSchema: { type: "object", required: ["items"], properties: {
      items: { type: "array", items: { type: "object", required: ["id"], properties: { id: { type: "string" }, quantity: { type: "number" } } } },
      delivery_area: { type: "string", description: "city, or Tbilisi district, in English or Georgian: 'Tbilisi', 'Vake, Tbilisi', 'Batumi', 'ქუთაისი'. Ask the buyer if you don't know (not needed for pickup)." },
      fulfilment: { type: "string", enum: ["delivery", "pickup"], description: "default 'delivery'. 'pickup' only if the buyer wants to collect it and the shop offers pickup (get_merchant: pickup); it's free. The buyer can also switch in the order card." },
      pickup_point: { type: "number", description: "for pickup: which of the shop's pickup points (0 = the first), when the buyer chose one" },
      deliver_at: { type: "string", description: "when, in the buyer's words, e.g. 'today 19:00', 'Saturday morning'" },
      recipient: { type: "object", description: "for a gift sent to someone else: who receives it. Only what the buyer told you.", properties: { name: { type: "string" }, phone: { type: "string" }, address: { type: "string" } } },
      card_message: { type: "string", description: "text for a card that goes with a gift" },
      note: { type: "string", description: "anything else for the shop" },
      verify: { type: "boolean", description: "default true: re-read each product page on the shop's site now (adds a few seconds). Set false only to redo a checkout you just verified." } } },
    openWorld: true,
    run: (ctx: Ctx, a: any) => buildCheckout(ctx.products, ctx.merchants, a),
  },

  // Paying from the buyer's bank account (open banking). Listed only when payments are on (data/payments.json).
  start_payment: {
    description: "Pay one shop from the buyer's bank account (open banking): creates the order and returns approve_url, a payment page where the BUYER chooses their bank (if more than one is connected) and approves the payment there; the money goes straight from their account to the shop's, and the bank sends them back to a 'paid' page. Use the shop's pay.token from create_checkout (pay.available must be true), unchanged. Needs the buyer's name, phone and delivery address for the shop: ask if you don't have them, never invent them. Shops with an age limit: only pass age_confirmed true if the buyer said they're old enough. The buyer sees the approval button and the payment status in a card below your text. Calling it again with the same token returns the same order. Never ask for card numbers, bank logins or one-time codes.",
    inputSchema: { type: "object", required: ["checkout_token", "payer"], properties: {
      checkout_token: { type: "string", description: "pay.token of one shop from create_checkout" },
      payer: { type: "object", required: ["name", "phone", "address"], description: "who the shop delivers to and calls", properties: { name: { type: "string" }, phone: { type: "string" }, address: { type: "string", description: "delivery address, with city" } } },
      deliver_at: { type: "string", description: "when, in the buyer's words" },
      note: { type: "string", description: "anything else for the shop (card text for a gift, etc.)" },
      age_confirmed: { type: "boolean", description: "shops with an age limit: true only if the buyer confirmed they're old enough" } } },
    openWorld: true,
    writes: true,
    run: (ctx: Ctx, a: any) => startPayment(ctx.products, ctx.merchants, a),
  },

  get_payment_status: {
    description: "Whether the buyer has approved a payment started with start_payment: awaiting approval, paid (with the bank's reference), or failed/declined/expired and why. Give order_id, or a shop's pay.token to find the latest order made from that checkout.",
    inputSchema: { type: "object", properties: {
      order_id: { type: "string", description: "from start_payment, e.g. ORD-1A2B3C4D" },
      checkout_token: { type: "string", description: "a shop's pay.token from create_checkout, instead of order_id" } } },
    run: (_ctx: Ctx, a: any) => {
      if (a.order_id) return paymentStatus(a.order_id);
      if (a.checkout_token) return paymentStatusForCheckout(a.checkout_token);
      throw new ToolError("MISSING_ID", "Give order_id (from start_payment) or checkout_token.");
    },
  },
} satisfies Record<string, { description: string; inputSchema: any; openWorld?: boolean; writes?: boolean; run: (ctx: Ctx, a: any) => any; modelText?: (out: any) => string }>;

/** Tools that exist only when payments are on. */
export const PAYMENT_TOOLS = new Set(["start_payment", "get_payment_status"]);

// The search a set of picks came from, with how many matches it has, for the cards' "See all".
function searchEcho(ctx: Ctx, s: any) {
  const keep = ["query", "merchant_id", "category", "min_price", "max_price", "in_stock_only"];
  const args = Object.fromEntries(Object.entries(s).filter(([k, v]) => keep.includes(k) && v !== undefined && v !== null && v !== ""));
  return { ...args, total: searchProducts(ctx.products, { ...args, limit: 1 }).total };
}
