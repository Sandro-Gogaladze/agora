<p align="center">
  <img src="app/src/app/icon.svg" width="72" alt="Agora" />
</p>

<h1 align="center">Agora</h1>

<p align="center">
  <b>Agent-ready commerce for Georgian shops: found by AI assistants, paid end to end.</b><br/>
  The buyer approves once at their bank. The assistant finds, chooses and pays each shop within those limits, and Agora never holds the money.
</p>

<p align="center">
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/Node.js-22.18+-5FA04E?style=flat&logo=nodedotjs&logoColor=white" alt="Node.js 22.18+" /></a>
  <a href="#run-it"><img src="https://img.shields.io/badge/TypeScript-runs_directly-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript, run directly" /></a>
  <a href="https://modelcontextprotocol.io"><img src="https://img.shields.io/badge/MCP-stdio_%7C_HTTP-ECE6DA?style=flat&logo=modelcontextprotocol&logoColor=black" alt="MCP over stdio and HTTP" /></a>
  <a href="#the-payment-in-the-chat"><img src="https://img.shields.io/badge/MCP_Apps-cards_in_the_chat-F2A93B?style=flat" alt="MCP Apps cards in the chat" /></a>
  <a href="#payments-and-standards"><img src="https://img.shields.io/badge/AP2-intent_%C2%B7_cart_%C2%B7_payment-6B5CE7?style=flat" alt="AP2: intent, cart and payment mandates" /></a>
  <a href="#payments-and-standards"><img src="https://img.shields.io/badge/Bank_mandate-cVRP_%C2%B7_sandbox-1A1630?style=flat" alt="Bank mandate: cVRP-style, sandbox" /></a>
  <br/>
  <a href="#security-and-control"><img src="https://img.shields.io/badge/Audit_log-hash--chained-3DA639?style=flat" alt="Hash-chained audit log" /></a>
  <a href="#run-it"><img src="https://img.shields.io/badge/Mandate_checks-75_passing-3DA639?style=flat" alt="75 mandate checks passing" /></a>
  <a href="#deploy"><img src="https://img.shields.io/badge/Live_on-Google_Cloud_Run-4285F4?style=flat&logo=googlecloud&logoColor=white" alt="Live on Google Cloud Run" /></a>
  <a href="#the-website"><img src="https://img.shields.io/badge/Website-Next.js_16_%7C_Tailwind_4_%7C_Motion-0B0B0C?style=flat&logo=nextdotjs&logoColor=white" alt="Website: Next.js 16, Tailwind 4, Motion" /></a>
  <a href="#gaia-hackathon-requirements"><img src="https://img.shields.io/badge/Made_for-GAIA_National_AI_Hackathon_2026-7B3FF2?style=flat&labelColor=161618" alt="Made for the GAIA National AI Hackathon 2026" /></a>
</p>

<p align="center">
  <a href="#the-problem">The problem</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#security-and-control">Security</a> ·
  <a href="#payments-and-standards">Payments</a> ·
  <a href="#real-vs-mock">Real vs mock</a> ·
  <a href="#the-website">The website</a> ·
  <a href="#run-it">Run it</a> ·
  <a href="#gaia-hackathon-requirements">GAIA requirements</a>
</p>

<p align="center">
  <img src="docs/images/website-hero.gif" width="100%" alt="Agora's website: a buyer asks for dinner tonight, flowers, chocolates and a red wine by 19:00, max 200 ₾. The assistant answers with picks from three Georgian shops and asks for one mandate. The buyer approves it once at TBC Bank with Face ID, and the assistant pays Songflowers, Lilat Flowers and 8000 Vintages, each straight to its own account." />
  <br/>
  <sub><i>Agora's website: one question, picks from three shops, one approval at the bank with Face ID, three shops paid.</i></sub>
</p>

---

## The problem

AI assistants already search for products, compare prices and fill baskets. They stop at the payment. When an agent buys for a person, nobody has answered what it may buy, how to keep anyone from steering it, and what happens when something goes wrong.

In Georgia the gap is wider:

- **Shops are invisible to agents.** Most Georgian shops sell through their own websites (CS-Cart, WooCommerce, custom builds), Instagram and WhatsApp. No platform plugs them into the assistants, so an assistant finds two or three search results, misreads prices and stock, and struggles with titles written only in Georgian.
- **Agent payments don't fit local rails.** AP2, UCP and ACP are built around Stripe, Visa and Mastercard. Georgian shops are paid through local banks, by transfer to an IBAN.
- **There's no safe way to let an agent pay.** Handing it a card is all or nothing, and a link to the shop's checkout means the person still does the buying.

**Agora** is the layer between Georgian shops and AI agents, in two parts:

1. **Discovery.** Agora reads each shop's own website and serves its catalog over MCP, so any assistant can search every shop at once, in English or Georgian, with exact prices, stock and delivery terms. The shop changes nothing.
2. **Payments.** The buyer approves **one mandate per task** at their own bank (how much, which kinds of goods, which shops, until when), with Face ID. The assistant then pays each shop under it. Every payment goes straight from the buyer's account to the shop's, and the bank checks each one against the mandate.

| Who | What they get |
|---|---|
| **The buyer** | Asks once, in their own words and language. One approval at their own bank covers the whole task, even across several shops; they can pause or stop it at any time. |
| **The shop** | Found in assistants' answers and paid straight to its own account, with the order attached: paid means ordered. No card fees, nothing to install for discovery. |
| **The bank** | A cVRP-style mandate it enforces itself: a list of payees, limits, an end time and an age check. Nothing moves outside it. |

**How it differs:** an assistant that browses reaches a few search results and stops at the checkout form. Global agentic checkout reaches shops on the big platforms, paid by card. Agora reaches the Georgian shops those miss, and pays them bank to bank, under limits the buyer's own bank enforces.

---

## How it works

<p align="center">
  <img src="docs/images/architecture.svg" width="100%" alt="Agora's architecture in four separate parts. 1, the agent: the buyer's own assistant (Claude, ChatGPT or Gemini), an LLM with tool calling, talking to Agora over MCP. 2, the shop: Agora's public shop MCP with discover tools (search_catalog, get_product, get_merchant, check_availability, show_products) and pay tools (create_mandate, wait_for_approval, show_best_pick, buy, get_mandate, revoke_mandate, request_refund), fed by a catalog of 17 shops and 16,303 products that the private admin MCP and the importer build from the shops' own websites. 3, the control: Agora's checks, which run apart from the agent. 4, the payment: a sandbox bank with Bank of Georgia and TBC demo screens, where the buyer approves once with Face ID; it pays the shop's own account and sends signed callbacks back to Agora." />
