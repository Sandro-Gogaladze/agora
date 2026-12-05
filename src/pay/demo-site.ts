// Agora's screens for recording the demo, all sandbox and labelled so:
//   GET  /merchant/<id>            the shop's Agora page: "Orders received via Agora" (paid = ordered), each with a
//                                  Refund button, and the shop's verification status
//   POST /merchant/<id>/refund     refund an order from there (back to the account that paid; the mandate gets the budget back)
//   GET  /agora/control            control room: the audit log and the bank's decisions, live (a second screen for the pitch)
//   GET  /agora/control/feed       … its data as JSON
//   GET  /demo                     storyboard: every screen in order, reset, seed a demo mandate, autoplay
//   POST /demo/reset | /demo/seed | /demo/pay
//   /connect/pay…                  what the demo browser extension (demo/extension) opens from a shop's own checkout:
//                                  Agora (choose your bank) → the bank's consent and Face ID → back to the shop, paid.
//                                  Visual only: no mandate, payment or order is made.
// The shop never sees these as real orders: in the sandbox, "the order went to the shop" means this page.

import type { IncomingMessage, ServerResponse } from "node:http";
import { esc } from "./bank-pages.ts";
import { formatIban } from "./iban.ts";
import { buyerAccounts, mandateFlow, mandatesConfig, merchantAccount, paymentsConfig } from "./config.ts";
import { load, type AgoraMandate, type Mandate, type Order } from "./store.ts";
import { consentPage, mandateChooserPage } from "./mandate-pages.ts";
import { registryEntry, isVerified, payeeOf } from "./registry.ts";
import { readAudit, resetAudit, verifyChain } from "./audit.ts";
import { beginMandateAtBank, createAgentMandate, payUnderAgentMandate, refundOrder, tbilisiTime } from "./agentic.ts";
import { CATEGORY_WORDS, refreshMandates, remaining } from "./mandates.ts";
import { resetSandbox } from "./bank.ts";
import { DEMO_PAYER, DINNER, pick } from "./demo-scenario.ts";
import { loadCatalog, loadMerchants } from "../catalog/store.ts";
import { buildCheckout } from "../shop/checkout.ts";

const gel = (n: number) => (Math.round(n * 100) / 100).toFixed(2) + " ₾";
const html = (res: ServerResponse, status: number, body: string) => { res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "SAMEORIGIN", "referrer-policy": "no-referrer" }); res.end(body); };
const json = (res: ServerResponse, status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };
const redirect = (res: ServerResponse, to: string) => { res.writeHead(303, { location: to, "cache-control": "no-store" }); res.end(); };

let catalog: { products: ReturnType<typeof loadCatalog>; merchants: ReturnType<typeof loadMerchants> } | null = null;
const shopData = () => (catalog ??= { products: loadCatalog(), merchants: loadMerchants() });

// ---------- Look: Agora's (the purple of the bank chooser) ----------

const BASE_CSS = `*{box-sizing:border-box}html,body{margin:0;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#1c1933;background:#f4f2fb}button,input,select{font:inherit}a{color:#5b4be0}
.notice{background:#fff3cd;color:#604400;text-align:center;font-size:11px;font-weight:700;padding:6px}
.top{background:#180637;color:#fff;padding:16px 24px;display:flex;align-items:center;gap:12px}.mark{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#fff;color:#180637;font-weight:800}.top b{font-size:15px}.top .sub{color:#b9b2e3;font-size:12px}.top .right{margin-left:auto;font-size:12px;color:#b9b2e3}
.wrap{max-width:1100px;margin:0 auto;padding:22px 20px 60px}h1{font-size:20px;margin:0 0 4px}h2{font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:#6e6890;margin:22px 0 10px}
.card{background:#fff;border:1px solid #e6e2f5;border-radius:14px;padding:14px 16px;margin-bottom:12px}.muted{color:#6e6890;font-size:12px}
.pill{display:inline-block;font-size:11px;font-weight:700;padding:2px 9px;border-radius:99px;background:#eeeaff;color:#5b4be0}.pill.ok{background:#e6f6ec;color:#1f7a4d}.pill.no{background:#fde8e7;color:#b3261e}.pill.warn{background:#fff4d6;color:#7a5200}
.btn{border:1px solid #d9d3f3;background:#fff;border-radius:9px;padding:8px 12px;cursor:pointer;font-weight:600;color:#1c1933;text-decoration:none;display:inline-block}.btn.primary{background:#7161f5;border-color:#7161f5;color:#fff}.btn.danger{color:#b3261e;border-color:#f1c3bf}
table{width:100%;border-collapse:collapse;font-size:13px}td,th{text-align:left;padding:6px 6px;border-bottom:1px solid #f0edf9;vertical-align:top}th{font-size:11px;color:#6e6890;font-weight:600;text-transform:uppercase}td.r,th.r{text-align:right;white-space:nowrap}
.tag{font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;background:#fff3cd;color:#604400;margin-left:6px;vertical-align:2px;letter-spacing:.04em}
@media (max-width:700px){.wrap{padding:16px 12px 50px}.top{padding:14px 14px}.hide-sm{display:none}}`;

