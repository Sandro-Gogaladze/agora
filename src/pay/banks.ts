// The banks a buyer can pay from: in open-banking terms, the account-holding banks (ASPSPs) we're
// connected to. Every bank is a provider with the same two calls:
//   initiate  → start a payment to the shop's account; returns the bank's approval link
//   status    → the payment's NextGenPSD2 status (RCVD … ACCC, RJCT, CANC)
// Kinds: "sandbox" is the built-in test bank (bank.ts), called directly; "psd2" is any bank with a
// NextGenPSD2 payment-initiation API (psd2.ts). Which banks exist comes from data/payments.json.

import { getPayment, initiatePayment } from "./bank.ts";
import { paymentsConfig, publicBase, type BankConfig } from "./config.ts";
import { psd2Provider } from "./psd2.ts";

export interface InitiateArgs {
  amount: number;              // GEL
  creditorIban: string;
  creditorName: string;
  reference: string;           // shown to the buyer and on the shop's statement
  endToEndId: string;          // our order id
  redirectUri: string;         // where the bank sends the buyer back after approving
  nokRedirectUri: string;      // … after declining or failing
  psuIp?: string;              // the buyer's IP address, which banks ask for
}

export interface BankStatus {
  transactionStatus: string;   // NextGenPSD2: RCVD, ACTC, PDNG, ACSP, ACSC, ACCC, ACWC, RJCT, CANC
  reason?: string;
  decided?: string;
  bankReference?: string;
  debtorName?: string;
  expires?: string;
}

export interface BankProvider {
  id: string;
  name: string;
  test: boolean;
  initiate(a: InitiateArgs): Promise<{ paymentId: string; scaRedirect: string }>;
  status(paymentId: string): Promise<BankStatus>;
}

function sandboxProvider(c: BankConfig): BankProvider {
  return {
    id: c.id, name: c.name, test: true,
    async initiate(a) {
      const r = initiatePayment({
        instructedAmount: { currency: "GEL", amount: a.amount.toFixed(2) },
        creditorAccount: { iban: a.creditorIban }, creditorName: a.creditorName,
        remittanceInformationUnstructured: a.reference, endToEndIdentification: a.endToEndId,
        tppRedirectUri: a.redirectUri, tppNokRedirectUri: a.nokRedirectUri,
      }, c.id);
      return { paymentId: r.paymentId, scaRedirect: r._links.scaRedirect.href };
    },
    async status(id) {
      const p = getPayment(id);
      if (!p) return { transactionStatus: "RJCT", reason: "the bank no longer knows this payment" };
      return { transactionStatus: p.transactionStatus, reason: p.reason, decided: p.decided, bankReference: p.bankReference, debtorName: p.debtorName, expires: p.expires };
    },
  };
}

export function banks(): BankProvider[] {
  return paymentsConfig().banks.map(b => b.kind === "psd2"
    ? psd2Provider({ ...b, base_url: b.base_url === "self" ? `${publicBase()}/sandbox-bank` : b.base_url ?? "" })
    : sandboxProvider(b));
}

export const bankById = (id: string | undefined) => banks().find(b => b.id === id);

/** NextGenPSD2 status → our order status. */
export function orderStatusOf(s: BankStatus): "awaiting_approval" | "paid" | "failed" | "cancelled" | "expired" {
  const t = s.transactionStatus;
  if (t === "ACSP" || t === "ACSC" || t === "ACCC" || t === "ACWC") return "paid";
  if (t === "CANC") return "cancelled";
  if (t === "RJCT") return /in time|expired/i.test(s.reason ?? "") ? "expired" : "failed";
  return "awaiting_approval";
}