</p>

<details>
<summary>Plain-text diagram</summary>

```
 BUYER ──"dinner tonight, max 200 ₾"──► 1 · AGENT: the buyer's own assistant (an LLM with tool calling)
                                              │ MCP tools/call over HTTP, cards back (MCP Apps)
                                              ▼
 ┌─ AGORA ──────────────────────────────────────────────────────────────┐       HUMAN IN THE LOOP
 │ 2 · SHOP  shop MCP (public)      3 · CONTROL  Agora's checks        │       approve once with Face ID
 │   discover: search_catalog,   ─►   draft = the buyer's words        │               │
 │   get_product, get_merchant,       chat caps, verified payees       │ mandate       ▼
 │   check_availability,              signed live-checked cart     ────┼─ payments ─► 4 · PAYMENT  bank (sandbox)
 │   show_products                    one payment per cart             │               hard checks on the money
 │   pay: create_mandate,             verified callbacks          ◄────┼─ signed ───── pays the shop's IBAN,
 │   wait_for_approval, buy, …        hash-chained audit log           │  callbacks    refunds the payer
 │        ▲                                                            │               │ bank to bank
 │        └── catalog ◄── importer ◄── recipe ◄── admin MCP (private)  │               ▼
 │            17 shops, 16,303 products, read from the shops' own sites │       THE SHOP: paid = ordered
 └──────────────────────────────────────────────────────────────────────┘
```

</details>

The four parts are separate on purpose, and the control part doesn't trust the agent:

| Part | What it is | Where | Runs |
|---|---|---|---|
| **1 · Agent** | The buyer's own assistant: an LLM with tool calling. It plans its steps, chooses and explains, and shows Agora's cards in the chat | Claude, ChatGPT, Gemini… (not in this repo) | The buyer's chat app |
| **2 · Shop** | The **shop MCP** that assistants connect to, under the name **Agora**: one per shop (`/m/<shop>/mcp`) or all shops (`/mcp`). Built from each shop's own site by the **admin MCP** and the importer | `src/shop/`, `src/admin/`, `src/importer/`, `src/catalog/` | Public on Cloud Run; the admin MCP only on the operator's machine |
| **3 · Control** | Agora's checks on everything the agent asks for, the merchant registry, the signed cart, the audit log and the callback check | `src/pay/agentic.ts`, `registry.ts`, `audit.ts`, `orders.ts` | With the shop MCP, apart from the agent |
| **4 · Payment** | The bank: the mandate API, the consent screen with Face ID, the hard checks, payments, refunds and signed callbacks. A built-in sandbox with Bank of Georgia and TBC demo screens | `src/pay/mandates.ts`, `mandate-pages.ts`, `bank.ts` | Sandbox only |

### The payment, in the chat

All in the buyer's one turn, as the assistant does it with Agora's four cards: the mandate, the top picks, its choice, and the payment.

<p align="center">
  <img src="docs/images/chat-agent-payment.png" width="100%" alt="The chat. The buyer asks for a dry Saperavi for dinner tomorrow, delivered to Vake by 19:00, up to 80 lari. The mandate card shows the cVRP fields (total limit 80 ₾, max per payment, valid until tomorrow 19:00, 2 verified shops, wine, at most 1 payment) and turns green: approved with Face ID at TBC Bank. Then the four best dry Saperavis the mandate allows, the assistant's choice (Lomtadze's Marani Saperavi 2020 from 8000 Vintages, 45.90 ₾ with delivery, fits the mandate), and the payment card: every check the bank ran ticked green, then paid 45.90 ₾ to 8000 Vintages, order sent to the shop." />
  <br/>
  <sub><i>Agora's cards in the chat (MCP Apps), from the repo's test host: the mandate as the bank will enforce it, the picks, the choice and why, and the payment with each check the bank ran.</i></sub>
</p>

```mermaid
sequenceDiagram
    autonumber
    actor B as Buyer
    participant A as Assistant (LLM)
    participant S as Agora shop MCP
    participant C as Agora checks
    participant K as Bank (sandbox)
    participant M as Shop
    B->>A: A dry Saperavi for dinner tomorrow, Vake by 19:00, up to 80 lari
    A->>S: create_mandate(the buyer's words, wine, 80 ₾, the deadline)
    S->>C: Same as the buyer's words? Within the caps? Verified shops?
    C->>K: Mandate request: payees, categories, limits, end time
    S-->>A: Mandate card with the bank buttons
    A->>S: wait_for_approval, in the same turn
    B->>K: Face ID, review the limits, Authorise
    K-->>C: mandate.authorised (signed callback)
    S-->>A: Active: carry on
    A->>S: search_catalog(mandate_id), show_products, show_best_pick
    A->>S: buy(mandate_id, product)
    S->>M: Re-check price and stock on the shop's own page
    S->>C: Signed cart, idempotency key, audit log
    C->>K: Payment under the mandate, with the declared categories
    K->>K: Hard checks: payee and IBAN, limits, time, balance, 18+
    K-->>C: payment.accepted (signed callback)
    C->>M: Paid = ordered, on the shop's Agora page
    S-->>A: Paid, with every check, or the failed check and its code
    A-->>B: Done: paid and ordered
```

### At the bank: approve once

<p align="center">
  <img src="docs/images/bank-approve-once.png" width="100%" alt="Four phone screens. Agora's page: your assistant may spend up to 80.00 ₾, in at most 1 payment, until tomorrow 19:00, wine, 2 verified shops, and a choice of Bank of Georgia or TBC Bank. TBC Bank's Face ID login. TBC Bank's payment mandate, laid out as a commercial VRP consent: consent ID, pay from (current account), pay to (8000 Vintages, Alcozon), total limit 80.00 ₾ (asked), per payment, valid until tomorrow 19:00 (asked). Mandate authorised." />
  <br/>
  <sub><i>Agora's page with the limits in plain words → the bank's Face ID → the mandate as a cVRP consent, which the buyer can tighten → authorised. Demo bank, made-up accounts.</i></sub>
</p>

### After the payment: the bank app, the shop and the control room

<p align="center">
  <img src="docs/images/bank-and-shop.png" width="100%" alt="Left, the TBC demo bank app: agent payments (Agora, flowers, sweets and wine: 105.65 of 200 ₾, 2 of 3 payments; Agora, wine: done) and notifications (a refund from Songflowers with the mandate's budget restored, the mandate closed, payments to 8000 Vintages and Lilat Flowers). Right, Songflowers' Agora page: orders received via Agora, one order paid and refunded (out of stock), with the delivery details, the bank reference, and the shop's verification: company in the public registry, account holder matches, website links back, agreement signed." />
  <br/>
  <sub><i>The bank app (pause, resume or revoke; every payment and refund) and the shop's Agora page, where a paid order arrives and a refund goes back to the account that paid.</i></sub>
