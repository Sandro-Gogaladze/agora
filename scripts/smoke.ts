// Smoke test: start the MCP server, list tools, search in several languages, show picks,
// and prepare checkouts (Tbilisi, a region, a florist on WhatsApp).
//   node scripts/smoke.ts           offline: uses the catalog only
//   node scripts/smoke.ts --live    also re-checks prices on the shops' live pages

import { spawn } from "node:child_process";
import { buyerAccounts, mandateFlow } from "../src/pay/config.ts";

const LIVE = process.argv.includes("--live");
const srv = spawn(process.execPath, ["src/shop/local.ts"], { stdio: ["pipe", "pipe", "inherit"] });
let buf = "";
const waiting = new Map<number, (v: any) => void>();
srv.stdout.on("data", d => {
  buf += d;
  let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const msg = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
    waiting.get(msg.id)?.(msg); waiting.delete(msg.id);
  }
});
let n = 0;
const rpc = (method: string, params: any = {}) => new Promise<any>(res => { const id = ++n; waiting.set(id, res); srv.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n"); });
// The data a tool returns: structuredContent for tools with a view (their text is written for the model), JSON text otherwise.
const tool = async (name: string, args: any) => { const r = await rpc("tools/call", { name, arguments: args }); if (r.result.isError) return { ERROR: JSON.parse(r.result.content[0].text) }; return r.result.structuredContent ?? JSON.parse(r.result.content[0].text); };
const modelText = async (name: string, args: any) => (await rpc("tools/call", { name, arguments: args })).result.content[0].text as string;
let failed = 0;
const check = (ok: boolean, what: string) => { console.log(ok ? "  ok  " : "  FAIL", what); if (!ok) failed++; };
const top = (r: any, k = 3) => (r.results ?? []).slice(0, k).map((x: any) => `${x.price.amount} ₾ ${x.title}`).join(" | ");

const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "smoke", version: "0" } });
console.log("server:", init.result.serverInfo.name, init.result.serverInfo.version);
const tools = (await rpc("tools/list")).result.tools.map((t: any) => t.name);
console.log("tools:", tools.join(", "));
// Agent payments ("flow": "mandate"): buying is create_mandate, then buy; the order card stays callable but unlisted.
const AGENT = mandateFlow();
check(["search_catalog", "show_products", "check_availability", "get_product", "get_merchant", AGENT ? "buy" : "create_checkout"].every(t => tools.includes(t)), "all six tools listed");
if (AGENT) check(!tools.includes("create_checkout") && !tools.includes("pay") && ["create_mandate", "wait_for_approval", "show_best_pick"].every(t => tools.includes(t)), "agent payments: mandate, waiting for the bank, best pick and buy listed; the order card and pay unlisted");
if (AGENT) check(/create_mandate first/i.test(init.result.instructions ?? "") || /Mandate first/.test(init.result.instructions ?? ""), "agent payments: the instructions put the mandate first");

console.log("\nsearch");
const wine = await tool("search_catalog", { query: "saperavi qvevri", max_price: 50, limit: 5 });
console.log("   saperavi qvevri ≤ 50:", top(wine));
check(wine.count > 0 && wine.results.every((r: any) => r.price.amount <= 50), "English wine search with a price cap");
const ka = await tool("search_catalog", { query: "საფერავი", limit: 3 });
console.log("   საფერავი:", top(ka));
check(ka.count > 0 && /saperavi/i.test(ka.results[0].title + ka.results[0].details), "Georgian script finds Saperavi");
const typo = await tool("search_catalog", { query: "saperavy", limit: 3 });
check(typo.count > 0, "a typo still finds Saperavi");
const roses = await tool("search_catalog", { query: "ვარდები", category: "flowers", limit: 3 });
console.log("   ვარდები:", top(roses));
check(roses.count > 0, "Georgian 'roses' finds bouquets");
const books = await tool("search_catalog", { merchant_id: "biblusi", limit: 3 });
check(books.count > 0, "Biblusi has products");
const near = await tool("search_catalog", { merchant_id: "8000vintages", min_price: 120, max_price: 180, limit: 3 });
check(near.count > 0 && near.results[0].price.amount > 125, "a price window lists wines near its middle first, not the cheapest");

