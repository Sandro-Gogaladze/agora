// The buyer's receipt for an order paid under a mandate:
//   GET /receipt/<order>?t=<token>
// The token is an HMAC of the order id, so only someone given the link (the buyer, in the chat) can open it:
// the receipt shows their name and delivery address.

import { createHmac, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { esc } from "./bank-pages.ts";
import { publicBase, signingKey } from "./config.ts";
import { load, type Order } from "./store.ts";
import { tbilisiTime } from "../lib/when.ts";

const gel = (n: number) => (Math.round(n * 100) / 100).toFixed(2) + " ₾";
const bankName = (id?: string) => id === "bog-demo" ? "Bank of Georgia" : id === "tbc-demo" ? "TBC Bank" : "Your bank";
const token = (orderId: string) => createHmac("sha256", signingKey()).update("receipt:" + orderId).digest("hex").slice(0, 24);

/** The receipt's link, to give the buyer once an order is paid. */
export const receiptUrl = (orderId: string) => `${publicBase()}/receipt/${encodeURIComponent(orderId)}?t=${token(orderId)}`;

function valid(orderId: string, t: string | null) {
  if (!t) return false;
  const a = Buffer.from(t), b = Buffer.from(token(orderId));
  return a.length === b.length && timingSafeEqual(a, b);
}

const CSS = `*{box-sizing:border-box}html,body{margin:0;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#1c1933;background:#f4f2fb}
main{max-width:520px;margin:32px auto;padding:0 16px 48px}.sheet{background:#fff;border:1px solid #e6e2f5;border-radius:20px;overflow:hidden;box-shadow:0 18px 50px rgba(24,6,55,.10)}
.top{background:#180637;color:#fff;padding:16px 22px;display:flex;align-items:center;gap:12px}.mark{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:#fff;color:#180637;font-weight:800}.top .sub{color:#b9b2e3;font-size:12px}
.hero{text-align:center;padding:28px 22px 18px;border-bottom:1px dashed #e6e2f5}.check{display:grid;place-items:center;width:64px;height:64px;margin:0 auto 14px;border-radius:50%;background:#16a34a;color:#fff;font-size:34px;font-weight:800}
.hero h1{font-size:19px;margin:0 0 4px}.hero .amt{font-size:30px;font-weight:750;margin:8px 0 2px}.muted{color:#6e6890;font-size:12.5px}
.refund{color:#00739e;font-weight:600}section{padding:14px 22px}h2{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#6e6890;margin:0 0 8px}
table{width:100%;border-collapse:collapse;font-size:13.5px}td{padding:5px 0;vertical-align:top}td.r{text-align:right;white-space:nowrap;padding-left:12px}tr.sum td{border-top:1px solid #f0edf9;padding-top:9px;font-weight:700}td.k{color:#6e6890;width:140px}
section+section{border-top:1px solid #f0edf9}.foot{text-align:center;padding:14px 22px 20px;color:#6e6890;font-size:11.5px}
@media print{body{background:#fff}main{margin:0 auto}.sheet{box-shadow:none}}`;

function receiptPage(o: Order) {
  const refunded = o.refunded_gel ?? 0;
  const details: [string, string][] = [
    ["Order", o.order_id],
    ["Paid", tbilisiTime(o.paid_at ?? o.created_at) + " (Tbilisi)"],
    ["Paid with", `${bankName(o.bank_id)} · Face ID`],
    ...(o.bank_mandate_id ? [["Mandate", o.bank_mandate_id] as [string, string]] : []),
    ["Bank reference", o.bank_reference ?? "—"],
  ];
  const delivery: [string, string][] = [
    ["Deliver to", o.payer.name + (o.payer.phone ? " · " + o.payer.phone : "")],
    ["Address", o.payer.address],
    ...(o.arrives ? [["Arrives", o.arrives] as [string, string]] : []),
    ...(o.note ? [["Card / note", o.note] as [string, string]] : []),
  ];
  const rows = (r: [string, string][]) => r.map(([k, v]) => `<tr><td class="k">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="color-scheme" content="light"><title>Receipt ${esc(o.order_id)} · Agora</title><style>${CSS}</style></head><body><main><div class="sheet">
<header class="top"><span class="mark">A</span><div><b>Agora</b><div class="sub">Receipt</div></div></header>
<div class="hero"><div class="check">✓</div><h1>Payment complete</h1><div class="muted">to ${esc(o.merchant)}</div><div class="amt">${gel(o.total)}</div>${refunded ? `<div class="refund">↺ ${gel(refunded)} refunded</div>` : ""}</div>
<section><h2>Items</h2><table>${o.items.map(i => `<tr><td>${i.quantity} × ${esc(i.title)}</td><td class="r">${gel(i.line_total)}</td></tr>`).join("")}<tr><td>Delivery</td><td class="r">${gel(o.delivery_gel)}</td></tr><tr class="sum"><td>Total</td><td class="r">${gel(o.total)}</td></tr></table></section>
<section><h2>Payment</h2><table>${rows(details)}</table></section>
<section><h2>Delivery</h2><table>${rows(delivery)}</table></section>
<div class="foot">Paid from your account straight to ${esc(o.merchant)}. Agora never holds your money.</div>
</div></main></body></html>`;
}

/** Answers /receipt/<order>; false for anything else. */
export function handleReceipt(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  const m = url.pathname.match(/^\/receipt\/([A-Za-z0-9-]+)\/?$/);
  if (!m || (req.method !== "GET" && req.method !== "HEAD")) return false;
  const o = load().orders[m[1]];
  const ok = o && o.status === "paid" && valid(m[1], url.searchParams.get("t"));
  res.writeHead(ok ? 200 : 404, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" });
  res.end(req.method === "HEAD" ? undefined : ok ? receiptPage(o) : `<!doctype html><meta charset="utf-8"><title>Receipt · Agora</title><p style="font:15px system-ui;text-align:center;margin-top:80px">No receipt here. Check the link from your chat.</p>`);
  return true;
}
