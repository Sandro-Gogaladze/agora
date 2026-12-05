// The test bank's agent-payment mandates (cVRP-style): the buyer approves ONE mandate at their bank,
// with a list of allowed shops (payees), categories, limits and an expiry. The payment initiation
// provider named in it (Agora) then starts each payment; the bank checks every payment against the
// mandate and either pays the shop straight from the buyer's account or refuses with a reason code.
// The shops never hold the mandate and never pull money.
//
// What the bank can guarantee (hard checks): the payee (shop AND its IBAN), the amount, the time
// window, the number of payments, the account's balance, and the buyer's age (it knows the account
// holder). What it can't see: what is actually in the parcel. Item categories are declared by the
// initiator in each payment request; the bank checks them against the mandate and keeps them for
// disputes, but they are the initiator's word (the second layer).
//
// Sandbox only: same ledger as bank.ts, made-up accounts, no real money.
//
//   POST   /sandbox-bank/v1/agentic-mandates                      create (status awaiting_authorisation)
//   GET    /sandbox-bank/v1/agentic-mandates/<id>                 read
//   DELETE /sandbox-bank/v1/agentic-mandates/<id>                 revoke (by the initiator)
//   POST   /sandbox-bank/v1/agentic-mandates/<id>/payments        pay under it (Idempotency-Key header)
//   GET    /sandbox-bank/v1/agentic-mandates/payments/<pid>       read a payment
//   POST   /sandbox-bank/v1/agentic-mandates/payments/<pid>/refunds   refund to the account that paid

import type { IncomingMessage, ServerResponse } from "node:http";
import { createHmac, randomBytes } from "node:crypto";
import { buyerAccounts, callbackKey, mandatesConfig, publicBase } from "./config.ts";
import { isValidIban, normalIban } from "./iban.ts";
import { load, update, type BankNotification, type Mandate, type MandateItem, type MandatePayment, type OutboxItem, type Payee, type PlannedItem, type State } from "./store.ts";

const round = (n: number) => Math.round(n * 100) / 100;
const gel = (n: number) => round(n).toFixed(2) + " ₾";
const now = () => new Date().toISOString();

export class MandateError extends Error {
  status: number; code: string;
  constructor(status: number, code: string, msg: string) { super(msg); this.status = status; this.code = code; }
}

/** Every refusal the bank can give, first failing rule wins, in this order. */
export const REASON_CODES = [
  "MANDATE_NOT_ACTIVE", "MANDATE_PAUSED", "MANDATE_REVOKED", "MANDATE_EXPIRED", "MANDATE_COMPLETED",
  "INITIATOR_MISMATCH", "PAYEE_NOT_ALLOWED", "CATEGORY_NOT_ALLOWED", "AGE_NOT_VERIFIED", "AMOUNT_MISMATCH",
  "PER_PAYMENT_LIMIT", "TOTAL_LIMIT", "MAX_PAYMENTS", "INSUFFICIENT_FUNDS", "BANK_DECLINED",
] as const;
export type ReasonCode = typeof REASON_CODES[number];

export const CATEGORY_WORDS: Record<string, string> = {
  flowers: "flowers", wine: "wine", spirits: "spirits", sweets: "sweets", books: "books",
  gift_cards: "gift cards", stationery: "stationery", accessories: "accessories", toys: "toys", other: "other goods",
};
const catWord = (c: string) => CATEGORY_WORDS[c] ?? c.replace(/_/g, " ");

function seed(s: State) {
  for (const b of buyerAccounts()) if (!s.accounts[b.iban]) s.accounts[b.iban] = { holder: b.name, balance: b.balance, kind: "buyer" };
}

// ---------- Create and authorise ----------

export interface CreateMandateRequest {
  kind: "task" | "standing";
  initiator: { id: string; name: string };
  payees: Payee[];
  categories: string[];
  max_per_payment_gel: number;
  max_total_gel?: number;
  period?: { unit: "week" | "month"; max_gel: number };
  max_payments: number;
  valid_until: string;
  planned_items?: PlannedItem[];
  user_request?: string;
  callback_url?: string;
  return_url?: string;
  agora_mandate_id?: string;
}

function newId(s: State, bankId: string) {
  const prefix = bankId === "bog-demo" ? "BOG" : "TBC";
  for (;;) {
    const id = `${prefix}-AG-${1000 + (randomBytes(2).readUInt16BE(0) % 9000)}`;
    if (!s.mandates[id]) return id;
  }
}

