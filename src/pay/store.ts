// Where test payments are kept: one small JSON file in .cache/pay, read fresh on every use so a
// local stdio server and its bank pages (or several local processes) see the same state.
// Good enough for the test bank on one server. A real deployment needs a database (Cloud Run
// instances don't share files, and restarts lose them).

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CACHE } from "../lib/paths.ts";

/** A payment as the bank keeps it. Field names follow the NextGenPSD2 (Berlin Group) standard that Georgian banks' open banking APIs are based on. */
export interface Payment {
  paymentId: string;
  bankId?: string;                     // demo appearance chosen for this payment
  transactionStatus: "RCVD" | "ACSC" | "ACCC" | "RJCT" | "CANC";
  instructedAmount: { currency: "GEL"; amount: string };
  creditorAccount: { iban: string };
  creditorName: string;
  debtorAccount?: { iban: string };
  debtorName?: string;
  remittanceInformationUnstructured: string;
  endToEndIdentification: string;
  created: string;
  expires: string;
  decided?: string;
  reason?: string;
  bankReference?: string;
  tppRedirectUri?: string;             // where the bank sends the buyer back after approving
  tppNokRedirectUri?: string;          // … after declining or failing
}

export interface Account { holder: string; balance: number; kind: "buyer" | "merchant" }

export interface Transaction { at: string; from: string; from_name: string; to: string; to_name: string; amount: number; reference: string; bank_reference: string }

export interface OrderLine { id: string; title: string; quantity: number; unit_price: number; line_total: number }

export interface Order {
  order_id: string;
  key: string;                         // one order per signed checkout, so a retry doesn't pay twice
  merchant_id: string;
  merchant: string;
  items: OrderLine[];
  subtotal: number;
  delivery_gel: number;
  total: number;
  currency: "GEL";
  payer: { name: string; phone: string; address: string };
  deliver_at?: string;
  note?: string;
  status: "awaiting_approval" | "paid" | "failed" | "cancelled" | "expired" | "refused";
  created_at: string;
  expires_at: string;                  // the buyer must approve by then
  bank_id?: string;                    // the bank the buyer chose, once they chose
  payment_id?: string;                 // that bank's payment id
  sca_redirect?: string;               // that bank's approval page for it
  paid_at?: string;
  paid_from?: string;
  bank_reference?: string;
  failure_reason?: string;
  // Paid under a bank mandate (flow "mandate"):
  flow?: "pis" | "mandate";
  mandate_id?: string;                 // Agora's id (AGM-…)
  bank_mandate_id?: string;            // the bank's id (TBC-AG-7731)
  refusal_code?: string;               // the bank's reason code when it refused
  verified_live_at?: string;           // when the items' price and stock were checked on the shop's site
  delivered_to_shop_at?: string;       // when the paid order reached the shop (sandbox: its Agora merchant page)
  arrives?: string;                    // arrival estimate from the checkout
  way?: string;                        // delivery area, or the pickup point
  refunded_gel?: number;
  refunds?: { refund_id: string; amount: number; at: string; reason: string; by: string }[];
}

// ---------- Bank mandates (the bank's side; see mandates.ts) ----------

export interface Payee { merchant_id: string; name: string; legal_name?: string; registration_number?: string; iban: string }
export interface PlannedItem { product_id: string; title: string; merchant_id: string; merchant: string; quantity: number; unit_price: number; category: string; reason?: string }

/** A cVRP-style mandate as the buyer's bank keeps and enforces it. */
export interface Mandate {
  id: string;                          // TBC-AG-7731 / BOG-AG-4410
  bank_id: string;                     // bog-demo | tbc-demo
  kind: "task" | "standing";
  status: "awaiting_authorisation" | "active" | "paused" | "revoked" | "expired" | "completed" | "rejected";
  debtor?: { iban: string; name: string };   // chosen on the bank's consent screen
  initiator: { id: string; name: string };   // who may start payments under it (Agora)
  payees: Payee[];
  categories: string[];
  max_per_payment_gel: number;
  max_total_gel?: number;              // task
  period?: { unit: "week" | "month"; max_gel: number };   // standing
  max_payments: number;
  valid_until: string;
  age_verified_by_bank?: boolean;      // the bank knows the account holder's age
  planned_items: PlannedItem[];        // shown on the consent screen, not enforced
  user_request?: string;               // the buyer's own words
  callback_url?: string;
  spent_gel: number;
  payments_count: number;
  created_at: string;
  authorised_at?: string;
  closed_at?: string;
  status_reason?: string;
  agora_mandate_id?: string;
  return_url?: string;                 // where the bank sends the buyer back after the consent screen
}