console.log("\nshow_products");
const ids = wine.results.slice(0, 3).map((r: any) => r.id);
const picks = await tool("show_products", { ids, reasons: ["Best value", "Older vintage", "Lightest"], search: { query: "saperavi qvevri", max_price: 50 } });
check(picks.count === 3 && picks.results[0].reason === "Best value", "picks carry their reasons");
check(!!picks.merchants?.["8000vintages"]?.free_over_gel, "picks say where free delivery starts");
// The model reads a short list and a clear stop, not the cards' data, so it doesn't answer again under the cards.
const said = await modelText("show_products", { ids, reasons: ["Best value", "Older vintage", "Lightest"] });
check(!said.trim().startsWith("{") && (AGENT ? /show_best_pick/.test(said) && /buy/.test(said) : /end your turn now/i.test(said)) && said.split("\n").length <= ids.length + 3,
  AGENT ? "show_products tells the model to go on with its choice and buy (under a mandate)" : "show_products tells the model the cards are below its text and to stop");

console.log("\ncheckout");
const verify = LIVE;
const co = await tool("create_checkout", { items: [{ id: ids[0], quantity: 2 }, { id: ids[0] }, { id: books.results[0].id }], delivery_area: "Tbilisi", verify });
for (const c of co.checkouts ?? []) console.log("  ", c.merchant, "| items", c.subtotal.amount, "| delivery", c.delivery.cost_gel, c.delivery.arrives ?? "", "| total", c.total.amount, LIVE ? "| live: " + c.items.map((i: any) => i.live?.status).join(",") : "");
check(co.checkouts?.[0]?.items?.[0]?.quantity === 3, "repeated items are merged");
check(co.totals?.total > 0 && co.checkouts.length === 2, "totals across two shops");
// 8000 Vintages prices regional delivery by bottle count (other wine shops deliver in Tbilisi only).
const v8000 = wine.results.find((r: any) => r.merchant_id === "8000vintages")?.id ?? ids[0];
const region = await tool("create_checkout", { items: [{ id: v8000, quantity: 8 }], delivery_area: "ბათუმი", verify: false });
check(region.checkouts?.[0]?.delivery?.cost_gel === 30, "Batumi in Georgian: 8 bottles = 30 ₾ regional delivery");
const flower = roses.results.find((r: any) => r.merchant_id === "lilat" || r.merchant_id === "flowerstore" || r.merchant_id === "amelie");
if (flower) {
  const fc = await tool("create_checkout", { items: [{ id: flower.id }], delivery_area: "Vake, Tbilisi", recipient: { name: "Test" }, card_message: "Happy birthday", verify: false });
  check(!!fc.checkouts?.[0]?.whatsapp_order?.url?.startsWith("https://wa.me/"), "florist order comes with a WhatsApp draft");
}