export function createMandate(r: CreateMandateRequest, bankId: string): { mandateId: string; status: Mandate["status"]; _links: { scaRedirect: { href: string }; self: { href: string } } } {
  if (r.kind !== "task" && r.kind !== "standing") throw new MandateError(400, "FORMAT_ERROR", "kind must be task or standing");
  if (!r.initiator?.id) throw new MandateError(400, "FORMAT_ERROR", "initiator is required");
  if (!Array.isArray(r.payees) || !r.payees.length) throw new MandateError(400, "FORMAT_ERROR", "at least one payee is required");
  for (const p of r.payees) if (!p.merchant_id || !isValidIban(p.iban ?? "")) throw new MandateError(400, "FORMAT_ERROR", `payee ${p.merchant_id ?? "?"} needs a merchant_id and a valid IBAN`);
  if (!Array.isArray(r.categories) || !r.categories.length) throw new MandateError(400, "FORMAT_ERROR", "at least one category is required");
  if (!(r.max_per_payment_gel > 0)) throw new MandateError(400, "FORMAT_ERROR", "max_per_payment_gel must be positive");
  if (r.kind === "task" && !(Number(r.max_total_gel) > 0)) throw new MandateError(400, "FORMAT_ERROR", "a task mandate needs max_total_gel");
  if (r.kind === "standing" && !(r.period && Number(r.period.max_gel) > 0 && (r.period.unit === "week" || r.period.unit === "month"))) throw new MandateError(400, "FORMAT_ERROR", "a standing mandate needs period {unit: week|month, max_gel}");
  if (!(Number(r.max_payments) >= 1)) throw new MandateError(400, "FORMAT_ERROR", "max_payments must be at least 1");
  if (!(Date.parse(r.valid_until) > Date.now())) throw new MandateError(400, "FORMAT_ERROR", "valid_until must be in the future");
  const m = update(s => {
    const id = newId(s, bankId);
    const m: Mandate = {
      id, bank_id: bankId, kind: r.kind, status: "awaiting_authorisation",
      initiator: { id: r.initiator.id, name: r.initiator.name ?? r.initiator.id },
      payees: r.payees.map(p => ({ ...p, iban: normalIban(p.iban) })),
      categories: [...new Set(r.categories)],
      max_per_payment_gel: round(r.max_per_payment_gel),
      ...(r.kind === "task" ? { max_total_gel: round(Number(r.max_total_gel)) } : { period: { unit: r.period!.unit, max_gel: round(Number(r.period!.max_gel)) } }),
      max_payments: Math.floor(Number(r.max_payments)),
      valid_until: new Date(r.valid_until).toISOString(),
      planned_items: (r.planned_items ?? []).slice(0, 30),
      ...(r.user_request ? { user_request: String(r.user_request).slice(0, 600) } : {}),
      ...(r.callback_url ? { callback_url: r.callback_url } : {}),
      ...(r.return_url ? { return_url: r.return_url } : {}),
      ...(r.agora_mandate_id ? { agora_mandate_id: r.agora_mandate_id } : {}),
      spent_gel: 0, payments_count: 0, created_at: now(),
    };
    s.mandates[id] = m;
    return m;
  });
  return { mandateId: m.id, status: m.status, _links: { scaRedirect: { href: `${publicBase()}/sandbox-bank/mandates/${m.id}` }, self: { href: `/sandbox-bank/v1/agentic-mandates/${m.id}` } } };
}

const ageOf = (birthYear?: number) => birthYear ? new Date().getUTCFullYear() - birthYear : undefined;

// Time passes: a mandate past its end expires, approved or not; an approval nobody gave in time is rejected.
function refreshStatus(m: Mandate): boolean {
  if (m.status === "awaiting_authorisation" && Date.now() > Date.parse(m.valid_until)) {
    m.status = "expired"; m.status_reason = "ended before it was approved"; m.closed_at = m.valid_until; return true;
  }
  if (m.status === "awaiting_authorisation" && Date.now() > Date.parse(m.created_at) + mandatesConfig().approval_minutes * 60_000) {
    m.status = "rejected"; m.status_reason = "not approved in time"; m.closed_at = now(); return true;
  }
  if ((m.status === "active" || m.status === "paused") && Date.now() > Date.parse(m.valid_until)) {
    m.status = "expired"; m.closed_at = m.valid_until; return true;
  }
  return false;
}

