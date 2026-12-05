// Our own pages in a bank payment (in open-banking terms, the payment initiation provider's pages).
// The order card and the assistant only ever link here, so links keep working whichever bank is used:
//   GET  /pay/<order>        choose your bank (skipped when only one is connected), then on to the bank
//   POST /pay/<order>        start the payment at the chosen bank and go to its approval page
//   GET  /pay/<order>/done   where the bank sends the buyer back: paid or not, then back to the chat
//   /mandate/<id>[/done]     the same for an agent-payment mandate (mandate-pages.ts)
// startPaymentServer() serves these and the test bank on localhost for local (stdio) servers.

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { handleBank, html, readBody, redirect } from "./bank.ts";
import { bankLogo } from "./logos.ts";
import { esc, tbilisi } from "./bank-pages.ts";
import { banks } from "./banks.ts";
import { paymentsConfig, setPublicBase } from "./config.ts";
import { beginBankPayment, orderById, refresh } from "./orders.ts";
import type { Order } from "./store.ts";
import { handleAgoraMandatePages } from "./mandate-pages.ts";
import { handleDemoSite } from "./demo-site.ts";

const gel = (n: number) => n.toFixed(2) + " ₾";
const testMode = () => paymentsConfig().mode === "sandbox";

function page(title: string, body: string, refreshSeconds?: number) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
${refreshSeconds ? `<meta http-equiv="refresh" content="${refreshSeconds}">` : ""}<title>${esc(title)} · Agent-Ready Georgia</title>
<style>
:root{--fg:#1b1b1b;--muted:#5f6368;--line:#e3e3e3;--bg:#faf9f5;--card:#fff;--accent:#1f4fbf;--ok:#1f7a4d;--no:#b3261e;--warn:#7a5200;--warnbg:#fff4d6}
@media (prefers-color-scheme:dark){:root{--fg:#ececec;--muted:#a3a3a3;--line:#333;--bg:#151515;--card:#1e1e1e;--accent:#8ab4ff;--ok:#5cc28e;--no:#ff8a80;--warn:#ffd27a;--warnbg:#3a2f12}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
.banner{background:var(--warnbg);color:var(--warn);text-align:center;font-weight:700;font-size:13px;padding:8px 16px}
main{max-width:460px;margin:28px auto;padding:0 16px}.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px}
.brand{font-weight:700;font-size:13px;color:var(--muted);margin-bottom:10px}h1{font-size:21px;margin:0 0 6px}.muted{color:var(--muted);font-size:14px}
.sum{display:flex;justify-content:space-between;gap:12px;padding:4px 0;font-size:15px}.sum.total{font-weight:800;font-size:18px;border-top:1px solid var(--line);margin-top:6px;padding-top:8px}
.bank{display:flex;align-items:center;justify-content:space-between;width:100%;font:inherit;font-weight:700;text-align:left;padding:14px 16px;margin-top:8px;border:1px solid var(--line);border-radius:12px;background:transparent;color:var(--fg);cursor:pointer}
.bank:hover{border-color:var(--accent)}.tag{font-size:11px;font-weight:700;color:var(--warn);border:1px solid var(--warn);border-radius:99px;padding:1px 7px}
.result{font-size:22px;font-weight:800;margin:0 0 6px}.ok{color:var(--ok)}.no{color:var(--no)}
a.btn{display:block;text-align:center;font-weight:700;padding:12px 16px;margin-top:12px;border-radius:12px;border:1px solid var(--line);color:var(--fg);text-decoration:none}
.spin{display:inline-block;width:14px;height:14px;border:2px solid var(--line);border-top-color:var(--fg);border-radius:50%;animation:s .8s linear infinite;vertical-align:-2px;margin-right:8px}@keyframes s{to{transform:rotate(360deg)}}
</style></head><body>${testMode() ? `<div class="banner">TEST MODE · test bank, made-up accounts, no real money</div>` : ""}<main>${body}</main></body></html>`;
}

const summary = (o: Order) => `${o.items.map(i => `<div class="sum"><span>${i.quantity} × ${esc(i.title)}</span><span>${gel(i.line_total)}</span></div>`).join("")}
${o.delivery_gel ? `<div class="sum"><span>Delivery</span><span>${gel(o.delivery_gel)}</span></div>` : ""}
<div class="sum total"><span>Total</span><span>${gel(o.total)}</span></div>`;

function choosePage(o: Order) {
  const available = banks(), selected = available.some(b => b.id === o.bank_id) ? o.bank_id : available[0]?.id;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Choose your bank · Demo</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff;color:#1c1933;font:14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.wrap{max-width:430px;min-height:100dvh;margin:auto;background:#fff}.notice{background:#fff3cd;color:#604400;text-align:center;font-weight:700;font-size:10px;padding:5px}.top{height:95px;background:#180637;color:white;padding:22px 24px;display:flex;align-items:flex-start;gap:10px}.mark{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:#fff;color:#180637;font-weight:800}.top strong{padding-top:9px}.sheet{background:#fff;border-radius:28px 28px 0 0;margin-top:-28px;padding:38px 26px 24px;min-height:calc(100dvh - 90px)}.label{text-align:center;color:#777;font-size:12px}.amount{text-align:center;font-size:38px;margin:4px 0 8px}.fee{text-align:center;color:#9488eb;font-size:12px;margin:0}.to{text-align:center;color:#888;font-size:11px;margin:10px 0 36px}fieldset{border:0;margin:0 0 16px;padding:0;min-width:0}legend{font-size:12px;color:#777;padding:0;margin-bottom:10px}.banks{display:grid;grid-template-columns:1fr 1fr;gap:10px}.bank{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;padding:18px 10px 14px;border:1.5px solid #e6e4f2;border-radius:14px;cursor:pointer;text-align:center;font-size:13px;font-weight:600;color:#222;background:#fff;transition:border-color .15s,box-shadow .15s}.bank input{position:absolute;opacity:0;pointer-events:none}.bank:has(input:checked){border-color:#7161f5;box-shadow:0 0 0 3px rgba(113,97,245,.15)}.bank:has(input:focus-visible){outline:2px solid #7161f5;outline-offset:2px}.tick{position:absolute;top:8px;right:8px;width:18px;height:18px;border-radius:50%;border:1.5px solid #d6d3ea;display:grid;place-items:center;font-size:11px;line-height:1;color:transparent}.bank:has(input:checked) .tick{background:#7161f5;border-color:#7161f5;color:#fff}.logo-tile{width:44px;height:44px;display:grid;place-items:center;line-height:0}.initial{width:40px;height:40px;border-radius:50%;background:#eeeaff;color:#180637;display:grid;place-items:center;font-weight:800;line-height:1}.tag{font-size:10px;font-weight:500;color:#9a96b5}button{width:100%;border:0;border-radius:9px;background:#7161f5;color:#fff;padding:13px;font:14px system-ui;cursor:pointer}.fine{text-align:center;font-size:11px;color:#999;margin:14px auto;max-width:280px}details{margin-top:45px;color:#999;font-size:11px}.sum{display:flex;justify-content:space-between;gap:10px;padding:4px}.brand-note{text-align:center;font-size:10px;color:#aaa;margin-top:70px}
@media (min-width:760px){body{background:#f1eff8}.wrap{max-width:900px;min-height:0;margin:40px auto;border-radius:24px;overflow:hidden;box-shadow:0 20px 60px rgba(24,6,55,.14)}.top{height:112px;padding:26px 48px}.sheet{display:grid;grid-template-columns:1fr 1.1fr;column-gap:56px;align-content:start;min-height:0;padding:44px 48px 32px}.label{grid-column:1;grid-row:1;text-align:left}.amount{grid-column:1;grid-row:2;text-align:left;font-size:46px;margin:6px 0 8px}.fee{grid-column:1;grid-row:3;text-align:left}.to{grid-column:1;grid-row:4;text-align:left;margin:10px 0 0}details{grid-column:1;grid-row:5;margin-top:28px}form{grid-column:2;grid-row:1/span 4}.fine{grid-column:2;grid-row:5;text-align:left;max-width:none;margin:12px 0 0}.brand-note{grid-column:1/-1;grid-row:6;margin-top:40px}}
</style></head><body><main class="wrap"><div class="notice">DEMO · simulated payment · no real money</div><header class="top"><div class="mark">AR</div><strong>Agent-Ready Georgia</strong></header><section class="sheet"><div class="label">Amount to pay</div><div class="amount">${gel(o.total)}</div><p class="fee">Total payable including fees ${gel(o.total)}</p><p class="to">to ${esc(o.merchant)} · ${esc(o.order_id)}</p><form method="post"><fieldset><legend>Choose your bank</legend><div class="banks">${available.map(b => {
    // Every connected bank on show at once (no dropdown): tap one, then Pay.
    const [title, tag] = b.name.split(" · ");
    return `<label class="bank"><input type="radio" name="bank" value="${esc(b.id)}"${b.id === selected ? " checked" : ""}><span class="tick" aria-hidden="true">✓</span><span class="logo-tile" aria-hidden="true">${bankLogo(b.id, 40) || `<span class="initial">${esc(title.slice(0, 1))}</span>`}</span><span>${esc(title)}</span>${tag ? `<span class="tag">${esc(tag)}</span>` : ""}</label>`;
  }).join("")}</div></fieldset><button>Pay</button></form><p class="fine">Demo payment. No real bank connection or money transfer.</p><details><summary>Order details</summary>${summary(o)}</details><div class="brand-note">PAYMENT INITIATION · DEMO</div></section></main></body></html>`;
}

function donePage(o: Order) {
  if (o.status === "paid" && testMode()) return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Transaction complete · Demo</title><style>body{margin:0;font:14px system-ui;text-align:center;color:#191735;background:#fff}.notice{background:#fff3cd;color:#604400;padding:6px;font-size:10px;font-weight:700}.receipt{max-width:430px;margin:auto;min-height:100dvh}.check{display:grid;place-items:center;width:70px;height:70px;margin:130px auto 30px;border-radius:50%;background:#83c63f;color:white;font-size:42px}h1{font-size:17px}p{color:#999;font-size:12px}@media (min-width:760px){body{background:#f1eff8}.receipt{max-width:760px;min-height:0;margin:40px auto;padding-bottom:64px;background:#fff;border-radius:24px;overflow:hidden;box-shadow:0 20px 60px rgba(24,6,55,.14)}.check{margin:72px auto 26px;width:84px;height:84px;font-size:48px}h1{font-size:22px}p{font-size:14px}}</style></head><body><main class="receipt"><div class="notice">DEMO · simulated payment · no real money</div><div class="check">✓</div><h1>Transaction Complete</h1><p>${gel(o.total)} demo payment to ${esc(o.merchant)}</p><p>No money was transferred and no order was sent to the shop.</p><p>You can return to the chat.</p></main></body></html>`;
  const body = o.status === "paid"
    ? `<p class="result ok">✓ Paid ${gel(o.total)}</p><p>to <b>${esc(o.merchant)}</b>${o.paid_from ? ` from ${esc(o.paid_from)}` : ""}. The shop has your order and delivery details.</p>
<p class="muted">Order ${esc(o.order_id)}${o.bank_reference ? ` · bank reference ${esc(o.bank_reference)}` : ""}${o.paid_at ? ` · ${esc(tbilisi(o.paid_at))}` : ""}</p>
<p><b>You can close this page and go back to the chat.</b> Your order card there shows the payment too.</p>`
    : o.status === "awaiting_approval"
      ? `<p class="result"><span class="spin"></span>Waiting for your bank…</p><p>If you haven't approved the payment yet, do it in your bank. This page updates by itself.</p><a class="btn" href="/pay/${esc(o.order_id)}">Open your bank again</a>`
      : `<p class="result no">Not paid</p><p>${esc(o.failure_reason ?? (o.status === "expired" ? "not approved in time" : o.status === "cancelled" ? "declined in the bank" : "the bank rejected it"))}. Nothing left your account.</p>
<p><b>Go back to the chat to try again.</b></p>`;
  return page(o.status === "paid" ? "Paid" : "Payment", `<div class="card"><div class="brand">Agent-Ready Georgia · order ${esc(o.order_id)}</div>${body}<details style="margin-top:12px"><summary class="muted">Order details</summary>${summary(o)}</details></div>`, o.status === "awaiting_approval" ? 3 : undefined);
}

const notFound = () => page("Not found", `<div class="card"><p class="result no">This payment link isn't valid</p><p>It may be old or mistyped. Go back to the chat and start the payment again.</p></div>`);

const psuIp = (req: IncomingMessage) => String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "").split(",")[0].trim() || undefined;

/** Answers /pay/… requests; returns false for anything else. */
export async function handlePay(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
  const m = url.pathname.match(/^\/pay\/(ORD-[0-9A-F]{8})(\/done)?\/?$/i);
  if (!m) return false;
  const id = m[1].toUpperCase();
  try {
    if (!orderById(id)) { html(res, 404, notFound()); return true; }
    if (m[2]) { const r = await refresh(id); html(res, 200, donePage(r!.o)); return true; }

    let bankId: string | undefined;
    if (req.method === "POST") bankId = new URLSearchParams(await readBody(req)).get("bank") ?? undefined;
    else {
      const r = await refresh(id);
      if (r!.o.status !== "awaiting_approval") { redirect(res, `/pay/${id}/done`, 302); return true; }
      // Show a shared chooser every time when more than one bank is configured.
      const all = banks();
      if (all.length === 1) bankId = all[0].id;
      else { html(res, 200, choosePage(r!.o)); return true; }
    }
    const out = await beginBankPayment(id, bankId ?? "", psuIp(req));
    if ("done" in out) redirect(res, `/pay/${id}/done`, 303);
    else redirect(res, out.redirect, req.method === "POST" ? 303 : 302);
    return true;
  } catch (e: any) {
    console.error("payment page:", e.message);
    html(res, 502, page("Payment", `<div class="card"><p class="result no">Couldn't reach the bank</p><p>${esc(e.message)}</p><a class="btn" href="/pay/${esc(id)}">Try again</a></div>`));
    return true;
  }
}

/** For local stdio servers: serve the payment pages and the test bank on localhost, so links open in a browser. */
export function startPaymentServer(port: number) {
  const srv = createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://x");
    if (await handlePay(req, res, url)) return;
    if (await handleAgoraMandatePages(req, res, url, () => readBody(req))) return;
    if (await handleDemoSite(req, res, url, () => readBody(req))) return;
    if (await handleBank(req, res, url)) return;
    redirect(res, "/sandbox-bank", 302);
  });
  // Each local server serves its own pages (another one, maybe older code, may hold the port):
  // if the port is taken, take the next free one, so links always reach this server's code.
  let p = port;
  const listen = () => { setPublicBase(`http://localhost:${p}`); srv.listen(p, "127.0.0.1"); };
  srv.on("error", (e: any) => {
    if (e.code === "EADDRINUSE" && p < port + 9) { p++; listen(); }
    else console.error("payment pages:", e.message);
  });
  listen();
  srv.unref();
}