console.log("\ndelivery or pickup");
// Each shop says what its checkout asks for; pickup only where the shop offers it, free and with no minimum.
const alc = (await tool("search_catalog", { merchant_id: "alcozon", max_price: 40, limit: 1 })).results[0];
const ad = await tool("create_checkout", { items: [{ id: alc.id }], delivery_area: "Tbilisi", verify: false });
const a0 = ad.checkouts[0];
check(a0.fields?.delivery?.some((f: any) => f.key === "email" && f.required) && a0.fields.delivery.find((f: any) => f.key === "city")?.options?.join() === "Tbilisi", "Alcozon asks Shopify's details, Tbilisi only");
check(a0.pickup?.available === true && a0.pickup.points.length === 2 && !!a0.pickup.pay?.token, "Alcozon offers pickup at two places, with its own payment");
check(!!a0.delivery?.below_minimum_gel, "below Alcozon's 50 ₾ minimum, delivery says so");
const ap = await tool("create_checkout", { items: [{ id: alc.id }], fulfilment: "pickup", pickup_point: 1, verify: false });
const p0 = ap.checkouts[0];
check(p0.fulfilment === "pickup" && p0.delivery.cost_gel === 0 && p0.total.amount === p0.subtotal.amount && /Tablanova/.test(p0.delivery.area), "pickup is free and names the chosen place");
check(p0.pay?.available === true && p0.pay.amount === p0.subtotal.amount, "pickup can be paid even below the delivery minimum");
const sul = (await tool("search_catalog", { merchant_id: "sulakauri", limit: 1 })).results[0];
const sc = (await tool("create_checkout", { items: [{ id: sul.id }], fulfilment: "pickup", delivery_area: "Tbilisi", verify: false })).checkouts[0];
check(sc.pickup?.available === false && sc.fulfilment === "delivery" && sc.fields.delivery.map((f: any) => f.key).join() === "first_name,last_name,email,phone,city,address,postcode", "no pickup at Sulakauri: delivery, with the fields its terms require");
const pal = (await tool("search_catalog", { merchant_id: "palitral", limit: 1 })).results[0];
const pf = (await tool("create_checkout", { items: [{ id: pal.id }], delivery_area: "Tbilisi", verify: false })).checkouts[0].fields.delivery.find((f: any) => f.key === "personal_id");
check(pf?.collect === false, "Palitra L's personal ID is named but not collected");
const lil = (await tool("search_catalog", { merchant_id: "lilat", limit: 1 })).results[0];
const lw = (await tool("create_checkout", { items: [{ id: lil.id }], fulfilment: "pickup", pickup_point: 2, recipient: { name: "Nino", phone: "555123456" }, verify: false })).checkouts[0].whatsapp_order?.text ?? "";
check(/Pickup: Marjanishvili/.test(lw) && /Collected by: Nino, 555123456/.test(lw) && !/Delivery:/.test(lw), "a pickup WhatsApp order says where and who collects, not an address");
// Paying from a bank account, through the test bank (only when data/payments.json is in sandbox mode).
if (tools.includes("start_payment")) {
  console.log("\npayments (test bank)");
  const pc = await tool("create_checkout", { items: [{ id: books.results[0].id }], delivery_area: "Tbilisi", verify: false });
  const pay = pc.checkouts?.[0]?.pay;
  check(pay?.available === true && typeof pay.token === "string", "checkout offers a signed bank payment");
  const payer = { name: "Smoke test", phone: "555000000", address: "Vake, Tbilisi" };
  const missing = await tool("start_payment", { checkout_token: pay.token, payer: { name: "Smoke test" } });
  check(missing.ERROR?.error === "NEED_DETAILS", "a payment needs name, phone and address");
  const forged = await tool("start_payment", { checkout_token: pay.token.slice(0, -4) + "AAAA", payer });
  check(forged.ERROR?.error === "BAD_TOKEN", "a changed checkout is refused");
  const sp = await tool("start_payment", { checkout_token: pay.token, payer });
  check(sp.status === "awaiting_approval" && /\/pay\/ORD-[0-9A-F]{8}$/.test(sp.approve_url ?? "") && sp.amount?.amount === pay.amount, "the order waits for approval, for the checkout's total, with a link to our payment page");
  // Follow the shared chooser, switch banks, and complete a single simulated payment.
  const chooser = await fetch(sp.approve_url).then(r => r.text());
  check(chooser.includes('value="bog-demo"') && chooser.includes('value="tbc-demo"') && chooser.includes(pay.amount.toFixed(2)), "the shared payment page offers both banks and the amount");
  const toBank = await fetch(sp.approve_url, { method: "POST", body: new URLSearchParams({ bank: "bog-demo" }), redirect: "manual" });
  const bankUrl = toBank.headers.get("location") ?? "";
  const consent = await fetch(bankUrl).then(r => r.text());
  const transfer = await fetch(bankUrl + "?step=confirm").then(r => r.text());
  check(toBank.status === 303 && consent.includes("Open banking") && transfer.includes("Transfer") && transfer.includes(pay.amount.toFixed(2)), "BOG demo displays consent and transfer details");
  const reopened = await fetch(sp.approve_url).then(r => r.text());
  check(reopened.includes('value="bog-demo" checked') && reopened.includes('value="tbc-demo"'), "reopening shows the same bank chooser, with the chosen bank ticked");
  check(!chooser.includes("<select") && chooser.includes('type="radio"'), "both banks are shown at once, not in a dropdown");
  check(consent.includes('http-equiv="refresh"') && consent.includes("?step=confirm") && !consent.includes("CONTINUE"), "BOG's first screen moves on to the transfer by itself");
  const switched = await fetch(sp.approve_url, { method: "POST", body: new URLSearchParams({ bank: "tbc-demo" }), redirect: "manual" });
  const tbcUrl = switched.headers.get("location") ?? "";
  const tbcFirst = await fetch(tbcUrl).then(r => r.text());
  const tbcPage = await fetch(tbcUrl + "?step=confirm").then(r => r.text());
  check(tbcUrl === bankUrl && tbcPage.includes("From Account") && tbcPage.includes("TBC Bank"), "switching opens TBC while reusing the same payment");
  check(tbcFirst.includes("tbc-consent") && tbcFirst.includes('http-equiv="refresh"') && !tbcFirst.includes("From Account"), "TBC's first screen moves on to the payment by itself");
  const missingTerms = await fetch(tbcUrl, { method: "POST", body: new URLSearchParams({ action: "approve", account: buyerAccounts()[0].iban }), redirect: "manual" });
  check(missingTerms.status === 400, "TBC demo requires its acknowledgement");
  const approve = await fetch(tbcUrl, { method: "POST", body: new URLSearchParams({ action: "approve", account: buyerAccounts()[0].iban, terms: "on" }), redirect: "manual" }).catch(() => null);
  const back = approve?.headers.get("location") ?? "";
  check(approve?.status === 303 && back.endsWith(`/pay/${sp.order_id}/done`), "after approving, the bank sends the buyer back to our page");
  const done = await fetch(back).then(r => r.text()).catch(() => "");
  const st = await tool("get_payment_status", { order_id: sp.order_id });
  check(done.includes("Transaction Complete") && done.includes("No money was transferred") && st.status === "paid" && !!st.bank_reference, "demo completion is shown on the page and for the assistant");
  // A pickup order goes through the same payment, for the items only.
  const pk = (await tool("create_checkout", { items: [{ id: alc.id }], fulfilment: "pickup", verify: false })).checkouts[0].pay;
  const pp = await tool("start_payment", { checkout_token: pk.token, payer: { name: "Smoke test", phone: "555000000", address: "Pickup at Alco Brand Vake" }, age_confirmed: true });
  check(pp.status === "awaiting_approval" && pp.amount?.amount === alc.price.amount && pp.delivery_gel === 0, "a pickup order is paid for the items only, through the same payment");
  // The NextGenPSD2 client real banks will use, against the test bank's JSON API.
  const { psd2Provider } = await import("../src/pay/psd2.ts");
  const api = psd2Provider({ id: "api", kind: "psd2", name: "Test bank API", base_url: new URL(bankUrl).origin + "/sandbox-bank" });
  const started = await api.initiate({ amount: 12.5, creditorIban: buyerAccounts()[1].iban, creditorName: "Test", reference: "smoke", endToEndId: "smoke", redirectUri: new URL(bankUrl).origin + "/pay/ORD-00000000/done", nokRedirectUri: new URL(bankUrl).origin + "/pay/ORD-00000000/done" }).catch((e: any) => ({ error: e.message }));
  const apiStatus = "paymentId" in started ? await api.status(started.paymentId) : null;
  check("scaRedirect" in started && apiStatus?.transactionStatus === "RCVD", "the NextGenPSD2 client starts a payment and reads its status");
}

if (LIVE) {
  const av = await tool("check_availability", { ids: ids.slice(0, 2) });
  check(av.checks?.every((c: any) => c.status !== "not_checked"), "live check reads the shop's pages");
}

srv.stdin.end();
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exitCode = failed ? 1 : 0;
