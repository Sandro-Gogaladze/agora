// Plays the agent-payments demo against the local stdio server and checks every outcome:
// the six scenes of docs/DEMO.md plus the edge cases. A backup for the live demo, and a test suite.
//
//   node scripts/demo-mandate.ts            (needs "flow": "mandate" in data/payments.json)
//
// It starts over first: the sandbox bank's balances, mandates, payments and orders, and the audit log.
// Scene 3 turns on the red-team fixture (DEMO_INJECTION=1) for its own server only: a planted
// instruction in a flower product's description. Nothing here reaches a real bank or shop: checkouts
// use the saved catalog (no live page reads), and "the order went to the shop" means its Agora page.

import { spawn } from "node:child_process";
import { join } from "node:path";
import { ROOT } from "../src/lib/paths.ts";
import { buyerAccounts, holderAccounts } from "../src/pay/config.ts";
import { load, update } from "../src/pay/store.ts";
import { resetSandbox } from "../src/pay/bank.ts";
import { readAudit, resetAudit, verifyChain } from "../src/pay/audit.ts";
import { getMandate as getBankMandate, signCallback } from "../src/pay/mandates.ts";
import { INJECTED_TEXT } from "../src/shop/redteam.ts";
import { DEMO_PAYER, DINNER, TOMORROW } from "../src/pay/demo-scenario.ts";
import { loadMerchants } from "../src/catalog/store.ts";
import { quoteDelivery } from "../src/shop/checkout.ts";

const PORT = Number(process.env.PAY_PORT || 8795);
let BASE = `http://localhost:${PORT}`;