export function getMandate(id: string): Mandate | null {
  const m = load().mandates[id];
  if (!m) return null;
  const copy = structuredClone(m);
  if (refreshStatus(copy)) return update(s => { const x = s.mandates[id]; if (x && refreshStatus(x)) notifyStatus(s, x); return x ?? null; });
  return m;
}

/** What the account holder may change on the consent screen: the limit and the end time. */
export interface HolderEdits { limit_gel?: number; valid_until?: string }

/** The highest limit the account holder may set on the consent screen (the bank's own ceiling). */
export const HOLDER_MAX_GEL = 2000;

/** The latest end the account holder may choose: two days for one purchase, a year for a standing mandate. */
export const holderMaxUntil = (m: Pick<Mandate, "kind" | "created_at">) => Date.parse(m.created_at) + (m.kind === "task" ? 48 * 3_600_000 : 366 * 86_400_000);

function applyHolderEdits(m: Mandate, e: HolderEdits) {
  const old = m.kind === "task" ? m.max_total_gel ?? 0 : m.period!.max_gel;
  const v = e.limit_gel == null ? old : round(Number(e.limit_gel));
  const t = e.valid_until ? Date.parse(e.valid_until) : Date.parse(m.valid_until);
  const newTime = Math.abs(t - Date.parse(m.valid_until)) >= 60_000;   // the end asked for, unchanged otherwise
  // Check both before changing either.
  if (!(v >= 1 && v <= HOLDER_MAX_GEL)) throw new MandateError(400, "FORMAT_ERROR", `Choose a limit between 1 ₾ and ${gel(HOLDER_MAX_GEL)}.`);
  if (newTime && !(t > Date.now() + 15 * 60_000 && t <= holderMaxUntil(m) + 60_000)) throw new MandateError(400, "FORMAT_ERROR", "Choose another end time.");
  if (v !== old) {
    // One limit on screen: a per-payment limit that was the whole limit follows it; a lower one stays (capped).
    m.max_per_payment_gel = m.max_per_payment_gel >= old ? v : Math.min(m.max_per_payment_gel, v);
    if (m.kind === "task") m.max_total_gel = v; else m.period = { ...m.period!, max_gel: v };
  }
  if (newTime) m.valid_until = new Date(t).toISOString();
}

/** The buyer's decision on the bank's consent screen (after Face ID, in the demo), with any limits they changed there. */
export function authoriseMandate(id: string, action: "approve" | "decline", debtorIban: string, edits: HolderEdits = {}): Mandate {
  return update(s => {
    seed(s);
    const m = s.mandates[id];
    if (!m) throw new MandateError(404, "RESOURCE_UNKNOWN", "No such mandate");
    refreshStatus(m);
    if (m.status !== "awaiting_authorisation") return m;
    if (action === "decline") {
      m.status = "rejected"; m.status_reason = "declined by the account holder"; m.closed_at = now();
      queueCallback(s, m, "mandate.rejected");
      return m;
    }
    const iban = normalIban(debtorIban || "");
    const acct = s.accounts[iban];
    if (!acct || acct.kind !== "buyer") throw new MandateError(400, "FORMAT_ERROR", "Choose one of your accounts.");
    const buyer = buyerAccounts().find(b => b.iban === iban);
    const age = ageOf(buyer?.birth_year);
    applyHolderEdits(m, edits);
    m.debtor = { iban, name: acct.holder };
    m.age_verified_by_bank = age != null && age >= 18;
    m.status = "active"; m.authorised_at = now();
    notify(s, m.debtor.iban, m.bank_id, "mandate", "Agent payments allowed", `${m.initiator.name} may pay ${m.payees.length === 1 ? m.payees[0].name : m.payees.length + " shops"} for you, up to ${limitText(m)}, until ${tbilisiTime(m.valid_until)}. Mandate ${m.id}.`, m.id);
    queueCallback(s, m, "mandate.authorised");
    return m;
  });
}

