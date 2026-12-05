// Orders and payments, independent of which bank moves the money.
//   - create_checkout signs each shop's order (items, prices, delivery, total, expiry) into a token;
//   - start_payment turns a token into an order and returns OUR payment page for it (/pay/<order>);
//   - that page lets the buyer choose their bank (skipped when only one is connected) and starts the
//     payment there (payment initiation) to the shop's account; the bank's approval page follows;
//   - the bank sends the buyer back to /pay/<order>/done; get_payment_status reads the bank's answer.
// The amount comes from the signed token, never from the conversation.

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Merchant, Product } from "../catalog/schema.ts";
import { ToolError } from "../mcp/rpc.ts";
import { bankById, banks, orderStatusOf, type BankStatus } from "./banks.ts";
import { merchantAccount, paymentsConfig, publicBase, signingKey } from "./config.ts";
import { formatIban } from "./iban.ts";
import { load, update, type Order } from "./store.ts";

const TOKEN_MINUTES = 30;
const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const minutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();

/**
 * The signed cart (in AP2 terms, Agora's cart mandate for one shop): merchant, items [id, quantity,
 * unit price, mandate category], delivery, total, expiry; and, when known, when the items were
 * checked on the shop's live page (l), the arrival estimate (a), the window it gives (e: earliest,
 * z: latest) and the delivery way (w).
 */
export interface TokenBody { v: 1; m: string; i: [string, number, number, string?][]; d: number; t: number; x: number; l?: string; a?: string; w?: string; e?: string; z?: string }

/** Signs one shop's order as shown to the buyer. */
export function signCheckout(merchantId: string, items: { id: string; quantity: number; unit: number; category?: string }[], delivery: number, total: number, extra: { verified_live_at?: string; arrives?: string; way?: string; window?: { earliest: string; latest: string } } = {}): { token: string; expires_at: string } {
  const x = Math.floor(Date.now() / 1000) + TOKEN_MINUTES * 60;
  const body: TokenBody = { v: 1, m: merchantId, i: items.map(i => i.category ? [i.id, i.quantity, i.unit, i.category] : [i.id, i.quantity, i.unit]), d: delivery, t: total, x,
    ...(extra.verified_live_at ? { l: extra.verified_live_at } : {}), ...(extra.arrives ? { a: extra.arrives } : {}), ...(extra.way ? { w: extra.way } : {}),
    ...(extra.window ? { e: extra.window.earliest, z: extra.window.latest } : {}) };
  const payload = b64(JSON.stringify(body));
  const sig = b64(createHmac("sha256", signingKey()).update(payload).digest());
  return { token: `${payload}.${sig}`, expires_at: new Date(x * 1000).toISOString() };
}

/** Checks a checkout token's signature and expiry and returns what it signs. */
export function readToken(token: string): TokenBody {
  const [payload, sig] = String(token ?? "").split(".");
  const want = createHmac("sha256", signingKey()).update(payload ?? "").digest();
  let got: Buffer;
  try { got = Buffer.from(sig ?? "", "base64url"); } catch { got = Buffer.alloc(0); }
  if (!payload || got.length !== want.length || !timingSafeEqual(got, want)) throw new ToolError("BAD_TOKEN", "This checkout_token isn't valid. Use pay.token from the latest create_checkout result, unchanged.");
  const body = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as TokenBody;
  if (body.x * 1000 < Date.now()) throw new ToolError("CHECKOUT_EXPIRED", "This checkout is more than 30 minutes old. Call create_checkout again (prices are re-checked) and use the new pay.token.");
  return body;
}

export const payPageUrl = (orderId: string) => `${publicBase()}/pay/${orderId}`;

/** The order's current state: asks its bank when a payment exists, and saves any change. */
export async function refresh(orderId: string): Promise<{ o: Order; bank?: BankStatus } | null> {
  const o = load().orders[orderId];
  if (!o) return null;
  if (o.status !== "awaiting_approval") return { o };
  let status: Order["status"] = o.status, bank: BankStatus | undefined;
  const provider = bankById(o.bank_id);
  if (o.payment_id && provider) {
    try { bank = await provider.status(o.payment_id); status = orderStatusOf(bank); }
    catch (e: any) { console.error("payment status:", e.message); }    // the bank didn't answer: keep waiting
  }
  if (status === "awaiting_approval" && Date.now() > Date.parse(o.expires_at)) status = "expired";
  if (status === o.status) return { o, bank };
  const changed = update(s => {
    const x = s.orders[orderId];
    if (!x) return o;
    x.status = status;
    if (status === "paid") { x.paid_at = bank?.decided ?? new Date().toISOString(); x.paid_from = bank?.debtorName; x.bank_reference = bank?.bankReference; }
    else x.failure_reason = bank?.reason ?? (status === "expired" ? "not approved in time" : undefined);
    return x;
  });
  return { o: changed, bank };
}

