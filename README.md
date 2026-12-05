# Agora

**Approve once at your bank; the assistant buys end to end.**

Agora turns Georgian shops' own websites into MCP servers that any shopping assistant can search, order from and, with one approval at the buyer's bank, pay. A buyer asks for "flowers, chocolates and wine for dinner tonight, max 200 ₾". The assistant finds real products in three shops, the buyer approves one mandate at their bank with Face ID, and the assistant pays each shop, straight from the buyer's account to the shop's. Agora never holds the money.

Built for the GAIA hackathon, 5–6 December 2026.

## Before and after the hackathon

Agora existed before the hackathon. This is what was there, and what was built at it.

| Before (up to 4 Dec 2026) | At the hackathon (5–6 Dec 2026) |
|---|---|
| **Discovery:** the admin MCP that studies a shop's site, writes a recipe and imports the catalog; 17 shops onboarded (wine, flowers, sweets, books) | **One approval per task:** `create_mandate`, `pay`, `get_mandate`, `revoke_mandate`, `request_refund`; a cVRP-style mandate with a list of shops, categories, limits and an end time (`docs/MANDATES.md`) |
| **The shop MCP:** search, product details, delivery terms, product cards in the chat, a checkout with a live price and stock check on the shop's site | **Two layers of checks:** the bank's hard checks (shop and IBAN, amount, limits, time, balance, age) and Agora's declared ones (categories, the signed cart), plus a check of the assistant's draft against the buyer's own words |
| **Payments, one at a time:** the buyer approves each shop's payment at a demo bank (Bank of Georgia and TBC screens, sandbox) | **The bank side:** consent with Face ID, a bank app (pause, resume, revoke, notifications, demo controls), signed callbacks with retries, refunds to the account that paid |
| **The website** (`app/`): for shoppers and for merchants | **Agora's side:** a hash-chained audit log, the control room, each shop's Agora page with its paid orders and refunds, the merchant registry |
| | **Recording kit:** `scripts/demo-mandate.ts` (every scene and edge case, 49 checks), the `/demo` storyboard with autoplay, the "Pay with Agora" Chrome extension (`demo/extension/`) |
| | **Website:** the hero chat now shows picks → one approval → three shops paid; How it works is Discover, Order, Pay; the merchant part has the checkout plugin, size-based tiers and "we never sell ranking" |

## Real vs mock

| Real | Mock (sandbox, labelled DEMO everywhere) |
|---|---|
| The shops, products, prices, stock, photos and delivery terms, imported from the shops' own sites | The banks: one built-in test bank behind the Bank of Georgia and TBC demo screens; no real bank is contacted |
| The live price and stock check on the shop's site before every payment | The accounts, balances, Face ID and every money movement: no real money moves |
| The shops' names and published legal details in `data/merchant-registry.json` | The shops' IBANs, verification checks and agreements: no shop has signed anything with Agora |
| The mandate rules, the policy checks, the audit chain and the signed callbacks (real code, tested) | "Paid = ordered": a paid order lands on the shop's Agora page, not in the shop's own systems |
| | The Chrome extension's payment: screens only. 8000 Vintages agreed to be shown; extra.ge is a concept, not affiliated |

## Run it

Node 24, no dependencies (the website in `app/` has its own).

```bash
node src/shop/http.ts                 # the shop MCP over HTTP on :8787, with the payment and bank pages
node scripts/demo-mandate.ts          # the whole mandate story and its edge cases, from a clean sandbox
node scripts/smoke.ts                 # end-to-end check of the shop MCP
```

Then open `http://localhost:8787/demo` for the storyboard (Reset, Seed a demo mandate, Autoplay), `/agora/control` for the control room, and `/sandbox-bank/app?bank=tbc-demo` for the bank app.

The website: `cd app && npm install && npm run dev` (`app/README.md`).

## Docs

- `docs/MANDATES.md`: the mandate flow, JSON, reason codes, callbacks, the AP2 mapping, real vs mock
- `docs/DEMO.md`: the demo script and how to record it
- `docs/ARCHITECTURE.md`: the servers, tools and routes
- `docs/PAYMENTS.md`: the payment rail and what real payments would need
- `docs/IDEA.md`, `docs/PITCH.md`, `docs/BUILD_PLAN.md`
