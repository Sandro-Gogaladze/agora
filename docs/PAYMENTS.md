# Payments: paying a shop from the buyer's bank account (open banking)

**Status (5 Dec 2026):** two flows, chosen by `"flow"` in `data/payments.json`:

- **`"mandate"` (the default):** the buyer approves **one mandate per task** at their bank (shops, categories, limits, an end time), and the assistant pays each shop under it. See **`docs/MANDATES.md`**.
- **`"pis"`:** the buyer approves **every payment** at their bank, one shop at a time. This page describes it; it is also the fallback for a bank that can't do one mandate for many shops.

Both use two visual demos, one based on Bank of Georgia and one on TBC, over the same built-in **test bank** with made-up accounts: no real bank is contacted and no money moves. In the pis flow, no order is sent to the shop. In the mandate flow, a paid order goes to the shop's Agora page (`/merchant/<id>`), not to the shop itself. The NextGenPSD2 client has only been tested against the built-in test bank.

The rest of this page is the pis flow:

```
Order card in the chat: "Pay 75.00 ₾ with your bank app"      (or the assistant calls start_payment)
   │ start_payment(pay.token, name, phone, address)  → order ORD-…, approve_url = /pay/ORD-…
   ▼
/pay/ORD-…            our payment page: choose your bank (skipped while only one is connected)
   │ payment initiation at that bank: "pay 75.00 ₾ to the shop's IBAN", with TPP-Redirect-URI = /pay/ORD-…/done
   ▼
demo approval page   the buyer approves using a made-up account; the sandbox records a simulated transfer
   │ the bank sends the buyer back
   ▼
/pay/ORD-…/done       "✓ Paid 75.00 ₾ to Alcozon … go back to the chat"
   │
Order card            checks get_payment_status every 2.5 s → "✓ Paid", and the assistant is told
```

The demo does not request bank credentials. The buyer chooses BOG or TBC on the shared `/pay/…` page; reopening it shows that choice again. Switching demos reuses the same pending sandbox payment, so it cannot create a second approvable payment for the same order.

---

## 1. What you'd need for real payments

