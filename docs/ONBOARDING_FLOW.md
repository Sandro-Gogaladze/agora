# One onboarding flow, many paths

*Design, 28 Nov 2026. How any merchant (website, Instagram, WhatsApp) gets into Agora through **one interface and one flow**, what we collect, and which tools the buyer's agent gets. Flowers first. The merchant lists are in [MERCHANT_TARGETS.md](MERCHANT_TARGETS.md).*

## Decisions so far

- **Sources:** websites (well-known shops), Instagram and WhatsApp (small sellers). No Telegram for now. Marketplaces (veli, extra, mymarket) are for partnership, not reading.
- **Agents do the judgment once; code does the volume.** No LLM reading every page on every refresh: too slow and costly, and it would sometimes invent prices.
- **We never take money.** Ordering comes before payment: hand-off link → **order request** sent to the merchant's WhatsApp → payment link on the merchant's own gateway → mandates later.
- **The buyer's agent gets permissions, never credentials.** Merchant keys stay on our server; buyer data goes only to the merchant fulfilling the order.
- **Respect opt-outs.** Sites whose robots.txt asks AI crawlers to stay out get asked first. Sites that refuse plain fetchers get an honestly named browser, never a disguised one. WhatsApp catalogs are read only when the merchant shares them.

---

## 1. One interface: Agora Studio

```
   Studio (web page)      Claude (admin MCP)      Terminal (CLI)
          │                       │                      │
          └──────────── same onboarding API ─────────────┘
                                  │
                 add_merchant("flowerstore.ge" | "@tashaflowershop" | "wa.me/c/…")
                                  │
                        one onboarding job (7 steps)
                                  │
                   catalog store (one schema)  ──►  shop MCP (buyers' agents)
```

- **Studio** is one web page served by our server, behind a login. It has a single box: *"Paste a website, an Instagram handle or a WhatsApp catalog link."* It shows the job's steps live, then the draft products, with **Approve & publish**. This is also the demo screen.
- Underneath is a small HTTP API: `POST /admin/merchants` (start a job), `GET /admin/jobs/:id` (progress events), `GET /admin/merchants/:id/drafts`, `POST /admin/merchants/:id/publish`.
- The **admin MCP** (what Claude uses today) and the CLI call the same functions. One engine, three front doors; Claude is optional.

## 2. One flow: seven steps for every source

| # | Step | What happens | Who does it |
|---|---|---|---|
| 1 | **Identify** | Work out what the input is and pick the path: Shopify feed answers? product markup on sample pages? prices only in the HTML? empty page built by scripts? Instagram handle? WhatsApp catalog link? | Code |
| 2 | **Check permission** | robots.txt; AI-crawler opt-out → *ask first*; 403 → *browser path*; Instagram and WhatsApp → note consent status (public / claimed / connected) | Code |
| 3 | **Merchant profile** | Name, city, delivery zones and prices, same-day cutoff, payment methods, order channels, contacts, policies. Read from the site's delivery, terms and contact pages, the Instagram bio, or the WhatsApp business profile; anything missing is "to confirm" | One model call with structured output |
| 4 | **Plan** | Write the path's recipe: which URLs are products, which language, field mapping, categories, selectors when needed | Code for known paths; **agent** for unknown websites |
| 5 | **Test** | Read a spread sample. Field coverage report. The agent compares 3 products with the live pages | Code + agent check |
| 6 | **Import** | Read everything into draft products | Code (plus one model call per post or item on Instagram and WhatsApp) |
| 7 | **Review & publish** | Operator or merchant approves. Model-derived products and products missing a price must be approved one by one. Publish writes the catalog; the shop MCP serves it | Person |
| ↻ | **Refresh** | Daily re-run of step 6. If coverage drops, re-run step 4 and alert | Code (agent only on failure) |

### The paths

