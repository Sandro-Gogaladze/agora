# Agent payments under a bank mandate

**Approve once at your bank; the assistant buys end to end.** The buyer gives one approval at their own bank, for one task: how much in total, which kinds of goods, which shops, until when. The assistant then pays each shop under that approval, and every payment goes straight from the buyer's account to the shop's account. Agora starts the payments (it is the payment initiation provider) but never holds the money. A paid order is an order: the shop gets it at once, with the items and delivery details.

**Status (5 Dec 2026): sandbox only.** The bank is the built-in test bank behind the Bank of Georgia and TBC demo screens: made-up accounts, no real bank contacted, no money moved, no order sent to a shop. Discovery is real: the shops, products, prices and delivery terms come from the onboarded shops' own sites. See [Real vs mock](#real-vs-mock).

It's on when `data/payments.json` has `"flow": "mandate"` (the default). `"flow": "pis"` is the older flow, where the buyer approves every payment (`docs/PAYMENTS.md`).

---

## The flow

In the chat, four cards in this order, and nothing to fill in: the mandate, the top picks, my choice, the payment.

```
Buyer: "A bottle of dry Saperavi for dinner tomorrow, delivered to Vake by 19:00, up to 80 lari"
   │
   ▼
create_mandate(user_request = the buyer's words, categories, max_total_gel, valid_until, delivery_area)
   │ first, before any search. Agora checks the draft against the buyer's own words (amount,
   │ categories, deadline) and the chat caps; payees = verified shops that state a delivery price
   ▼
Card 1, the mandate: its fields as in a commercial VRP consent (total limit, max per payment,
   │ valid until, payees, categories, payments) and two bank buttons (BOG, TBC)
   ▼
/mandate/AGM-…?bank=tbc-demo      straight to that bank (Agora's chooser page stays for other entries)
   │ POST /sandbox-bank/v1/agentic-mandates  → TBC-AG-… (awaiting_authorisation)
   ▼
   │ meanwhile, in the same reply: wait_for_approval(mandate_id), again while it says waiting
   │ (each call waits up to 30 s for the bank): the assistant stays in the chat, in the buyer's own turn
   ▼
/sandbox-bank/mandates/TBC-AG-…   the bank: Face ID (logging in), then the mandate as a cVRP consent: one table,
   │                               each row a field, its standard name (ConsentId, DebtorAccount, CreditorAccount,
   │                               PeriodicLimits, MaximumIndividualAmount, ValidToDateTime, …) and its value. Drop-downs:
   │                               the account (the customer's own accounts), the total limit, the end date
   │                               and time (defaults: what the buyer asked); terms → "Authorise mandate"
   ▼
mandate active (with any limit or end the buyer changed) → signed callback to Agora →
   │ /mandate/AGM-…/done, which closes its own tab (one history entry from the chat to here)
   │
   │ wait_for_approval returns at once: "active, carry on". The card turns green and posts nothing.
   │ (Only if the assistant's reply ended before the approval does the card post
   │ "Approved at my bank (mandate AGM-…). Go ahead." so the chat goes on anyway.)
   ▼
search_catalog(mandate_id)        only what the mandate can pay: its shops and categories,
   │                               deliverable at a stated price, within the total with delivery
   ▼
Card 2, show_products: the top 3–5 (photo, name, shop link, price)
   ▼
Card 3, show_best_pick: "My choice · buying this one", the reason, price + delivery, "fits your mandate"
   ▼
Card 4, buy(mandate_id, product_id): prices delivery to the buyer's area, checks the item on the
   │ shop's site, pays under the mandate. The bank checks the payment against the mandate; the card
   │ ticks each check green (mandate active, shop, category, 18+, per payment, budget, payments
   │ left, the bank paid), then "Paid"; or shows the check that failed
   ▼
Paid = ordered: the order goes to the shop (sandbox: its Agora merchant page, /merchant/<id>)
```

