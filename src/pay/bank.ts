// The test bank ("Sandbox Bank"). It plays the buyer's bank in an open-banking payment:
//   1. a payment initiation provider (us) asks it to pay the shop's account,
//   2. the buyer opens its approval page, picks a test account, enters the test code and approves,
//   3. money moves from the test buyer's account to the shop's test account, and the bank sends the
//      buyer back to the provider's page (TPP-Redirect-URI).
// No real bank is contacted and no real money moves. Its JSON API follows NextGenPSD2 payment
// initiation, the standard Georgian banks' open banking APIs follow, so the same client (psd2.ts)
// talks to it and to a real bank. Its pages' look lives in bank-pages.ts.
//
//   GET  /sandbox-bank                                   what this is, test accounts, reset
//   GET  /sandbox-bank/pay/<paymentId>                   approval page (the bank's "SCA" step)
//   POST /sandbox-bank/pay/<paymentId>                   approve or decline, then back to the provider
//   GET  /sandbox-bank/accounts/<iban>                   a test account's balance, transfers and orders
//   POST /sandbox-bank/reset                             start over with the original balances
//   POST /sandbox-bank/v1/payments/domestic              start a payment (JSON; TPP-Redirect-URI header)
//   GET  /sandbox-bank/v1/payments/domestic/<id>[/status]
//   /sandbox-bank/mandates/<id>, /sandbox-bank/app…         agent-payment mandates: consent and the bank app (mandate-pages.ts)
//   /sandbox-bank/v1/agentic-mandates…                    their JSON API (mandates.ts)

import type { IncomingMessage, ServerResponse } from "node:http";
import { randomBytes, randomUUID } from "node:crypto";
import { buyerAccounts, holderAccounts, paymentsConfig, publicBase } from "./config.ts";
import { isValidIban, normalIban } from "./iban.ts";
import { emptyState, load, update, type Payment, type State } from "./store.ts";
import { accountPage, approvalPage, homePage, notFoundPage, resultPage, type BankPageContext } from "./bank-pages.ts";
import { demoApproval } from "./demo-pages.ts";
import { handleMandateApi } from "./mandates.ts";
import { handleMandateScreens } from "./mandate-pages.ts";

export const TEST_CODE = "123456";
const round = (n: number) => Math.round(n * 100) / 100;
const ctx = (): BankPageContext => ({ bankName: paymentsConfig().bank.name, testCode: TEST_CODE, expiryMinutes: paymentsConfig().expiry_minutes });

export class BankError extends Error {
  status: number; code: string;
  constructor(status: number, code: string, msg: string) { super(msg); this.status = status; this.code = code; }
}

function seed(s: State) {
  for (const b of buyerAccounts()) {
    if (!s.accounts[b.iban]) s.accounts[b.iban] = { holder: b.holder, balance: b.balance, kind: "buyer" };
    else s.accounts[b.iban].holder = b.holder;
  }
}

// A payment nobody approved in time is rejected, as a real bank does.
function expire(p: Payment) {
  if (p.transactionStatus === "RCVD" && Date.now() > Date.parse(p.expires)) {
    p.transactionStatus = "RJCT"; p.reason = "not approved in time"; p.decided = p.expires;
  }
}

// The bank only sends buyers back to this server (or localhost), so it can't be used to bounce people to other sites.
function safeRedirect(uri: unknown): string | undefined {
  if (typeof uri !== "string" || !uri) return undefined;
  try {
    const u = new URL(uri), base = publicBase() ? new URL(publicBase()) : null;
    if (base && u.origin === base.origin) return u.toString();
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return u.toString();
  } catch { /* not a URL */ }
  return undefined;
}

export interface InitiationRequest {
  instructedAmount: { currency: "GEL"; amount: string };
  creditorAccount: { iban: string };
  creditorName: string;
  remittanceInformationUnstructured: string;
  endToEndIdentification?: string;
  tppRedirectUri?: string;
  tppNokRedirectUri?: string;
}