export interface MandateItem { title: string; quantity: number; unit_price: number; line_total: number; category: string; age_restricted?: boolean }

/** One payment request under a mandate, and the bank's decision. */
export interface MandatePayment {
  payment_id: string;
  mandate_id: string;
  idempotency_key: string;
  initiator: string;
  payee: { merchant_id: string; name: string; iban: string };
  amount: number;
  currency: "GEL";
  items: MandateItem[];
  delivery_gel: number;
  order_id: string;
  verified_live_at?: string;
  status: "accepted" | "rejected" | "refunded" | "partially_refunded";
  code?: string;                       // reason code when rejected
  reason?: string;
  bank_reference?: string;
  created_at: string;
  debtor_iban?: string;
  refunded_gel: number;
  refunds: { refund_id: string; amount: number; at: string; reason: string }[];
}

export interface BankNotification { id: string; at: string; iban: string; bank_id: string; kind: "paid" | "blocked" | "refund" | "mandate"; title: string; text: string; mandate_id?: string; payment_id?: string }
export interface OutboxItem { id: string; at: string; url: string; event: string; body: string; attempts: number; status: "pending" | "delivered" | "failed"; last_error?: string; delivered_at?: string }

/** Agora's own record of a mandate it asked for, on the buyer's side (see agentic.ts). */
export interface AgoraMandate {
  id: string;                          // AGM-…
  user_request: string;
  kind: "task" | "standing";
  categories: string[];
  max_total_gel?: number;
  period?: { unit: "week" | "month"; max_gel: number };
  max_per_payment_gel: number;
  max_payments: number;
  valid_until: string;
  deadline?: string;
  delivery_area?: string;              // where the buyer wants it (their words), for buy; not sent to the bank
  planned_items: PlannedItem[];
  payees: Payee[];
  status: "awaiting_bank" | "awaiting_authorisation" | "active" | "paused" | "revoked" | "expired" | "completed" | "rejected";
  bank_id?: string;
  bank_mandate_id?: string;
  sca_redirect?: string;
  created_at: string;
  updated_at: string;
  announced_active?: boolean;
  // The assistant waiting in the chat (wait_for_approval) while the buyer is at the bank: until when it
  // counts as waiting, and when it saw the approval and carried on. The card posts "go ahead" only if not.
  agent_waiting_until?: string;
  agent_carried_on_at?: string;
}

export interface State {
  accounts: Record<string, Account>;
  payments: Record<string, Payment>;
  orders: Record<string, Order>;
  transactions: Transaction[];
  mandates: Record<string, Mandate>;
  mandate_payments: Record<string, MandatePayment>;
  notifications: BankNotification[];
  outbox: OutboxItem[];
  demo: { decline_next: string[] };    // demo control: merchant ids whose next payment the bank declines
  agora_mandates: Record<string, AgoraMandate>;
}

const DIR = join(CACHE, "pay");
const FILE = join(DIR, "sandbox.json");
const KEEP = 300;

export const emptyState = (): State => ({ accounts: {}, payments: {}, orders: {}, transactions: [], mandates: {}, mandate_payments: {}, notifications: [], outbox: [], demo: { decline_next: [] }, agora_mandates: {} });

export function load(): State {
  // Files written before mandates existed lack the newer keys: fill them in.
  try { if (existsSync(FILE)) return { ...emptyState(), ...JSON.parse(readFileSync(FILE, "utf8")) }; } catch { /* start over */ }
  return emptyState();
}

function save(s: State) {
  // Keep the file small: the newest orders and payments only.
  const newest = <T>(rec: Record<string, T>, at: (x: T) => string) =>
    Object.fromEntries(Object.entries(rec).sort((a, b) => at(b[1]).localeCompare(at(a[1]))).slice(0, KEEP));
  s.orders = newest(s.orders, o => o.created_at);
  s.payments = newest(s.payments, p => p.created);
  s.transactions = s.transactions.slice(-KEEP);
  s.mandates = newest(s.mandates, m => m.created_at);
  s.mandate_payments = newest(s.mandate_payments, p => p.created_at);
  s.agora_mandates = newest(s.agora_mandates, m => m.created_at);
  s.notifications = s.notifications.slice(-KEEP);
  s.outbox = s.outbox.slice(-KEEP);
  mkdirSync(DIR, { recursive: true });
  const tmp = FILE + "." + process.pid + ".tmp";
  writeFileSync(tmp, JSON.stringify(s));
  renameSync(tmp, FILE);
}

/** Read, change and save in one step. */
export function update<T>(fn: (s: State) => T): T {
  const s = load();
  const out = fn(s);
  save(s);
  return out;
}
