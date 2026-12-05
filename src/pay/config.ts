// Payment settings. Today there is one mode besides "off": "sandbox", a built-in test bank with
// test accounts (see bank.ts), so the whole open-banking flow can be tried without real money.
// A real provider (a licensed payment-initiation provider, or a gateway such as Flitt) would be
// another mode with the same order flow (orders.ts); only the bank side changes.

import { createHash, createHmac, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CACHE, DATA } from "../lib/paths.ts";
import { georgianIban } from "./iban.ts";

/** A bank buyers can pay from. "sandbox" = the built-in test bank; "psd2" = a bank's NextGenPSD2 payment-initiation API. */
export interface BankConfig {
  id: string;
  kind: "sandbox" | "psd2";
  name: string;
  base_url?: string;          // psd2: the API root, e.g. https://<bank>/openbanking/xs2a; "self" = this server's test bank API
  payment_product?: string;   // psd2: the payment product in the URL (default "domestic")
  test?: boolean;             // shown with a test label
}

export interface PaymentsConfig {
  mode: "sandbox" | "off";
  /** "mandate": one approval per task, then the assistant pays each shop (start_payment is hidden). "pis": the buyer approves every payment. */
  flow?: "mandate" | "pis";
  mandates?: {
    initiator: { id: string; name: string; registration?: string };
    chat_caps: { task_max_gel: number; task_max_hours: number; task_min_minutes?: number; standing_max_gel_per_period: number };
    approval_minutes: number;
  };
  bank: { name: string; code: string };
  banks: BankConfig[];
  expiry_minutes: number;
  /** The test bank's customers, each with one or more accounts. adult (or birth_year) is what the bank knows about their age. */
  test_customers: { name: string; adult?: boolean; birth_year?: number; note?: string; phone?: string; address?: string; accounts: { name: string; account: string; balance_gel: number; note?: string }[] }[];
  merchants: Record<string, { iban: string; holder?: string }>;
}

const OFF: PaymentsConfig = { mode: "off", bank: { name: "Sandbox Bank", code: "ZZ" }, banks: [], expiry_minutes: 15, test_customers: [], merchants: {} };

let cached: PaymentsConfig | null = null;
export function paymentsConfig(): PaymentsConfig {
  if (cached) return cached;
  const file = join(DATA, "payments.json");
  let c: PaymentsConfig = OFF;
  try { if (existsSync(file)) c = { ...OFF, ...JSON.parse(readFileSync(file, "utf8")) }; } catch (e) { console.error("data/payments.json:", e); }
  if (process.env.PAYMENTS === "off") c = { ...c, mode: "off" };
  // Without a bank list, the test bank is the only bank.
  if (!c.banks?.length) c = { ...c, banks: [{ id: "sandbox", kind: "sandbox", name: c.bank.name, test: true }] };
  return (cached = c);
}
export const paymentsOn = () => paymentsConfig().mode === "sandbox";
/** Paying under one bank mandate per task (the assistant pays each shop) instead of one approval per payment. */
export const mandateFlow = () => paymentsOn() && paymentsConfig().flow === "mandate";

const DEFAULT_MANDATES: NonNullable<PaymentsConfig["mandates"]> = {
  initiator: { id: "agora", name: "Agora" },
  chat_caps: { task_max_gel: 500, task_max_hours: 48, task_min_minutes: 15, standing_max_gel_per_period: 300 },
  approval_minutes: 30,
};
export const mandatesConfig = () => ({ ...DEFAULT_MANDATES, ...(paymentsConfig().mandates ?? {}) });

/** The shop's account at the test bank: a fixed one from data/payments.json, or a stable one derived from its id. */
export function merchantAccount(merchantId: string, merchantName: string): { iban: string; holder: string } {
  const c = paymentsConfig();
  const fixed = c.merchants[merchantId];
  if (fixed) return { iban: fixed.iban, holder: fixed.holder ?? merchantName };
  const n = BigInt("0x" + createHash("sha256").update("merchant:" + merchantId).digest("hex").slice(0, 15)).toString();
  return { iban: georgianIban(c.bank.code, "2" + n.padStart(15, "0").slice(-15)), holder: `${merchantName} (test account)` };
}

/** Every test account: name is the account's own name ("Current account"), holder the customer who owns it. */
export const buyerAccounts = () => {
  const c = paymentsConfig();
  return (c.test_customers ?? []).flatMap(p => p.accounts.map(a => ({
    name: a.name, holder: p.name, iban: georgianIban(c.bank.code, a.account), balance: a.balance_gel, note: a.note ?? p.note,
    adult: p.adult ?? (p.birth_year != null && new Date().getUTCFullYear() - p.birth_year >= 18),
  })));
};

/** The accounts of the customer who holds this one: the customer logged in at the bank (the first customer by default). */
export function holderAccounts(iban?: string) {
  const all = buyerAccounts();
  const holder = (all.find(a => a.iban === iban) ?? all[0])?.holder;
  return all.filter(a => a.holder === holder);
}

/** The delivery details on file for the holder of a test account (sandbox profile), by IBAN. */
export function buyerProfile(iban: string | undefined): { name: string; phone?: string; address?: string } | undefined {
  const c = paymentsConfig();
  const p = (c.test_customers ?? []).find(x => x.accounts.some(a => georgianIban(c.bank.code, a.account) === iban));
  return p ? { name: p.name, ...(p.phone ? { phone: p.phone } : {}), ...(p.address ? { address: p.address } : {}) } : undefined;
}

// Where the bank's pages live: PUBLIC_URL if set, otherwise the address the HTTP server was reached at
// (Cloud Run), or the local bank server started next to a stdio server.
let base = (process.env.PUBLIC_URL ?? "").replace(/\/$/, "");
export function setPublicBase(url: string) { if (!process.env.PUBLIC_URL) base = url.replace(/\/$/, ""); }
export const publicBase = () => base;

// Key that signs checkouts, so a payment can only be for exactly what the buyer was shown.
// PAY_SECRET in production; otherwise a random key kept in .cache (shared by local processes).
let key: Buffer | null = null;
export function signingKey(): Buffer {
  if (key) return key;
  if (process.env.PAY_SECRET) return (key = Buffer.from(process.env.PAY_SECRET));
  const dir = join(CACHE, "pay"), file = join(dir, "secret");
  try {
    if (!existsSync(file)) { mkdirSync(dir, { recursive: true }); writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600 }); }
    return (key = Buffer.from(readFileSync(file, "utf8").trim()));
  } catch { return (key = randomBytes(32)); }
}

/** Key the bank signs its callbacks to Agora with (HMAC). Exchanged at onboarding in real life; derived here. */
export function callbackKey(): Buffer {
  return createHmac("sha256", signingKey()).update("bank-callback").digest();
}
