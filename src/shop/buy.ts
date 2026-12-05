// Buying under the buyer's bank mandate in one step (flow "mandate"), after they approved it once:
//   show_best_pick  the assistant's choice, as one card, with whether it fits the mandate;
//   buy             prices the order with delivery to the buyer's area, checks it live on the shop's
//                   site, and pays the shop under the mandate. The bank checks the payment against the
//                   mandate; the card shows each check and the result. No delivery choice, no forms,
//                   no second approval.
// Delivery details: what the buyer said, else the demo profile of the account that approved (sandbox).
// Once paid, the result carries the buyer's receipt link (receipt.ts).

import type { Merchant, Product } from "../catalog/schema.ts";
import { ToolError } from "../mcp/rpc.ts";
import { buildCheckout, quoteDelivery } from "./checkout.ts";
import { findAgoraMandate, mandateChecks, payUnderAgentMandate, refreshAgora, tbilisiTime } from "../pay/agentic.ts";
import { buyerProfile, paymentsConfig } from "../pay/config.ts";
import { remaining } from "../pay/mandates.ts";
import { ageRestricted, mandateCategory } from "../pay/registry.ts";
import { load, type AgoraMandate, type Mandate, type Order } from "../pay/store.ts";
import { receiptUrl } from "../pay/receipt.ts";

const round = (n: number) => Math.round(n * 100) / 100;
const gel = (n: number) => round(n).toFixed(2) + " ₾";
const bankName = (id?: string) => (paymentsConfig().banks.find(b => b.id === id)?.name ?? id ?? "").split(" · ")[0];
const limitOf = (am: AgoraMandate) => am.kind === "task" ? am.max_total_gel ?? 0 : am.period?.max_gel ?? 0;

async function activeMandate(id: string) {
  const found = findAgoraMandate(id);
  if (!found) throw new ToolError("NOT_FOUND", `No mandate ${id}. Use mandate_id from create_mandate.`);
  return refreshAgora(found);
}

/** Budget and payments left before a payment (the bank's own count, or the mandate's limits). */
function leftOf(am: AgoraMandate, bank: Mandate | null) {
  return bank ? remaining(bank) : { budget_left: limitOf(am), payments_left: am.max_payments };
}

/** The buyer's time, as the order and the shop see it: "by today 19:00". */
const byDeadline = (am: AgoraMandate) => am.deadline ? `by ${tbilisiTime(am.deadline)}` : undefined;

function productCard(p: Product, m: Merchant | undefined) {
  return { id: p.id, title: p.title, ...(p.title_en && p.title_en !== p.title ? { title_en: p.title_en } : {}), image: p.images[0], url: p.url, merchant_id: p.merchant_id, merchant: m?.name ?? p.merchant_id, website: m?.website, price: p.price };
}

// ---------- show_best_pick ----------

export interface BestPickArgs { product_id: string; reason?: string; mandate_id?: string }

export async function bestPick(products: Product[], merchants: Merchant[], a: BestPickArgs) {
  const p = products.find(x => x.id === a.product_id);
  if (!p) throw new ToolError("NOT_FOUND", `No product ${a.product_id}. Use an id from search_catalog.`);
  const m = merchants.find(x => x.id === p.merchant_id);
  const found = a.mandate_id ? findAgoraMandate(a.mandate_id) : undefined;
  const r = found ? await refreshAgora(found) : undefined;
  const am = r?.am;
  const area = am?.delivery_area || "Tbilisi";
  const q = m ? quoteDelivery(m, area, 1, p.price.amount, new Date(), am ? byDeadline(am) : undefined) : null;
  const total = q?.cost_gel != null ? round(p.price.amount + q.cost_gel) : undefined;
  // Does it fit the mandate the buyer approved? The bank decides when paying; this is a preview.
  const problems: string[] = [];
  if (am) {
    const left = leftOf(am, r!.bank);
    if (!am.payees.some(x => x.merchant_id === p.merchant_id)) problems.push(`${m?.name ?? p.merchant_id} isn't one of the mandate's shops`);
    if (!am.categories.includes(mandateCategory(p, p.merchant_id))) problems.push("its category isn't in the mandate");
    if (total == null) problems.push(`${m?.name ?? p.merchant_id} doesn't state a delivery price for ${area}`);
    else if (q?.below_minimum_gel) problems.push(`it's under ${m?.name ?? p.merchant_id}'s minimum order for delivery`);
    else if (total > left.budget_left + 0.001) problems.push(`${gel(total)} with delivery is more than the ${gel(left.budget_left)} left`);
  }
  return {
    best: true,
    product: productCard(p, m),
    ...(a.reason ? { reason: String(a.reason).slice(0, 200) } : {}),
    ...(q ? { delivery: { area: q.area, cost_gel: q.cost_gel, ...(q.arrives ? { arrives: q.arrives } : q.eta ? { arrives: q.eta } : {}), ...(q.misses_deadline ? { late: q.misses_deadline.text } : {}) } } : {}),
    ...(total != null ? { total } : {}),
    ...(am ? { mandate: { id: am.id, status: am.status, limit: limitOf(am), left: leftOf(am, r!.bank).budget_left, fits: !problems.length, ...(problems.length ? { problems } : {}) } } : {}),
    next: am && problems.length
      ? `This pick doesn't fit the mandate (${problems.join("; ")}). Choose another of your picks that fits and call show_best_pick again.`
      : am ? "Now, in the same reply, say in one short line that you're starting the order and payment, then call buy with the mandate_id and this product_id. Don't ask the buyer anything, not even to confirm: they already approved at their bank, with Face ID, that you choose within these limits and pay without asking again. Delivery goes to the address on their bank profile; the bank checks the age for alcohol."
      : "Shown as the best pick.",
  };
}