/** Pause, resume or revoke: by the account holder in the bank app, or revoke by the initiator. */
export function setMandateState(id: string, action: "pause" | "resume" | "revoke", by: "user" | "initiator"): Mandate {
  return update(s => {
    const m = s.mandates[id];
    if (!m) throw new MandateError(404, "RESOURCE_UNKNOWN", "No such mandate");
    refreshStatus(m);
    const before = m.status;
    if (action === "pause" && m.status === "active") m.status = "paused";
    else if (action === "resume" && m.status === "paused") m.status = "active";
    else if (action === "revoke" && (m.status === "active" || m.status === "paused" || m.status === "awaiting_authorisation")) {
      m.status = "revoked"; m.status_reason = by === "user" ? "revoked by the account holder" : `revoked by ${m.initiator.name}`; m.closed_at = now();
    }
    if (m.status !== before) {
      if (m.debtor) notify(s, m.debtor.iban, m.bank_id, "mandate", { paused: "Agent payments paused", active: "Agent payments resumed", revoked: "Agent payments stopped" }[m.status as "paused" | "active" | "revoked"] ?? "Mandate updated",
        `Mandate ${m.id} (${m.initiator.name}) is now ${m.status}.`, m.id);
      queueCallback(s, m, `mandate.${m.status}`, { by });
    }
    return m;
  });
}

// ---------- Paying under a mandate: the policy engine ----------

export interface MandatePaymentRequest {
  initiator: string;
  payee: { merchant_id: string; name: string; iban: string };
  amount: number;
  currency?: "GEL";
  items: MandateItem[];
  delivery_gel: number;
  order_id: string;
  verified_live_at?: string;
}

function periodStart(unit: "week" | "month", at = new Date()) {
  const d = new Date(at);
  if (unit === "month") return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
  const day = (d.getUTCDay() + 6) % 7;   // Monday = 0
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString();
}

/** What the mandate still allows: total (task) or this period (standing), and payments. */
export function remaining(m: Mandate, s: State = load()) {
  if (m.kind === "task") return { budget_left: round((m.max_total_gel ?? 0) - m.spent_gel), payments_left: m.max_payments - m.payments_count };
  const start = periodStart(m.period!.unit);
  const inPeriod = Object.values(s.mandate_payments).filter(p => p.mandate_id === m.id && p.status !== "rejected" && p.created_at >= start);
  const spent = round(inPeriod.reduce((a, p) => a + p.amount - p.refunded_gel, 0));
  return { budget_left: round(m.period!.max_gel - spent), payments_left: m.max_payments - inPeriod.filter(p => p.status !== "refunded").length, period_spent: spent };
}

function check(s: State, m: Mandate, r: MandatePaymentRequest): { code: ReasonCode; reason: string } | null {
  refreshStatus(m);
  if (m.status === "awaiting_authorisation" || m.status === "rejected") return { code: "MANDATE_NOT_ACTIVE", reason: m.status === "rejected" ? "the mandate was never approved" : "the account holder hasn't approved the mandate yet" };
  if (m.status === "paused") return { code: "MANDATE_PAUSED", reason: "the account holder paused this mandate" };
  if (m.status === "revoked") return { code: "MANDATE_REVOKED", reason: m.status_reason ?? "the mandate was revoked" };
  if (m.status === "expired") return { code: "MANDATE_EXPIRED", reason: `the mandate ended at ${tbilisiTime(m.valid_until)}` };
  if (m.status === "completed") return { code: "MANDATE_COMPLETED", reason: "the mandate is used up and closed" };
  if (r.initiator !== m.initiator.id) return { code: "INITIATOR_MISMATCH", reason: `only ${m.initiator.name} may start payments under this mandate` };
  const payee = m.payees.find(p => p.merchant_id === r.payee?.merchant_id && normalIban(p.iban) === normalIban(r.payee?.iban ?? ""));
  if (!payee) return { code: "PAYEE_NOT_ALLOWED", reason: `${r.payee?.name ?? "this shop"} isn't one of the shops in the mandate` };
  const badCat = r.items.find(i => !m.categories.includes(i.category));
  if (badCat) return { code: "CATEGORY_NOT_ALLOWED", reason: `${catWord(badCat.category)} (${badCat.title}) aren't allowed: the mandate covers ${m.categories.map(catWord).join(", ")}` };
  if (r.items.some(i => i.age_restricted) && !m.age_verified_by_bank) return { code: "AGE_NOT_VERIFIED", reason: "the account holder isn't verified as 18 or older, which this purchase needs" };
  const itemsSum = round(r.items.reduce((a, i) => a + i.line_total, 0));
  const linesOk = r.items.every(i => Math.abs(round(i.unit_price * i.quantity) - i.line_total) < 0.005);
  if (!linesOk || Math.abs(round(itemsSum + (r.delivery_gel || 0)) - r.amount) >= 0.005) return { code: "AMOUNT_MISMATCH", reason: `the amount ${gel(r.amount)} isn't the items (${gel(itemsSum)}) plus delivery (${gel(r.delivery_gel || 0)})` };
  if (r.amount > m.max_per_payment_gel + 0.0001) return { code: "PER_PAYMENT_LIMIT", reason: `${gel(r.amount)} is over the ${gel(m.max_per_payment_gel)} limit per payment` };
  const left = remaining(m, s);
  if (r.amount > left.budget_left + 0.0001) return { code: "TOTAL_LIMIT", reason: `${gel(r.amount)} is more than what's left: ${gel(Math.max(0, left.budget_left))}${m.kind === "standing" ? " this " + m.period!.unit : ""}` };
  if (left.payments_left <= 0) return { code: "MAX_PAYMENTS", reason: `the mandate allows ${m.max_payments} payment${m.max_payments === 1 ? "" : "s"}, all used` };
  const from = s.accounts[m.debtor!.iban];
  if (!from || from.balance < r.amount) return { code: "INSUFFICIENT_FUNDS", reason: "not enough money on the account (AM04)" };
  const di = s.demo.decline_next.indexOf(r.payee.merchant_id);
  if (di >= 0) { s.demo.decline_next.splice(di, 1); return { code: "BANK_DECLINED", reason: `the bank declined this payment to ${r.payee.name} (demo control)` }; }
  return null;
}