const page = (title: string, top: string, body: string, extra = "") => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · Agora · Demo</title><style>${BASE_CSS}${extra}</style></head><body>${top}${body}</body></html>`;
const topBar = (title: string, sub: string, right = "") => `<div class="notice">DEMO · Agora concept · sandbox payments, made-up accounts, no real money</div><header class="top"><span class="mark">A</span><div><b>${esc(title)}</b><div class="sub">${esc(sub)}</div></div><span class="right">${right}</span></header>`;

// ---------- The shop's Agora page ----------

const catWord = (c: string) => CATEGORY_WORDS[c] ?? c;
const shopOrders = (mid: string) => Object.values(load().orders).filter(o => o.merchant_id === mid && o.status === "paid").sort((a, b) => (b.paid_at ?? "").localeCompare(a.paid_at ?? ""));
const bankName = (id?: string) => id === "bog-demo" ? "Bank of Georgia" : id === "tbc-demo" ? "TBC Bank" : "the buyer's bank";

function orderCard(o: Order) {
  const left = Math.round((o.total - (o.refunded_gel ?? 0)) * 100) / 100;
  const rows: [string, string][] = [
    ["Deliver to", `${o.payer.name} · ${o.payer.phone}`], ["Address", o.payer.address], ...(o.way ? [["Way", o.way] as [string, string]] : []),
    ...(o.deliver_at ? [["When", o.deliver_at] as [string, string]] : []), ...(o.arrives ? [["Estimate", o.arrives] as [string, string]] : []), ...(o.note ? [["Note / card", o.note] as [string, string]] : []),
    ["Payment", o.flow === "mandate" ? `Agora (bank mandate) · ${bankName(o.bank_id)}${o.bank_mandate_id ? " · " + o.bank_mandate_id : ""}` : `Bank transfer (open banking) · ${bankName(o.bank_id)}`],
    ["Bank reference", o.bank_reference ?? "—"], ...(o.verified_live_at ? [["Price checked", `on your site, ${tbilisiTime(o.verified_live_at)}`] as [string, string]] : []),
  ];
  return `<div class="card" data-order="${esc(o.order_id)}"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline"><div><b>${esc(o.order_id)}</b> <span class="pill ok">Paid</span>${o.refunded_gel ? ` <span class="pill warn">Refunded ${gel(o.refunded_gel)}</span>` : ""}<div class="muted">${esc(tbilisiTime(o.paid_at ?? o.created_at))}${o.delivered_to_shop_at ? " · received " + esc(tbilisiTime(o.delivered_to_shop_at)) : ""}</div></div><b style="font-size:17px">${gel(o.total)}</b></div>