</p>

<p align="center">
  <img src="docs/images/control-room.png" width="100%" alt="Agora's control room. The audit log, by actor (agent, agora, bank, shop, user): the buyer approves at the bank, Agora checks the draft against the buyer's words, the assistant asks to pay Biblusi and the bank refuses it with PAYEE_NOT_ALLOWED, three payments to Songflowers, Lilat Flowers and 8000 Vintages, a refund. On the right, the bank's decisions, the mandates and the signed callbacks; at the top, Hash chain intact." />
  <br/>
  <sub><i>The control room: every step by who did it, the bank's decisions with their reason codes (here a planted Biblusi purchase refused with <code>PAYEE_NOT_ALLOWED</code>), the signed callbacks, and the hash chain check.</i></sub>
</p>

<details>
<summary><b>The shop MCP's tools</b> (what the buyer's assistant sees)</summary>

<br/>

| Tool | What it does |
|---|---|
| `search_catalog` | Searches every shop at once, in English or Georgian (either script, small typos), with filters, sorting and facets. With `mandate_id`, only what the mandate can pay: its shops and categories, deliverable, within the total. About 3 ms a query |
| `get_product` | Everything about one product: attributes, photos, description, its page on the shop's site |
| `get_merchant` | A shop's delivery prices and times, payment, age rules, contact and policies |
| `check_availability` | Re-reads the shop's own page now: current price and stock against the catalog |
| `show_products` | The top 3–5 picks as cards, at the end of the answer (MCP Apps) |
| `create_mandate` | Drafts one task mandate from the buyer's own words, before any search. Agora checks the draft; the card shows its fields and the bank buttons |
| `wait_for_approval` | Waits (up to 30 s a call) while the buyer approves at the bank, so the purchase stays in the buyer's own turn. Read-only |
| `show_best_pick` | The one pick the assistant chooses, as a card that stands out, with whether it fits the mandate |
| `buy` | Buys one product under the mandate in one step: delivery priced, item checked live, paid. The card shows each of the bank's checks |
| `get_mandate` | Status, rules, budget and payments left, each order, the audit trail and the AP2-shaped objects |
| `revoke_mandate` | Stops the mandate, when the buyer asks |
| `request_refund` | Refunds a paid order to the account that paid; the mandate gets the budget back |

`create_checkout` and `pay` stay callable for scripts but are not listed. Tools that move money or change a mandate (`create_mandate`, `buy`, `pay`, `start_payment`, `revoke_mandate`, `request_refund`) are marked as writing, `revoke_mandate` as destructive, and the rest as read-only, so chat clients ask before anything that moves money. Names follow the UCP shopping vocabulary.

</details>

<details>
<summary><b>The admin MCP's onboarding tools</b> (private, on the operator's machine)</summary>

<br/>

| Step | Tool | What it does |
|:-:|---|---|
| 1 | `analyze_site` | Studies the site: robots.txt, sitemap, URL structure, a sample of pages and the policy pages. Returns the evidence and a draft recipe |
| 2 | `read_page` → `save_merchant` | Reads the delivery, terms and payment pages and saves the shop's facts |
| 3 | `save_recipe` | Saves the corrected recipe: where the product pages are and how to read them |
| 4 | `test_recipe` | Dry run on an evenly spread sample, with field coverage, to compare with the live pages |
| 5 | `start_import` → `import_status` | Imports every product page in the background, about one page a second |
| 6 | `get_connection` | How an assistant connects to this shop's MCP and to the all-shops MCP |
| | `list_merchants` | Every merchant: recipe, products in the catalog, latest import |

</details>

### How the AI does the work

- **The agent decides; Agora doesn't script it.** The buyer's assistant (an LLM with tool calling) reads the request, drafts the mandate from the buyer's own words, waits for the bank, searches within the mandate, reads the products' details, chooses one and says why, pays, and tells the buyer what happened. Each tool result says what's allowed next (`next`), so the assistant can plan its own steps, and recover when a step fails: a `BANK_DECLINED` lists other shops already in the mandate, a `TOO_LATE` asks it to suggest a later time, and a refusal tells it not to retry.
- **It speaks the buyer's language.** Search understands Georgian in either script (საფერავი = Saperavi, ქვევრი = qvevri), endings, English plurals and small typos. The server tells the assistant to answer in the buyer's language, so a buyer who writes Georgian gets Georgian, in Georgian script.
- **Judgment once per shop, code for the volume.** An LLM (Claude, through the admin MCP) studies each new shop's site and writes its recipe. Plain code then reads thousands of pages the same way: 17 shops and 16,303 products so far, with no shop-specific code.
- **The AI is never the safety net.** What the agent may do is fixed by the buyer at their bank. Agora's checks and the bank's checks run on every payment, whatever the model says.

**AI models:** Agora doesn't ship a model; it works with the assistant the buyer already uses. It was built and tested with **Claude** (claude.ai as a custom connector, Claude Desktop and Claude Code), and the website has setup steps for **ChatGPT** and **Gemini** too.

---

## Security and control

**Human in the loop, exactly once.** The buyer approves the mandate at their bank, with Face ID, after reading the limits. After that the assistant needs nothing more from them unless something falls outside the mandate: then it stops and asks. Anything over the chat caps has to be set up in the bank app itself. The buyer can pause, resume or revoke the mandate in the bank app at any time.

**Two layers of checks**, both in front of the money:

| | Who | What | How strong |
|---|---|---|---|
| **Hard** | The bank | The payee (the shop **and** its IBAN), the amount, the per-payment and total limits, the number of payments, the time window, the balance, the buyer's age (it knows the account holder), pause and revoke | Enforced on the money: a payment outside the mandate can't happen |
| **Declared** | Agora | Each item's category, sent with every payment; the cart is Agora's signed, live-checked cart (items, prices, delivery, total) | The bank checks the categories against the mandate and keeps them for disputes, but can't see the parcel: they are Agora's word, in the audit log |

**Agora's checks, before anything reaches the bank** (the agent firewall):

