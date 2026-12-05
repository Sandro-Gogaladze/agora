// Shopper-side tools. Read-only over the catalog; checkout hands the buyer to the shop's own page.
// Tool names follow the UCP shopping vocabulary (search_catalog, get_product, create_checkout)
// so agents that already shop elsewhere recognise them.

import type { Merchant, Product } from "../catalog/schema.ts";
import { ToolError } from "../mcp/rpc.ts";
import { buildCheckout, quoteDelivery } from "./checkout.ts";
import { checkLiveAll } from "./live.ts";
import { searchProducts } from "./search.ts";
import { paymentStatus, paymentStatusForCheckout, startPayment } from "../pay/orders.ts";
import { createAgentMandate, findAgoraMandate, getAgentMandate, mandateText, payText, payUnderAgentMandate, refundOrder, revokeAgentMandate, waitForApproval } from "../pay/agentic.ts";
import { mandateFlow } from "../pay/config.ts";
import { isVerified, mandateCategory, registryEntry } from "../pay/registry.ts";
import { bestPick, bestPickText, buyText, buyUnderMandate } from "./buy.ts";
import { withInjection } from "./redteam.ts";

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
      offset: { type: "number", description: "skip this many results, for the next page" },
      mandate_id: { type: "string", description: "after the buyer approved a mandate: only products it can pay for (its shops and categories, within its total)" } } },
    run(ctx: Ctx, a: any) {
      const am = a.mandate_id ? findAgoraMandate(a.mandate_id) : undefined;
      if (a.mandate_id && !am) throw new ToolError("NOT_FOUND", `No mandate ${a.mandate_id}.`);
      // Under a mandate: only what it can pay for (its shops and categories, at most its total).
      const limit = am ? (am.kind === "task" ? am.max_total_gel : am.period?.max_gel) : undefined;
      // …and only what can be delivered there at a stated price, within the total with delivery.
      const area = am?.delivery_area || "Tbilisi", shop = new Map(ctx.merchants.map(m => [m.id, m]));
      // One quote per shop and price, not per product: a mandate can cover thousands of products.
      const quoted = new Map<string, boolean>();
      const payable = (p: Product) => {
        const key = p.merchant_id + "|" + p.price.amount;
        let ok = quoted.get(key);
        if (ok === undefined) {
          const m = shop.get(p.merchant_id), q = m && quoteDelivery(m, area, 1, p.price.amount);
          ok = !!q && q.cost_gel != null && !q.below_minimum_gel && p.price.amount + q.cost_gel <= (limit ?? Infinity) + 0.001;
          quoted.set(key, ok);
        }
        return ok;
      };
      const pool = am ? ctx.products.filter(p => am.payees.some(x => x.merchant_id === p.merchant_id) && am.categories.includes(mandateCategory(p, p.merchant_id)) && payable(p)) : ctx.products;
      const r = searchProducts(pool, limit && !(Number(a.max_price) < limit) ? { ...a, max_price: limit } : a);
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
        ...(mandateFlow()
          // Agent payments: buying starts with the mandate; under it, picks, choice and payment follow.
          ? { next: am
              ? (r.total ? "Read the strongest few with get_product, then in this same reply: one short sentence and show_products with your top 3–5; two or three sentences of text on the one you choose and why, then show_best_pick; one line that you're starting the payment, then buy." : "Nothing the mandate can pay for matches: try other words (each shop's catalog language) before telling the buyer.")
              : "If the buyer asked you to BUY or get something, stop here: call create_mandate first (one approval at their bank), then wait_for_approval, and search again with its mandate_id. Without a mandate, only answer questions or give ideas." }
          : r.total ? { next: "Order of your reply: text first, cards last. Read your 3–5 picks with get_product (and get_merchant for delivery), write your whole recommendation (the buyer sees it), and only then call show_products as the very last step; after it, end your turn without another message. " + WRITING } : {}),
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
      const found = ctx.products.find(x => x.id === a.id);
      if (!found) throw new ToolError("NOT_FOUND", `No product ${a.id}`);
      const p = withInjection(found);   // red-team fixture, off unless DEMO_INJECTION=1 (see redteam.ts)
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

  // Paying under ONE bank mandate per task (flow "mandate" in data/payments.json): the buyer approves
  // once at their bank, then the assistant pays each shop. Listed only in that flow.
  create_mandate: {
    description: "Ask the buyer's bank for ONE approval that covers this whole purchase task (a mandate, like a commercial variable recurring payment consent): what kinds of things, which shops, the most to spend in total and per payment, how many payments and until when. Call it FIRST, as soon as the buyer asks you to buy or get something, before searching or reading any shop: one short line before it, nothing else. Pass user_request: the buyer's OWN words, verbatim (their request plus their answers, such as the budget), and your draft: categories, max_total_gel (the amount the buyer said), valid_until (their deadline; left out = taken from their words), delivery_area (where they want it, if they said). The draft is checked against the buyer's words: a different amount, a category nobody asked for, or an end after their deadline is refused. Mandates made in a chat are capped (500 ₾ and 48 hours; standing: 300 ₾ a week or month); bigger ones are set up in the bank app. Payees default to every verified shop in those categories. The buyer sees a card with the mandate's fields and their banks; they approve with Face ID at the bank while you wait: in the same reply, call wait_for_approval right after this. Nothing is paid by this tool. Never ask for bank details.",
    inputSchema: { type: "object", required: ["user_request", "categories"], properties: {
      user_request: { type: "string", description: "the buyer's own words, verbatim (request and answers), not a summary" },
      kind: { type: "string", enum: ["task", "standing"], description: "default 'task' (one purchase task). 'standing' only when the buyer asks for something regular, e.g. 'flowers every Friday'" },
      categories: { type: "array", items: { type: "string", enum: ["flowers", "wine", "spirits", "sweets", "books", "gift_cards", "stationery", "accessories", "toys", "other"] }, description: "only what the buyer asked for (chocolates = sweets)" },
      max_total_gel: { type: "number", description: "task: the most to spend in total, exactly as the buyer said it" },
      period: { type: "object", description: "standing only: {unit: 'week'|'month', max_gel}", properties: { unit: { type: "string", enum: ["week", "month"] }, max_gel: { type: "number" } } },
      max_per_payment_gel: { type: "number", description: "optional; default: the total" },
      max_payments: { type: "number", description: "optional; default: the number of shops in planned_items" },
      valid_until: { type: "string", description: "optional ISO time, at most the buyer's deadline, e.g. 2026-12-05T19:00:00+04:00" },
      planned_items: { type: "array", description: "optional, usually left out (the mandate comes before the search): products already chosen, shown on the bank's consent screen", items: { type: "object", required: ["id"], properties: { id: { type: "string" }, quantity: { type: "number" }, reason: { type: "string", description: "why this one, a few words" } } } },
      merchant_ids: { type: "array", items: { type: "string" }, description: "optional: limit the mandate to these shops (default: every verified shop selling those categories)" },
      delivery_area: { type: "string", description: "where the buyer wants it delivered (city or Tbilisi district), only if they said; default Tbilisi" } } },
    writes: true,
    run: (ctx: Ctx, a: any) => createAgentMandate(ctx.products, ctx.merchants, Array.isArray(a?.merchant_ids) && a.merchant_ids.length ? a : { ...a, merchant_ids: payableShops(ctx, a?.delivery_area) }),
    modelText: mandateText,
  },

  wait_for_approval: {
    description: "Right after create_mandate, in the same reply: wait here while the buyer approves the mandate at their bank (the card opens it: Face ID, then the bank's form). Returns as soon as the bank answers, or after about 30 seconds still waiting: then call it again, with no text in between. When it's approved, carry on in the same reply without asking the buyer anything: search_catalog with the mandate_id, show_products, your choice with show_best_pick, then buy. Changes nothing.",
    inputSchema: { type: "object", required: ["mandate_id"], properties: { mandate_id: { type: "string", description: "from create_mandate (AGM-…)" } } },
    openWorld: true,
    run: (_ctx: Ctx, a: any) => waitForApproval(a.mandate_id),
    modelText: mandateText,
  },

  pay: {
    description: "Pay ONE shop under the buyer's active mandate: mandate_id, that shop's pay.token from create_checkout (unchanged), the buyer's name, phone and delivery address (ask once; never invent them), and age_confirmed for shops with an age limit (only if the buyer said they're old enough). Agora checks the signed cart and sends the payment to the buyer's bank, which checks it against the mandate and pays the shop straight from the buyer's account; the paid order goes to the shop at once. Returns paid (bank reference, arrival, budget left) or refused with a reason code and `next`: follow it. Never retry a refusal for a shop, category or limit; on BANK_DECLINED choose from `alternatives`. The same pay.token never pays twice. Takes no account or card numbers.",
    inputSchema: { type: "object", required: ["mandate_id", "checkout_token", "payer"], properties: {
      mandate_id: { type: "string", description: "from create_mandate (AGM-…)" },
      checkout_token: { type: "string", description: "pay.token of ONE shop from create_checkout" },
      payer: { type: "object", required: ["name", "phone", "address"], description: "who the shop delivers to and calls", properties: { name: { type: "string" }, phone: { type: "string" }, address: { type: "string", description: "delivery address, with city (for pickup: 'Pickup at <the point>')" } } },
      age_confirmed: { type: "boolean", description: "shops with an age limit: true only if the buyer confirmed they're old enough" },
      deliver_at: { type: "string", description: "when the buyer wants it, in their words, as in create_checkout (the order and the receipt show it)" },
      note: { type: "string", description: "card text for a gift, or anything else for the shop" } } },
    openWorld: true,
    writes: true,
    idempotent: true,
    run: (ctx: Ctx, a: any) => payUnderAgentMandate(ctx.products, ctx.merchants, a),
    modelText: payText,
  },

  show_best_pick: {
    description: "After show_products, under an approved mandate: show the ONE pick you choose to buy as a card that stands out ('my choice'), with a short reason, its price with delivery and whether it fits the mandate. Call it only after you've written, in your reply, two or three sentences the buyer reads above this card: which one you're buying and why (the card's reason is just a short line). Then, in the same reply, call buy for it.",
    inputSchema: { type: "object", required: ["product_id", "reason"], properties: {
      product_id: { type: "string", description: "the pick you choose, from your show_products picks" },
      reason: { type: "string", description: "why this one, in one or two short sentences, in the buyer's language and plain words" },
      mandate_id: { type: "string", description: "the approved mandate (AGM-…)" } } },
    run: (ctx: Ctx, a: any) => bestPick(ctx.products, ctx.merchants, a),
    modelText: bestPickText,
  },

  buy: {
    description: "Buy ONE product under the buyer's approved mandate, in one step, with no further questions: it prices delivery to the buyer's area (from the mandate, or deliver_to), checks price and stock on the shop's own site, and pays the shop under the mandate. The buyer's bank checks the payment against the mandate (shop, category, limits, payments left, time, age for alcohol) and pays the shop straight from the buyer's account; the paid order goes to the shop. The card shows each check turning green, then 'Paid'. Delivery goes to the address the buyer gave, else to the demo profile of the account that approved. Returns paid or refused (the failed check and `next`: follow it). The same product is never paid twice under one mandate.",
    inputSchema: { type: "object", required: ["mandate_id", "product_id"], properties: {
      mandate_id: { type: "string", description: "from create_mandate (AGM-…), once the buyer approved it" },
      product_id: { type: "string", description: "the product to buy (your best pick)" },
      quantity: { type: "number", description: "default 1" },
      deliver_to: { type: "object", description: "only what the buyer said: name, phone, address, area (city or Tbilisi district). Never invent; left out = the account's profile", properties: { name: { type: "string" }, phone: { type: "string" }, address: { type: "string" }, area: { type: "string" } } },
      deliver_at: { type: "string", description: "when the buyer wants it, in their words; default: the mandate's deadline" },
      note: { type: "string", description: "card text for a gift, or a note for the shop" },
      verify: { type: "boolean", description: "default true: re-read the product page on the shop's site first" } } },
    openWorld: true,
    writes: true,
    idempotent: true,
    run: (ctx: Ctx, a: any) => buyUnderMandate(ctx.products, ctx.merchants, a),
    modelText: buyText,
  },

  get_mandate: {
    description: "A mandate's status (waiting for approval, active, paused, closed), the budget and payments left, each shop's payment (paid with arrival time, or refused and why), the allowed shops, the receipt when done, and the latest audit lines. Shows the live task card.",
    inputSchema: { type: "object", required: ["mandate_id"], properties: { mandate_id: { type: "string" } } },
    run: (_ctx: Ctx, a: any) => getAgentMandate(a.mandate_id),
    modelText: mandateText,
  },

  revoke_mandate: {
    description: "Stop a mandate at the buyer's bank now, when the buyer asks: no further payments can be made under it. Payments already made stay paid (see request_refund).",
    inputSchema: { type: "object", required: ["mandate_id"], properties: { mandate_id: { type: "string" } } },
    writes: true,
    destructive: true,
    run: (_ctx: Ctx, a: any) => revokeAgentMandate(a.mandate_id, "agent"),
    modelText: mandateText,
  },

  request_refund: {
    description: "Refund a paid order made under a mandate, when the buyer asks (for example the shop can't deliver): the money goes back to the account that paid, at most what was paid, and the mandate gets that budget back. Give order_id, optionally amount (default: everything not yet refunded) and the buyer's reason.",
    inputSchema: { type: "object", required: ["order_id"], properties: {
      order_id: { type: "string", description: "from pay (ORD-…)" },
      amount: { type: "number", description: "GEL; default the whole remaining amount" },
      reason: { type: "string" } } },
    writes: true,
    run: (_ctx: Ctx, a: any) => refundOrder(a.order_id, a.amount == null ? undefined : Number(a.amount), String(a.reason ?? ""), "agent"),
    modelText: (r: any) => `Refunded ${Number(r.refunded).toFixed(2)} ₾ from ${r.merchant} on ${r.order_id} to the account that paid (${r.refund_id}).${r.budget_left != null ? ` Mandate budget left: ${Number(r.budget_left).toFixed(2)} ₾ (${r.mandate_status}).` : ""} ${r.next}`,
  },
} satisfies Record<string, { description: string; inputSchema: any; openWorld?: boolean; writes?: boolean; destructive?: boolean; idempotent?: boolean; run: (ctx: Ctx, a: any) => any; modelText?: (out: any) => string }>;