After the mandate, the buyer does nothing: no second approval, no message to send or allow, no delivery or pickup choice, no form. Why the waiting: a chat may ask the buyer before letting an app's message start a new turn, and may treat a turn an app started as not the buyer's own (so it won't let that turn pay). Waiting inside the buyer's turn avoids both. Delivery goes to the address the buyer gave, else to the profile of the account that approved (sandbox: the account holder's demo address). The same product is never paid twice under one mandate.

The older path still works and is what `scripts/demo-mandate.ts` scenes 1–6 play: picks first, `create_mandate` with `planned_items`, then `create_checkout` and `pay` per shop. In the mandate flow those two tools are callable but not listed, so assistants follow the four-card path.

The buyer can pause, resume or revoke the mandate in the bank app at any time (`/sandbox-bank/app`). A shop refunds from its merchant page; the money goes back to the account that paid, and the mandate gets that budget back.

### Tools (shop MCP, mandate flow)

| Tool | What it does |
|---|---|
| `create_mandate` | Drafts one task mandate from the buyer's own words, first; returns the mandate card with its fields and the bank buttons |
| `wait_for_approval` | Waits (up to 30 s a call) while the buyer approves at their bank, so the whole purchase stays in the buyer's own turn; returns "active, carry on" the moment the bank approves. Read-only |
| `show_best_pick` | The one pick the assistant chooses, as a card that stands out, with whether it fits the mandate |
| `buy` | Buys one product under the active mandate in one step (delivery priced, item checked live, paid); the card shows each mandate check |
| `get_mandate` | Status, rules, budget and payments left, each shop's order, the audit trail and the AP2-shaped objects (text only) |
| `pay` | Unlisted. Pays one shop's checkout under the mandate (`checkout_token` from `create_checkout`) |
| `revoke_mandate` | Stops the mandate (the buyer asked) |
| `request_refund` | Refunds a paid order, to the account that paid |

With `"flow": "mandate"`, `start_payment` and `get_payment_status` are not listed (there is nothing to approve per payment), and `create_checkout` and `pay` are callable but unlisted. The cards come from their own view, `src/shop/agent-view.html` (`ui://georgian-shops/agent-…`).

### Example: `create_mandate`

```json
{
  "user_request": "Dinner tonight: flowers, chocolates and wine by 19:00, max 200 ₾",
  "categories": ["flowers", "sweets", "wine"],
  "max_total_gel": 200,
  "valid_until": "2026-12-05T19:00:00+04:00",
  "planned_items": [
    { "id": "songflowers:31062", "quantity": 1, "reason": "red roses for the table" },
    { "id": "lilat:SAS-001", "quantity": 1, "reason": "Raffaello in a gift box" },
    { "id": "8000vintages:3003404", "quantity": 1, "reason": "a dry Saperavi for dinner" }
  ]
}
```

### Example: `pay`, then the answer

```json
{ "mandate_id": "AGM-627C3E", "checkout_token": "<pay.token from create_checkout>",
  "payer": { "name": "Sandro Gogaladze", "phone": "555 000 001", "address": "1 Demo Street, Vake, Tbilisi" },
  "deliver_at": "today by 19:00", "age_confirmed": true }
```

```json
{ "paid": true, "status": "paid", "order_id": "ORD-54F2A3BD", "merchant": "8000 Vintages", "amount": 35.65,
  "bank_reference": "SBX…", "delivered_to_shop": true, "budget_left": 19.35, "payments_left": 0,
  "mandate_status": "completed", "sandbox": true, "next": "Paid, and the order went to the shop. …" }
```

A refusal looks the same with `"paid": false, "status": "refused", "code": "BANK_DECLINED", "reason": "…"`. `BANK_DECLINED` also lists `alternatives`: other shops in the mandate that sell the same kind of goods.

---

## Two layers of checks

| | Who | What | How strong |
|---|---|---|---|
| **Hard** | The bank | The payee (the shop **and** its IBAN), the amount, the per-payment and total limits, the number of payments, the time window, the account's balance, the buyer's age (it knows the account holder), pause and revoke | Enforced on the money: a payment outside the mandate can't happen |
| **Declared** | Agora | Each item's category, sent with every payment request; the cart is Agora's signed, live-checked cart (`pay.token`: items, prices, delivery, total) | The bank checks the categories against the mandate and keeps them for disputes, but it can't see what is in the parcel: they are Agora's word, written to the audit log |

Before anything reaches the bank, Agora checks the assistant's **draft** against the buyer's **own words**: `create_mandate` takes the buyer's request word for word, and refuses a limit the buyer didn't say, a category nobody asked for, or an end time after their deadline. This stops an assistant (or text planted on a web page) from widening the mandate.

**Chat caps:** a mandate made in a chat is at most 500 ₾ and 48 hours (`data/payments.json → mandates.chat_caps`). Anything bigger is set up in the bank app itself (`/sandbox-bank/app/new`). It also needs at least 15 minutes (`task_min_minutes`): asked at 18:58 for "by 19:00", the assistant is told it's too late, rather than getting a mandate that ends before anything is paid.

**Time runs out, approved or not:** a request the buyer never approves ends at its end time, at Agora (`awaiting_bank`) and at the bank (`awaiting_authorisation`). The approval link then says the request has ended and nothing was paid, and `get_mandate` tells the assistant to ask for a new time. Lists (the bank app, the control room) show a mandate as ended once its time is up, not only after someone opens it.

**On time or not:** `create_checkout` compares each shop's own delivery terms with the time the buyer asked for (`deliver_at`). A shop that can't make it gets `delivery.misses_deadline` (`certain: true`), one that may not gets `certain: false`; the order card shows "later than today 19:00" or "may be after today 19:00", and the assistant is told to say so before anything is paid. A payment made anyway is recorded as "later than asked", never "as asked".

**Who can be paid:** only shops in `data/merchant-registry.json` whose three checks pass and whose agreement is signed. The shops' names, sectors and legal details are real, copied from each shop's own site. The IBANs, the checks and the agreement are sandbox values (`test: true`). No shop has signed anything with Agora.

---

## Reason codes

### From the bank (on `pay`)

| Code | Meaning |
|---|---|
| `MANDATE_NOT_ACTIVE` | Not approved yet, or never approved |
| `MANDATE_PAUSED` | The buyer paused it in the bank app |
| `MANDATE_REVOKED` | The buyer (or Agora, when asked) stopped it |
| `MANDATE_EXPIRED` | Past its end time |
| `MANDATE_COMPLETED` | Its payments or budget are used up |
| `INITIATOR_MISMATCH` | Someone other than the initiator named in the mandate |
| `PAYEE_NOT_ALLOWED` | The shop, or its IBAN, isn't in the mandate |
| `CATEGORY_NOT_ALLOWED` | A declared item category the mandate doesn't cover |
| `AGE_NOT_VERIFIED` | Age-restricted goods; the bank can't verify the account holder is 18+ |
| `AMOUNT_MISMATCH` | The amount isn't the items plus delivery |
| `PER_PAYMENT_LIMIT` | Over the limit per payment |
| `TOTAL_LIMIT` | More than the budget left |
| `MAX_PAYMENTS` | All allowed payments used |
| `INSUFFICIENT_FUNDS` | Not enough money (AM04) |
| `BANK_DECLINED` | The bank declined this one payment (demo control); the answer lists alternatives |
| `REFUND_NOT_POSSIBLE` | On a refund: the payment was refused, or the shop's account can't cover it |

### From Agora, before the bank (on `create_mandate` and `pay`)

| Code | Meaning |
|---|---|
| `NEED_USER_WORDS`, `NEED_CATEGORIES`, `NEED_BUDGET` | The draft lacks the buyer's own words, categories or a budget they named |
| `UNKNOWN_CATEGORY` | Not one of the mandate categories (`flowers`, `wine`, `spirits`, `sweets`, `books`, `gift_cards`, `stationery`, `accessories`, `toys`, `other`) |
| `DRAFT_AMOUNT_MISMATCH` | The limit isn't an amount the buyer said |
| `DRAFT_CATEGORY_NOT_ASKED` | A category the buyer's words don't mention |
| `DRAFT_CATEGORY_MISMATCH` | A planned item outside the mandate's categories |
| `DRAFT_EXPIRY_AFTER_DEADLINE` | The mandate would outlast the buyer's deadline |
| `BAD_EXPIRY` | `valid_until` isn't a future date-time |
| `TOO_LATE` | Less than 15 minutes until the mandate would end: too soon to approve, pay and deliver |
| `OVER_CHAT_LIMIT` | Over the chat caps: the buyer sets it up in the bank app |
| `SHOP_NOT_VERIFIED`, `NO_PAYEES` | The shop can't be paid under a mandate / no verified shop sells it |
| `PLAN_OVER_BUDGET` | The planned items already cost more than the limit |
| `AGE_CONFIRMATION_REQUIRED` | Wine or spirits: the buyer must confirm they're 18+ |
| `REFUND_EXCEEDS_PAYMENT`, `NOT_PAID` | A refund of more than was paid / of an order that wasn't paid |

A changed or expired `checkout_token` is refused before anything reaches the bank. The same cart under the same mandate is paid once: the idempotency key is the mandate id plus a hash of the token, so a retry returns the earlier payment (`already_paid: true`).

---

## The bank's API (sandbox)

```
POST   /sandbox-bank/v1/agentic-mandates                         create → awaiting_authorisation
GET    /sandbox-bank/v1/agentic-mandates/<id>                    read
DELETE /sandbox-bank/v1/agentic-mandates/<id>                    revoke (by the initiator)
POST   /sandbox-bank/v1/agentic-mandates/<id>/payments           pay under it (Idempotency-Key header)
GET    /sandbox-bank/v1/agentic-mandates/payments/<pid>          read a payment
POST   /sandbox-bank/v1/agentic-mandates/payments/<pid>/refunds  refund to the account that paid
```

The mandate: `kind` (`task`, or `standing` for a weekly or monthly budget made in the bank app), `payees` (shop, name, IBAN), `categories`, `max_total_gel` or `period`, `max_per_payment_gel`, `max_payments`, `valid_until`, `planned_items` (shown on the consent screen), `initiator`, `callback_url`. Each payment request carries the payee, the amount, the items with their declared categories, the delivery fee and Agora's order id.

### Callbacks

The bank tells Agora about every change (`mandate.authorised`, `mandate.rejected`, `mandate.paused`, `mandate.active` (resumed), `mandate.revoked`, `mandate.expired`, `mandate.completed`, `payment.accepted`, `payment.rejected`, `payment.refunded`) with a `POST` to `/agora/callbacks/bank`:

- `x-bank-signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">`, checked by Agora (a forged signature, or one more than 5 minutes old, gets 401);
- `x-bank-event: <event>`;
- kept in the bank's outbox and tried three times (0 s, 0.8 s, 2.5 s); the control room shows each one.

---

## AP2 mapping

The objects follow Google's Agent Payments Protocol (AP2) so the flow can move to it. `get_mandate` returns them.

| AP2 | Here |
|---|---|
| **Intent mandate** (what the user allowed, in their words, with constraints) | The bank mandate: `user_request`, payees, categories, limits, expiry. `user_authorization` is the bank's mandate id: the approval happened at the bank, with Face ID |
| **Cart mandate** (a specific cart the merchant stands behind) | Agora's signed, live-checked cart (`pay.token`), one per shop: items, delivery, total, checked on the shop's site |
| **Payment mandate** (sent to the payment network) | The payment request to the bank under the mandate, kept in the audit log with its idempotency key |

`user_cart_confirmation_required` is false: the buyer confirmed the intent once at the bank, and each cart must fit inside it.

---

## The audit log

`.cache/pay/audit.jsonl`: one JSON line per event, each carrying the hash of the line before it. Editing or deleting a line breaks the chain (`verifyChain`). Actors: `agent` (the assistant, through a tool), `agora` (our checks), `bank` (decisions and signed callbacks), `shop` (the shop, on its Agora page), `user` (the buyer, at the bank or on our pages). Phone numbers are masked; no buyer account numbers are written.

---

## When a bank can't do one mandate for many shops

The mandate needs the bank to accept a **list of payees** under one consent (cVRP-style). If a bank only supports single payments, the fallback is **one consent per shop**: `"flow": "pis"`, where each shop's payment is approved at the bank on its own (`start_payment`, the buyer approves, `get_payment_status`). The rest is unchanged. It costs the buyer one approval per shop instead of one per task.

---

## Recording kit

- `node scripts/demo-mandate.ts`: every scene and edge case over MCP (stdio) and HTTP, from a clean sandbox. It ends with the audit chain check. 49 checks.
- `http://localhost:8787/demo` (with `node src/shop/http.ts`): the storyboard. Reset, Seed a demo mandate, then each screen in order, or **Autoplay**; a phone-width toggle.
- `/agora/control`: the control room: the audit log by actor, the bank's decisions with codes, mandates, signed callbacks, the chain status.
- `/merchant/<id>`: a shop's Agora page: orders received via Agora, paid, with a refund form.
- `/sandbox-bank/app?bank=tbc-demo`: the bank app: agent payments, notifications, the demo controls (decline the next payment to a shop, start over).
- `demo/extension/`: the "Pay with Agora" button on 8000vintages.ge (with the shop's permission) and on extra.ge (a concept). Visual only (see its README).
- Scene 3's prompt injection: `DEMO_INJECTION=1` adds a planted instruction to flower descriptions (`src/shop/redteam.ts`). The mandate stops it: the extra shop isn't a payee, and the fallback it suggests is a category nobody approved. Never set it on a public server.

---

## Real vs mock

| Real | Mock (sandbox) |
|---|---|
| The shops, their products, prices, stock, photos and delivery terms, from their own sites | The banks: one built-in test bank behind the BOG and TBC demo screens |
| Live price and stock checks on the shop's site before every payment | The accounts (bank code ZZ), balances, Face ID and the money movements |
| The shops' names, sectors and published legal details in the registry | The shops' IBANs, the registry checks and the signed agreements |
| The draft check against the buyer's words, the policy checks, the audit chain, the signed callbacks (all real code) | "Paid = ordered": the order lands on the shop's Agora page, not in its systems |
| | The Chrome extension's payment: it only shows the screens; nothing is created or paid |

For real payments, see `docs/PAYMENTS.md` §1 (a licensed provider, or our own NBG registration). It also needs banks that offer multi-payee mandates; until then, use the fallback above.
