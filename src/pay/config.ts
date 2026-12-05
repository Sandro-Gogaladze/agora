// Payment settings. Today there is one mode besides "off": "sandbox", a built-in test bank with
// test accounts (see bank.ts), so the whole open-banking flow can be tried without real money.
// A real provider (a licensed payment-initiation provider, or a gateway such as Flitt) would be
// another mode with the same order flow (orders.ts); only the bank side changes.

import { createHash, randomBytes } from "node:crypto";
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
  bank: { name: string; code: string };
  banks: BankConfig[];
  expiry_minutes: number;
  test_buyers: { name: string; account: string; balance_gel: number; note?: string }[];
  merchants: Record<string, { iban: string; holder?: string }>;
}

const OFF: PaymentsConfig = { mode: "off", bank: { name: "Sandbox Bank", code: "ZZ" }, banks: [], expiry_minutes: 15, test_buyers: [], merchants: {} };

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

/** The shop's account at the test bank: a fixed one from data/payments.json, or a stable one derived from its id. */
export function merchantAccount(merchantId: string, merchantName: string): { iban: string; holder: string } {
  const c = paymentsConfig();
  const fixed = c.merchants[merchantId];
  if (fixed) return { iban: fixed.iban, holder: fixed.holder ?? merchantName };
  const n = BigInt("0x" + createHash("sha256").update("merchant:" + merchantId).digest("hex").slice(0, 15)).toString();
  return { iban: georgianIban(c.bank.code, "2" + n.padStart(15, "0").slice(-15)), holder: `${merchantName} (test account)` };
}

export const buyerAccounts = () =>
  paymentsConfig().test_buyers.map(b => ({ name: b.name, iban: georgianIban(paymentsConfig().bank.code, b.account), balance: b.balance_gel, note: b.note }));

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