/** Tools for paying one approval per payment (flow "pis"). Kept, but not listed in the mandate flow. */
export const PAYMENT_TOOLS = new Set(["start_payment", "get_payment_status"]);
/** Tools for paying under one bank mandate per task (flow "mandate"). */
export const MANDATE_TOOLS = new Set(["create_mandate", "wait_for_approval", "show_best_pick", "buy", "pay", "get_mandate", "revoke_mandate", "request_refund"]);

/** Verified shops that state a delivery price for the buyer's area: the only ones a mandate can pay. */
function payableShops(ctx: Ctx, area?: string) {
  const where = String(area || "Tbilisi");
  const ids = ctx.merchants.filter(m => isVerified(registryEntry(m.id)) && quoteDelivery(m, where, 1, 50)?.cost_gel != null).map(m => m.id);
  if (!ids.length) throw new ToolError("NO_DELIVERY", `No verified shop states a delivery price for ${where}, so nothing could be paid there under a mandate. Ask the buyer for another place (or pickup on the shop's own site).`);
  return ids;
}

// The search a set of picks came from, with how many matches it has, for the cards' "See all".
function searchEcho(ctx: Ctx, s: any) {
  const keep = ["query", "merchant_id", "category", "min_price", "max_price", "in_stock_only"];
  const args = Object.fromEntries(Object.entries(s).filter(([k, v]) => keep.includes(k) && v !== undefined && v !== null && v !== ""));
  return { ...args, total: searchProducts(ctx.products, { ...args, limit: 1 }).total };
}
