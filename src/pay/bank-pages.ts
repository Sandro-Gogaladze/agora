// What the test bank's pages look like. Only markup and styles live here (the bank's logic is in
// bank.ts), so a different design can replace this file without touching the payment flow.
// Every page keeps the "TEST BANK" banner: it must never pass for a real bank.

import type { Order, Payment } from "./store.ts";
import { formatIban } from "./iban.ts";

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const gel = (n: number | string) => Number(n).toFixed(2) + " ₾";
export const tbilisi = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Tbilisi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export interface BankPageContext { bankName: string; testCode: string; expiryMinutes: number }
export interface TestAccount { name: string; holder?: string; iban: string; balance: number; note?: string }

export function page(ctx: BankPageContext, title: string, body: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)} · ${esc(ctx.bankName)} (test)</title>
<style>
:root{--fg:#17202a;--muted:#5d6b78;--line:#dde3e8;--bg:#f4f6f8;--card:#fff;--accent:#0f6e6e;--ok:#1f7a4d;--no:#b3261e;--warn:#7a5200;--warnbg:#fff4d6}
@media (prefers-color-scheme:dark){:root{--fg:#e8edf1;--muted:#9aa8b4;--line:#2c3740;--bg:#11171c;--card:#182027;--accent:#4fc1c1;--ok:#5cc28e;--no:#ff8a80;--warn:#ffd27a;--warnbg:#3a2f12}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
.banner{background:var(--warnbg);color:var(--warn);text-align:center;font-weight:700;font-size:13px;padding:8px 16px;letter-spacing:.02em}
main{max-width:480px;margin:24px auto;padding:0 16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px}
.brand{font-weight:800;color:var(--accent);font-size:14px;letter-spacing:.04em;text-transform:uppercase;margin-bottom:8px}
h1{font-size:22px;margin:0 0 4px}.muted{color:var(--muted);font-size:14px}
dl{display:grid;grid-template-columns:auto 1fr;gap:8px 16px;margin:16px 0}dt{color:var(--muted);font-size:14px}dd{margin:0;font-weight:600;overflow-wrap:anywhere}
.amount{font-size:26px;font-weight:800}code{font-size:13px;font-weight:500}
fieldset{border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin:0 0 12px}legend{font-size:14px;color:var(--muted);padding:0 4px}
.acct{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--line)}.acct:last-child{border:0}.acct small{display:block;color:var(--muted)}
label.code{display:block;margin:0 0 16px;font-size:14px;color:var(--muted)}label.code input{display:block;margin-top:4px;width:100%;font:inherit;font-size:20px;letter-spacing:.2em;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:transparent;color:var(--fg)}
button{font:inherit;font-weight:700;border-radius:12px;padding:12px 16px;border:1px solid var(--line);background:transparent;color:var(--fg);cursor:pointer;width:100%;margin-top:8px}
button.primary{background:var(--accent);border-color:transparent;color:#fff}
.result{font-size:20px;font-weight:800;margin:0 0 8px}.ok{color:var(--ok)}.no{color:var(--no)}
.err{color:var(--no);font-weight:600;margin:0 0 12px}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{text-align:left;padding:8px 4px;border-bottom:1px solid var(--line);vertical-align:top}td.r,th.r{text-align:right;white-space:nowrap}
a{color:var(--accent)}
</style></head><body><div class="banner">TEST BANK · made-up accounts · no real money moves</div><main>${body}</main></body></html>`;
}

/** The bank's approval step (strong customer authentication): check, pick an account, enter the code. */
export function approvalPage(ctx: BankPageContext, p: Payment, accounts: TestAccount[], error?: string) {
  const amount = Number(p.instructedAmount.amount);
  const firstOk = accounts.find(a => a.balance >= amount) ?? accounts[0];
  return page(ctx, "Approve payment", `<div class="card">
<div class="brand">${esc(ctx.bankName)}</div>
<h1>Approve this payment?</h1>
<p class="muted">Agent-Ready Georgia asks to pay from your account. Check the details before you approve.</p>
<dl><dt>To</dt><dd>${esc(p.creditorName)}<br><code>${esc(formatIban(p.creditorAccount.iban))}</code></dd>
<dt>Amount</dt><dd class="amount">${gel(amount)}</dd>
<dt>Reference</dt><dd>${esc(p.remittanceInformationUnstructured)}</dd></dl>
${error ? `<p class="err">${esc(error)}</p>` : ""}
<form method="post">
<fieldset><legend>Pay from</legend>${accounts.map(a => `<label class="acct"><input type="radio" name="account" value="${esc(a.iban)}"${a.iban === firstOk?.iban ? " checked" : ""}><span><b>${esc(a.name)}</b> · ${gel(a.balance)}<small>${esc(formatIban(a.iban))}${a.note ? " · " + esc(a.note) : ""}</small></span></label>`).join("")}</fieldset>
<label class="code">One-time code (in this test bank: ${esc(ctx.testCode)})<input name="code" value="${esc(ctx.testCode)}" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
<button class="primary" name="action" value="approve">Approve ${gel(amount)}</button>
<button name="action" value="decline">Decline</button>
</form>
<p class="muted" style="margin-top:16px">This request expires at ${esc(tbilisi(p.expires))} (Tbilisi time).</p></div>`);
}

/** Shown when nobody gave the bank a page to send the buyer back to. */
export function resultPage(ctx: BankPageContext, p: Payment) {
  const amount = gel(p.instructedAmount.amount);
  const body = p.transactionStatus === "ACCC" || p.transactionStatus === "ACSC"
    ? `<p class="result ok">✓ Payment sent</p><p>${amount} went from <b>${esc(p.debtorName)}</b> to <a href="/sandbox-bank/accounts/${esc(p.creditorAccount.iban)}">${esc(p.creditorName)}</a>.</p><p class="muted">Bank reference ${esc(p.bankReference)} · ${esc(tbilisi(p.decided ?? p.created))}</p><p><b>You can close this tab and go back to the chat.</b></p>`
    : p.transactionStatus === "CANC"
      ? `<p class="result no">Payment declined</p><p>Nothing was paid. Go back to the chat to try again.</p>`
      : `<p class="result no">Payment failed</p><p>${esc(p.reason ?? "The bank rejected it")}. Nothing was paid.</p>`;
  return page(ctx, "Payment", `<div class="card"><div class="brand">${esc(ctx.bankName)}</div>${body}</div>`);
}

export function accountPage(ctx: BankPageContext, iban: string, a: { holder: string; balance: number; kind: string },
  tx: { at: string; from: string; from_name: string; to: string; to_name: string; amount: number; reference: string; bank_reference: string }[], orders: Order[]) {
  return page(ctx, a.holder, `<div class="card"><div class="brand">${esc(ctx.bankName)}</div>
<h1>${esc(a.holder)}</h1><p class="muted"><code>${esc(formatIban(iban))}</code> · ${a.kind === "merchant" ? "shop's test account" : "test buyer"}</p>
<p class="amount">${gel(a.balance)}</p>
<table><tr><th>When</th><th>${a.kind === "merchant" ? "From" : "To"} · reference</th><th class="r">Amount</th></tr>
${tx.map(t => { const inbound = t.to === iban; return `<tr><td>${esc(tbilisi(t.at))}</td><td>${esc(inbound ? t.from_name : t.to_name)}<br><span class="muted">${esc(t.reference)} · ${esc(t.bank_reference)}</span></td><td class="r ${inbound ? "ok" : ""}">${inbound ? "+" : "−"}${gel(t.amount)}</td></tr>`; }).join("") || `<tr><td colspan="3" class="muted">No transfers yet.</td></tr>`}
</table>
${orders.length ? `<h2 style="font-size:17px;margin:20px 0 4px">Orders paid to this account</h2><p class="muted">What the shop would receive with each payment (shown by the test setup; a real bank shows only the transfer). Contact details are hidden here.</p>
${orders.map(o => `<p><b>${esc(o.order_id)}</b> · ${gel(o.total)}<br>${o.items.map(i => `${i.quantity} × ${esc(i.title)}`).join("<br>")}<br><span class="muted">Deliver to: ${o.payer.address ? "address given ✓" : "—"}${o.deliver_at ? " · " + esc(o.deliver_at) : ""} · phone ${esc(o.payer.phone ? "•••" + o.payer.phone.replace(/\D/g, "").slice(-2) : "—")}</span></p>`).join("")}` : ""}
<p class="muted" style="margin-top:16px"><a href="/sandbox-bank">About this test bank</a></p></div>`);
}

export function homePage(ctx: BankPageContext, buyers: TestAccount[], shops: [string, { holder: string; balance: number }][]) {
  return page(ctx, "Test bank", `<div class="card"><div class="brand">${esc(ctx.bankName)}</div>
<h1>A test bank for trying payments</h1>
<p>Shopping assistants connected to Agent-Ready Georgia can pay shops from a bank account (open banking): the buyer approves in their bank and the money goes straight to the shop. This test bank plays the buyer's bank so the whole flow can be tried <b>without real money</b>.</p>
<h2 style="font-size:17px;margin:16px 0 4px">Test accounts</h2>
<table>${buyers.map(a => `<tr><td><a href="/sandbox-bank/accounts/${esc(a.iban)}">${esc(a.holder ? `${a.holder} · ${a.name}` : a.name)}</a><br><span class="muted">${esc(formatIban(a.iban))}${a.note ? " · " + esc(a.note) : ""}</span></td><td class="r">${gel(a.balance)}</td></tr>`).join("")}</table>
${shops.length ? `<h2 style="font-size:17px;margin:16px 0 4px">Shops that received test payments</h2><table>${shops.map(([iban, a]) => `<tr><td><a href="/sandbox-bank/accounts/${esc(iban)}">${esc(a.holder)}</a></td><td class="r">${gel(a.balance)}</td></tr>`).join("")}</table>` : ""}
<p class="muted">One-time code for every approval: ${esc(ctx.testCode)}. Payments expire after ${ctx.expiryMinutes} minutes.</p>
<form method="post" action="/sandbox-bank/reset"><button>Start over (original balances, no payments)</button></form></div>`);
}

export const notFoundPage = (ctx: BankPageContext, text: string) => page(ctx, "Not found", `<div class="card"><p class="result no">Not found</p><p>${esc(text)}</p></div>`);