| Path | Detected by | How it reads | Model used for | `source.method` |
|---|---|---|---|---|
| **Website: markup** | Product data (JSON-LD) on sample pages | The existing importer | Category and attribute mapping (once) | `jsonld` |
| **Website: feed** ✅ built | `/products.json` answers (Shopify) | Feed reader (`src/importer/shopify.ts`): whole catalog in a few requests | Mapping the shop's product types to categories (once, `by_type`) | `feed` |
| **Website: page** ✅ built | Prices and cart buttons in the HTML, no markup | Importer applies the recipe's `page` patterns (regexes on the HTML) | **Agent** finds and tests the patterns (`read_page` with `html_around`, then `test_recipe`) | `html` |
| **Website: browser** | Page is an empty shell, or 403 to plain fetchers | Playwright renders the page under our honest bot name, then markup or page | Same as above | `rendered` |
| **Instagram** | `instagram.com/<name>` or `@name` | **Business Discovery** (official API, no seller login): bio, website, posts (caption, link, date, photo) | One call per post: is this a product? name, price, flowers, colours, size | `llm`, needs review |
| **WhatsApp** | `wa.me/c/<number>` | The merchant shares the link and asks to be listed; read once at their request (or they forward items) | One call per item | `llm` / `merchant` |
| *Later: upload* | Excel, PDF, photos | The file | Extraction | `llm` / `merchant` |

### Agent or scripts?

Both, each where it fits:
- **Code:** identify, fetch, import, refresh, publish. It's repeatable, cheap, polite, and never invents anything.
- **Single model calls with structured output:** merchant facts from policy pages, category mapping, Instagram post → product, WhatsApp item → product.
- **An agent loop (model + tools)** only where the site is unknown and needs exploring: no markup, no feed. It uses `read_page`, `render_page` and `test_selectors` until the sample passes, then saves the recipe. This is the same pattern as today's admin MCP, just run by our server instead of by a person in Claude.

**Where the agent runs:** in our own server process, on the Messages API with tool use, calling the admin tool functions directly (they need our cache, the polite fetcher and `data/`). Alternative: Managed Agents (the model provider hosts the loop; beta; session runtime is billed) with our tools as custom tools. For tomorrow, the in-process loop has fewer moving parts.

**Cost for flowers:** ~1,800 products across ~9 sites. The import is code at 1 request per second per site, sites in parallel: about 10 minutes. Model calls: a few dozen per website onboarding, plus one per Instagram post.

---

## 3. What we collect

### Merchant (one record, whatever the source)

| Group | Fields | Flowers notes |
|---|---|---|
| Identity | name, name_ka, logo, website, `sources[]` (kind, address, consent: public / claimed / connected / permission, last read) | Many florists have a website *and* an Instagram: one merchant, two sources |
| Location | city, service areas (districts), address, opening hours | Tbilisi districts (Vake, Saburtalo…), Batumi |
| Delivery | zones: area, price, free over, ETA, **same-day cutoff**, time slots; extras | Photo before delivery, card message, anonymous delivery |
| Ordering | `order_channels[]`: website checkout URL, WhatsApp number, Instagram DM, phone; payment methods: card online, bank transfer, cash on delivery | Most small florists: WhatsApp + transfer |
| Policies | substitutions, cancellations, contacts | "Flowers may vary by season" |
| Trust | status (crawled / claimed / connected), verified, last refreshed | Shown to buyers as "from the florist's Instagram, confirm price" |
| Search | catalog language, sells (one line) | |

### Product

