// A NextGenPSD2 (Berlin Group) payment-initiation client: the API Georgian banks' open banking follows
// (Bank of Georgia, TBC, Credo and others publish it, adapted for Georgia).
// Redirect approach: we ask to be redirected (TPP-Redirect-Preferred), send the buyer to the bank's
// scaRedirect link, the bank sends them back to our TPP-Redirect-URI, and we read the status.
//
// Tested against the test bank's JSON API (base_url "self"). Not included yet, and needed for any real
// bank: mutual TLS with our QWAC certificate, request signing with our QSealC (Digest and Signature
// headers), the bank's own sandbox access, and each bank's payment product name and quirks.

import { randomUUID } from "node:crypto";
import type { BankConfig } from "./config.ts";
import type { BankProvider } from "./banks.ts";

export function psd2Provider(c: BankConfig & { base_url: string }): BankProvider {
  const base = c.base_url.replace(/\/$/, "");
  const product = c.payment_product ?? "domestic";
  const call = async (path: string, init: RequestInit & { headers?: Record<string, string> } = {}) => {
    const res = await fetch(base + path, {
      ...init,
      headers: { accept: "application/json", "x-request-id": randomUUID(), ...(init.headers ?? {}) },
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    const text = await res.text();
    let body: any = null;
    try { body = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    if (!res.ok) {
      const msg = body?.tppMessages?.map((m: any) => m.text ?? m.code).join("; ") || text.slice(0, 200) || res.statusText;
      throw new Error(`${c.name} answered ${res.status}: ${msg}`);
    }
    return body;
  };
  return {
    id: c.id, name: c.name, test: !!c.test,
    async initiate(a) {
      const body = await call(`/v1/payments/${product}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "tpp-redirect-preferred": "true",
          "tpp-redirect-uri": a.redirectUri,
          "tpp-nok-redirect-uri": a.nokRedirectUri,
          ...(a.psuIp ? { "psu-ip-address": a.psuIp } : {}),
        },
        body: JSON.stringify({
          instructedAmount: { currency: "GEL", amount: a.amount.toFixed(2) },
          creditorAccount: { iban: a.creditorIban },
          creditorName: a.creditorName,
          remittanceInformationUnstructured: a.reference,
          endToEndIdentification: a.endToEndId,
        }),
      });
      const href = body?._links?.scaRedirect?.href;
      if (!body?.paymentId || !href) throw new Error(`${c.name} didn't return an approval link (it may only support another approval method)`);
      return { paymentId: String(body.paymentId), scaRedirect: String(href) };
    },
    async status(id) {
      const s = await call(`/v1/payments/${product}/${encodeURIComponent(id)}/status`);
      return { transactionStatus: String(s?.transactionStatus ?? "RCVD") };
    },
  };
}