/**
 * One payment under a mandate. The same Idempotency-Key never pays twice: a key that already paid
 * returns that payment. Refusals aren't kept under the key (they moved no money), so a retry after,
 * say, the buyer resumes a paused mandate is checked again.
 */
export function payUnderMandate(mandateId: string, r: MandatePaymentRequest, idempotencyKey: string): MandatePayment {
  if (!idempotencyKey) throw new MandateError(400, "FORMAT_ERROR", "Idempotency-Key is required");
  if (!r || !(Number(r.amount) > 0) || !Array.isArray(r.items) || !r.items.length || !r.payee || !r.order_id) throw new MandateError(400, "FORMAT_ERROR", "payee, amount, items and order_id are required");
  return update(s => {
    seed(s);
    const m = s.mandates[mandateId];
    if (!m) throw new MandateError(404, "RESOURCE_UNKNOWN", "No such mandate");
    const prior = Object.values(s.mandate_payments).find(p => p.mandate_id === m.id && p.idempotency_key === idempotencyKey && p.status !== "rejected");
    if (prior) return prior;
    if (refreshStatus(m)) notifyStatus(s, m);
    const amount = round(Number(r.amount));
    const p: MandatePayment = {
      payment_id: "MP-" + randomBytes(5).toString("hex").toUpperCase(),
      mandate_id: m.id, idempotency_key: idempotencyKey, initiator: String(r.initiator ?? ""),
      payee: { merchant_id: r.payee.merchant_id, name: String(r.payee.name ?? "").slice(0, 70), iban: normalIban(r.payee.iban ?? "") },
      amount, currency: "GEL",
      items: r.items.slice(0, 40).map(i => ({ title: String(i.title).slice(0, 140), quantity: Number(i.quantity), unit_price: round(Number(i.unit_price)), line_total: round(Number(i.line_total)), category: String(i.category), ...(i.age_restricted ? { age_restricted: true } : {}) })),
      delivery_gel: round(Number(r.delivery_gel) || 0),
      order_id: String(r.order_id).slice(0, 40),
      ...(r.verified_live_at ? { verified_live_at: r.verified_live_at } : {}),
      status: "accepted", created_at: now(), refunded_gel: 0, refunds: [],
      ...(m.debtor ? { debtor_iban: m.debtor.iban } : {}),
    };
    const refusal = check(s, m, { ...r, amount, items: p.items });
    if (refusal) {
      p.status = "rejected"; p.code = refusal.code; p.reason = refusal.reason;
      s.mandate_payments[p.payment_id] = p;
      if (m.debtor) notify(s, m.debtor.iban, m.bank_id, "blocked", "Blocked", blockedText(p, m), m.id, p.payment_id);
      queueCallback(s, m, "payment.rejected", { payment_id: p.payment_id, order_id: p.order_id, code: p.code, reason: p.reason });
      return p;
    }
    // Straight from the buyer's account to the shop's.
    const from = s.accounts[m.debtor!.iban];
    const to = (s.accounts[p.payee.iban] ??= { holder: p.payee.name, balance: 0, kind: "merchant" });
    from.balance = round(from.balance - amount);
    to.balance = round(to.balance + amount);
    p.bank_reference = "SBX" + randomBytes(4).toString("hex").toUpperCase();
    s.transactions.push({ at: p.created_at, from: m.debtor!.iban, from_name: from.holder, to: p.payee.iban, to_name: to.holder, amount, reference: `${p.order_id} ${p.payee.name} · mandate ${m.id}`, bank_reference: p.bank_reference });
    m.spent_gel = round(m.spent_gel + amount);
    m.payments_count += 1;
    s.mandate_payments[p.payment_id] = p;
    notify(s, m.debtor!.iban, m.bank_id, "paid", "Paid", `Paid ${gel(amount)} to ${p.payee.name}: ${itemsText(p.items)} (via ${m.initiator.name})`, m.id, p.payment_id);
    queueCallback(s, m, "payment.accepted", { payment_id: p.payment_id, order_id: p.order_id, amount, bank_reference: p.bank_reference });
    closeIfUsedUp(s, m);
    return p;
  });
}