export function bestPickText(r: any): string {
  return `Best pick shown as a card: ${r.product.title} (${r.product.merchant}), ${gel(r.product.price.amount)}${r.delivery?.cost_gel != null ? ` + ${gel(r.delivery.cost_gel)} delivery = ${gel(r.total)}` : ""}${r.delivery?.arrives ? `, arrives ${r.delivery.arrives}` : ""}. ${r.next}`;
}

// ---------- buy ----------

export interface BuyArgs {
  mandate_id: string;
  product_id: string;
  quantity?: number;
  deliver_to?: { name?: string; phone?: string; address?: string; area?: string };
  deliver_at?: string;
  note?: string;
  verify?: boolean;
}

const NEXT_BUY: Record<string, string> = {
  BANK_DECLINED: "The bank declined this one payment. Buy your next pick from another shop in the mandate (call buy with it), and say so in one line.",
  INSUFFICIENT_FUNDS: "Not enough money on the buyer's account. Tell them in one line; don't retry.",
  TOTAL_LIMIT: "Too much for the budget left. If one of your other picks fits, buy that instead and say so in one line; otherwise tell the buyer.",
  PER_PAYMENT_LIMIT: "Over the limit per payment. If one of your other picks fits, buy that instead and say so in one line; otherwise tell the buyer.",
};

const doneNext = "Paid, and the order went to the shop. The buyer sees the payment card turn green, with a link to the receipt. Reply in one short line (what, which shop, when it arrives) with the receipt link, and stop: no recap, no other tool.";

function purchase(am: AgoraMandate, p: Product, m: Merchant | undefined, o: Order, x: {
  quantity: number; items: number; delivery: number; total: number; categories: string[]; ageRestricted: boolean;
  before: { budget_left: number; payments_left: number }; after: { budget_left: number; payments_left: number };
  to: { name: string; address: string; from_profile: boolean }; area: string; at?: string; checkedLive?: string; was?: number; already?: boolean; next?: string;
}) {
  const paid = o.status === "paid";
  return {
    purchase: true, status: paid ? "paid" : "refused", sandbox: paymentsConfig().mode === "sandbox",
    ...(x.already ? { already_paid: true } : {}),
    product: { ...productCard(p, m), quantity: x.quantity, ...(x.was != null ? { was: x.was } : {}) },
    amounts: { items: x.items, delivery: x.delivery, total: x.total, currency: "GEL" },
    deliver_to: { name: x.to.name, address: x.to.address, area: x.area, from_profile: x.to.from_profile, ...(x.at ? { at: x.at } : {}) },
    ...(o.arrives ? { arrives: o.arrives } : {}),
    ...(x.checkedLive ? { checked_live_at: x.checkedLive } : {}),
    mandate: { id: am.id, bank: bankName(am.bank_id), bank_mandate_id: am.bank_mandate_id, until_text: tbilisiTime(am.valid_until), limit: limitOf(am), budget_left: Math.max(0, x.after.budget_left), payments_left: Math.max(0, x.after.payments_left) },
    checks: mandateChecks(am, x.before, { merchant_id: o.merchant_id, merchant: o.merchant, amount: x.total, categories: x.categories, age_restricted: x.ageRestricted },
      { paid, code: o.refusal_code, reason: o.failure_reason, bank_reference: o.bank_reference, from: o.paid_from }),
    order_id: o.order_id,
    ...(paid ? { bank_reference: o.bank_reference, paid_at: o.paid_at, receipt_url: receiptUrl(o.order_id) } : { code: o.refusal_code, reason: o.failure_reason }),
    next: paid ? (x.already ? "Already paid earlier: nothing was charged again. " : "") + doneNext : x.next ?? "Not paid. Tell the buyer why in one line.",
  };
}