<table style="margin-top:8px">${o.items.map(i => `<tr><td>${i.quantity} × ${esc(i.title)}</td><td class="r">${gel(i.line_total)}</td></tr>`).join("")}${o.delivery_gel ? `<tr><td>Delivery</td><td class="r">${gel(o.delivery_gel)}</td></tr>` : ""}</table>
<table style="margin-top:6px">${rows.map(([k, v]) => `<tr><td class="muted" style="width:130px">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table>
${(o.refunds ?? []).map(r => `<div class="muted" style="color:#00739e">↺ Refunded ${gel(r.amount)} · ${esc(tbilisiTime(r.at))} · ${esc(r.reason)} (${esc(r.refund_id)})</div>`).join("")}
${left > 0.0001 && o.flow === "mandate" ? `<form method="post" action="/merchant/${esc(o.merchant_id)}/refund" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center"><input type="hidden" name="order_id" value="${esc(o.order_id)}"><input name="amount" type="number" min="0.01" step="0.01" value="${left.toFixed(2)}" aria-label="Amount to refund" style="width:110px;padding:7px;border:1px solid #d9d3f3;border-radius:8px"><select name="reason" aria-label="Reason" style="padding:7px;border:1px solid #d9d3f3;border-radius:8px"><option>Out of stock</option><option>Customer cancelled</option><option>Can't deliver in time</option><option>Damaged</option></select><button class="btn danger">Refund</button><span class="muted">Back to the account that paid; the buyer's mandate gets the budget back.</span></form>` : ""}</div>`;
}

function verificationCard(mid: string) {
  const r = registryEntry(mid);
  if (!r) return `<div class="card"><b>Not registered for agent payments</b><p class="muted">Buyers' assistants can still find and link to your products. To be paid by them, sign up for Agora payments.</p></div>`;
  const ok = isVerified(r);
  const check = (b: boolean, t: string) => `<li>${b ? "✓" : "✗"} ${esc(t)}</li>`;
  return `<div class="card"><div style="display:flex;justify-content:space-between;gap:8px"><b>Verification</b><span class="pill ${ok ? "ok" : "warn"}">${ok ? "Verified for agent payments" : "Pending"}</span></div>
<table style="margin-top:6px"><tr><td class="muted" style="width:130px">Legal name</td><td>${esc(r.legal_name ?? "not published on the site")}${r.legal_form ? ` (${esc(r.legal_form)})` : ""}</td></tr>
${r.registration_number ? `<tr><td class="muted">Registration no.</td><td>${esc(r.registration_number)}</td></tr>` : ""}
${r.source ? `<tr><td class="muted">Source</td><td><a href="${esc(r.source)}" target="_blank" rel="noopener">${esc(r.source.replace(/^https?:\/\//, ""))}</a></td></tr>` : ""}
<tr><td class="muted">Sells</td><td>${esc(catWord(r.sector))}</td></tr><tr><td class="muted">Paid into</td><td>${esc(formatIban(r.iban))} <span class="tag">SANDBOX</span></td></tr></table>
<ul style="list-style:none;padding:0;margin:8px 0 0;font-size:13px;display:grid;gap:2px">${check(r.checks.registry, "Company found in the public registry")}${check(r.checks.iban_holder_match, "Account holder matches the company (bank check)")}${check(r.checks.website_link, "Website links back to this account")}${check(r.agreement_signed, "Agreement signed")}</ul>
<p class="muted" style="margin:8px 0 0">Legal details as published on the shop's own site. The account, the checks and the agreement are sandbox values for this demo.</p></div>`;
}

function merchantPage(mid: string) {
  const m = shopData().merchants.find(x => x.id === mid);
  const r = registryEntry(mid);
  const name = r?.name ?? m?.name ?? mid;
  const orders = shopOrders(mid);
  const total = orders.reduce((s, o) => s + o.total - (o.refunded_gel ?? 0), 0);
  const body = `<main class="wrap"><div style="display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:20px" class="cols">
<section><h1>Orders received via Agora</h1><p class="muted" style="margin:0 0 14px">Paid by the buyer's bank before they reach you: a paid order is an order. ${orders.length} order${orders.length === 1 ? "" : "s"} · ${gel(total)} received.</p>
<div id="orders">${orders.length ? orders.map(orderCard).join("") : `<div class="card muted">No orders yet. They appear here the moment a buyer's assistant pays.</div>`}</div></section>
<aside><h2 style="margin-top:6px">Your shop</h2>${verificationCard(mid)}
<div class="card"><b>How you're paid</b><p class="muted" style="margin:6px 0 0">Straight from the buyer's bank to your account, under a mandate the buyer approved at their bank. Agora never holds the money. Refunds go back the same way.</p></div></aside></div></main>
<script>setInterval(async()=>{try{const t=await (await fetch(location.pathname+"/orders",{cache:"no-store"})).text();const box=document.getElementById("orders");if(box&&t&&t!==box.dataset.last&&!box.contains(document.activeElement)){box.innerHTML=t;box.dataset.last=t}}catch{}},2500)</script>`;
  return page(`${name} orders`, topBar(`Agora for merchants · ${name}`, "Your shop's page on Agora", `<span class="hide-sm">${esc(m?.website ?? "")}</span>`), body, "@media (max-width:820px){.cols{grid-template-columns:1fr!important}}");
}

// ---------- Control room ----------

function controlFeed() {
  refreshMandates();   // show "ended" once a mandate's time is up, not only after someone opens it
  const s = load();
  const audit = readAudit();
  return {
    chain: verifyChain(audit),
    audit: audit.slice(-120).reverse().map(e => ({ seq: e.seq, at: e.at, actor: e.actor, event: e.event, text: e.text, hash: e.hash.slice(0, 10) })),
    decisions: Object.values(s.mandate_payments).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 40).map(p => ({ at: p.created_at, mandate: p.mandate_id, payee: p.payee.name, amount: p.amount, status: p.status, code: p.code, reason: p.reason, ref: p.bank_reference, categories: [...new Set(p.items.map(i => i.category))] })),
    mandates: Object.values(s.mandates).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 12).map(m => ({ id: m.id, status: m.status, kind: m.kind, spent: m.spent_gel, limit: m.max_total_gel ?? m.period?.max_gel, payments: `${m.payments_count}/${m.max_payments}`, categories: m.categories, payees: m.payees.length, left: remaining(m, s).budget_left })),
    callbacks: s.outbox.slice(-20).reverse().map(o => ({ at: o.at, event: o.event, status: o.status, attempts: o.attempts })),
  };
}

const CONTROL_CSS = `body{background:#0d0b1f;color:#e9e6ff}.wrap{max-width:1400px}.grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:18px}.panel{background:#16132e;border:1px solid #2a2550;border-radius:14px;padding:14px;min-height:200px}h2{color:#9d95d8;margin:0 0 10px}
.e{display:grid;grid-template-columns:58px 64px 1fr;gap:8px;padding:6px 4px;border-bottom:1px solid #221e42;font-size:13px}.e.new{animation:hi 2s ease-out}@keyframes hi{from{background:#3a2f8a}}.t{color:#7f78b5;font-variant-numeric:tabular-nums}.a{font-size:10px;font-weight:800;text-transform:uppercase;padding:2px 6px;border-radius:5px;text-align:center;height:fit-content}
.a.agent{background:#2d2a5a;color:#c7c1ff}.a.agora{background:#3b2a6b;color:#e0d4ff}.a.bank{background:#0f3b47;color:#8fe3f5}.a.shop{background:#123d2a;color:#9be8bf}.a.user{background:#3f3416;color:#ffd98a}
.d{padding:8px 4px;border-bottom:1px solid #221e42;font-size:13px}.d b{color:#fff}.ok{color:#7be0a5}.no{color:#ff8a80}.chain{font-size:12px;padding:6px 10px;border-radius:8px;display:inline-block}.chain.good{background:#123b29;color:#7be0a5}.chain.bad{background:#4a1714;color:#ff8a80}
.m{font-size:12px;color:#b8b1ea;padding:4px 0}.code{font-family:ui-monospace,Menlo,monospace;font-size:11px;background:#2a1c1c;color:#ff9d94;padding:1px 5px;border-radius:4px}
@media (max-width:900px){.grid{grid-template-columns:1fr}}`;

function controlPage() {
  const body = `<main class="wrap"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px"><h1 style="color:#fff">Control room</h1><span id="chain" class="chain">…</span></div>
<div class="grid"><section class="panel"><h2>Audit log · who did what</h2><div id="audit"></div></section>
<section><div class="panel"><h2>The bank's decisions</h2><div id="decisions"></div></div><div class="panel" style="margin-top:18px"><h2>Mandates</h2><div id="mandates"></div><h2 style="margin-top:14px">Signed callbacks</h2><div id="callbacks"></div></div></section></div></main>
<script>
const $=(id)=>document.getElementById(id), esc=(s)=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])), gel=(n)=>Number(n).toFixed(2)+" ₾";
const tb=(iso)=>new Date(iso).toLocaleTimeString("en-GB",{timeZone:"Asia/Tbilisi",hour:"2-digit",minute:"2-digit",second:"2-digit"});
let seen=-1;
async function tick(){try{const d=await (await fetch("/agora/control/feed",{cache:"no-store"})).json();
$("chain").className="chain "+(d.chain.ok?"good":"bad");$("chain").textContent=d.chain.ok?"✓ Hash chain intact · "+d.chain.entries+" entries":"✗ Chain broken at entry "+d.chain.broken_at;
const top=d.audit[0]?.seq??-1;$("audit").innerHTML=d.audit.map(e=>'<div class="e'+(seen>=0&&e.seq>seen?" new":"")+'"><span class="t">'+tb(e.at)+'</span><span class="a '+e.actor+'">'+e.actor+'</span><span>'+esc(e.text)+'</span></div>').join("")||'<p class="m">Nothing yet.</p>';seen=top;
$("decisions").innerHTML=d.decisions.map(p=>'<div class="d"><b>'+esc(p.payee)+'</b> · '+gel(p.amount)+' · '+(p.status==="rejected"?'<span class="no">refused</span> <span class="code">'+esc(p.code)+'</span><div class="m">'+esc(p.reason)+'</div>':'<span class="ok">paid</span> <span class="m">ref '+esc(p.ref)+' · '+esc(p.categories.join(", "))+'</span>')+'<div class="m">'+tb(p.at)+' · '+esc(p.mandate)+'</div></div>').join("")||'<p class="m">No payments yet.</p>';
$("mandates").innerHTML=d.mandates.map(m=>'<div class="m"><b style="color:#fff">'+esc(m.id)+'</b> · '+esc(m.status)+' · '+gel(m.spent)+' of '+gel(m.limit)+' · '+esc(m.payments)+' payments · '+esc(m.categories.join(", "))+' · '+m.payees+' shops</div>').join("")||'<p class="m">None.</p>';
$("callbacks").innerHTML=d.callbacks.map(c=>'<div class="m">'+tb(c.at)+' · '+esc(c.event)+' · <span class="'+(c.status==="delivered"?"ok":c.status==="failed"?"no":"")+'">'+esc(c.status)+'</span> ('+c.attempts+' tr'+(c.attempts===1?'y':'ies')+')</div>').join("")||'<p class="m">None.</p>';
}catch{}}
tick();setInterval(tick,1500);
</script>`;
  return page("Control room", topBar("Agora · control room", "The audit log and the bank's decisions, live"), body, CONTROL_CSS);
}

// ---------- Storyboard ----------

function latestMandate() {
  return Object.values(load().agora_mandates).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
}

function demoPage(flash?: string) {
  const am = latestMandate();
  const bank = am?.bank_mandate_id ? load().mandates[am.bank_mandate_id] : undefined;
  const payer = buyerAccounts()[0];
  const bankId = am?.bank_id ?? "tbc-demo";
  const firstShop = am?.planned_items[0]?.merchant_id ?? DINNER.picks[0].merchant_id;
  const app = `/sandbox-bank/app?bank=${bankId}&account=${encodeURIComponent(bank?.debtor?.iban ?? payer?.iban ?? "")}`;
  const screens: [string, string, string][] = [
    ["1", "The buyer asks in the chat", "In the chat app: “" + DINNER.user_request + "”. The assistant shows picks, then its choice, then the task card."],
    ["1", "Agora: choose your bank", am ? `/mandate/${am.id}` : ""],
    ["1", "Bank: consent", am?.bank_mandate_id ? `/sandbox-bank/mandates/${am.bank_mandate_id}?step=review` : ""],
    ["1", "Bank: Face ID (approves when it finishes)", am?.bank_mandate_id && payer ? `/sandbox-bank/mandates/${am.bank_mandate_id}?step=faceid&account=${encodeURIComponent(payer.iban)}` : ""],
    ["1", "Agora: approved, back to the chat", am ? `/mandate/${am.id}/done` : ""],
    ["2", "Bank app: agent payments and notifications", app],
    ["2", "Merchant page: orders received via Agora", `/merchant/${firstShop}`],
    ["3", "Control room: refusals (PAYEE_NOT_ALLOWED, CATEGORY_NOT_ALLOWED)", "/agora/control"],
    ["4", "Bank app: demo controls (decline the next payment to a shop)", app + "&tab=demo"],
    ["5", "Bank app: the mandate (pause, resume, revoke)", bank ? `/sandbox-bank/app/mandates/${bank.id}?bank=${bankId}&account=${encodeURIComponent(bank.debtor?.iban ?? payer.iban)}` : ""],
    ["6", "Merchant page: refund", `/merchant/${firstShop}`],
  ];
  const steps = [
    am ? { url: `/mandate/${am.id}`, caption: "Agora: the rules, and the buyer's bank", ms: 5000 } : null,
    am?.bank_mandate_id ? { url: `/sandbox-bank/mandates/${am.bank_mandate_id}?step=review`, caption: "The bank shows the rules it will enforce", ms: 7000 } : null,
    am?.bank_mandate_id && payer ? { url: `/sandbox-bank/mandates/${am.bank_mandate_id}?step=faceid&account=${encodeURIComponent(payer.iban)}`, caption: "Face ID (simulated): approved once", ms: 5000 } : null,
    am ? { url: `/mandate/${am.id}/done`, caption: "Back to the chat: the assistant pays each shop", ms: 3500, then: "pay" } : null,
    { url: app, caption: "Three payments, no more approvals: the bank's notifications", ms: 6500 },
    { url: `/merchant/${firstShop}`, caption: "The order is on the shop's Agora page, paid", ms: 6000 },
    { url: "/agora/control", caption: "Every step in the audit log, hash-chained", ms: 6500 },
  ].filter(Boolean);
  const status = am ? `${am.id} · ${am.status}${am.bank_mandate_id ? " · bank " + am.bank_mandate_id : ""}` : "no demo mandate yet";
  const body = `<main class="wrap">${flash ? `<div class="card" style="border-color:#c9c1f7">${esc(flash)}</div>` : ""}
<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:6px"><h1 style="margin-right:auto">Demo storyboard</h1>
<form method="post" action="/demo/reset"><button class="btn danger">Reset demo</button></form>
<form method="post" action="/demo/seed"><button class="btn">Seed a demo mandate</button></form>
<button class="btn primary" id="play">▶ Autoplay</button><label class="muted"><input type="checkbox" id="phone"> phone width</label></div>
<p class="muted" style="margin:0 0 14px">Latest mandate: ${esc(status)}. Payments flow: ${mandateFlow() ? "mandate" : "payment per shop (set \"flow\": \"mandate\" in data/payments.json)"}${paymentsConfig().mode !== "sandbox" ? " · payments are off" : ""}.</p>
<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:18px" class="cols"><section>
${screens.map(([n, t, u]) => `<div class="card" style="display:flex;gap:10px;align-items:baseline;padding:10px 14px"><span class="pill">Scene ${n}</span><div style="min-width:0">${u.startsWith("/") ? `<a href="${esc(u)}" target="stage" data-url="${esc(u)}">${esc(t)}</a>` : `<b>${esc(t)}</b>${u ? `<div class="muted">${esc(u)}</div>` : `<div class="muted">Seed a demo mandate first.</div>`}`}</div></div>`).join("")}
<p class="muted">Scenes 3 to 6 in full: <code>node scripts/demo-mandate.ts</code> (scene 3 needs the red-team fixture, off by default).</p></section>
<section style="position:sticky;top:10px;align-self:start"><div class="card" style="padding:8px"><div id="cap" class="muted" style="padding:4px 6px 8px;min-height:24px">Click a screen, or ▶ Autoplay.</div><div id="frame" style="margin:auto;transition:width .3s;width:100%"><iframe name="stage" id="stage" src="about:blank" style="width:100%;height:680px;border:0;border-radius:10px;background:#fff"></iframe></div></div></section></div></main>
<script>
const steps=${JSON.stringify(steps).replace(/</g, "\\u003c")};
const stage=document.getElementById("stage"),cap=document.getElementById("cap"),frame=document.getElementById("frame");
document.getElementById("phone").onchange=(e)=>{frame.style.width=e.target.checked?"390px":"100%"};
document.querySelectorAll("a[data-url]").forEach(a=>a.addEventListener("click",()=>{cap.textContent=a.textContent}));
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
document.getElementById("play").onclick=async()=>{
  if(!steps.length||!steps[0].url.startsWith("/mandate/")){cap.textContent="Seeding a demo mandate…";const r=await fetch("/demo/seed?json=1",{method:"POST"});if(r.ok){location.href="/demo?autoplay=1";return}cap.textContent="Couldn't seed: "+(await r.text());return}
  for(const s of steps){cap.textContent=s.caption;stage.src=s.url;await wait(s.ms);if(s.then==="pay"){cap.textContent="The assistant pays each shop…";await fetch("/demo/pay",{method:"POST"});}}
  cap.textContent="Done. Reset and seed to record again.";
};
if(new URLSearchParams(location.search).get("autoplay")==="1")document.getElementById("play").click();
</script>`;
  return page("Demo storyboard", topBar("Agora · demo storyboard", "Every screen in order, for recording"), body, "@media (max-width:900px){.cols{grid-template-columns:1fr!important}}");
}

/** Creates the dinner mandate (scene 1) and sends it to the TBC demo bank, waiting for approval. */
async function seedMandate() {
  const { products, merchants } = shopData();
  const picks = DINNER.picks.map(p => ({ p: pick(products, p), reason: p.reason }));
  const missing = picks.find(x => !x.p);
  if (missing) throw new Error("A demo product is missing from the catalog.");
  const v = createAgentMandate(products, merchants, { user_request: DINNER.user_request, categories: DINNER.categories, max_total_gel: DINNER.max_total_gel, planned_items: picks.map(x => ({ id: x.p!.id, quantity: 1, reason: x.reason })) });
  await beginMandateAtBank(v.mandate_id, "tbc-demo");
  return v.mandate_id;
}

/** Plays the assistant's part after approval: one checkout and one payment per planned shop. */
async function payPlanned() {
  const am = latestMandate();
  if (!am) throw new Error("No demo mandate.");
  const { products, merchants } = shopData();
  const out: string[] = [];
  for (const mid of [...new Set(am.planned_items.map(p => p.merchant_id))]) {
    if (Object.values(load().orders).some(o => o.mandate_id === am.id && o.merchant_id === mid && o.status === "paid")) continue;
    const items = am.planned_items.filter(p => p.merchant_id === mid).map(p => ({ id: p.product_id, quantity: p.quantity }));
    const co: any = await buildCheckout(products, merchants, { items, delivery_area: DINNER.area, deliver_at: DINNER.deliver_at, recipient: DEMO_PAYER, verify: false });
    const c = co.checkouts?.[0];
    if (!c?.pay?.available) { out.push(`${mid}: not payable (${c?.pay?.reason ?? "no checkout"})`); continue; }
    const r: any = await payUnderAgentMandate(products, merchants, { mandate_id: am.id, checkout_token: c.pay.token, payer: DEMO_PAYER, deliver_at: DINNER.deliver_at, age_confirmed: true });
    out.push(`${r.merchant}: ${r.status}${r.code ? " " + r.code : ""}`);
  }
  return out;
}


// ---------- "Pay with Agora" on a shop's own checkout (demo/extension) ----------
// The extension sends the buyer here with the shop, the amount and where to come back. Every step only
// shows what the flow would look like; nothing is created or paid.

const RETURN_OK = /^https:\/\/(www\.)?(8000vintages\.ge|extra\.ge)\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//;
interface ConnectState { s: string; n: string; a: number; t: string; r: string; b?: string }
const packState = (c: ConnectState) => Buffer.from(JSON.stringify(c)).toString("base64url");
function unpackState(tok: string): ConnectState | null {
  try { const c = JSON.parse(Buffer.from(tok, "base64url").toString("utf8")); return c && typeof c.r === "string" && RETURN_OK.test(c.r) && Number(c.a) > 0 ? { ...c, a: Math.round(Number(c.a) * 100) / 100 } : null; } catch { return null; }
}

/** A one-payment mandate, shaped for the chooser and consent screens. */
function connectMandate(c: ConnectState): { am: AgoraMandate; bank: Mandate } {
  const reg = registryEntry(c.s);
  const payee = reg ? payeeOf(reg) : { merchant_id: c.s, name: c.n, iban: merchantAccount(c.s, c.n).iban };
  const category = reg?.sector ?? "other";
  const until = new Date(Date.now() + 15 * 60_000).toISOString(), now = new Date().toISOString();
  const planned = [{ product_id: "-", title: c.t || "Your cart", merchant_id: c.s, merchant: c.n, quantity: 1, unit_price: c.a, category }];
  const am: AgoraMandate = { id: "AGM-DEMO", user_request: "", kind: "task", categories: [category], max_total_gel: c.a, max_per_payment_gel: c.a, max_payments: 1, valid_until: until, planned_items: planned, payees: [payee], status: "awaiting_bank", bank_id: c.b, created_at: now, updated_at: now };
  const bank: Mandate = { id: c.b === "bog-demo" ? "BOG-AG-DEMO" : "TBC-AG-DEMO", bank_id: c.b ?? "tbc-demo", kind: "task", status: "awaiting_authorisation", initiator: { id: mandatesConfig().initiator.id, name: mandatesConfig().initiator.name }, payees: [payee], categories: [category], max_per_payment_gel: c.a, max_total_gel: c.a, max_payments: 1, valid_until: until, planned_items: planned, spent_gel: 0, payments_count: 0, created_at: now };
  return { am, bank };
}

async function handleConnect(req: IncomingMessage, res: ServerResponse, url: URL, path: string, readBody: () => Promise<string>): Promise<boolean> {
  const bad = () => { html(res, 400, page("Pay with Agora", topBar("Agora", "Pay with Agora · concept"), `<main class="wrap"><div class="card"><b>This payment link is incomplete or not for a demo shop.</b></div></main>`)); return true; };
  if (path === "/connect/pay" && req.method === "GET") {
    const ret = url.searchParams.get("return") ?? "";
    const c: ConnectState = { s: (url.searchParams.get("shop") ?? "").replace(/[^a-z0-9-]/g, "").slice(0, 40), n: (url.searchParams.get("name") ?? "").slice(0, 60), a: Number(url.searchParams.get("amount")), t: (url.searchParams.get("items") ?? "").slice(0, 120), r: ret };
    if (!c.s || !c.n || !(c.a > 0) || !RETURN_OK.test(ret)) return bad();
    redirect(res, `/connect/pay/${packState(c)}`); return true;
  }
  const m = path.match(/^\/connect\/pay\/([A-Za-z0-9_-]+)(\/bank)?$/);
  if (!m) return false;
  const c = unpackState(m[1]);
  if (!c) return bad();
  if (!m[2]) {
    if (req.method === "POST") { const b = new URLSearchParams(await readBody()).get("bank") === "bog-demo" ? "bog-demo" : "tbc-demo"; redirect(res, `/connect/pay/${packState({ ...c, b })}/bank`); return true; }
    const { am } = connectMandate(c);
    html(res, 200, mandateChooserPage(am, { label: `Pay ${c.n}`, amount: gel(c.a), fee: "one payment, straight from your account to the shop", to: c.t || "your cart", fine: "Your bank shows the payment, you confirm with Face ID, and the shop is paid at once. Agora concept: no real bank, no real money.", note: "PAY WITH AGORA · CONCEPT · DEMO" }));
    return true;
  }
  const { bank } = connectMandate(c);
  if (req.method === "POST") {
    const f = new URLSearchParams(await readBody());
    const action = f.get("action"), account = f.get("account") ?? buyerAccounts()[0]?.iban ?? "";
    if (action === "confirm") { redirect(res, `/connect/pay/${m[1]}/bank?step=faceid&account=${encodeURIComponent(account)}`); return true; }
    if (action === "approve") {
      const ref = "SBX" + Math.random().toString(16).slice(2, 10).toUpperCase();
      redirect(res, c.r.replace(/#.*$/, "") + "#agora-paid=" + encodeURIComponent(JSON.stringify({ amount: c.a, shop: c.n, bank: c.b === "bog-demo" ? "Bank of Georgia" : "TBC Bank", ref })));
      return true;
    }
    redirect(res, c.r.replace(/#.*$/, "") + "#agora-declined"); return true;
  }
  html(res, 200, consentPage(bank, url.searchParams.get("step"), undefined, url.searchParams.get("account") ?? undefined, `For your payment to ${c.n}.`));
  return true;
}

// ---------- Routes ----------

/** Answers /merchant/…, /agora/control… and /demo…; false for anything else. */
export async function handleDemoSite(req: IncomingMessage, res: ServerResponse, url: URL, readBody: () => Promise<string>): Promise<boolean> {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  try {
    let m = path.match(/^\/merchant\/([a-z0-9-]+)(\/orders|\/refund)?$/);
    if (m) {
      const mid = m[1];
      if (!registryEntry(mid) && !shopData().merchants.some(x => x.id === mid)) { html(res, 404, page("Not found", topBar("Agora for merchants", ""), `<main class="wrap"><h1>No such shop</h1></main>`)); return true; }
      if (m[2] === "/orders") { res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); const os = shopOrders(mid); res.end(os.length ? os.map(orderCard).join("") : `<div class="card muted">No orders yet. They appear here the moment a buyer's assistant pays.</div>`); return true; }
      if (m[2] === "/refund" && req.method === "POST") {
        const f = new URLSearchParams(await readBody());
        const amount = f.get("amount") ? Number(f.get("amount")) : undefined;
        try { await refundOrder(f.get("order_id") ?? "", amount, f.get("reason") ?? "Refund", "merchant"); }
        catch (e: any) { html(res, 400, page("Refund", topBar("Agora for merchants", ""), `<main class="wrap"><div class="card"><b>Refund not made</b><p>${esc(e.message)}</p><a class="btn" href="/merchant/${esc(mid)}">Back</a></div></main>`)); return true; }
        redirect(res, `/merchant/${mid}`); return true;
      }
      html(res, 200, merchantPage(mid)); return true;
    }
    if (path.startsWith("/connect/pay")) return await handleConnect(req, res, url, path, readBody);
    if (path === "/agora/control") { html(res, 200, controlPage()); return true; }
    if (path === "/agora/control/feed") { json(res, 200, controlFeed()); return true; }
    if (path === "/demo" && req.method === "GET") { html(res, 200, demoPage(url.searchParams.get("msg") ?? undefined)); return true; }
    if (path === "/demo/reset" && req.method === "POST") { resetSandbox(); resetAudit(); redirect(res, "/demo?msg=" + encodeURIComponent("Started over: original balances, no mandates, payments or orders, an empty audit log.")); return true; }
    if (path === "/demo/seed" && req.method === "POST") {
      const id = await seedMandate();
      if (url.searchParams.get("json")) json(res, 201, { mandate_id: id, approve_url: `/mandate/${id}` });
      else redirect(res, "/demo?msg=" + encodeURIComponent(`Seeded ${id}: “${DINNER.user_request}”, waiting for approval at TBC Bank (demo).`));
      return true;
    }
    if (path === "/demo/pay" && req.method === "POST") { json(res, 200, { paid: await payPlanned() }); return true; }
  } catch (e: any) {
    console.error("demo page:", e.message);
    json(res, 500, { error: e.message }); return true;
  }
  return false;
}