// A task mandate closes when its payments or its budget are used up.
function closeIfUsedUp(s: State, m: Mandate) {
  if (m.kind !== "task" || m.status !== "active") return;
  const left = remaining(m, s);
  if (left.payments_left <= 0 || left.budget_left < 0.01) {
    m.status = "completed"; m.closed_at = now(); m.status_reason = left.payments_left <= 0 ? "all payments used" : "budget used up";
    if (m.debtor) notify(s, m.debtor.iban, m.bank_id, "mandate", "Mandate closed", `Mandate ${m.id} is used up and closed: ${gel(m.spent_gel)} paid in ${m.payments_count} payment${m.payments_count === 1 ? "" : "s"}.`, m.id);
    queueCallback(s, m, "mandate.completed");
  }
}

/** A refund goes back only to the account that paid, up to what was paid; the mandate gets its budget (and count) back. */
export function refundMandatePayment(paymentId: string, amount: number | undefined, reason: string): MandatePayment {
  return update(s => {
    const p = s.mandate_payments[paymentId];
    if (!p) throw new MandateError(404, "RESOURCE_UNKNOWN", "No such payment");
    if (p.status === "rejected" || !p.debtor_iban) throw new MandateError(400, "REFUND_NOT_POSSIBLE", "This payment was refused, so nothing was paid.");
    const left = round(p.amount - p.refunded_gel);
    const amt = round(amount == null ? left : Number(amount));
    if (!(amt > 0)) throw new MandateError(400, "FORMAT_ERROR", "The refund amount must be positive.");
    if (amt > left + 0.0001) throw new MandateError(400, "REFUND_EXCEEDS_PAYMENT", `At most ${gel(left)} can be refunded: ${gel(p.amount)} was paid${p.refunded_gel ? `, ${gel(p.refunded_gel)} already refunded` : ""}.`);
    const shop = s.accounts[p.payee.iban], buyer = s.accounts[p.debtor_iban];
    if (!shop || shop.balance < amt) throw new MandateError(400, "REFUND_NOT_POSSIBLE", "The shop's test account doesn't hold enough for this refund.");
    shop.balance = round(shop.balance - amt);
    buyer.balance = round(buyer.balance + amt);
    const refund = { refund_id: "RF-" + randomBytes(4).toString("hex").toUpperCase(), amount: amt, at: now(), reason: String(reason || "refund").slice(0, 200) };
    p.refunds.push(refund);
    p.refunded_gel = round(p.refunded_gel + amt);
    p.status = p.refunded_gel >= p.amount - 0.0001 ? "refunded" : "partially_refunded";
    s.transactions.push({ at: refund.at, from: p.payee.iban, from_name: shop.holder, to: p.debtor_iban, to_name: buyer.holder, amount: amt, reference: `Refund ${p.order_id} · ${refund.refund_id}`, bank_reference: "SBX" + randomBytes(4).toString("hex").toUpperCase() });
    const m = s.mandates[p.mandate_id];
    if (m) {
      m.spent_gel = round(Math.max(0, m.spent_gel - amt));
      if (p.status === "refunded") m.payments_count = Math.max(0, m.payments_count - 1);
      // A used-up task mandate that gets budget back opens again, if it hasn't ended.
      if (m.status === "completed" && Date.now() < Date.parse(m.valid_until)) { m.status = "active"; delete m.closed_at; delete m.status_reason; }
      notify(s, p.debtor_iban, m.bank_id, "refund", "Refund", `Refund ${gel(amt)} from ${p.payee.name} (${p.order_id}). Your mandate's budget is back to ${gel(remaining(m, s).budget_left)} left.`, m.id, p.payment_id);
      queueCallback(s, m, "payment.refunded", { payment_id: p.payment_id, order_id: p.order_id, refund_id: refund.refund_id, amount: amt });
    }
    return p;
  });
}