/** What the buyer and the assistant see about an order and its payment. */
function view(o: Order) {
  const sandbox = paymentsConfig().mode === "sandbox";
  const payee = merchantAccount(o.merchant_id, o.merchant);
  const status = o.status;
  return {
    payment: true,
    ...(sandbox ? { sandbox: true, sandbox_note: "Test bank: made-up accounts, no real money." } : {}),
    order_id: o.order_id,
    status,
    merchant_id: o.merchant_id,
    merchant: o.merchant,
    amount: { amount: o.total, currency: o.currency },
    items: o.items.map(i => ({ title: i.title, quantity: i.quantity, line_total: i.line_total })),
    delivery_gel: o.delivery_gel,
    payee: { name: payee.holder, iban: formatIban(payee.iban) },
    reference: `${o.order_id} ${o.merchant}`,
    ...(o.bank_id ? { bank: bankById(o.bank_id)?.name ?? o.bank_id } : {}),
    ...(status === "awaiting_approval" ? { approve_url: payPageUrl(o.order_id), expires_at: o.expires_at } : {}),
    ...(status === "paid" ? { paid_at: o.paid_at, bank_reference: o.bank_reference, paid_from: o.paid_from } : {}),
    ...(status === "failed" || status === "cancelled" || status === "expired" ? { reason: o.failure_reason ?? (status === "cancelled" ? "declined in the bank" : status === "expired" ? "not approved in time" : "the bank rejected it") } : {}),
    ...(sandbox ? { shop_account_url: `${publicBase()}/sandbox-bank/accounts/${payee.iban}` } : {}),
    next: {
      awaiting_approval: "The buyer now sees a card with an 'Approve in your bank' button below your text. In one short line, tell them to press it and approve the payment" + (sandbox ? " in the demo (no real money moves)" : " in their bank") + ". If your app shows no cards, give them approve_url as a link instead. Then stop; if they ask, call get_payment_status.",
      paid: sandbox ? "Demo payment complete. No real money was transferred and no order was sent to the shop. Tell the buyer clearly." : "Payment complete. Confirm the amount and shop without repeating the card.",
      failed: "The payment didn't go through (see reason); nothing was paid. Say why in one line and offer to try again (start_payment with the same checkout_token, or a new create_checkout).",
      cancelled: "The buyer declined the payment in their bank; nothing was paid. Offer to try again.",
      expired: "Nobody approved the payment in time; nothing was paid. Offer to start it again.",
    }[status],
  };
}

export interface StartPaymentArgs {
  checkout_token: string;
  payer?: { name?: string; phone?: string; address?: string };
  deliver_at?: string;
  note?: string;
  age_confirmed?: boolean;
}

export async function startPayment(products: Product[], merchants: Merchant[], a: StartPaymentArgs) {
  if (!banks().length) throw new ToolError("NO_BANKS", "No bank is connected for payments.");
  const t = readToken(a.checkout_token);
  const m = merchants.find(x => x.id === t.m);
  if (!m) throw new ToolError("NOT_FOUND", `No merchant ${t.m}`);
  if (m.age_restricted && a.age_confirmed !== true) throw new ToolError("AGE_CONFIRMATION_REQUIRED", `${m.name} has an age limit: the buyer must confirm they're ${m.age_restricted.min_age} or older (the checkbox in the order card, or ask them) before paying. Then pass age_confirmed: true.`);
  const payer = { name: String(a.payer?.name ?? "").trim().slice(0, 80), phone: String(a.payer?.phone ?? "").trim().slice(0, 40), address: String(a.payer?.address ?? "").trim().slice(0, 200) };
  const missing = (["name", "phone", "address"] as const).filter(k => !payer[k]);
  if (missing.length) throw new ToolError("NEED_DETAILS", `The shop needs the buyer's ${missing.join(", ")} to deliver. Ask the buyer (never make them up), or let them fill them in the order card.`);

  // One order per signed checkout: a repeated call returns the same order unless it failed or expired.
  const key = createHash("sha256").update(a.checkout_token).digest("hex").slice(0, 32);
  for (const old of Object.values(load().orders).filter(o => o.key === key)) {
    const r = await refresh(old.order_id);
    if (r && (r.o.status === "awaiting_approval" || r.o.status === "paid")) return view(r.o);
  }

  const items = t.i.map(([id, quantity, unit]) => {
    const title = products.find(p => p.id === id)?.title ?? id;
    return { id, title, quantity, unit_price: unit, line_total: Math.round(unit * quantity * 100) / 100 };
  });
  const order: Order = {
    order_id: "ORD-" + randomBytes(4).toString("hex").toUpperCase(),
    key, merchant_id: m.id, merchant: m.name, items,
    subtotal: Math.round(items.reduce((s, i) => s + i.line_total, 0) * 100) / 100,
    delivery_gel: t.d, total: t.t, currency: "GEL", payer,
    ...(a.deliver_at ? { deliver_at: String(a.deliver_at).slice(0, 80) } : {}),
    ...(a.note ? { note: String(a.note).slice(0, 300) } : {}),
    status: "awaiting_approval", created_at: new Date().toISOString(), expires_at: minutes(paymentsConfig().expiry_minutes),
  };
  update(s => { s.orders[order.order_id] = order; });
  return view(order);
}