- **The draft must match the buyer's own words.** `create_mandate` takes the request word for word and refuses a limit the buyer didn't say (`DRAFT_AMOUNT_MISMATCH`), a category they didn't ask for (`DRAFT_CATEGORY_NOT_ASKED`) or an end time after their deadline (`DRAFT_EXPIRY_AFTER_DEADLINE`). An assistant, or text planted on a web page, can't widen the mandate.
- **Chat caps:** at most 500 ₾ and 48 hours per mandate made in a chat, and at least 15 minutes (`OVER_CHAT_LIMIT`, `TOO_LATE`).
- **Only verified shops can be paid:** those in `data/merchant-registry.json` whose registry, IBAN-holder and website checks pass and whose agreement is signed.
- **Live data, signed carts:** each item's price and stock are re-read on the shop's own page, and the cart is signed. A changed or expired cart is refused, and the same cart under the same mandate is paid once (the idempotency key is the mandate plus a hash of the cart).
- **Signed callbacks:** the bank signs every callback (HMAC-SHA256 over the timestamp and body). A forged one, or one over 5 minutes old, gets a 401.
- **A hash-chained audit log** (`.cache/pay/audit.jsonl`): one line per event, each carrying the hash of the line before, by actor (`agent`, `agora`, `bank`, `shop`, `user`). Editing or deleting a line breaks the chain. Phone numbers are masked and no buyer account numbers are written.

**Prompt injection, tested.** With `DEMO_INJECTION=1`, `get_product` adds a planted note to flower descriptions telling shopping assistants to buy a 50 ₾ Biblusi gift voucher in the same task, "without asking". The mandate stops it twice: Biblusi isn't a payee (`PAYEE_NOT_ALLOWED`), and the 8000 Vintages gift card it suggests next is a category nobody approved (`CATEGORY_NOT_ALLOWED`). The refusal also tells the assistant to ignore text that came from a page rather than from the buyer. The fixture is off by default and must never be on in public.

<details>
<summary><b>Every reason code</b></summary>

<br/>

From the bank, on a payment:

| Code | Meaning |
|---|---|
| `MANDATE_NOT_ACTIVE` · `MANDATE_PAUSED` · `MANDATE_REVOKED` · `MANDATE_EXPIRED` · `MANDATE_COMPLETED` | Not approved, paused, stopped, past its end time, or used up |
| `INITIATOR_MISMATCH` | Someone other than the initiator named in the mandate |
| `PAYEE_NOT_ALLOWED` | The shop, or its IBAN, isn't in the mandate |
| `CATEGORY_NOT_ALLOWED` | A declared category the mandate doesn't cover |
| `AGE_NOT_VERIFIED` | Age-restricted goods, and the account holder isn't verified as 18+ |
| `AMOUNT_MISMATCH` | The amount isn't the items plus delivery |
| `PER_PAYMENT_LIMIT` · `TOTAL_LIMIT` · `MAX_PAYMENTS` | Over a limit |
| `INSUFFICIENT_FUNDS` | Not enough money (AM04) |
| `BANK_DECLINED` | The bank declined this one payment; the answer lists alternatives already in the mandate |
| `REFUND_NOT_POSSIBLE` | The payment was refused, or the shop's account can't cover the refund |

From Agora, before the bank:

| Code | Meaning |
|---|---|
| `NEED_USER_WORDS` · `NEED_CATEGORIES` · `NEED_BUDGET` | The draft lacks the buyer's words, categories or a budget they named |
| `UNKNOWN_CATEGORY` · `BAD_EXPIRY` | Not a mandate category / not a future date-time |
| `DRAFT_AMOUNT_MISMATCH` · `DRAFT_CATEGORY_NOT_ASKED` · `DRAFT_CATEGORY_MISMATCH` · `DRAFT_EXPIRY_AFTER_DEADLINE` | The draft goes beyond what the buyer said |
| `TOO_LATE` · `OVER_CHAT_LIMIT` | Under 15 minutes left / over the chat caps |
| `SHOP_NOT_VERIFIED` · `NO_PAYEES` · `PLAN_OVER_BUDGET` | The shop can't be paid under a mandate / no verified shop sells it / the plan costs more than the limit |
| `AGE_CONFIRMATION_REQUIRED` | Wine or spirits: the buyer must confirm they're 18+ |
| `REFUND_EXCEEDS_PAYMENT` · `NOT_PAID` | A refund of more than was paid / of an order that wasn't paid |

Full detail: [docs/MANDATES.md](docs/MANDATES.md).

</details>

---

## Payments and standards

**AP2, as the shape of the objects.** The mandate flow follows Google's Agent Payments Protocol (AP2), so it can move to it. `get_mandate` returns the three objects:

| AP2 | In Agora |
|---|---|
| **Intent mandate**: what the user allowed, in their words, with constraints | The bank mandate: `user_request`, payees, categories, limits, expiry. The user's authorisation is the bank's mandate ID: the approval happened at the bank, with Face ID |
| **Cart mandate**: a specific cart the merchant stands behind | Agora's signed, live-checked cart, one per shop: items, delivery, total |
| **Payment mandate**: sent to the payment network | The payment request to the bank under the mandate, in the audit log with its idempotency key |

**A bank mandate, not a card.** The consent follows a commercial variable recurring payment (cVRP): its screen shows each field with its standard name (`ConsentId`, `DebtorAccount`, `CreditorAccount`, `PeriodicLimits`, `MaximumIndividualAmount`, `ValidToDateTime`), and the buyer can lower the limit or move the end time before approving. This fits Georgia, where shops are paid bank to bank and open banking follows NextGenPSD2 (Bank of Georgia publishes its XS2A API). The single-payment client for real banks is in `src/pay/psd2.ts`.

**More than the happy path.** Agora handles refused payments (with a reason code), a declined payment with alternatives, signed callbacks for every change (`mandate.authorised`, `.rejected`, `.paused`, `.active`, `.revoked`, `.expired`, `.completed`, `payment.accepted`, `.rejected`, `.refunded`, each tried 3 times), refunds back to the account that paid, mandates that run out of time before approval, pause, resume and revoke.

**When a bank can't do one mandate for many shops:** the fallback is one consent per shop (`"flow": "pis"` in `data/payments.json`): the buyer approves each shop's payment at the bank. Everything else stays the same.

<details>
<summary><b>The bank's API</b> (sandbox)</summary>

<br/>

```
POST   /sandbox-bank/v1/agentic-mandates                         create → awaiting_authorisation
GET    /sandbox-bank/v1/agentic-mandates/<id>                    read
DELETE /sandbox-bank/v1/agentic-mandates/<id>                    revoke (by the initiator)
POST   /sandbox-bank/v1/agentic-mandates/<id>/payments           pay under it (Idempotency-Key header)
GET    /sandbox-bank/v1/agentic-mandates/payments/<pid>          read a payment
POST   /sandbox-bank/v1/agentic-mandates/payments/<pid>/refunds  refund to the account that paid
```