export const getMandatePayment = (id: string) => load().mandate_payments[id] ?? null;

// ---------- Demo controls ----------

export function declineNext(merchantId: string) { update(s => { if (!s.demo.decline_next.includes(merchantId)) s.demo.decline_next.push(merchantId); }); }
export function clearDeclines() { update(s => { s.demo.decline_next = []; }); }

// ---------- Notifications (what the buyer sees in the bank app) ----------

const tbilisiTime = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Tbilisi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const itemsText = (items: MandateItem[]) => items.length === 1 ? items[0].title : `${items[0].title} and ${items.length - 1} more`;
export function limitText(m: Mandate) {
  return m.kind === "task" ? `${gel(m.max_total_gel ?? 0)} in ${m.max_payments} payment${m.max_payments === 1 ? "" : "s"}` : `${gel(m.period!.max_gel)} a ${m.period!.unit}`;
}
function blockedText(p: MandatePayment, m: Mandate) {
  switch (p.code) {
    case "PAYEE_NOT_ALLOWED": return `Blocked: ${p.payee.name} isn't in your mandate`;
    case "CATEGORY_NOT_ALLOWED": { const c = p.items.find(i => !m.categories.includes(i.category)); return `Blocked: ${catWord(c?.category ?? "this")} aren't in your mandate (${p.payee.name})`; }
    default: return `Blocked: ${p.payee.name}, ${gel(p.amount)}: ${p.reason}`;
  }
}

function notify(s: State, iban: string, bankId: string, kind: BankNotification["kind"], title: string, text: string, mandateId?: string, paymentId?: string) {
  s.notifications.push({ id: "N-" + randomBytes(4).toString("hex"), at: now(), iban, bank_id: bankId, kind, title, text, ...(mandateId ? { mandate_id: mandateId } : {}), ...(paymentId ? { payment_id: paymentId } : {}) });
}
function notifyStatus(s: State, m: Mandate) {
  if (m.debtor && m.status === "expired") notify(s, m.debtor.iban, m.bank_id, "mandate", "Mandate ended", `Mandate ${m.id} (${m.initiator.name}) ended at ${tbilisiTime(m.valid_until)}.`, m.id);
  queueCallback(s, m, `mandate.${m.status}`);
}

export const notificationsFor = (iban: string, after?: string) => load().notifications.filter(n => n.iban === iban && (!after || n.at > after)).reverse();
/** Brings stored statuses up to date (time passes), saving and announcing each change as getMandate does. */
export function refreshMandates(which: (m: Mandate) => boolean = () => true) {
  for (const m of Object.values(load().mandates)) if (which(m) && refreshStatus(structuredClone(m))) getMandate(m.id);
}