### Route A: through a provider (fastest, weeks)
A payment company already allowed to start bank payments in Georgia does the regulated part. Example: Flitt's open banking (`payment_systems = opb`; the buyer picks a bank and approves there, Flitt calls back). Others: Tpay, Paysera.
- [ ] A Georgian company (LLC) and an agreement with the provider (Flitt advertises up to 1% for bank payments).
- [ ] Each shop onboarded with the provider (their checks; the shop's payout account), or the provider's split setup if one payment should cover several shops.
- [ ] API keys per shop in a secret store (Google Secret Manager), never in `data/`.
- [ ] Confirm which banks it covers (BOG, TBC, Liberty, Credo…) and whether split works with bank payments.

### Route B: our own registration (cheapest per payment, months)
We start payments ourselves, straight from the buyer's account to the shop's IBAN, through each bank's open-banking API. `psd2.ts` is the client for this.
- [ ] Registration with the **National Bank of Georgia (NBG)** as a payment service provider with **payment initiation** (Law on Payment Systems and Payment Services; NBG's PSP registration rule; inclusion in open banking, Order 80/04). The NBG regulatory sandbox is a possible way in.
- [ ] Minimum capital (NBG's capital rule for PSPs, in force since 2024), fit-and-proper management, an AML/CFT programme and officer, IT security and incident reporting. Check the exact amounts in the NBG's texts.
- [ ] **Qualified certificates** (QWAC for mutual TLS, QSealC for signing requests) from a Georgian certification authority recognised for open banking.
- [ ] Access to each bank's open-banking sandbox, then production. BOG publishes its NextGenPSD2 XS2A API (v0.8) at api.bog.ge/docs/openbanking; it supports the redirect approach (`TPP-Redirect-Preferred`, `TPP-Redirect-URI`).

### Either route
- [ ] **Shops' verified accounts:** proof the IBAN belongs to the shop (a bank letter, or an account-information check), legal name, tax id.
- [ ] **Orders reach the shop:** items, address, phone, time, card text, by email, Telegram, WhatsApp Business, or into the shop's own system.
- [ ] **Refunds:** no chargebacks with bank payments; the shop refunds by transfer. Put it in the terms.
- [ ] **Receipts and tax:** the shop issues them, as today.
- [ ] **Terms and privacy:** buyer terms, shop terms, a privacy notice (we store names, phones, addresses).
- [ ] **A database** for orders and payments, with an audit log; **`PAY_SECRET`** in production; webhooks verified and every status re-checked with the bank.
- [ ] Fraud and limits: a cap per payment while new; watch for buyers being tricked into approving.

Interbank payments become instant once Georgia's **instant payment system** runs (targeted for the second half of 2026; confirm its launch).

---

## 2. The rail (built)

| File | What it does |
|---|---|
| `src/pay/orders.ts` | Signs each shop's checkout (`pay.token`: items, prices, delivery, total, 30 minutes). `start_payment` → order; `beginBankPayment` → payment at the chosen bank; `refresh` → status from that bank; `get_payment_status` |
| `src/pay/pages.ts` | Our pages: `/pay/<order>` (choose a bank → the bank), `/pay/<order>/done` (where the bank sends the buyer back). Locally it serves them and the test bank on `localhost:8790` |
| `src/pay/banks.ts` | The connected banks, each with `initiate` (→ approval link) and `status`. NextGenPSD2 statuses → order statuses (`ACSP/ACSC/ACCC` paid, `RJCT` failed or expired, `CANC` declined) |
| `src/pay/psd2.ts` | NextGenPSD2 payment-initiation client (redirect approach) for real banks |
| `src/pay/bank.ts` | The test bank's logic and routes; `bank-pages.ts` its look (replace this file for a new design) |
| `src/pay/config.ts`, `store.ts`, `iban.ts` | Settings from `data/payments.json`, storage (`.cache/pay/sandbox.json`), IBAN checks |
| `src/pay/mandates.ts`, `agentic.ts`, `mandate-pages.ts`, `registry.ts`, `audit.ts` | Agent payments under one bank mandate: the bank's policy engine and API, Agora's tools, the consent and bank-app screens, who can be paid, the hash-chained audit log (`docs/MANDATES.md`) |

**Rules it enforces:** the amount comes only from the signed token (a changed token is refused); name, phone and address are required (the assistant must ask, never invent); alcohol shops need `age_confirmed`; one order per checkout (a retry returns the same order, a new one only after a failure); orders expire after 15 minutes unapproved; the test bank only redirects back to this server.

### The test bank
The BOG and TBC previews both use "Sandbox Bank", bank code **ZZ** (no real Georgian bank uses it). Each screen is labelled as a demo.

The payer is one customer, **Sandro Gogaladze**, with three accounts; the bank's screens show only his accounts. A second customer exists only for the under-18 test.

| Test account | IBAN | Balance | Use it to |
|---|---|---|---|
| Sandro Gogaladze · Current account | GE20 ZZ10 0000 0000 0000 01 | 2,500.00 ₾ | pay any order |
| Sandro Gogaladze · Card account | GE90 ZZ10 0000 0000 0000 02 | 30.00 ₾ | see a payment fail (not enough money) |
| Sandro Gogaladze · Savings account | GE63 ZZ10 0000 0000 0000 03 | 400.00 ₾ | a second account to choose |
| Test customer Luka · Current account | GE36 ZZ10 0000 0000 0000 04 | 400.00 ₾ | under 18: the bank won't verify age for wine under a mandate (scripts only) |
| Each shop | derived from its id, e.g. Alcozon GE83 ZZ20 3351 3921 0106 38 | starts at 0 | see the money and the order arrive |

Pages: `/sandbox-bank` (accounts, "Start over"), `/pay/<order>` (shared bank selector), `/sandbox-bank/pay/<id>` (demo approval), `/sandbox-bank/accounts/<iban>`. JSON: `POST /sandbox-bank/v1/payments/domestic` (honours `TPP-Redirect-URI`), `GET …/<id>[/status]`.

### A new look for the bank page
The bank previews are in `src/pay/demo-pages.ts`, the shared bank chooser is in `src/pay/pages.ts`, and the legacy sandbox account pages remain in `src/pay/bank-pages.ts`. Logo sources: [Bank of Georgia's published brand-identity page](https://app.bravemark.co/malatsidze/bankofgeorgia) and [TBC's developer design guidance](https://developers.tbcbank.ge/docs/tbc-id-design). Keep the demo label and no-credentials rule.

---

## 3. Try it

**Terminal:** `node scripts/smoke.ts` pays an order by following every link (our page → bank → approve → back to our page) and tests the NextGenPSD2 client against the test bank's API.

**Claude Code or Claude Desktop (local server):** restart the shop connector after pulling. The local server serves the payment pages on `http://localhost:8790` (or the next free port, if an older server still holds it). Ask for something, "buy it", fill in the delivery details in the order card, press "Pay … with your bank app".

**claude.ai (the deployed connector):** push to `main` (Cloud Run rebuilds), then in Cloud Run set **Maximum instances = 1** and a **`PAY_SECRET`** variable (`docs/HOSTING.md`). Links then point at `https://<service>/pay/…`.

**Without a chat:** `PORT=8787 node src/shop/http.ts` and `scripts/view-harness.html` (it logs the links it would open; open them yourself).

**Start over:** "Start over" on `/sandbox-bank`. **Turn off:** `"mode": "off"` in `data/payments.json` or `PAYMENTS=off`.

---

## 4. Connecting a real bank

Add it to `data/payments.json` → `banks` (the test bank stays listed while testing; the buyer then chooses on `/pay/<order>`):

```json
"banks": [
  { "id": "sandbox", "kind": "sandbox", "name": "Sandbox Bank", "test": true },
  { "id": "bog", "kind": "psd2", "name": "<bank name>", "base_url": "<the bank's XS2A API root>", "payment_product": "<its payment product>" }
]
```

Still to add for a real bank (Route B): mutual TLS with our QWAC and request signing with our QSealC in `psd2.ts`, each bank's quirks (payment product names, required headers), and a callback or polling schedule. Then: shops' real IBANs (`data/payments.json` → `merchants`, later from onboarding), a database instead of `store.ts`, merchant order notifications, and `mode: "live"`. For Route A (Flitt), add a `flitt` provider next to `psd2` in `banks.ts`: create the order with `payment_systems: "opb"`, send the buyer to its checkout page, read the callback.