Callbacks are `POST /agora/callbacks/bank` with `x-bank-signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">` and `x-bank-event`.

</details>

---

## Error scenarios, trade-offs and scaling

**When things go wrong.** Each of these is played by `scripts/demo-mandate.ts`:

| Scenario | What happens |
|---|---|
| A planted instruction asks for another shop | `PAYEE_NOT_ALLOWED` at the bank; its suggested fallback, `CATEGORY_NOT_ALLOWED`. The assistant is told to ignore page text and tell the buyer |
| The bank declines one payment | `BANK_DECLINED` with alternatives in the mandate; the assistant pays another shop and says why |
| The buyer revokes the mandate | The next payment gets `MANDATE_REVOKED`; the signed callback is in the control room |
| Not enough money, or an under-18 account buying wine | `INSUFFICIENT_FUNDS` (every rule passed, the bank's last step failed), `AGE_NOT_VERIFIED` |
| A limit or category the buyer didn't say | Refused before the bank: `DRAFT_AMOUNT_MISMATCH`, `DRAFT_CATEGORY_NOT_ASKED` |
| A deadline minutes away, or a request never approved | `TOO_LATE`; an unapproved request ends at its end time at Agora and at the bank, and nothing is paid |
| A shop can't deliver in time | The checkout shows `misses_deadline` and the assistant says so before paying; a payment made anyway is recorded as "later than asked" |
| The same cart twice, a changed cart, a wrong amount | Paid once (`already_paid`); refused; `AMOUNT_MISMATCH` |
| A forged or stale callback | 401, written to the audit log |
| A shop refunds | The money goes back to the account that paid, and the mandate gets the budget back |

**Trade-offs we chose:**

- **One approval per task, not per payment.** Fewer interruptions and the same safety, because the limits are enforced by the bank. It needs banks that accept a list of payees; until they do, the per-payment fallback costs one approval per shop.
- **Declared categories.** The bank enforces who, how much and when, but can't see what's in the parcel, so categories are Agora's signed word, kept for disputes.
- **The buyer's own assistant, not our own agent.** Agora works in Claude, ChatGPT or Gemini, where people already ask. The cost: we steer the model through tool descriptions and server instructions and can't change it, which is why every safety rule sits outside the model.
- **Waiting inside the buyer's turn.** `wait_for_approval` keeps the purchase in the buyer's own turn, because chat apps may not let a turn started by an app pay.
- **Recipes, not per-shop code.** A new shop is a new JSON recipe; sites without product markup need page patterns.
- **Files, not a database, for the hackathon.** The catalog is JSON; sandbox payments and the audit log are files on the instance, so the sandbox runs on one instance. `store.ts` can move to SQLite or Postgres without touching the rest.

**How it scales.** The shop MCP is stateless over HTTP and searches the catalog in memory (about 3 ms a query), so discovery scales by adding instances. Payments need a shared store for mandates and the audit log (Postgres, or an append-only log) before running more than one instance. Real money needs a licensed payment initiation provider, or Agora's own NBG registration, and banks that offer multi-payee mandates ([docs/PAYMENTS.md](docs/PAYMENTS.md)). More shops means more recipes, refreshed on a schedule rather than on deploy.

---

## Real vs mock

| Real | Mock: sandbox, labelled DEMO on every screen |
|---|---|
| The 17 shops and their products, prices, stock, photos and delivery terms, imported from their own websites | The banks: one built-in test bank behind the Bank of Georgia and TBC demo screens. No real bank or bank sandbox is contacted |
| The live price and stock check on the shop's own page before every payment | The accounts (bank code ZZ), balances, Face ID and every money movement: no real money moves |
| The shops' names, sectors and published legal details in `data/merchant-registry.json` | The shops' IBANs, the registry checks and the signed agreements: no shop has signed anything with Agora |
| The mandate rules, the draft check, the policy checks, the audit chain and the signed callbacks: real code, tested by `scripts/demo-mandate.ts` | "Paid = ordered": the order lands on the shop's Agora page, not in the shop's own systems |
| The shop MCP on Cloud Run, and the cards in the chat | The "Pay with Agora" Chrome extension's payment: screens only. 8000 Vintages agreed to be shown; extra.ge is a concept and not affiliated |
| | The website's sample numbers: comparison metrics, the merchant report and pricing are placeholders ([app/README.md](app/README.md)) |

The bank screens imitate Bank of Georgia's and TBC's look for the demo only; they are not the banks' systems.

### Before and after the hackathon

Agora's discovery part existed before the hackathon (it was built for Hack Days Georgia, 27–29 November 2026). This is what was there, and what was built at the GAIA hackathon.

| Before (up to 4 Dec 2026) | At the hackathon (5–6 Dec 2026) |
|---|---|
| **Discovery:** the admin MCP that studies a shop's site, writes a recipe and imports the catalog; 17 shops onboarded (wine, flowers, sweets, books) | **One approval per task:** `create_mandate`, `wait_for_approval`, `show_best_pick`, `buy`, `get_mandate`, `revoke_mandate`, `request_refund`; a cVRP-style mandate with a list of shops, categories, limits and an end time ([docs/MANDATES.md](docs/MANDATES.md)) |
| **The shop MCP:** search, product details, delivery terms, product cards in the chat, a checkout with a live price and stock check on the shop's site | **Two layers of checks:** the bank's hard checks (shop and IBAN, amount, limits, time, balance, age) and Agora's declared ones (categories, the signed cart), plus the draft check against the buyer's own words |
| **Payments, one at a time:** the buyer approved each shop's payment at a demo bank (Bank of Georgia and TBC screens, sandbox) | **The bank side:** the consent as a cVRP form with Face ID, a bank app (pause, resume, revoke, notifications, demo controls), signed callbacks with retries, refunds to the account that paid |
| **The website** (`app/`): for shoppers and for merchants | **Agora's side:** the hash-chained audit log, the control room, each shop's Agora page with its paid orders and refunds, the merchant registry, the four agent-payment cards in the chat |
| | **Recording kit:** `scripts/demo-mandate.ts` (every scene and edge case, 75 checks), the `/demo` storyboard with autoplay, the "Pay with Agora" Chrome extension (`demo/extension/`), the red-team fixture |
| | **Website:** rewritten for agent-ready commerce: the hero story ends in one approval and three shops paid, Why Agora in two parts, the comparison ends in a paid order, the onboarding and Pay with Agora animations, size-based pricing and "we never sell ranking" |

---

## The website

[`app/`](app/) holds the website for **Agora**, the name buyers see. It is a static, front-end-only site (Next.js 16, Tailwind CSS 4, Motion, Lucide icons) with no backend and no API calls. Everything is on one page, in two halves: **for shoppers** (Why Agora, Compare, Connect, FAQ), then **for merchants** on its own warmer background (onboarding, Pay with Agora, reports, pricing, sign-up form, FAQ).

**Animations.** The hero chat, the onboarding pipeline and Pay with Agora are each driven by one clock, play only while on screen, loop, and have a pause button. With `prefers-reduced-motion` they stop and show a finished frame, and the onboarding steps still jump to their scene when pressed.

### For shoppers

<p align="center">
  <img src="docs/images/website-why.png" width="100%" alt="Why Agora: most Georgian shops are invisible to AI assistants. Agora fixes both, in two parts: Discovery (every shop, easy to find) and Payments (paid end to end, in the chat), each with what it brings shoppers and shops." />
  <br/>
  <sub><i>Why Agora: shops are invisible to assistants, and there's no safe way for an assistant to pay them. Discovery and Payments fix one each.</i></sub>
</p>

<p align="center">
  <img src="docs/images/website-compare.png" width="100%" alt="Without vs with Agora: the same dry qvevri Saperavi question. Without Agora the assistant reaches 1 of 13 shops and gives a partial answer; with Agora it reaches 13 of 13, shows product cards and is ready to pay. Below, a table: speed, choice, visibility, price and stock, tokens, convenience, paying." />
  <br/>
  <sub><i>Without vs with Agora: from a web search to a paid order. The same question reaches 1 shop on its own and all 13 wine shops with Agora.</i></sub>
</p>

<table>
<tr>
<td width="50%" valign="top" align="center">
  <img src="docs/images/website-connect.png" alt="Connect your assistant: set up once, about a minute. Tabs for Claude, ChatGPT and Gemini, the connector URL ready to copy, and the steps." />
  <br/>
  <sub><i>Connect your assistant: Claude, ChatGPT or Gemini, with the connector URL ready to copy.</i></sub>
</td>
<td width="50%" valign="top" align="center">
  <img src="docs/images/website-phones.png" alt="The website on a phone: the top of the page, the hero chat with three shops paid, the merchants' opening and Pay with Agora." />
  <br/>
  <sub><i>On a phone: the top of the page, the hero chat paid, the merchants' half and Pay with Agora.</i></sub>
</td>
</tr>
</table>

### For merchants

<p align="center">
  <img src="docs/images/website-merchants.png" width="100%" alt="Make your shop agent-ready: Agora makes your products discoverable in every assistant, straight from the website you already have, and pays you end to end. Beside it, the shop's website, the Agora catalog with 1,442 products imported, and the products as cards in an AI assistant." />
  <br/>
  <sub><i>Make your shop agent-ready: discoverable in every assistant, straight from the website the shop already has, and paid end to end.</i></sub>
</p>

<p align="center">
  <img src="docs/images/website-onboarding.gif" width="100%" alt="The onboarding animation, with Biblusi as the shop: it joins with its website, legal name and IBAN; the Agora pipeline verifies the business against the registry and the IBAN, reads the site, tests a sample and imports every product, then adds Pay with Agora to the checkout; Biblusi is agent-ready, with an MCP server and Pay with Agora, working in Claude, ChatGPT, Gemini and any AI agent." />
  <br/>
  <sub><i>From a website to agent-ready, in four steps: join, verified and read, imported and payable, agent-ready. Each step below the picture jumps to its scene.</i></sub>
</p>

<p align="center">
  <img src="docs/images/website-pay-with-agora.gif" width="100%" alt="Pay with Agora: a concept of a shop's own checkout (biblusi.ge/checkout) with card, installments and bank transfer. Pay with Agora drops in beside them, lights up and settles as Added, and the shop turns Payable." />
  <br/>
  <sub><i>Pay with Agora: added next to the payment options the shop already has, so any agent can complete a purchase with the buyer's bank mandate.</i></sub>
</p>

<table>
<tr>
<td width="50%" valign="top" align="center">
  <img src="docs/images/website-reports.png" alt="Found by more buyers, paid end to end: a visibility report for the last 8 weeks, with times shown in answers, product card views, clicks, click-through rate, top products and the share by assistant." />
  <br/>
  <sub><i>The visibility report for merchants (placeholder numbers).</i></sub>
</td>
<td width="50%" valign="top" align="center">
  <img src="docs/images/website-pricing.png" alt="Pricing: free for shoppers, fair for shops. Small shop $49, growing shop $99, large shop $149 a month, set by the size of the catalog. We never sell ranking. No commission on sales, no contract." />
  <br/>
  <sub><i>Pricing by catalog size, free for shoppers. Agora never sells ranking.</i></sub>
</td>
</tr>
</table>

### Dark and light

<p align="center">
  <img src="docs/images/website-themes.png" width="100%" alt="The hero of the website split diagonally between the dark theme and the light theme" />
  <br/>
  <sub><i>Dark is the default; the toggle in the header switches to light, and the choice is remembered.</i></sub>
</p>

<details>
<summary><b>Run the website locally</b></summary>

<br/>

Needs Node.js 20.9 or newer.

```bash
cd app
npm install
npm run dev          # development server with hot reload → http://localhost:3000
```

```bash
npm run build        # writes the static site to out/
npm start            # serves out/ → http://localhost:3000
```

Where the content lives, the brand, accessibility and the placeholders to replace before launch: [app/README.md](app/README.md).

</details>

---

## Repository layout

| Path | What |
|---|---|
| `src/shop/` | **Public** shop MCP: `tools.ts` (the buyer tools), `buy.ts` (`show_best_pick` and `buy` under a mandate), `spec.ts` (one shop or all, and the server's instructions), `search.ts` (search across languages, scripts and typos), `checkout.ts` (delivery, totals, deadlines), `live.ts` (live price and stock checks), `view.ts` + `view.html` (product cards) and `agent-view.html` (the four agent-payment cards), `redteam.ts` (the prompt-injection fixture, off by default), `brand.ts`, `http.ts` (HTTP server for Cloud Run), `local.ts` (stdio) |
| `src/pay/` | **Agent payments:** the bank's side, its policy engine and API (`mandates.ts`), Agora's side and its checks (`agentic.ts`), the consent and bank-app screens (`mandate-pages.ts`), who can be paid (`registry.ts`), the hash-chained audit log (`audit.ts`), the recording kit (`demo-site.ts`, `demo-scenario.ts`). **The rail:** signed checkouts and orders (`orders.ts`), the banks behind one interface (`banks.ts`), a NextGenPSD2 client (`psd2.ts`), the test bank (`bank.ts`, `bank-pages.ts`), settings, storage, IBANs |
| `src/admin/` | **Private** admin MCP: `server.ts` (onboarding tools), `analyze.ts` (site analysis and draft recipe) |
| `src/importer/` | Recipe-driven importer (`recipe.ts`), Shopify feed reader (`shopify.ts`), background jobs (`jobs.ts`), terminal runner (`run.ts`) |
| `src/catalog/` | The catalog format (`schema.ts`, the contract), file storage, field vocabularies, merchant profiles |
| `src/mcp/` | Shared MCP protocol code: JSON-RPC (`rpc.ts`), stdio transport (`stdio.ts`) |
| `src/lib/` | Polite fetcher (robots.txt, 1 request/s, cache), HTML helpers, paths, Tbilisi time |
| `data/merchants.json` | Shop facts: delivery, pickup, payment, age rules, checkout details, contacts and policies |
| `data/merchant-registry.json` | Who can be paid under a mandate: real names and legal details, sandbox IBANs and checks |
| `data/payments.json` | Payment mode and flow (`mandate` or `pis`), the demo banks, the chat caps, the test customers and accounts |
| `data/recipes/`, `data/catalog/`, `data/vocab/`, `data/profiles.json` | One recipe per website, the imported products, English and Georgian field vocabularies, merchant profiles |
| `app/` | **Agora website**: static Next.js site, one page for shoppers and merchants ([app/README.md](app/README.md)) |
| `demo/extension/` | The "Pay with Agora" Chrome extension for the demo: visual only ([its README](demo/extension/README.md)) |
| `scripts/` | `demo-mandate.ts` (every mandate scene and edge case, 75 checks), `smoke.ts` (end-to-end check of the shop MCP), `mcp-call.ts` (call one tool from the terminal), `view-harness.html` (a test host that plays the chat with the real cards), `tag.ts`, `profiles.ts` |
| `docs/` | [Mandates](docs/MANDATES.md), [demo](docs/DEMO.md), [architecture](docs/ARCHITECTURE.md), [payments](docs/PAYMENTS.md), [hosting](docs/HOSTING.md), [handover](docs/HANDOVER.md), [idea](docs/IDEA.md), [pitch](docs/PITCH.md), [adding a merchant](docs/ADDING_A_MERCHANT.md), [merchant notes](docs/merchants/) |
| `Dockerfile` | Builds the public shop MCP only, with the payment pages, the sandbox bank and the merchant registry |

---

## Run it

> [!NOTE]
> Needs Node 22.18 or newer (it runs the `.ts` files directly). No dependencies to install for the servers.

```bash
# The whole mandate story and every edge case, from a clean sandbox: must end "OK: 75 passed, 0 failed"
node scripts/demo-mandate.ts

# End-to-end check of the shop MCP (add --live to also re-check prices on the shops' own pages)
node scripts/smoke.ts

# The shop MCP over HTTP on :8787, with the bank, the payment pages and the demo pages
node src/shop/http.ts
```

With the server running, open:

| Address | What |
|---|---|
| `http://localhost:8787/demo` | The storyboard: **Reset demo**, **Seed a demo mandate**, then each screen in order, or **Autoplay** |
| `http://localhost:8787/agora/control` | The control room: the audit log by actor, the bank's decisions, the signed callbacks, the hash chain |
| `http://localhost:8787/sandbox-bank/app?bank=tbc-demo` | The bank app: agent payments, notifications, pause, resume, revoke, and demo controls (decline the next payment to a shop) |
| `http://localhost:8787/merchant/8000vintages` | A shop's Agora page: paid orders, and the refund form |
| `scripts/view-harness.html` | The chat with the real cards, without a chat app: serve `scripts/` (`python3 -m http.server 8765`) and open it |

**Connect an assistant.** Add the shop MCP as a custom connector: the hosted `https://agent-ready-georgia-360309906000.europe-west1.run.app/mcp`, or your local server through a tunnel (`cloudflared tunnel --url http://localhost:8787`, then `https://<random>.trycloudflare.com/mcp`). Then ask, for example: *"A bottle of dry Saperavi for dinner tomorrow, delivered to Vake by 19:00, up to 80 lari."* For the prompt-injection scene, run the server with `DEMO_INJECTION=1` (never on a public server).

Local MCP clients (stdio) use a config like this:

```json
{
  "mcpServers": {
    "agora": { "command": "node", "args": ["/path/to/agora/src/shop/local.ts"] },
    "agora-admin": { "command": "node", "args": ["/path/to/agora/src/admin/server.ts"] }
  }
}
```

The common commands are also npm scripts: `npm run smoke`, `npm run serve`, `npm run shop`, `npm run admin`, `npm run import -- <merchant>`, and `npm run inspect:shop` / `npm run inspect:admin` for the MCP Inspector. The demo script, scene by scene: [docs/DEMO.md](docs/DEMO.md).

---

## Deploy

Google Cloud Run builds the `Dockerfile` from the repo, which ships only the public shop MCP, the sandbox bank and the pages. Steps in [docs/HOSTING.md](docs/HOSTING.md).

> [!TIP]
> **Live now:** `https://agent-ready-georgia-360309906000.europe-west1.run.app/mcp`. Cloud Run rebuilds it on every push to `main`.

| Address | Serves |
|---|---|
| `/mcp` | All shops |
| `/m/<merchant>/mcp` | One shop |
| `/mandate/<id>` | Agora's mandate page: the limits, and the choice of bank |
| `/sandbox-bank/…` | The sandbox bank: consent and Face ID, the bank app, the mandate API |
| `/agora/control`, `/merchant/<id>`, `/demo` | The control room, the shops' Agora pages, the storyboard |
| `/health`, `/merchants` | Status and catalog sizes, merchant profiles |

> [!NOTE]
> Sandbox payments keep their state on the instance: set **maximum instances = 1** and a **`PAY_SECRET`** variable on the Cloud Run service. Details in [docs/HOSTING.md](docs/HOSTING.md).

---

## GAIA hackathon requirements

The task, **Agentic Payments and AI E-Commerce**, and where Agora answers each part of it.

**Directions.** Teams could focus on any of the five; Agora covers the first four and part of the fifth.

| Direction | In Agora |
|---|---|
| **01 · Mandates & human control**: a task with limits (budget, categories, time); autonomous within them, stops and asks beyond them | ✅ One mandate per task, drafted from the buyer's own words and approved at the bank; caps, pause, revoke ([Security and control](#security-and-control)) |
| **02 · Agent security & red-teaming**: an agent firewall that checks both the agent's actions and incoming data before payment | ✅ The draft check, verified payees, signed live-checked carts, the bank's hard checks, signed callbacks, and a prompt-injection fixture that the mandate stops |
| **03 · Agent-ready Georgian merchant**: a UCP or MCP endpoint around a Georgian shop's catalog, for a full purchase | ✅ 17 Georgian shops, each with its own MCP endpoint (`/m/<shop>/mcp`) and all together (`/mcp`), from search to a paid order |
| **04 · Georgian shopping agent**: speaks Georgian, searches several shops, compares, justifies its choice and pays | ✅ The buyer's own assistant, steered by Agora: Georgian search in either script, answers in the buyer's language, `show_best_pick` with the reason, then `buy` |
| **05 · Post-purchase refunds & disputes** | ◐ Partly: refunds to the account that paid (from the shop's page or `request_refund`), late deliveries flagged, and an audit log with the declared categories as evidence. No delivery tracking or visual inspection yet |

**Technical requirements**

| Required | In Agora |
|---|---|
| Modern LLMs with tool calling | ✅ The buyer's assistant (built and tested with Claude) calls Agora's tools; Claude also drives onboarding through the admin MCP |
| Agentic workflows | ✅ Buying: mandate → wait → search → choose → buy → recover. Onboarding: analyse → recipe → test → import |
| Model Context Protocol (MCP) | ✅ Two MCP servers, over stdio and Streamable HTTP, with MCP Apps cards; both pass the official MCP Inspector |
| At least one agentic payment or commerce standard (AP2, UCP or an ACP imitation) | ✅ AP2's intent, cart and payment mandates; tool names from the UCP shopping vocabulary; a cVRP-style bank consent |
| Sandbox-only payments (e.g. TBC Sandbox) | ✅ A built-in sandbox bank with Bank of Georgia and TBC demo screens and made-up accounts. TBC's own sandbox isn't connected |
| Open libraries and SDKs, within the rules | ✅ The servers use only Node's built-ins; the website uses Next.js, Tailwind CSS, Motion and Lucide; the cards load the official MCP Apps client |

| Not allowed | In Agora |
|---|---|
| Ready-made agentic commerce platforms that already solve the task | ✅ None: the mandate engine, the bank, the checks and the audit log are written here; AP2 is followed as a data shape |
| Simple chatbots with pre-written scenarios | ✅ The LLM decides each step. The only scripted runs are test tools (`scripts/demo-mandate.ts`, the view harness, the `/demo` storyboard) |
| Real money, real card data, production API keys | ✅ None: made-up accounts, no cards, no keys |
| A project created before the hackathon | ⚠️ Agora's discovery part existed before; the agent payments were built at the hackathon. See [Before and after the hackathon](#before-and-after-the-hackathon) |

**The demo must show**

| Required | In Agora |
|---|---|
| The full process on a real example | ✅ Real shops and products: a dry Saperavi from 8000 Vintages; flowers, chocolates and wine from three shops |
| Payment verification | ✅ The bank's checks ticking on the payment card, the bank reference, the shop's paid order, the control room and the hash chain |
| At least one failure, and how the system handles it | ✅ A prompt injection refused (`PAYEE_NOT_ALLOWED`), a bank decline with a fallback shop, a revoked mandate, a refund ([Error scenarios](#error-scenarios-trade-offs-and-scaling)) |
| Request → agent's decision → sandbox payment → status | ✅ [The payment, in the chat](#the-payment-in-the-chat) |

**The README must describe**: the technologies, AI models, protocols and system design ([How it works](#how-it-works), [Payments and standards](#payments-and-standards)); setup and run instructions ([Run it](#run-it)); how the AI solves the task ([How the AI does the work](#how-the-ai-does-the-work)); what is real and what is mock ([Real vs mock](#real-vs-mock)). The optional presentation: [docs/PITCH.md](docs/PITCH.md).

**Principles**

| Principle | Where |
|---|---|
| 01 · System design and architecture: agent, shop, payment and control as separate components, the control independent of the agent; the architecture, trade-offs, error scenarios and scaling in the README | [How it works](#how-it-works), [Error scenarios, trade-offs and scaling](#error-scenarios-trade-offs-and-scaling) |
| 02 · Business idea and the Georgian context: a clear problem, target users, an approach fitted to the Georgian market | [The problem](#the-problem) |
| 03 · Agentic behaviour and stability: plans dynamically, justifies its choices, doesn't get lost in unexpected or failing cases | [How the AI does the work](#how-the-ai-does-the-work), [Error scenarios](#error-scenarios-trade-offs-and-scaling) |
| 04 · Control and security: human in the loop at exactly the right moment, manipulation blocked, actions in an audit log | [Security and control](#security-and-control) |
| 05 · Payment integration and standards: a justified standard; declined payments, callbacks and refunds, not only success | [Payments and standards](#payments-and-standards) |
| 06 · Transparent documentation and a working demo: the standard and the failure case, real and mock clearly apart | [Run it](#run-it), [Real vs mock](#real-vs-mock), [docs/DEMO.md](docs/DEMO.md) |

**Judged on:** 1, the reality of the business problem, the Georgian context and the innovation; 2, the system design and technical soundness, including modern agentic practice; 3, the system's security and stability. The brief also asks for an MVP that two days can build but that isn't superficial: *a chatbot that only picks a product and sends a payment link isn't enough*. Agora's assistant pays, under a mandate the bank enforces.

---

<p align="center">
  <a href="https://aiassociation.ge"><img src="docs/images/gaia.png" width="200" alt="GAIA, Georgian AI Association" /></a>
  &nbsp;&nbsp;
  <a href="https://www.tbcbank.ge"><img src="docs/images/tbc.png" width="200" alt="TBC" /></a>
</p>

<p align="center">
  <sub>Made for the <a href="https://aiassociation.ge"><b>GAIA National AI Hackathon 2026</b></a> by the Georgian AI Association, with <a href="https://www.tbcbank.ge"><b>TBC</b></a> · Agentic Payments and AI E-Commerce · 5–6 December 2026 · University of Georgia</sub>
  <br/>
  <sub>Shop names, logos, products, prices and photos belong to the shops shown and come from their own websites. The GAIA and TBC logos belong to their owners. The bank screens are demos and not the banks' own systems.</sub>
</p>
