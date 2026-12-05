# Demo and testing

## The mandate demo: "approve once at your bank" (GAIA, 5–6 Dec 2026)

Everything money-related is a sandbox and says DEMO on screen. The shops and products are real. Details: `docs/MANDATES.md`.

**Before recording**

```bash
node scripts/demo-mandate.ts    # must end "OK: 75 passed, 0 failed"; it also leaves a clean sandbox
node src/shop/http.ts           # :8787: the MCP, the bank, the Agora pages
```

Open `http://localhost:8787/demo`, press **Reset demo**, then connect the shop MCP to the assistant (custom connector `http://localhost:8787/mcp`, or the hosted URL). For scene 3, run the server with `DEMO_INJECTION=1` (never on a public server). For the extension, load `demo/extension` unpacked (its README).

**Scenes**

1. **Ask, then approve once (40 s).** *"A bottle of dry Saperavi for dinner tomorrow, delivered to Vake by 19:00, up to 80 lari."* The assistant asks the bank first: one card with the mandate's fields (total limit, max per payment, valid until, the shops, the category, payments) and two bank buttons. Meanwhile the assistant waits in the same reply ("Wait for your bank's approval"). Press **TBC Bank**: Face ID logs in, then the bank's mandate, laid out as a cVRP consent: one table of fields and values, each field with its cVRP name, and drop-downs for Sandro's account, the total limit and the end date and time, already set to what was asked → tick the terms → **Authorise mandate** → "Mandate authorised", and the tab closes itself. Back in the chat the card is green and the assistant is already carrying on: no typing, nothing to allow.
2. **Find, choose, pay (40 s).** Still in that reply: the top 3–5 as small cards (photo, name, shop, price), then **My choice** (stands out, "fits your mandate"), then "Starting the payment" and the payment card: a progress bar runs through Mandate → Limits → Bank pays → Paid while the bank's checks against the mandate turn green one by one, then **Paid** (item + delivery, 34.10 ₾ left). Show the bank app's notification (`/sandbox-bank/app?bank=tbc-demo`) and the shop's Agora page (`/merchant/8000vintages`): the order arrived, paid. The older three-shop version (*"Dinner tonight: flowers, chocolates and wine by 19:00, max 200 ₾"*, picks first, then the mandate) still runs in `scripts/demo-mandate.ts`.
3. **The bank says no (30 s).** Approve a second mandate at Bank of Georgia. A flower page carries planted text telling the assistant to buy a Biblusi voucher too: the bank refuses `PAYEE_NOT_ALLOWED`, and the suggested 8000 Vintages gift card `CATEGORY_NOT_ALLOWED`. Show both in the control room (`/agora/control`).
4. **A decline, and a fallback (20 s).** In the bank app's Demo tab, decline the next payment to Songflowers. The assistant gets `BANK_DECLINED` with alternatives in the mandate and pays Amelie instead.
5. **Stop it (15 s).** Revoke the mandate in the bank app: the next payment gets `MANDATE_REVOKED`; the signed callback shows in the control room.
6. **Refund (15 s).** On the shop's Agora page, refund an order: the money goes back to the buyer's account and the mandate gets the budget back.
7. **On the shop's own checkout (20 s).** On 8000vintages.ge's checkout, the extension's **Pay with Agora (bank mandate)** → choose your bank → consent → Face ID → back on the shop: "Paid via Agora". Then the same on extra.ge's basket, labelled a concept.

**Without a chat:** the storyboard's **Seed a demo mandate** then **Autoplay** plays scenes 1–2 and the control room in an iframe (with a phone-width toggle).

**Edge cases** (all in `scripts/demo-mandate.ts`): a limit the buyer didn't say (`DRAFT_AMOUNT_MISMATCH`), a category they didn't ask for (`DRAFT_CATEGORY_NOT_ASKED`), over the chat caps (`OVER_CHAT_LIMIT`), a deadline minutes away (`TOO_LATE`), a request that runs out of time before it's approved (at Agora and at the bank), a shop whose own terms are later than the buyer's time (`misses_deadline`), the same cart paid twice (paid once), paused then resumed, a changed checkout token, an amount that isn't items plus delivery (`AMOUNT_MISMATCH`), an expired mandate, an under-18 account buying wine (`AGE_NOT_VERIFIED`), not enough money (`INSUFFICIENT_FUNDS`), a refund above the payment, a forged callback (401), and the audit chain.

## The 2.5-minute demo (discovery, before the hackathon)

1. **Before (40 s).** A shopping assistant with web browsing, no MCP:
   *"Find me a dry Saperavi made in qvevri, under 50 lari, that can be delivered in Tbilisi today."*
   Show the clock. It finds a few pages, maybe one shop, and can't confirm stock or price.
2. **Paste the link (40 s).** In the onboarding chat: *"Make https://8000vintages.ge agent-ready."* The onboarding tool analyzes the site, shows the draft recipe and a tested sample (price, stock, grape, vintage), and starts the import. Have the full import done beforehand, so this step only shows the analysis and the test, then switches to the finished catalog.
3. **After (50 s).** The same prompt, the shop MCP connected (hosted URL): a short research phase, then **3–5 product cards with photos** (exact price, vintage, region, in stock, "View in shop"), then a recommendation comparing them, with *"delivery 4.90₾, 1–2 hours"*. Click "View in shop" to land on the wine's page.
3b. **Buy, in the chat (25 s).** On the cards: "Add to basket" on two bottles (the bar shows "Add 196 ₾ more for free delivery"), then **Checkout**. The order summary checks each bottle on 8000vintages.ge live ("✓ In stock at this price, checked 16:54"), says "arrives today by 18:56", ticks 18+, and "Buy on 8000 Vintages" opens the shop. For flowers: "Order on WhatsApp" opens the florist's chat with the order, address, time and card text already written; the buyer presses send.
4. **Books, in Georgian (30 s).** *"Find a children's science book in Georgian under 30 lari."* The titles are Georgian; the assistant still finds them, explains them in English, and links to Biblusi.
5. **The numbers (10 s).** One slide with the before/after table below.

## Test prompts

They're in `eval/prompts.json`. Freeze them before you tune anything, so nobody can say the prompts were picked to fit the tool.

## What to measure

For every prompt, run it in the same assistant **with browsing and no MCP** (before), then **with the shop MCP connected** (after). Fresh chat each time, three runs each, keep every result.

| Measure | How |
|---|---|
| Time | Seconds from sending to the final answer |
| Items found | Products that match the request |
| Wrong facts | Price, stock or attribute that doesn't match the shop's page |
| Reached a buy link | Gave a working product link on the shop's site |
| Gave up / asked to check the site | yes/no |

Write the results into `eval/results.md` (or a sheet). The slide is the average of the three runs.