| Field | Notes |
|---|---|
| id, merchant_id, source_id, url (product page or Instagram post) | |
| title (as the shop writes it), title_en (marked if translated), description | |
| images | |
| price `{amount, currency}` or null + `price_note` ("from", "on request") | Instagram posts often say "price in DM" |
| `variants[]`: name (S/M/L, "25 roses"), price, available | Feeds and some sites have sizes |
| `availability`: in_stock / out_of_stock / **made_to_order** / unknown | Bouquets are mostly made to order |
| `lead_time`: same day / next day / pre-order | |
| category: `["flowers", "bouquet"]` | |
| attributes (normalized English, original kept) | **Flowers:** arrangement (bouquet, box, basket, hatbox, vase, single stem), flowers[] (rose, tulip, peony, hydrangea…), colours[], stems, size or height_cm, occasions[] (birthday, love, anniversary, wedding, sympathy, congratulations, apology), includes[] (balloon, chocolate, teddy, card), preserved or dried |
| source: kind, method, fetched_at, confidence, `needs_review` | Model-derived fields are marked; nothing invented |

### What each source can give

| | Website: markup | Website: feed | Website: page / browser | Instagram | WhatsApp catalog |
|---|---|---|---|---|---|
| Name, photos, link | ✓ | ✓ | ✓ | ✓ (post) | ✓ |
| Price | ✓ | ✓ | ✓ | Sometimes, in the caption | ✓ |
| Stock | ✓ | ✓ (`available`) | Sometimes | ✗ (made to order) | ✗ |
| Sizes / variants | Rarely | ✓ | Sometimes | Caption text | ✗ |
| Flowers, colours, occasion | From title and description (model, marked) | Tags and title | Same | Caption (model, marked) | Description |
| Delivery and payment facts | Policy pages | Policy pages | Policy pages | Bio + ask | Business profile + ask |

---

## 4. Shop MCP tools (the buyer's agent)

Names follow the UCP shopping vocabulary, so agents that shop elsewhere already know them. **Bold** = new.

| Tool | Purpose | Key inputs | Returns |
|---|---|---|---|
| `search_catalog` | Find products across shops | query, category, price range, attributes (flowers, colour, occasion, stems), **city / district**, **deliver_by** (date and time), available today, merchant, sort | Compact matches with merchant, price, availability, delivery hint |
| **`get_facets`** | Which filter values exist | category | e.g. flowers: rose 412, peony 38…; occasions; colours; districts served. The agent builds exact filters in the catalog's language |
| `get_product` | Everything about one product | id | Variants, photos, attributes, source and freshness, order channels |
| `get_merchant` | Shop facts | id | Delivery zones, cutoffs, payment, order channels, policies, trust status |
| **`check_delivery`** | Can it arrive in time, and for how much | merchant(s), district or address, date, time | Feasible?, price, ETA, "order by 17:00 for today" |
| `show_products` | Final 3–5 picks as cards | ids | Product cards (MCP Apps) |
| `create_checkout` | Prepare an order per shop | items, delivery (address, date, slot), recipient (name, phone), card message, buyer contact | Totals with delivery, how it can be completed (website link / order request / payment link), checkout id |
| **`update_checkout`** | Change address, slot or items | checkout id, changes | Updated checkout |
| **`complete_checkout`** | Buyer confirmed | checkout id | Order request sent to the merchant's WhatsApp (or a payment link); order id; status |
| **`get_order`** | Track it | order id | sent → confirmed or declined by merchant → paid → out for delivery → delivered; merchant's note |
| **`cancel_order`** | Cancel before confirmation | order id | Status |

**For the agent that pays:** it never sees card or bank details. `complete_checkout` returns a link to the merchant's own payment page (when they have one), or an order request paid on delivery or by transfer; `get_order` reports the status. A spending limit with a user-signed mandate is the later step.

**Admin tools** (Studio API and admin MCP): `add_merchant` (identify + start the job). The existing `analyze_site`, `read_page`, `save_merchant`, `save_recipe`, `test_recipe`, `start_import`, `import_status`. New: `read_shopify_feed`, `render_page`, `test_selectors`, `read_instagram` (Business Discovery), `extract_products`, `list_drafts`, `approve_drafts`, `publish_merchant`, `refresh_merchant`.

---

## 5. Flowers: who goes in, by which path