export function mandatesFor(iban: string) {
  refreshMandates(m => m.debtor?.iban === iban);
  return Object.values(load().mandates).filter(m => m.debtor?.iban === iban).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// ---------- Callbacks to the initiator: signed, three tries, kept in the outbox ----------

/** Header the bank signs callbacks with: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">. */
export function signCallback(body: string, t = Math.floor(Date.now() / 1000)) {
  return `t=${t},v1=${createHmac("sha256", callbackKey()).update(`${t}.${body}`).digest("hex")}`;
}

function queueCallback(s: State, m: Mandate, event: string, extra: Record<string, unknown> = {}) {
  if (!m.callback_url) return;
  const body = JSON.stringify({ event, mandate_id: m.id, agora_mandate_id: m.agora_mandate_id, status: m.status, at: now(), ...extra });
  const item: OutboxItem = { id: "CB-" + randomBytes(4).toString("hex"), at: now(), url: m.callback_url, event, body, attempts: 0, status: "pending" };
  s.outbox.push(item);
  // Sent after this change is saved.
  setTimeout(() => deliver(item.id), 0);
}

const RETRY_MS = [0, 800, 2500];
async function deliver(id: string) {
  for (let attempt = 0; attempt < RETRY_MS.length; attempt++) {
    if (RETRY_MS[attempt]) await new Promise(r => setTimeout(r, RETRY_MS[attempt]));
    const item = load().outbox.find(o => o.id === id);
    if (!item || item.status !== "pending") return;
    let error = "";
    try {
      const res = await fetch(item.url, { method: "POST", headers: { "content-type": "application/json", "x-bank-signature": signCallback(item.body), "x-bank-event": item.event }, body: item.body, signal: AbortSignal.timeout(5000) });
      if (res.ok) { update(s => { const o = s.outbox.find(x => x.id === id); if (o) { o.attempts++; o.status = "delivered"; o.delivered_at = now(); delete o.last_error; } }); return; }
      error = `HTTP ${res.status}`;
    } catch (e: any) { error = e?.message ?? String(e); }
    update(s => { const o = s.outbox.find(x => x.id === id); if (o) { o.attempts++; o.last_error = error; if (o.attempts >= RETRY_MS.length) o.status = "failed"; } });
  }
}

// ---------- JSON API ----------

const json = (res: ServerResponse, status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };
const fail = (res: ServerResponse, e: MandateError) => json(res, e.status, { tppMessages: [{ category: "ERROR", code: e.code, text: e.message }] });

/** Answers /sandbox-bank/v1/agentic-mandates…; returns false for anything else. */
export async function handleMandateApi(req: IncomingMessage, res: ServerResponse, path: string, body: () => Promise<string>): Promise<boolean> {
  const base = "/sandbox-bank/v1/agentic-mandates";
  if (path !== base && !path.startsWith(base + "/")) return false;
  const initiator = String(req.headers["tpp-id"] ?? "");
  try {
    if (path === base && req.method === "POST") {
      const r = JSON.parse(await body() || "{}");
      const bankId = String(req.headers["x-demo-bank"] ?? r.bank_id ?? "tbc-demo") === "bog-demo" ? "bog-demo" : "tbc-demo";
      json(res, 201, createMandate({ ...r, initiator: r.initiator ?? { id: initiator, name: initiator } }, bankId));
      return true;
    }
    let m = path.match(/^\/sandbox-bank\/v1\/agentic-mandates\/payments\/(MP-[0-9A-F]{10})(\/refunds)?$/);
    if (m) {
      if (m[2] && req.method === "POST") { const r = JSON.parse(await body() || "{}"); json(res, 201, refundMandatePayment(m[1], r.amount, r.reason)); return true; }
      const p = getMandatePayment(m[1]);
      p ? json(res, 200, p) : json(res, 404, { tppMessages: [{ category: "ERROR", code: "RESOURCE_UNKNOWN" }] });
      return true;
    }
    m = path.match(/^\/sandbox-bank\/v1\/agentic-mandates\/((?:BOG|TBC)-AG-\d{4})(\/payments)?$/);
    if (m) {
      if (m[2] && req.method === "POST") {
        const r = JSON.parse(await body() || "{}");
        const p = payUnderMandate(m[1], { ...r, initiator: r.initiator ?? initiator }, String(req.headers["idempotency-key"] ?? ""));
        json(res, p.status === "rejected" ? 422 : 201, p);
        return true;
      }
      if (req.method === "DELETE") { json(res, 200, setMandateState(m[1], "revoke", "initiator")); return true; }
      const x = getMandate(m[1]);
      x ? json(res, 200, { ...x, ...remaining(x) }) : json(res, 404, { tppMessages: [{ category: "ERROR", code: "RESOURCE_UNKNOWN" }] });
      return true;
    }
    json(res, 404, { error: "Not found" });
  } catch (e: any) {
    if (e instanceof MandateError) fail(res, e);
    else if (e instanceof SyntaxError) fail(res, new MandateError(400, "FORMAT_ERROR", "Body is not JSON"));
    else { console.error(e); json(res, 500, { error: "Test bank error" }); }
  }
  return true;
}