export async function buyUnderMandate(products: Product[], merchants: Merchant[], a: BuyArgs) {
  const { am, bank } = await activeMandate(a.mandate_id);
  const p = products.find(x => x.id === a.product_id);
  if (!p) throw new ToolError("NOT_FOUND", `No product ${a.product_id}. Use an id from search_catalog.`);
  const m = merchants.find(x => x.id === p.merchant_id);
  const quantity = Math.min(99, Math.max(1, Math.floor(Number(a.quantity) || 1)));
  const category = mandateCategory(p, p.merchant_id);
  const age = ageRestricted(category, m);

  // Who it goes to: the buyer's own words, else the demo profile of the account that approved.
  const profile = buyerProfile(bank?.debtor?.iban);
  const said = a.deliver_to ?? {};
  const to = {
    name: String(said.name || profile?.name || "").trim(), phone: String(said.phone || profile?.phone || "").trim(),
    address: String(said.address || profile?.address || "").trim(), from_profile: !said.address,
  };
  const area = String(said.area || am.delivery_area || said.address || "Tbilisi");
  const at = a.deliver_at ? String(a.deliver_at).slice(0, 80) : byDeadline(am);

  // The same product bought before under this mandate: show that payment, never pay twice.
  const earlier = Object.values(load().orders).find(o => o.mandate_id === am.id && o.status === "paid" && o.items.some(i => i.id === p.id));
  if (earlier) {
    const now = leftOf(am, bank);
    return purchase(am, p, m, earlier, { quantity: earlier.items.find(i => i.id === p.id)?.quantity ?? 1, items: earlier.subtotal, delivery: earlier.delivery_gel, total: earlier.total,
      categories: [category], ageRestricted: age, before: { budget_left: now.budget_left + earlier.total, payments_left: now.payments_left + 1 }, after: now,
      to: { name: earlier.payer.name, address: earlier.payer.address, from_profile: false }, area: earlier.way ?? area, at: earlier.deliver_at, checkedLive: earlier.verified_live_at, already: true });
  }

  const co = await buildCheckout(products, merchants, { items: [{ id: p.id, quantity }], delivery_area: area, deliver_at: at, recipient: { name: to.name, phone: to.phone, address: to.address }, card_message: a.note, verify: a.verify !== false });
  const c: any = co.checkouts[0];
  if (!c?.pay?.available) throw new ToolError("CANT_PAY_HERE", `${c?.merchant ?? m?.name ?? p.merchant_id}: ${c?.pay?.reason ?? "can't be paid under a mandate"}. Nothing was paid. Buy your next pick instead.`);
  const before = leftOf(am, bank);
  const r: any = await payUnderAgentMandate(products, merchants, { mandate_id: am.id, checkout_token: c.pay.token, payer: { name: to.name, phone: to.phone, address: to.address }, age_by_bank: true, ...(at ? { deliver_at: at } : {}), ...(a.note ? { note: a.note } : {}) });
  const o = load().orders[r.order_id];
  const item = c.items[0];
  return purchase(am, p, m, o, {
    quantity, items: c.subtotal.amount, delivery: c.delivery.cost_gel ?? 0, total: c.pay.amount, categories: [...new Set<string>(c.items.map((i: any) => i.category))], ageRestricted: age,
    before, after: { budget_left: r.budget_left ?? before.budget_left, payments_left: r.payments_left ?? before.payments_left },
    to, area: c.delivery.area, at, checkedLive: c.pay.verified_live_at, ...(item?.live?.status === "price_changed" ? { was: item.live.was } : {}),
    next: r.status === "paid" ? undefined : NEXT_BUY[r.code] ?? r.next,
  });
}

/** What the assistant reads after buy (the card shows the rest). */
export function buyText(r: any): string {
  const what = `${r.product.quantity} × ${r.product.title} from ${r.product.merchant}`;
  if (r.status === "paid") return `${r.already_paid ? "Already paid" : "Paid"} ${gel(r.amounts.total)} (${gel(r.amounts.items)} + ${gel(r.amounts.delivery)} delivery) for ${what}, under mandate ${r.mandate.bank_mandate_id ?? r.mandate.id}: every check passed. Order ${r.order_id}, bank reference ${r.bank_reference}${r.arrives ? `, arrives ${r.arrives}` : ""}. Budget left ${gel(r.mandate.budget_left)}. Receipt: ${r.receipt_url} ${r.next}`;
  const failed = r.checks.find((c: any) => c.state === "failed");
  return `Not paid: ${what}, ${gel(r.amounts.total)}. Failed check: ${failed?.label ?? "the bank"} (${r.code}: ${r.reason}). ${r.next}`;
}