| Merchant | Source | Path | Size | Notes |
|---|---|---|---|---|
| FlowerStore.ge | flowerstore.ge | **Website: markup** (8/8) | ~275 products (ka/en/ru copies) | Read the English version. Batumi and Tbilisi |
| Amelie | amelie.ge | **Website: markup** (4/8; prices 8/8) | ~450 | English copies under /en |
| Monta&Go | montago.ge | **Website: markup** (prices 5/5) | ~48 | WooCommerce |
| Songflowers | songflowers.ge | **Website: markup** (prices 6/6) | ~335 | WooCommerce |
| Camellia | camellia.ge | **Website: markup** (prices 6/8) | ~70 | WooCommerce; skip /tag pages |
| Lilat Flowers | lilatflowers.ge | **Website: markup** (prices 6/6) | small | Next.js; WhatsApp ordering |
| Flowerlab | flowerlab.ge | **Website: page** (prices in HTML, no markup) | ~34 collections | Needs the selector step |
| Taiguli | taiguli.ge | **Website: browser** (no prices in HTML) | ~36 | Needs rendering |
| Flowers.ge | flowers.ge | **Website: browser** | small | Needs rendering |
| Lovely Roses | lovelyroses.ge | **Ask first** (markup 6/8 ready) | ~570 | robots.txt blocks AI crawlers: email them |
| Tasha Flowers, Budbe, Afina (Batumi), Royal Bouquet (Batumi), Tulip | Instagram | **Instagram** | | Business Discovery → drafts → invite to confirm |
| — | WhatsApp | **WhatsApp** | | No florist catalog confirmed yet. FlowerStore and Lilat take orders in WhatsApp chats |

## 6. Demo (about 3 minutes)

1. **Studio, website path.** Paste `flowerstore.ge`. Live steps: *Identify: website with product markup → Permission ✓ → Profile: Batumi and Tbilisi delivery → Test 8/8 ✓ → Import* (done beforehand; show the count) → **Publish**.
2. **Same flow, different shop.** Paste `songflowers.ge`: same path, seconds to a tested sample.
3. **Instagram path.** Paste `@tashaflowershop`. *Identify: Instagram → Business Discovery reads 30 posts → 18 products drafted, 4 flagged "price missing"* → approve → publish, marked "from Instagram".
4. **Buyer side, in Claude:** *"Red roses to Vake today before 18:00, under 150 ₾."* → `search_catalog` with district and deliver_by → cards from four florists (one from Instagram) → `create_checkout` → `complete_checkout` → a teammate's WhatsApp receives the order → taps Confirm → `get_order` shows *confirmed*.

## 7. Build order

1. **Studio page + jobs API** around the existing admin tools (website: markup path), with progress events.
2. **Import the six markup florists** (FlowerStore, Amelie, Monta&Go, Songflowers, Camellia, Lilat).
3. **Flowers data:** flower attributes, delivery cutoff and districts; `search_catalog` filters (district, deliver_by, occasion), `get_facets`, `check_delivery`.
4. **Instagram path:** Meta app + our business account → Business Discovery → per-post extraction → drafts for 1–2 florists.
5. **Order request:** `create_checkout` / `complete_checkout` → WhatsApp message to the merchant (Meta's WhatsApp Cloud API test number can message a few registered numbers) → `get_order`.
6. Later: the page and browser paths (Flowerlab, Taiguli, Flowers.ge), the Shopify feed reader for other fields.

## 8. Open decisions

- **Rule #1 vs the model client.** The server-side agent needs the model provider's SDK and a model id in code, and both contain the provider's name. Options: keep the provider client in one adapter file excluded from the name check, with model id and key from environment variables; or keep onboarding in Claude Code (admin MCP) and make Studio only show jobs.
- **First dependencies:** the provider SDK (agent and extraction) and Playwright (browser path, later).
- **Meta setup:** a Facebook Page + Instagram business account for Agora, and a Meta app (Business Discovery, WhatsApp Cloud API). Needs the team's own Meta accounts.