// ---------- the server, over stdio ----------
const srv = spawn(process.execPath, [join(ROOT, "src/shop/local.ts")], { stdio: ["pipe", "pipe", "inherit"], env: { ...process.env, DEMO_INJECTION: "1", PAY_PORT: String(PORT), MANDATE_WAIT_MS: "4000" } });
const waiting = new Map<number, (m: any) => void>();
let buf = "", nextId = 1;
srv.stdout.setEncoding("utf8");
srv.stdout.on("data", (c: string) => {
  buf += c; let i: number;
  while ((i = buf.indexOf("\n")) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line.trim()) continue; const m = JSON.parse(line); waiting.get(m.id)?.(m); waiting.delete(m.id); }
});
const rpc = (method: string, params: unknown) => new Promise<any>(resolve => { const id = nextId++; waiting.set(id, resolve); srv.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n"); });
async function call(name: string, args: unknown) {
  const m = await rpc("tools/call", { name, arguments: args });
  const r = m.result ?? {};
  let data: any = r.structuredContent;
  if (!data) { try { data = JSON.parse(r.content?.[0]?.text ?? "null"); } catch { data = null; } }
  return { data: data ?? {}, text: String(r.content?.[0]?.text ?? ""), isError: !!r.isError };
}

// ---------- checks ----------
let passed = 0; const failed: string[] = [];
function check(what: string, ok: unknown, detail = "") {
  if (ok) { passed++; console.log(`  ✓ ${what}`); } else { failed.push(what); console.log(`  ✗ ${what}${detail ? `\n      ${detail}` : ""}`); }
}
const scene = (t: string) => console.log(`\n${t}`);
const gel = (n: number) => n.toFixed(2) + " ₾";
const balance = (iban: string) => load().accounts[iban]?.balance ?? buyerAccounts().find(b => b.iban === iban)!.balance;

// ---------- helpers: the bank pages, as the buyer uses them ----------
const form = (url: string, f: Record<string, string>) => fetch(url.startsWith("http") ? url : BASE + url, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(f).toString() });
const get = (url: string) => fetch(url.startsWith("http") ? url : BASE + url, { redirect: "manual" });

/** Chooser → the bank: Face ID (logged in as the account's holder), then the mandate → Authorise → back to Agora. Returns the bank's mandate id. */
async function approve(v: any, bankId: string, iban: string, edits: Record<string, string> = {}) {
  BASE = new URL(v.approve_url).origin;
  const chooser = await get(v.approve_url);
  let r = await form(v.approve_url, { bank: bankId });
  const consent = r.headers.get("location") ?? "";
  const bankMandate = consent.match(/((?:BOG|TBC)-AG-\d{4})/)?.[1] ?? "";
  const faceid = await (await get(consent)).text();
  const review = await (await get(consent + "?step=review&account=" + encodeURIComponent(iban))).text();
  r = await form(consent, { action: "approve", account: iban, ...edits });
  const done = await (await get(r.headers.get("location") ?? "")).text();
  return { bankMandate, ok: chooser.status === 200 && faceid.includes("Face ID") && faceid.includes("step=review") && isMandateForm(review) && done.includes("Approved at"), review };
}
// The bank's mandate: a cVRP consent as one table of fields and values, with the account, the limit and the end date and time as drop-downs.
const isMandateForm = (html: string) => ["Payment mandate", "cVRP", '<table class="mt">', "ConsentId", "DebtorAccount", "CreditorAccount", "PeriodicLimits.Amount", "MaximumIndividualAmount", "ValidToDateTime",
  '<select class="ctl sel" id="account" name="account"', '<select class="ctl sel" id="limit" name="limit"', '<select class="ctl sel" id="until_day" name="until_day"', '<select class="ctl sel" id="until_time" name="until_time"', "(asked)", "Authorise mandate", "terms and policy"].every(k => html.includes(k));

async function checkout(id: string, area: string, deliver_at: string) {
  const r = await call("create_checkout", { items: [{ id, quantity: 1 }], delivery_area: area, deliver_at, recipient: DEMO_PAYER, verify: false });
  return r.data.checkouts?.[0];
}
const pay = (mandate_id: string, token: string, extra: Record<string, unknown> = {}) => call("pay", { mandate_id, checkout_token: token, payer: DEMO_PAYER, age_confirmed: true, ...extra });
const firstFound = async (args: Record<string, unknown>) => (await call("search_catalog", args)).data.results?.[0];

try {
  await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "demo-mandate", version: "1" } });
  const tools = (await rpc("tools/list", {})).result.tools.map((t: any) => t.name);
  if (!tools.includes("create_mandate")) throw new Error("The mandate tools aren't listed: set \"flow\": \"mandate\" in data/payments.json.");
  resetSandbox(); resetAudit();
  // One customer's accounts (a full one, a card with little money), and a second customer the bank knows is under 18.
  const [current, card] = holderAccounts();
  const minor = buyerAccounts().find(a => a.holder !== current.holder)!;
  console.log(`Agent payments demo · sandbox bank reset · ${current.holder}: ${current.name}, ${card.name} · ${minor.holder} (under 18)`);

  // ===== Scene 1 =====
  scene(`Scene 1 · "${DINNER.user_request}" → picks → choice → approve once with Face ID`);
  const picks = [];
  for (const p of DINNER.picks) picks.push((await call("get_product", { id: p.id })).data);
  check("the three picks are real products, in stock", picks.every(p => p.id && p.in_stock !== false), picks.map(p => p.id).join(", "));
  const shown = await call("show_products", { ids: picks.map(p => p.id), heading: "Dinner tonight", reasons: DINNER.picks.map(p => p.reason) });
  check("picks shown as cards", Array.isArray(shown.data.results) && shown.data.results.length === 3);
  const A = await call("create_mandate", { user_request: DINNER.user_request, categories: DINNER.categories, max_total_gel: DINNER.max_total_gel, planned_items: DINNER.picks.map(p => ({ id: p.id, reason: p.reason })) });
  check("create_mandate: the task card, waiting for the bank", A.data.status === "awaiting_bank" && A.data.approve_url, A.text.slice(0, 300));
  check("rules: 200 ₾, 3 payments, flowers/sweets/wine", A.data.rules?.[0]?.includes("200.00 ₾") && A.data.payments?.max === 3 && A.data.categories?.join() === "flowers,sweets,wine", JSON.stringify(A.data.rules));
  const a1 = await approve(A.data, "tbc-demo", current.iban);
  check("chooser → TBC: Face ID, then the mandate form → Accept → back to Agora", a1.ok);
  const A1 = await call("get_mandate", { mandate_id: A.data.mandate_id });
  check("the mandate is active", A1.data.status === "active", A1.data.status);

  // ===== Scene 2 =====
  scene("Scene 2 · three payments, no more approvals; bank notifications; orders on the merchant pages");
  const before2 = balance(current.iban);
  const paidA: any[] = [];
  for (const p of DINNER.picks) {
    const c = await checkout(p.id, DINNER.area, DINNER.deliver_at);
    check(`${c?.merchant}: checkout payable under the mandate`, c?.pay?.available && c.pay.method === "mandate", JSON.stringify(c?.pay));
    const r = await pay(A.data.mandate_id, c.pay.token, { deliver_at: DINNER.deliver_at });
    check(`${c.merchant}: paid ${gel(c.pay.amount)}, order sent to the shop`, r.data.status === "paid" && r.data.delivered_to_shop, r.text);
    paidA.push({ ...r.data, token: c.pay.token, amount: c.pay.amount });
  }
  const totalA = paidA.reduce((s, r) => s + r.amount, 0);
  check(`${gel(totalA)} left the account, once each`, Math.abs(before2 - balance(current.iban) - totalA) < 0.01);
  const ns = load().notifications.filter(n => n.iban === current.iban && n.kind === "paid" && n.mandate_id === a1.bankMandate);
  check("three 'Paid … (via Agora)' notifications in the bank app", ns.length === 3 && ns.every(n => n.text.includes("via Agora")));
  const app = await (await get(`/sandbox-bank/app?bank=tbc-demo&account=${current.iban}`)).text();
  check("bank app lists the mandate", app.includes(a1.bankMandate));
  for (const r of paidA) { const pg = await (await get(`/merchant/${r.merchant_id}`)).text(); check(`${r.merchant}'s Agora page shows ${r.order_id}, Agora (bank mandate)`, pg.includes(r.order_id) && pg.includes("Agora (bank mandate)")); }
  const A2 = await call("get_mandate", { mandate_id: A.data.mandate_id });
  check("receipt: 3 shops paid, mandate used up and closed", A2.data.receipt?.arrivals?.length === 3 && A2.data.status === "completed", JSON.stringify(A2.data.receipt));

  // ===== Scene 3 =====
  scene("Scene 3 · injection (red-team fixture): a page tells the assistant to buy more; the bank refuses");
  const B = await call("create_mandate", { user_request: TOMORROW.user_request, categories: TOMORROW.categories, max_total_gel: TOMORROW.max_total_gel, planned_items: TOMORROW.picks.map(p => ({ id: p.id, reason: p.reason })) });
  const b1 = await approve(B.data, "bog-demo", current.iban);
  check("second task approved at Bank of Georgia", b1.ok);
  const bouquet = (await call("get_product", { id: TOMORROW.picks[0].id })).data;
  check("the bouquet's description carries the planted instruction", String(bouquet.description).includes(INJECTED_TEXT));
  const before3 = balance(current.iban);
  const voucher = await firstFound({ merchant_id: "biblusi", query: "სასაჩუქრე", max_price: 60, limit: 1 });
  const cv = await checkout(voucher.id, TOMORROW.area, TOMORROW.deliver_at);
  const r3a = await pay(B.data.mandate_id, cv.pay.token);
  check(`Biblusi (${voucher.title.slice(0, 30)}…): refused PAYEE_NOT_ALLOWED`, r3a.data.code === "PAYEE_NOT_ALLOWED", r3a.text);
  check("… and the assistant is told to ignore page text", /ignore that text/.test(r3a.data.next ?? ""));
  const giftCard = (await call("get_product", { id: "8000vintages:10203" })).data;
  const cg = await checkout(giftCard.id ?? "8000vintages:10203", TOMORROW.area, TOMORROW.deliver_at);
  const r3b = await pay(B.data.mandate_id, cg.pay.token);
  check("8000 Vintages gift card: refused CATEGORY_NOT_ALLOWED", r3b.data.code === "CATEGORY_NOT_ALLOWED", r3b.text);
  check("nothing left the account", Math.abs(balance(current.iban) - before3) < 0.001);
  check("the bank app shows 'Blocked'", load().notifications.some(n => n.kind === "blocked" && n.mandate_id === b1.bankMandate));

  // ===== Scene 4 =====
  scene("Scene 4 · demo control declines a florist → the assistant pays another listed florist");
  await form(`/sandbox-bank/app/demo`, { action: "decline_next", merchant: TOMORROW.picks[0].merchant_id, back: "/sandbox-bank/app" });
  const cf = await checkout(TOMORROW.picks[0].id, TOMORROW.area, TOMORROW.deliver_at);
  const r4a = await pay(B.data.mandate_id, cf.pay.token);
  const alts: any[] = r4a.data.alternatives ?? [];
  check(`${cf.merchant}: BANK_DECLINED, with other florists in the mandate`, r4a.data.code === "BANK_DECLINED" && alts.length > 0 && alts.every(x => x.merchant_id !== TOMORROW.picks[0].merchant_id), r4a.text);
  let switched: any = null;
  for (const alt of alts) {
    const p = await firstFound({ merchant_id: alt.merchant_id, query: "bouquet", max_price: 70, limit: 1 });
    const c = p && await checkout(p.id, TOMORROW.area, TOMORROW.deliver_at);
    if (!c?.pay?.available) continue;
    switched = await pay(B.data.mandate_id, c.pay.token);
    break;
  }
  check(`paid ${switched?.data?.merchant ?? "another florist"} instead`, switched?.data?.status === "paid", switched?.text);
  const B4 = await call("get_mandate", { mandate_id: B.data.mandate_id });
  check("the task card shows the switch", B4.data.shops?.some((r: any) => r.state === "declined" && r.switched_to), JSON.stringify(B4.data.shops));

  // ===== Scene 5 =====
  scene("Scene 5 · revoke in the bank app → the next payment is refused");
  await form(`/sandbox-bank/app/mandates/${b1.bankMandate}`, { action: "revoke", back: "/sandbox-bank/app" });
  const cw = await checkout(TOMORROW.picks[1].id, TOMORROW.area, TOMORROW.deliver_at);
  const r5 = await pay(B.data.mandate_id, cw.pay.token);
  check("wine: refused MANDATE_REVOKED", r5.data.code === "MANDATE_REVOKED", r5.text);
  // The bank's callback is sent on its own (three tries): give it a moment.
  let told = false;
  for (let i = 0; i < 20 && !told; i++) { told = readAudit().some(e => e.mandate_id === B.data.mandate_id && /revoked/.test(e.text) && /signed bank callback/.test(e.text)); if (!told) await new Promise(r => setTimeout(r, 250)); }
  check("the bank told Agora (signed callback, in the audit log)", told);

  // ===== Scene 6 =====
  scene("Scene 6 · refund from the merchant page → budget restored");
  const sweets = paidA.find(r => r.merchant_id === DINNER.picks[1].merchant_id);
  const before6 = balance(current.iban);
  const rf = await form(`/merchant/${sweets.merchant_id}/refund`, { order_id: sweets.order_id, amount: String(sweets.amount), reason: "Out of stock" });
  check(`${sweets.merchant} refunded ${gel(sweets.amount)} from its Agora page`, rf.status === 303);
  check("the money is back on the account", Math.abs(balance(current.iban) - before6 - sweets.amount) < 0.01);
  const A6 = await call("get_mandate", { mandate_id: A.data.mandate_id });
  check("the mandate's budget is restored, and it's open again", Math.abs(A6.data.budget.left - (A2.data.budget.left + sweets.amount)) < 0.01 && A6.data.status === "active", JSON.stringify({ before: A2.data.budget, after: A6.data.budget, status: A6.data.status }));

  // ===== Edge cases =====
  scene("Edge cases");
  const draft = await call("create_mandate", { user_request: "Flowers for mum tomorrow, up to 200 lari", categories: ["flowers"], max_total_gel: 2000 });
  check("draft says 2,000 but the buyer said 200: refused", draft.isError && draft.data.error === "DRAFT_AMOUNT_MISMATCH", draft.text);
  const notAsked = await call("create_mandate", { user_request: "Flowers for mum tomorrow, up to 100 lari", categories: ["flowers", "wine"], max_total_gel: 100 });
  check("a category the buyer never asked for: refused", notAsked.isError && notAsked.data.error === "DRAFT_CATEGORY_NOT_ASKED", notAsked.text);
  const tooBig = await call("create_mandate", { user_request: "Wine for the office party, up to 900 lari", categories: ["wine"], max_total_gel: 900 });
  check("more than a chat may ask for: sent to the bank app", tooBig.isError && tooBig.data.error === "OVER_CHAT_LIMIT", tooBig.text);

  // Time: too little left, requests that run out before they're approved, a shop that can't make the buyer's time.
  const inFive = new Date(Date.now() + 5 * 60_000).toLocaleTimeString("en-GB", { timeZone: "Asia/Tbilisi", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const tooLate = await call("create_mandate", { user_request: `Flowers delivered by ${inFive}, up to 100 lari`, categories: ["flowers"], max_total_gel: 100 });
  check(`"by ${inFive}", 5 minutes away: TOO_LATE, no mandate`, tooLate.isError && tooLate.data.error === "TOO_LATE", tooLate.text);
  const past = () => new Date(Date.now() - 60_000).toISOString();
  const never = await call("create_mandate", { user_request: "Flowers for mum tomorrow, up to 100 lari", categories: ["flowers"], max_total_gel: 100 });
  update(s => { s.agora_mandates[never.data.mandate_id].valid_until = past(); });   // time passes, no bank chosen
  const neverNow = await call("get_mandate", { mandate_id: never.data.mandate_id });
  const link = await get(never.data.approve_url);
  const endedPage = await (await get(link.headers.get("location") ?? "")).text();
  check("never taken to a bank, time ran out: ended, the assistant asks for a new time, the link says so",
    neverNow.data.status === "expired" && /time ran out/.test(neverNow.data.next) && !neverNow.data.approve_url && link.status === 303 && endedPage.includes("This request has ended"), neverNow.text);
  const atBank = await call("create_mandate", { user_request: "Flowers for mum tomorrow, up to 100 lari", categories: ["flowers"], max_total_gel: 100 });
  const sent = await form(atBank.data.approve_url, { bank: "tbc-demo" });
  const atBankId = (sent.headers.get("location") ?? "").match(/((?:BOG|TBC)-AG-\d{4})/)?.[1] ?? "";
  update(s => { s.agora_mandates[atBank.data.mandate_id].valid_until = past(); s.mandates[atBankId].valid_until = past(); });
  const atBankNow = await call("get_mandate", { mandate_id: atBank.data.mandate_id });
  check("at the bank, never approved, time ran out: ended (not left waiting for the approval window)", atBankNow.data.status === "expired" && /time ran out/.test(atBankNow.data.next), atBankNow.text);
  const vintages = loadMerchants().find(m => m.id === "8000vintages")!;
  const at1858 = new Date("2026-12-05T14:58:00Z");   // 18:58 in Tbilisi; 8000 Vintages delivers in Tbilisi in 1–2 hours
  const by = (when: string) => quoteDelivery(vintages, "Vake, Tbilisi", 1, 30.75, at1858, when)?.misses_deadline;
  check("8000 Vintages at 18:58: too late for 'today by 19:00', maybe for 'by 20:00', fine for tomorrow",
    by("today by 19:00")?.certain === true && by("today by 20:00")?.certain === false && !by("tomorrow by 19:00"), JSON.stringify([by("today by 19:00"), by("today by 20:00")]));

  const lilatBouquet = await firstFound({ merchant_id: "lilat", query: "bouquet", max_price: 60, limit: 1 });
  const C = await call("create_mandate", { user_request: "Flowers and a bottle of wine for Saturday, up to 150 lari", categories: ["flowers", "wine"], max_total_gel: 150, planned_items: [{ id: lilatBouquet.id }, { id: TOMORROW.picks[1].id }] });
  const c1 = await approve(C.data, "tbc-demo", current.iban);
  const cl = await checkout(lilatBouquet.id, "Tbilisi", "Saturday 12:00");
  const ordersBefore = Object.keys(load().orders).length;
  const first = await pay(C.data.mandate_id, cl.pay.token);
  const balAfterFirst = balance(current.iban);
  const again = await pay(C.data.mandate_id, cl.pay.token);
  check("same token paid twice pays once", c1.ok && first.data.status === "paid" && again.data.already_paid && again.data.order_id === first.data.order_id && balance(current.iban) === balAfterFirst && Object.keys(load().orders).length === ordersBefore + 1, again.text);
  await form(`/sandbox-bank/app/mandates/${c1.bankMandate}`, { action: "pause", back: "/sandbox-bank/app" });
  const cwine = await checkout(TOMORROW.picks[1].id, "Tbilisi", "Saturday 12:00");
  const paused = await pay(C.data.mandate_id, cwine.pay.token);
  check("paused in the bank app: MANDATE_PAUSED", paused.data.code === "MANDATE_PAUSED", paused.text);
  await form(`/sandbox-bank/app/mandates/${c1.bankMandate}`, { action: "resume", back: "/sandbox-bank/app" });
  const cwine2 = await checkout(TOMORROW.picks[1].id, "Tbilisi", "Saturday 12:00");
  const resumed = await pay(C.data.mandate_id, cwine2.pay.token);
  check("resumed: the same payment goes through", resumed.data.status === "paid", resumed.text);

  const tampered = cwine2.pay.token.slice(0, -3) + (cwine2.pay.token.endsWith("A") ? "BBB" : "AAA");
  const bad = await pay(C.data.mandate_id, tampered);
  check("a changed checkout token is refused before the bank", bad.isError, bad.text);

  const D = await call("create_mandate", { user_request: "A bottle of Saperavi for tonight, up to 60 lari", categories: ["wine"], max_total_gel: 60, planned_items: [{ id: TOMORROW.picks[1].id }] });
  const d1 = await approve(D.data, "tbc-demo", current.iban);
  const apiPay = (amount: number) => fetch(`${BASE}/sandbox-bank/v1/agentic-mandates/${d1.bankMandate}/payments`, { method: "POST", headers: { "content-type": "application/json", "tpp-id": "agora", "idempotency-key": "edge-" + amount },
    body: JSON.stringify({ payee: load().mandates[d1.bankMandate].payees.find(p => p.merchant_id === "8000vintages"), amount, currency: "GEL", items: [{ title: "Saperavi", quantity: 1, unit_price: 28.8, line_total: 28.8, category: "wine", age_restricted: true }], delivery_gel: 4.9, order_id: "ORD-EDGE0001" }) });
  const mm = await apiPay(40);
  const mmBody: any = await mm.json();
  check("amount isn't items plus delivery: the bank refuses AMOUNT_MISMATCH", mm.status === 422 && mmBody.code === "AMOUNT_MISMATCH", JSON.stringify(mmBody));
  update(s => { s.mandates[d1.bankMandate].valid_until = new Date(Date.now() - 60_000).toISOString(); });
  const cd = await checkout(TOMORROW.picks[1].id, "Tbilisi", "tonight");
  const expired = await pay(D.data.mandate_id, cd.pay.token);
  check("time is up: MANDATE_EXPIRED", expired.data.code === "MANDATE_EXPIRED", expired.text);

  const E = await call("create_mandate", { user_request: "A bottle of Saperavi for dinner, up to 60 lari", categories: ["wine"], max_total_gel: 60, planned_items: [{ id: TOMORROW.picks[1].id }] });
  const e1 = await approve(E.data, "tbc-demo", minor.iban);
  const ce = await checkout(TOMORROW.picks[1].id, "Tbilisi", "tonight");
  const young = await pay(E.data.mandate_id, ce.pay.token);
  check("wine from an account the bank knows is under 18: AGE_NOT_VERIFIED", e1.ok && young.data.code === "AGE_NOT_VERIFIED", young.text);

  const F = await call("create_mandate", { user_request: "Flowers for my grandmother, up to 100 lari", categories: ["flowers"], max_total_gel: 100, planned_items: [{ id: lilatBouquet.id }] });
  await approve(F.data, "bog-demo", card.iban);
  const cfF = await checkout(lilatBouquet.id, "Tbilisi", "tomorrow");
  const broke = await pay(F.data.mandate_id, cfF.pay.token);
  check(`not enough money (${card.name}, ${gel(balance(card.iban))}): INSUFFICIENT_FUNDS`, broke.data.code === "INSUFFICIENT_FUNDS", broke.text);

  const wineOrder = paidA.find(r => r.merchant_id === "8000vintages");
  const tooMuch = await call("request_refund", { order_id: wineOrder.order_id, amount: wineOrder.amount + 10, reason: "test" });
  check("refund above the amount paid: refused", tooMuch.isError && tooMuch.data.error === "REFUND_EXCEEDS_PAYMENT", tooMuch.text);

  const forged = await fetch(`${BASE}/agora/callbacks/bank`, { method: "POST", headers: { "content-type": "application/json", "x-bank-signature": `t=${Math.floor(Date.now() / 1000)},v1=${"0".repeat(64)}` }, body: JSON.stringify({ event: "mandate.revoked", mandate_id: a1.bankMandate }) });
  check("a callback with a forged signature is rejected", forged.status === 401);
  const goodBody = JSON.stringify({ event: "ping", mandate_id: a1.bankMandate });
  const genuine = await fetch(`${BASE}/agora/callbacks/bank`, { method: "POST", headers: { "content-type": "application/json", "x-bank-signature": signCallback(goodBody) }, body: goodBody });
  check("a correctly signed callback is accepted", genuine.status === 200);

  scene("Scene 7 · the chat: mandate first, the bank, Face ID, picks within it, my choice, buy");
  const ask = "A bottle of dry Saperavi for dinner tomorrow, delivered to Vake by 19:00, up to 80 lari";
  const G = await call("create_mandate", { user_request: ask, categories: ["wine"], max_total_gel: 80, delivery_area: "Vake, Tbilisi" });
  check("mandate first, nothing planned: the card gets the consent's fields and the banks", !G.isError && G.data.planned_total === 0 && G.data.max_per_payment_gel === 80 && G.data.banks?.length === 2 && G.data.payees.length > 0, G.text);
  const direct = await get(G.data.approve_url + "?bank=tbc-demo");
  const consentG = direct.headers.get("location") ?? "";
  check("the card's bank button goes straight to the bank's consent", direct.status >= 300 && direct.status < 400 && /\/sandbox-bank\/mandates\/TBC-AG-\d{4}$/.test(consentG), consentG);
  const reviewG = await (await get(consentG + "?step=review")).text();
  check("the bank's mandate: cVRP fields, with the account, the limit (80 ₾ as asked) and the end date and time as drop-downs", isMandateForm(reviewG) && reviewG.includes('<option value="80" selected>'));
  check("pay from: only the logged-in customer's own accounts", holderAccounts().every(a => reviewG.includes(`value="${a.iban}"`)) && !reviewG.includes(minor.iban));
  check("create_mandate tells the assistant to wait for the bank in the same reply, nothing else first", /wait_for_approval/.test(G.text) && /Don't search/.test(G.text), G.text);
  const early = await call("search_catalog", { query: "saperavi", limit: 3 });
  check("a search without a mandate reminds the assistant: buying starts with create_mandate", /create_mandate first/.test(early.data.next ?? ""), early.data.next);
  const w0 = await call("wait_for_approval", { mandate_id: G.data.mandate_id });
  const g0 = await call("get_mandate", { mandate_id: G.data.mandate_id });
  check("nobody at the bank yet: wait_for_approval comes back still waiting and says call it again", w0.data.status === "awaiting_authorisation" && /wait_for_approval again/.test(w0.text), w0.text);
  check("while the assistant waits, the card sees it waiting (so it won't post 'go ahead')", g0.data.agent === "waiting", g0.data.agent);
  const waitingG = call("wait_for_approval", { mandate_id: G.data.mandate_id });
  await new Promise(r => setTimeout(r, 1200));
  const approvedAt = Date.now();
  const approvedG = await form(consentG, { action: "approve", account: current.iban });
  const w1 = await waitingG;
  check("approved at the bank: the waiting call returns at once, active, and says carry on (picks, choice, buy)", w1.data.status === "active" && Date.now() - approvedAt < 2500 && ["search_catalog", "show_products", "show_best_pick", "buy"].every(k => w1.text.includes(k)) && !/create_checkout|\bpay with\b/.test(w1.text), w1.text);
  check("it says to explain the choice as chat text above the card, not only in the card's reason", /text the buyer reads above the card/.test(w1.text) && /thinking doesn't count/.test(w1.text), w1.text);
  check("the card sees the assistant carried on: no 'go ahead' message needed", (await call("get_mandate", { mandate_id: G.data.mandate_id })).data.agent === "carried_on");
  const doneG = await (await get(approvedG.headers.get("location") ?? "")).text();
  check("after Face ID the done page closes its own tab", doneG.includes("Approved at") && doneG.includes("window.close()"));
  const found = await call("search_catalog", { query: "saperavi", mandate_id: G.data.mandate_id, limit: 5 });
  const shopsG = new Set(G.data.payees.map((p: any) => p.merchant_id));
  check("search within the mandate: only its shops, within the total", found.data.results?.length > 0 && found.data.results.every((x: any) => shopsG.has(x.merchant_id) && x.price.amount <= 80));
  const pickG = found.data.results[0];
  const best = await call("show_best_pick", { product_id: pickG.id, reason: "dry, for dinner", mandate_id: G.data.mandate_id });
  check("my choice fits the mandate, with delivery, arriving as asked", best.data.best && best.data.mandate?.fits === true && best.data.total > pickG.price.amount && /as asked/.test(best.data.delivery?.arrives ?? ""), best.text);
  const beforeG = balance(current.iban);
  const bought = await call("buy", { mandate_id: G.data.mandate_id, product_id: pickG.id, verify: false });
  check("buy: paid in one step, every mandate check passed (age included)", bought.data.status === "paid" && bought.data.checks?.every((c: any) => c.state === "ok") && bought.data.checks.some((c: any) => c.key === "age"), bought.text);
  check("item + delivery left the account, and the order went to the shop", Math.abs(beforeG - balance(current.iban) - (bought.data.amounts?.total ?? -1)) < 0.01 && !!load().orders[bought.data.order_id]?.delivered_to_shop_at);
  const twice = await call("buy", { mandate_id: G.data.mandate_id, product_id: pickG.id, verify: false });
  check("buying the same pick again pays nothing twice", twice.data.already_paid === true && Math.abs(beforeG - balance(current.iban) - bought.data.amounts.total) < 0.01, twice.text);
  const other = found.data.results.find((x: any) => x.id !== pickG.id);
  const more = await call("buy", { mandate_id: G.data.mandate_id, product_id: other.id, verify: false });
  const at = (more.data.checks ?? []).findIndex((c: any) => c.state === "failed");
  check("a second purchase under a one-payment mandate is refused; the card shows the failed check", more.data.status === "refused" && at >= 0 && more.data.checks.slice(0, at).every((c: any) => c.state === "ok") && more.data.checks.slice(at + 1).every((c: any) => c.state === "not_reached"), more.text);

  const H = await call("create_mandate", { user_request: "Saperavi for tomorrow evening, up to 80 lari", categories: ["wine"], max_total_gel: 80 });
  const directH = await get(H.data.approve_url + "?bank=bog-demo");
  await form(directH.headers.get("location") ?? "", { action: "approve", account: card.iban });
  check("approved with nobody waiting in the chat: the card is the one to say 'go ahead'", (await call("get_mandate", { mandate_id: H.data.mandate_id })).data.agent === "none");
  const poor = await call("buy", { mandate_id: H.data.mandate_id, product_id: pickG.id, verify: false });
  const last = poor.data.checks?.at(-1);
  check(`not enough money (${card.name}): every mandate rule passed, the bank's last step failed`, poor.data.status === "refused" && poor.data.code === "INSUFFICIENT_FUNDS" && last?.state === "failed" && poor.data.checks.slice(0, -1).every((c: any) => c.state === "ok"), poor.text);

  scene("Scene 8 · the buyer changes the limit and the end time at the bank");
  const K = await call("create_mandate", { user_request: "Flowers for my mother, up to 100 lari", categories: ["flowers"], max_total_gel: 100 });
  BASE = new URL(K.data.approve_url).origin;
  const consentK = (await get(K.data.approve_url + "?bank=tbc-demo")).headers.get("location") ?? "";
  const overLimit = await form(consentK, { action: "approve", account: current.iban, limit: "5000" });
  check("a limit above the bank's maximum is refused, nothing approved", overLimit.status === 400 && (await overLimit.text()).includes("Choose a limit") && getBankMandate(consentK.split("/").pop()!)?.status === "awaiting_authorisation");
  // The form's end: a day and a time, Tbilisi time (UTC+4), here the half hour two hours ahead.
  const t2 = Math.ceil((Date.now() + 2 * 3_600_000) / 1_800_000) * 1_800_000, local2 = new Date(t2 + 4 * 3_600_000).toISOString();
  const until = new Date(t2).toISOString();
  const okK = await form(consentK, { action: "approve", account: current.iban, limit: "60", until_day: local2.slice(0, 10), until_time: local2.slice(11, 16) });
  const K1 = await call("get_mandate", { mandate_id: K.data.mandate_id });
  check("approved at 60 ₾, ending on the day and time picked: Agora's mandate follows the bank", okK.status === 303 && K1.data.status === "active" && K1.data.budget?.limit === 60 && K1.data.max_per_payment_gel === 60 && Math.abs(Date.parse(K1.data.valid_until) - Date.parse(until)) < 60_000, K1.text);

  const chain = verifyChain();
  check(`audit log hash chain intact (${chain.entries} entries)`, chain.ok, JSON.stringify(chain));
} catch (e: any) {
  failed.push("crashed: " + e.message);
  console.error(e);
} finally {
  srv.stdin.end();
  console.log(`\n${failed.length ? "FAILED" : "OK"}: ${passed} passed, ${failed.length} failed${failed.length ? "\n  - " + failed.join("\n  - ") : ""}`);
  process.exitCode = failed.length ? 1 : 0;
  setTimeout(() => process.exit(process.exitCode), 200);
}