/** Start a payment (NextGenPSD2 payment initiation). Returns where to send the buyer to approve it. */
export function initiatePayment(r: InitiationRequest, bankId?: string) {
  const amount = Number(r?.instructedAmount?.amount);
  if (!(amount > 0) || amount > 1_000_000 || r.instructedAmount.currency !== "GEL") throw new BankError(400, "FORMAT_ERROR", "instructedAmount must be a positive amount in GEL");
  if (!isValidIban(r.creditorAccount?.iban ?? "")) throw new BankError(400, "FORMAT_ERROR", "creditorAccount.iban is not a valid IBAN");
  const now = new Date();
  const p: Payment = {
    paymentId: randomUUID(),
    ...(bankId ? { bankId } : {}),
    transactionStatus: "RCVD",
    instructedAmount: { currency: "GEL", amount: amount.toFixed(2) },
    creditorAccount: { iban: normalIban(r.creditorAccount.iban) },
    creditorName: String(r.creditorName ?? "").slice(0, 70),
    remittanceInformationUnstructured: String(r.remittanceInformationUnstructured ?? "").slice(0, 140),
    endToEndIdentification: String(r.endToEndIdentification ?? "").slice(0, 35),
    created: now.toISOString(),
    expires: new Date(now.getTime() + paymentsConfig().expiry_minutes * 60_000).toISOString(),
    ...(safeRedirect(r.tppRedirectUri) ? { tppRedirectUri: safeRedirect(r.tppRedirectUri) } : {}),
    ...(safeRedirect(r.tppNokRedirectUri) ? { tppNokRedirectUri: safeRedirect(r.tppNokRedirectUri) } : {}),
  };
  update(s => {
    seed(s);
    s.accounts[p.creditorAccount.iban] ??= { holder: p.creditorName, balance: 0, kind: "merchant" };
    s.payments[p.paymentId] = p;
  });
  return {
    transactionStatus: p.transactionStatus,
    paymentId: p.paymentId,
    _links: {
      scaRedirect: { href: `${publicBase()}/sandbox-bank/pay/${p.paymentId}` },
      self: { href: `/sandbox-bank/v1/payments/domestic/${p.paymentId}` },
      status: { href: `/sandbox-bank/v1/payments/domestic/${p.paymentId}/status` },
    },
  };
}

export function getPayment(paymentId: string): Payment | null {
  const p = load().payments[paymentId];
  if (!p) return null;
  if (p.transactionStatus === "RCVD" && Date.now() > Date.parse(p.expires)) return update(s => { const q = s.payments[paymentId]; if (q) expire(q); return q ?? null; });
  return p;
}

/** The buyer's decision on the approval page. */
export function authorize(paymentId: string, action: "approve" | "decline", debtorIban: string, code: string, terms = false): Payment {
  return update(s => {
    seed(s);
    const p = s.payments[paymentId];
    if (!p) throw new BankError(404, "RESOURCE_UNKNOWN", "No such payment");
    expire(p);
    if (p.transactionStatus !== "RCVD") return p;
    const now = new Date().toISOString();
    if (action === "decline") { p.transactionStatus = "CANC"; p.reason = "declined in the bank"; p.decided = now; return p; }
    if (p.bankId === "tbc-demo" && !terms) throw new BankError(400, "CONSENT_INVALID", "Please tick the acknowledgement to continue.");
    if (p.bankId !== "bog-demo" && p.bankId !== "tbc-demo" && String(code).trim() !== TEST_CODE) throw new BankError(400, "SCA_INVALID", `Wrong one-time code. In this test bank it is always ${TEST_CODE}.`);
    const iban = normalIban(debtorIban || "");
    const from = s.accounts[iban];
    if (!from || from.kind !== "buyer") throw new BankError(400, "FORMAT_ERROR", "Choose one of the test accounts to pay from.");
    const amount = Number(p.instructedAmount.amount);
    p.debtorAccount = { iban }; p.debtorName = from.holder; p.decided = now;
    if (from.balance < amount) { p.transactionStatus = "RJCT"; p.reason = "not enough money on the account (AM04)"; return p; }
    const to = (s.accounts[p.creditorAccount.iban] ??= { holder: p.creditorName, balance: 0, kind: "merchant" });
    from.balance = round(from.balance - amount);
    to.balance = round(to.balance + amount);
    p.transactionStatus = "ACCC";   // settled: on the shop's account
    p.bankReference = "SBX" + randomBytes(4).toString("hex").toUpperCase();
    s.transactions.push({ at: now, from: iban, from_name: from.holder, to: p.creditorAccount.iban, to_name: to.holder, amount, reference: p.remittanceInformationUnstructured, bank_reference: p.bankReference });
    return p;
  });
}

/** The logged-in customer's accounts (the first test customer), with live balances; every customer's with all. */
function testAccounts(all = false) {
  const s = load();
  return (all ? buyerAccounts() : holderAccounts()).map(b => ({ ...b, balance: s.accounts[b.iban]?.balance ?? b.balance }));
}

/** Start over: original balances, and no payments, orders or mandates (Agora's included: they share the file). */
export function resetSandbox() { update(s => { Object.assign(s, emptyState()); seed(s); }); }

// ---------- HTTP ----------

