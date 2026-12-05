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
  status: "awaiting_approval" | "paid" | "failed" | "cancelled" | "expired";
  created_at: string;
  expires_at: string;                  // the buyer must approve by then
  bank_id?: string;                    // the bank the buyer chose, once they chose
  payment_id?: string;                 // that bank's payment id
  sca_redirect?: string;               // that bank's approval page for it
  paid_at?: string;
  paid_from?: string;
  bank_reference?: string;
  failure_reason?: string;
}

export interface State {
  accounts: Record<string, Account>;
  payments: Record<string, Payment>;
  orders: Record<string, Order>;
  transactions: Transaction[];
}

const DIR = join(CACHE, "pay");
const FILE = join(DIR, "sandbox.json");
const KEEP = 300;

export function load(): State {
  try { if (existsSync(FILE)) return JSON.parse(readFileSync(FILE, "utf8")); } catch { /* start over */ }
  return { accounts: {}, payments: {}, orders: {}, transactions: [] };
}

function save(s: State) {
  // Keep the file small: the newest orders and payments only.
  const newest = <T>(rec: Record<string, T>, at: (x: T) => string) =>
    Object.fromEntries(Object.entries(rec).sort((a, b) => at(b[1]).localeCompare(at(a[1]))).slice(0, KEEP));
  s.orders = newest(s.orders, o => o.created_at);
  s.payments = newest(s.payments, p => p.created);
  s.transactions = s.transactions.slice(-KEEP);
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