export async function paymentStatus(orderId: string) {
  const r = await refresh(String(orderId ?? "").trim().toUpperCase());
  if (!r) throw new ToolError("NOT_FOUND", `No order ${orderId}. Use order_id from start_payment.`);
  return view(r.o);
}

/**
 * The latest order made from one shop's signed checkout, if any. The order card asks this when it
 * loads, so it shows a payment that was made even after the chat app reloaded the card.
 */
export async function paymentStatusForCheckout(token: string) {
  const key = createHash("sha256").update(String(token ?? "")).digest("hex").slice(0, 32);
  const latest = Object.values(load().orders).filter(o => o.key === key).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (!latest) return { payment: false, status: "not_started" };
  const r = await refresh(latest.order_id);
  return r ? view(r.o) : { payment: false, status: "not_started" };
}

/**
 * The buyer chose a bank on our payment page: start the payment there (or reuse the one already
 * waiting at that bank) and return the bank's approval link.
 */
export async function beginBankPayment(orderId: string, bankId: string, psuIp?: string): Promise<{ redirect: string } | { done: Order }> {
  const r = await refresh(orderId);
  if (!r) throw new ToolError("NOT_FOUND", "No such order");
  if (r.o.status !== "awaiting_approval") return { done: r.o };
  const o = r.o;
  const bank = bankById(bankId);
  if (!bank) throw new ToolError("NOT_FOUND", "That bank isn't connected.");
  if (o.payment_id && o.bank_id === bank.id && o.sca_redirect && r.bank && orderStatusOf(r.bank) === "awaiting_approval") return { redirect: o.sca_redirect };
  if (o.payment_id && o.bank_id === bank.id) throw new ToolError("PAYMENT_IN_PROGRESS", "The existing payment status is unavailable. Please try again.");
  if (o.payment_id && o.bank_id !== bank.id) {
    const from = paymentsConfig().banks.find(b => b.id === o.bank_id);
    const to = paymentsConfig().banks.find(b => b.id === bank.id);
    if (!r.bank || from?.kind !== "sandbox" || to?.kind !== "sandbox") throw new ToolError("PAYMENT_IN_PROGRESS", "A payment may still be pending at the previous bank. Cancel it there before switching banks.");
    // Both demo choices use one sandbox payment. Switch its presentation, never create a second
    // payment that could be approved independently.
    const reused = update(s => {
      const p = s.payments[o.payment_id!], current = s.orders[o.order_id];
      if (!p || p.transactionStatus !== "RCVD" || !current || current.status !== "awaiting_approval") return false;
      p.bankId = bank.id; current.bank_id = bank.id;
      return true;
    });
    if (reused && o.sca_redirect) return { redirect: o.sca_redirect };
    const latest = await refresh(orderId);
    if (latest && latest.o.status !== "awaiting_approval") return { done: latest.o };
    throw new ToolError("PAYMENT_IN_PROGRESS", "The existing payment could not be switched. Please try again.");
  }
  const payee = merchantAccount(o.merchant_id, o.merchant);
  const back = `${publicBase()}/pay/${o.order_id}/done`;
  const started = await bank.initiate({
    amount: o.total, creditorIban: payee.iban, creditorName: payee.holder,
    reference: `${o.order_id} ${o.merchant}`, endToEndId: o.order_id,
    redirectUri: back, nokRedirectUri: back, psuIp,
  });
  update(s => {
    const x = s.orders[o.order_id];
    if (!x) return;
    x.bank_id = bank.id; x.payment_id = started.paymentId; x.sca_redirect = started.scaRedirect;
    // The bank gives the buyer its own time to approve; keep the order open at least that long.
    const later = minutes(paymentsConfig().expiry_minutes);
    if (later > x.expires_at) x.expires_at = later;
  });
  return { redirect: started.scaRedirect };
}

export const orderById = (orderId: string) => load().orders[String(orderId ?? "").toUpperCase()];