export function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => { size += c.length; if (size > 100_000) { reject(new Error("too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export const html = (res: ServerResponse, status: number, body: string) => { res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "SAMEORIGIN", "referrer-policy": "no-referrer" }); res.end(body); };
const json = (res: ServerResponse, status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };
export const redirect = (res: ServerResponse, to: string, status = 303) => { res.writeHead(status, { location: to, "cache-control": "no-store" }); res.end(); };

/** Answers /sandbox-bank/… requests; returns false for anything else. */
export async function handleBank(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
  if (url.pathname !== "/sandbox-bank" && !url.pathname.startsWith("/sandbox-bank/")) return false;
  const path = url.pathname.replace(/\/+$/, "") || "/";
  try {
    if (path === "/sandbox-bank" && req.method === "GET") {
      const s = load();
      html(res, 200, homePage(ctx(), testAccounts(true), Object.entries(s.accounts).filter(([, a]) => a.kind === "merchant")));
      return true;
    }
    if (path === "/sandbox-bank/reset" && req.method === "POST") {
      const back = new URLSearchParams(await readBody(req)).get("back");
      resetSandbox();
      redirect(res, back && back.startsWith("/sandbox-bank") ? back : "/sandbox-bank"); return true;
    }
    // Agent-payment mandates: the consent screens and the bank app (mandate-pages.ts), and the JSON API (mandates.ts).
    if (await handleMandateScreens(req, res, url, path, () => readBody(req))) return true;
    if (await handleMandateApi(req, res, path, () => readBody(req))) return true;

    let m = path.match(/^\/sandbox-bank\/pay\/([0-9a-f-]{36})$/);
    if (m) {
      const p = getPayment(m[1]);
      if (!p) { html(res, 404, notFoundPage(ctx(), "This payment link is old or wrong. Go back to the chat and start the payment again.")); return true; }
      if (req.method === "POST") {
        const f = new URLSearchParams(await readBody(req));
        let done: Payment;
        try { done = authorize(p.paymentId, f.get("action") === "decline" ? "decline" : "approve", f.get("account") ?? "", f.get("code") ?? "", f.get("terms") === "on"); }
        catch (e) { if (e instanceof BankError && e.status === 400) { html(res, 400, p.bankId === "bog-demo" || p.bankId === "tbc-demo" ? demoApproval(p, testAccounts(), "confirm", e.message) : approvalPage(ctx(), p, testAccounts(), e.message)); return true; } throw e; }
        // Back to the payment provider's page, as a real bank does after approval.
        const ok = done.transactionStatus === "ACCC" || done.transactionStatus === "ACSC";
        const back = ok ? done.tppRedirectUri : done.tppNokRedirectUri ?? done.tppRedirectUri;
        redirect(res, back ?? `/sandbox-bank/pay/${p.paymentId}`); return true;
      }
      if (p.transactionStatus === "RCVD") html(res, 200, p.bankId === "bog-demo" || p.bankId === "tbc-demo" ? demoApproval(p, testAccounts(), url.searchParams.get("step")) : approvalPage(ctx(), p, testAccounts()));
      else if (p.tppRedirectUri) redirect(res, (p.transactionStatus === "ACCC" ? p.tppRedirectUri : p.tppNokRedirectUri ?? p.tppRedirectUri)!);
      else html(res, 200, resultPage(ctx(), p));
      return true;
    }

    m = path.match(/^\/sandbox-bank\/accounts\/([A-Z0-9]{15,34})$/i);
    if (m && req.method === "GET") {
      const iban = normalIban(m[1]), s = load(), a = s.accounts[iban];
      if (!a) { html(res, 404, notFoundPage(ctx(), "No such test account.")); return true; }
      const tx = s.transactions.filter(t => t.from === iban || t.to === iban).reverse();
      const orders = Object.values(s.orders).filter(o => o.status === "paid" && o.payment_id && s.payments[o.payment_id]?.creditorAccount.iban === iban).sort((x, y) => (y.paid_at ?? "").localeCompare(x.paid_at ?? ""));
      html(res, 200, accountPage(ctx(), iban, a, tx, orders));
      return true;
    }

    // NextGenPSD2-style JSON API.
    if (path === "/sandbox-bank/v1/payments/domestic" && req.method === "POST") {
      const body = JSON.parse(await readBody(req) || "{}");
      json(res, 201, initiatePayment({ ...body, tppRedirectUri: req.headers["tpp-redirect-uri"], tppNokRedirectUri: req.headers["tpp-nok-redirect-uri"] }));
      return true;
    }
    m = path.match(/^\/sandbox-bank\/v1\/payments\/domestic\/([0-9a-f-]{36})(\/status)?$/);
    if (m && req.method === "GET") {
      const p = getPayment(m[1]);
      if (!p) { json(res, 404, { tppMessages: [{ category: "ERROR", code: "RESOURCE_UNKNOWN" }] }); return true; }
      json(res, 200, m[2] ? { transactionStatus: p.transactionStatus } : p); return true;
    }
    json(res, 404, { error: "Not found" }); return true;
  } catch (e: any) {
    if (e instanceof BankError) json(res, e.status, { tppMessages: [{ category: "ERROR", code: e.code, text: e.message }] });
    else if (e instanceof SyntaxError) json(res, 400, { tppMessages: [{ category: "ERROR", code: "FORMAT_ERROR", text: "Body is not JSON" }] });
    else { console.error(e); json(res, 500, { error: "Test bank error" }); }
    return true;
  }
}
