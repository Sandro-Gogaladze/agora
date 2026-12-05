// The shop (buyer-side) MCP server definition, for one merchant or all of them.
// Transport-free: local.ts serves it over stdio, http.ts over HTTP.

import { loadCatalog, loadMerchants } from "../catalog/store.ts";
import { PAYMENT_TOOLS, TOOLS, type Ctx } from "./tools.ts";
import { paymentsConfig, paymentsOn } from "../pay/config.ts";
import { productView, VIEW_URI } from "./view.ts";
import { SERVER_ICONS } from "./brand.ts";
import { ToolError, type ToolDef, type ServerSpec } from "../mcp/rpc.ts";

// How each tool is presented: a short title, read-only hints, and which tools show the product view.
// Research tools return text only; the buyer sees cards just once, at the end of the
// answer, from show_products (and from create_checkout when preparing an order).
const PRESENTATION: Record<string, Pick<ToolDef, "title" | "uiResourceUri" | "structured">> = {
  search_catalog: { title: "Search Georgian shops" },
  show_products: { title: "Show product cards", uiResourceUri: VIEW_URI, structured: true },
  get_product: { title: "Read product details" },
  get_merchant: { title: "Read delivery and shop rules" },
  check_availability: { title: "Check price and stock on the shop's site" },
  create_checkout: { title: "Prepare your order", uiResourceUri: VIEW_URI, structured: true },
  start_payment: { title: "Pay from your bank account", uiResourceUri: VIEW_URI, structured: true },
  get_payment_status: { title: "Check the payment", uiResourceUri: VIEW_URI, structured: true },
};

export function shopSpec(scope?: string): ServerSpec {
  const ctx = (): Ctx => ({
    // Re-read on every call so a fresh import shows up without a restart.
    products: loadCatalog(scope),
    merchants: loadMerchants().filter(m => !scope || m.id === scope),
    scope,
  });

  const pay = paymentsOn();
  const tools: Record<string, ToolDef> = Object.fromEntries(Object.entries(TOOLS).filter(([name]) => pay || !PAYMENT_TOOLS.has(name)).map(([name, t]) => [name, {
    description: t.description,
    inputSchema: t.inputSchema,
    // Only start_payment changes anything (it creates an order and asks the bank for a payment the buyer
    // then approves), so clients ask before running it. Tools marked openWorld reach outside: shop pages, the bank.
    annotations: { readOnlyHint: !("writes" in t && t.writes), destructiveHint: false, idempotentHint: true, openWorldHint: "openWorld" in t && !!t.openWorld },
    ...PRESENTATION[name],
    ...("modelText" in t ? { modelText: t.modelText } : {}),
    run: (a: any) => {
      if (scope && a?.merchant_id && a.merchant_id !== scope) throw new ToolError("OUT_OF_SCOPE", `This server only serves ${scope}.`);
      return t.run(ctx(), a);
    },
  }]));

  const shop = scope ? loadMerchants().find(m => m.id === scope) : undefined;
  // Search words must match the catalog's language, which isn't always the buyer's.
  const languages = "Catalog languages (search understands English and Georgian in either script and small typos, but these work best): " +
    loadMerchants().filter(m => !scope || m.id === scope).map(m => `${m.name} (${m.id}): ${m.catalog_language ?? "unknown"}`).join("; ") + ". ";
  return {
    name: scope ? `agent-ready-${scope}` : "agent-ready-georgia",
    title: shop ? `${shop.name} on Agora` : "Agora",
    icons: SERVER_ICONS,
    version: "0.6.1",
    instructions: (shop ? `${shop.name} (${shop.website}): ${shop.sells} ` : "Products from Georgian shops' own websites, in one searchable catalog. ") +
      languages +
      "Order of your reply: text first, cards last. The buyer reads your answer, then sees the cards below it, and buys from there. Text you write before show_products IS shown to the buyer; after show_products, end your turn with no second message (it would land under the cards and repeat the answer). " +
      "1) Research with search_catalog, then get_product for each of your 3–5 picks (every detail the shop gives, and its description) and get_merchant (delivery and rules). These return text only; the buyer doesn't see them, so don't describe your searches or steps. " +
      "2) Write your whole answer, like a friendly, knowledgeable shop assistant talking to someone who isn't an expert. " +
      "Write in the buyer's language (a buyer who writes Georgian gets Georgian, in Georgian script), and so are the card reasons and heading. " +
      "Plain words, short sentences; explain a specialist term in a few words the first time. " +
      "Keep it short and easy to scan, about 150–200 words: one sentence that answers the request; then one short bullet per pick: the **name** linked to its page on the shop's site, the price and the shop, then what it's like and who it suits, from the shop's own details (whatever matters for that kind of product); then your top pick and why, in a sentence or two; then one line on delivery or pickup (cost, and when it can arrive) and how to buy (add to the basket in the cards below, choose delivery or pickup, and pay; or ask you). " +
      "No tables or headings (the cards have a compare view). Never show product ids or tool names, or words like catalog, database, search results or MCP. Use only facts from the shop's data; if something isn't known, leave it out. If you really can't choose without it, ask one short question first (budget, occasion, or when and where it's needed). " +
      "3) As the very last step, call show_products ONCE with the same picks, best first, a short reason per pick (shown on its card) and the search you used (so the buyer can browse all matches): the cards, a compare switch and a basket appear right below your text. Use layout 'compare' when the buyer asks to compare. Then stop: write nothing after show_products. " +
      "When timing matters (a gift, an occasion, something needed today), check get_merchant for each shop's delivery areas, prices, time windows and same-day cutoff before recommending, and say whether it can arrive in time. " +
      "When the buyer wants to buy, write a sentence or two on what you're preparing, then call create_checkout last, with the items and their city (ask if you don't know; fulfilment 'pickup' if they want to collect it from a shop that offers pickup; for a gift sent to someone else, also when, the recipient and any card text): it checks price and stock live on each shop's site, works out delivery and arrival, totals across shops, and shows an order card below your text where the buyer chooses delivery or pickup, fills in the details that shop asks for, and continues to payment (or the shop's own checkout, or a ready-written WhatsApp order). After it, add one short line only if it reports a price change, an item that can't be bought, or a cost to confirm. The buyer may also fill a basket and check out in the cards; you then get the basket as context. check_availability answers 'is it still in stock?'. " +
      (pay
        ? "Paying: each shop in a create_checkout result has pay.token when it can be paid from the buyer's bank account (open banking): the buyer presses 'Pay with your bank app' in the order card, approves in their bank, and the money goes straight to the shop. If they ask you to pay instead, call start_payment for one shop at a time with its pay.token and the buyer's name, phone and delivery address (ask; never invent them), then tell them in one line to approve it in their bank; get_payment_status says when it's paid. " +
          (paymentsConfig().mode === "sandbox" ? "TEST MODE: payments go through a test bank with made-up accounts; no real money moves. Say so once when the buyer first pays. " : "") +
          "Nothing is charged until the buyer approves in their bank. Never ask for card numbers, bank logins or one-time codes."
        : "Nothing is ordered or charged by these tools."),
    tools,
    resources: [productView()],
  };
}
