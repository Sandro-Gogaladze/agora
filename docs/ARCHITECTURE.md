# Architecture

```
 OPERATOR (onboarding assistant)                                        BUYER'S ASSISTANT
 "make 8000vintages.ge agent-ready"                                     "a dry qvevri Saperavi under 50₾"
        │                                                                          │
        ▼                                                                          ▼
 ┌── Admin MCP (private) ─────┐  writes  ┌── data/ ──────────────┐  reads  ┌── Shop MCP (public) ─┐
 │ analyze_site   read_page   │ ───────► │ recipes/<id>.json     │ ──────► │ search_catalog       │
 │ save_merchant  save_recipe │          │ merchants.json        │         │ get_product          │
 │ test_recipe    start_import│ import ► │ catalog/<id>.json     │         │ get_merchant         │
 │ import_status  get_connection         │ jobs/<id>.json        │         │ create_checkout ───► shop's own page
 └────────────────────────────┘          └───────────────────────┘         └──────────────────────┘
        src/admin + src/importer                src/catalog                       src/shop
```

The split: **judgment once per shop, code for the volume.** The onboarding assistant decides what a product page is, what the spec labels mean, how the URL words translate and what the delivery rules are. The code then reads thousands of pages the same way, politely.

## Code layout

| Folder | Part | Runs where |
|---|---|---|
| `src/shop/` | Shop MCP: the buyer tools (`tools.ts`), search (`search.ts`), checkout (`checkout.ts`), live page checks (`live.ts`), the card view (`view.ts` + `view.html`), one shop or all (`spec.ts`), served locally (`local.ts`) or over HTTP (`http.ts`) | Public: Cloud Run (Dockerfile) |
| `src/pay/` | Paying from the buyer's bank account (open banking): orders and signed checkouts (`orders.ts`), our payment pages (`pages.ts`), the banks (`banks.ts`) and the NextGenPSD2 client for real ones (`psd2.ts`), the test bank (`bank.ts`, its look in `bank-pages.ts`), settings (`config.ts`), storage (`store.ts`), IBANs (`iban.ts`). Agent payments under one bank mandate: the bank's side (`mandates.ts`), Agora's side (`agentic.ts`), their screens (`mandate-pages.ts`), who can be paid (`registry.ts`, `data/merchant-registry.json`), the hash-chained audit log (`audit.ts`), and the recording kit (`demo-site.ts`, `demo-scenario.ts`). See `docs/PAYMENTS.md` and `docs/MANDATES.md` | Public, with the shop MCP |
| `src/admin/` | Admin MCP: onboarding tools (`server.ts`) and site analysis (`analyze.ts`) | Private: operator's machine |
| `src/importer/` | Recipe-driven importer (`recipe.ts`), background jobs (`jobs.ts`), terminal runner (`run.ts`) | Private |
| `src/catalog/` | The catalog format (`schema.ts`) and file storage (`store.ts`) | Both |
| `src/mcp/` | Shared MCP protocol handling: JSON-RPC (`rpc.ts`), stdio transport (`stdio.ts`) | Both |
| `src/lib/` | Polite fetcher (`http.ts`), HTML helpers (`extract.ts`), project paths (`paths.ts`) | Both |

The Dockerfile copies only `src/shop`, `src/mcp`, `src/catalog`, `src/lib`, `src/importer` (its page reader re-checks a product's live page at checkout), `src/pay` and the data the shop server reads, recipes and the merchant registry (`data/merchant-registry.json`, who can be paid under a mandate) included.

## 1. Admin MCP: `src/admin/server.ts`

The server's `instructions` give the order:

| Step | Tool | What happens |
|---|---|---|
| 1 | `analyze_site(url)` | Reads robots.txt and the sitemap (or the homepage links if there's no sitemap), counts URL shapes, samples ~8 pages, checks each for schema.org Product data and spec label/value pairs, finds policy pages, and lists any crawlers the site blocks. Returns the evidence plus a **draft recipe**. |
| 2 | `read_page(url)` → `save_merchant` | Reads the delivery, terms and payment pages and saves the shop's facts (`data/merchants.json`). |
| 3 | `save_recipe` | Saves the corrected draft: merchant id, which URLs are products, English attribute keys, translated category words. Drafts with `TODO` are refused. |
| 4 | `test_recipe` | Finds all product URLs with the recipe, reads an evenly spread sample, and returns the parsed products, the skips and field coverage. The operator compares a few with the live pages. |
| 5 | `start_import` → `import_status` | Imports every product page in the background, saving every 25 pages, with progress and an ETA. |
| 6 | `get_connection` | The hosted URLs and a local MCP client config for that shop's MCP and the all-shops MCP. |
| – | `list_merchants` | Everything onboarded so far. |

## 2. Recipes: `src/importer/recipe.ts`

One JSON file per website. It describes the site; it isn't code:

```jsonc
{
  "merchant_id": "8000vintages",
  "website": "https://8000vintages.ge",
  "discovery": {
    "sitemaps": ["https://8000vintages.ge/sitemap.xml"],   // or "listing": { url_template ("{page}"), link_pattern, max_pages }
    "include": ["^/(tetri|witeli|qvevri|rose|…)/"],         // regexes on the path
    "exclude": ["^/(shop-bars|winebar)/"],
    "drop_prefix_pages": true,                               // a URL that prefixes another is a category page
    "url_query": "sl=en"                                     // read the English version
  },
  "fields": { "title": ["og:title", "jsonld.name"] },
  "attributes": { "Grape": "grape", "Vintage Year": "vintage", … },   // page label → our key; {} = take none, leave out = take every pair
  "category": { "base": ["wine"], "exact": { "tetri": "white" }, "prefix": { … }, "suffix": { "mshrali": "dry" } }
}
```

When product URLs carry no category (Biblusi: `/products/<id>`), the category comes from the attributes:

```jsonc
"category": {
  "base": [],
  "by_attribute": [{ "attribute": "isbn", "match": "^97[89]", "add": ["books"] }],  // our attribute key, optional regex on its value
  "fallback": ["other"]                                                             // when nothing else gave a category
}
```

`recipeImporter(recipe)` turns a recipe into an `Importer`:

- **discover:** sitemap URLs (indexes are followed), listing pages, or product numbers (`discovery.ids`: `{url_template: ".../product/{id}", from, to}`, newest first, for sites whose product list only loads by script; numbers without a product are skipped at parse) → filter → drop category pages → add `url_query`.
- **parse:**
  - price, currency, stock, SKU, brand, images and description come from the schema.org Product JSON-LD;
  - the title follows the recipe's order of preference;
  - attributes come from the page's label/value pairs (`labelValuePairs` understands `dt/dd`, `th/td` and `…label`/`…value` class pairs), mapped through the recipe;
  - the category comes from the URL path words, then `by_attribute`, then `fallback`.
- A page without Product JSON-LD is skipped, unless the recipe has `page` patterns (below).
- A product without a price, or with a price of 0 (Palitra L shows "0.00 ₾" on placeholder entries), is skipped: it can't be ordered.

**Page patterns (sites without markup).** A recipe's `page` block holds regexes on the page's HTML; the first capture group is the value. `price` is required; `regular_price`, `in_stock`/`out_of_stock`, `sku`, `title`, `image`, `description`, `categories` and `attributes {key: regex}` are optional. Prices are read as the page shows them ("8,90 ₾", "1 250,00", "1,250.00"). A missing title, image or description falls back to `og:` tags; a missing SKU becomes a hash of the URL. `categories` captures text that is split on spaces into slugs and mapped through `category.exact`/`prefix`/`suffix`, like URL words (Sulakauri: the product block's own `product_cat-<slug>` classes). `categories` also applies to pages that do have JSON-LD (Parnasi), so a WooCommerce shop's genres come through even when its URLs carry none. Anchor every pattern to the product's own block, because product pages also list related items. `source.method` is `html`. Live checks use the same patterns. The admin `read_page` tool's `html_around` option shows the raw HTML around a price or label, for writing them. Example: `data/recipes/sulakauri.json`.

**Feeds (`src/importer/shopify.ts`).** A recipe with `"discovery": { "feed": { "kind": "shopify" } }` is read from the shop's public product feed instead of its pages: `/products.json?limit=250&page=N`, 250 products per request (Alcozon: 841 products in 4 requests). Each product gives the price of the cheapest available variant, the regular price when it's on sale (`attributes.regular_price`), stock across variants, photos, producer (`vendor`), description and single-value options as attributes (Country, Sweetness…). The category comes from the shop's product type through the recipe's `category.by_type` map (`"Red Wine": ["wine", "red"]`), else the type itself. `source.method` is `feed`. Live checks read `/products/<handle>.js`. The importer interface grew two optional members for this: `parseMany` (one feed page → many products) and `liveUrl`.

## 3. Fetching: `src/lib/http.ts`

Every request goes through `fetchPage()`:

- obeys robots.txt (rules for `AgentReadyGeorgiaBot`, else `*`);
- one request per second per host;
- a 12-hour cache in `.cache/http/`;
- an honest User-Agent.

All paths are resolved from the project root (`src/lib/paths.ts`), because some MCP clients start servers from `/`.

## 4. Imports: `src/importer/jobs.ts`

`runImport()` is used by both `start_import` and `node src/importer/run.ts`. It writes progress to `data/jobs/<id>.json` and the catalog to `data/catalog/<id>.json` every 25 pages, so a half-finished import is already searchable.

## 5. Catalog: `src/catalog/`

`schema.ts` is the contract.

- **Product:** `id` (`<merchant>:<sku>`), `title`, `brand`, `category`, `price`, `in_stock`, `images`, `attributes`, `description`, `url`, `source {method, fetched_at}`.
- **Merchant:** delivery rules, payment, age restriction, checkout hand-off, contact, policies, hours, socials (links found on the shop's own site) and order channels (website, WhatsApp, phone, Instagram DM).
- **Merchant profile** (`profiles.ts`): one record per merchant for the onboarding dashboard. It holds what the shop sells, how it was read (platform, read method, pages read), robots.txt status, catalog size, stock, price range, categories, delivery, order channels, logo and six sample products with photos. `node scripts/profiles.ts` builds `data/profiles.json`; run it after every import.

- **Field vocabularies** (`vocab.ts`, `data/vocab/<field>.json`): English and Georgian word patterns for one field: `flowers` (florists) and `sweets` (chocolate shops: kind, chocolate, flavours, occasion). Georgian patterns are word stems, so every ending matches. A recipe with `vocab: "flowers"` tags each product at import from its own title and description: `flowers`, `colours`, `arrangement`, `includes`, `occasion`, `stems`. The tags go in `attributes`, and their keys are listed in `source.derived`, so nobody mistakes them for the shop's own fields. `node scripts/tag.ts` re-tags imported catalogs after a vocabulary edit, and re-applies a recipe's `by_attribute` / `by_title` category rules (adding words only), without fetching anything. Example: the book shops' cover rules turn `cover: მაგარი` / `Hardcover` into the category word `hardcover`, and `რბილი` / `Paperback` into `paperback`.

JSON files for now. `store.ts` can be swapped for SQLite later without touching anything else.

## 6. Shop MCP: `src/shop/`

`--merchant <id>` (or `/m/<id>/mcp` over HTTP) gives **each shop its own MCP**; without it, the server covers **all shops**. It re-reads the catalog on every call.

| Tool | What it does |
|---|---|
| `search_catalog` | `src/shop/search.ts`. Text in English or Georgian, either script: Georgian is transliterated and folded (საფერავი = Saperavi, ქვევრი = qvevri), Georgian endings and English plurals are stemmed, a small bilingual word list plus the field vocabularies in `data/vocab` (on tagged products only, so "roses" doesn't find rosé) bridge languages, and a word with no hit tries near spellings (saperavy → saperavi, reported in `also_matched`). Rare words weigh more than common ones (title > category/attributes > description); numbers match whole (50 ≠ 750ml) and price words are ignored. Filters: category, price range, in stock, attributes like `{"grape": "saperavi", "vintage": "<=2020"}` or `{"flowers": "rose", "stems": ">=101"}`. Sort by relevance (shops mixed among the strong matches; with a price window, the middle first), price or vintage; `offset` paging, `total`, and facets (price range, categories, shops). About 3 ms a query |
| `show_products` | The final 3–5 picks, shown as product cards below the answer, each with a short reason; `layout: "compare"` shows them side by side; `search` lets the buyer browse every match |
| `check_availability` | Re-reads products' pages on the shop's own site now and compares price and stock with the catalog |
| `get_product` | Every field of one product |
| `get_merchant` | Delivery, payment, age rules, policies, plus catalog size, top categories and the attribute keys you can filter on |
| `create_checkout` | Merges repeated items, re-checks every item's price and stock on the shop's live page, groups by shop, quotes delivery for the buyer's city or Tbilisi district (in English or Georgian: free-delivery thresholds, per-bottle tiers, countrywide rules), estimates arrival in Tbilisi time from the shop's terms and cutoffs, totals across shops, and returns `status: requires_escalation`, `continue_urls` (the shop's product pages, where the buyer pays) and, for shops that take orders on WhatsApp, a ready-written order (`whatsapp_order`) the buyer sends themselves. When payments are on, each shop also gets `pay`: a signed token for exactly that order, or why it can't be paid yet |
| `start_payment` | Only when payments are on. Turns one shop's `pay.token` plus the buyer's name, phone and address into an order; returns `approve_url`, our payment page, where the buyer chooses their bank (when more than one is connected) and approves the payment to the shop's account. Refuses a changed or expired token, missing details, and alcohol without `age_confirmed`. The same token returns the same order |
| `get_payment_status` | Only when payments are on. Awaiting approval, paid (bank reference), or failed / declined / expired and why |
| `create_mandate` | Mandate flow (`"flow": "mandate"`, the default). One approval at the buyer's bank for a whole task: the buyer's own words (verbatim), the categories they asked for, their limit, their deadline, and the planned items. Checks the draft against those words, the chat caps (500 ₾, 48 hours) and that every planned shop is verified; returns the task card with "Approve at your bank" (`/mandate/<id>`). See `docs/MANDATES.md` |
| `wait_for_approval` | Mandate flow. Right after `create_mandate`, in the same reply: waits (up to 30 s a call, `MANDATE_WAIT_MS`) for the buyer's approval at the bank and returns as soon as it comes ("active: carry on" with the picks, choice and payment steps), or still waiting (call again). Marks the mandate as watched, so the card doesn't post its "go ahead" message. Read-only |
| `show_best_pick` | Mandate flow. The one pick the assistant chooses, shown as a card that stands out ("My choice"), with its reason, price with delivery to the mandate's area, and whether it fits the mandate |
| `buy` | Mandate flow. Buys one product under an active mandate in one step: delivery priced for the buyer's area (from the mandate, or `deliver_to`), the item re-checked on the shop's site, the payment sent under the mandate. Returns the bank's checks in order (passed, failed with the reason, or not reached) for the payment card. Delivery details: what the buyer said, else the approving account's profile (sandbox). The same product under the same mandate is paid once |
| `pay` | Mandate flow, unlisted (kept for scripts). Pays one shop's `pay.token` under an active mandate, with the payer's details; the bank checks it against the mandate and pays the shop, or refuses with a reason code (`BANK_DECLINED` also lists other shops in the mandate). Paid = ordered: the order goes to the shop. The same cart under the same mandate is paid once |
| `get_mandate` | Mandate flow. Status, rules, budget and payments left, each shop's order, the audit trail and the AP2-shaped objects |
| `revoke_mandate` | Mandate flow. Stops the mandate at the bank, when the buyer asks |
| `request_refund` | Mandate flow. Refunds a paid order (or part of it) to the account that paid; the mandate gets the budget back |

With `"flow": "mandate"`, `start_payment` and `get_payment_status` are not listed, and `create_checkout` and `pay` are callable but unlisted (a tool's `hidden` flag in `src/mcp/rpc.ts`); `search_catalog` takes `mandate_id` to search only what the mandate can pay; `create_mandate`, `show_products`, `show_best_pick` and `buy` render in the agent-payments view (`wait_for_approval` is text only) (`src/shop/agent-view.html`). With `"flow": "pis"`, the mandate tools are not listed.

Names follow the UCP shopping vocabulary. `start_payment`, `create_mandate`, `buy`, `pay`, `revoke_mandate` (also destructive) and `request_refund` are marked as writing; every other tool is read-only (so clients ask before anything that moves money); `create_checkout` and `check_availability` are also marked open-world, because they read the shop's live pages (through the polite fetcher, cached for five minutes). Each merchant records its `catalog_language` (the language of the imported titles). The server instructions list it per shop, so the assistant searches in the catalog's language rather than the buyer's, and an empty search returns a `hint` saying which language to use. Both transports pass the official MCP Inspector.

### Product cards in the chat (MCP Apps)

**Agent payments (`"flow": "mandate"`, the default) use their own small view**, `src/shop/agent-view.html`, with four cards, each drawn once from its own tool result and never replaced: the mandate (its consent fields, two bank buttons, then "Waiting for Face ID", then green "Approved"; it follows `get_mandate` every 2 s; when the bank approves, the assistant is normally already waiting (`wait_for_approval`) and carries on, so the card posts nothing; only if no one is waiting does it post "Approved at my bank (mandate AGM-…). Go ahead." once), the top picks (photo, name, shop link, price), my choice (stands out, "fits your mandate") and the payment (the bank's checks ticking green one by one, then "Paid", or the failed check in red). While a tool runs, its card shows a placeholder of the same shape; a card's height only grows. No basket, compare, browse, delivery choice or forms. Everything below describes the product view used without the mandate flow.

Research tools (`search_catalog`, `get_product`, `get_merchant`) return text only. **Text first, cards last:** the assistant researches, reads each pick's full details with `get_product` (taste, aroma, colour, how it's made, the shop's description), writes its whole recommendation, and only then calls **`show_products`** once with its **3–5 best picks**, best first, as the last step of its reply. The cards (the reason it's a pick, photo, name, the shop as a link to the product on its site, price, "Add to basket", a "Top pick" label on the first) appear right below the text. The model reads only a short text from `show_products` (`modelText` in `rpc.ts`: the picks in one line each, and "your text above is visible; end your turn now"), while the cards get the full data as `structuredContent`, which MCP Apps hosts keep out of the model's context. Without that, the model saw the cards' data as a fresh tool result and answered a second time under the cards. Checkout works the same way: a sentence on what's being prepared, then `create_checkout`, whose order summary ends the reply. A chat client draws a tool's view where the tool was called, so the order of the reply is set by the instructions, not by the view. The photos themselves aren't sent to the model: the wine photos are 200–900 KB each, and the shop's tasting data says more.

The cards are interactive, using what the host allows (the view checks the host's capabilities and hides what it can't do):

- **Basket.** "Add to basket" and +/− on every card, and a one-line basket bar (items, subtotal, "Continue to checkout →"). The basket is reported to the assistant (`ui/update-model-context`), so "make it six bottles" just works; it is shared between card views where the browser allows storage.
- **Checkout in the cards.** "Continue to checkout" calls `create_checkout` from the view (`tools/call` through the host) and shows the checkout in place (below).
- **Compare**: a switch between cards and a side-by-side table; rows where the picks differ are bold, the lowest price is marked.
- **Browse**: "See all N" opens a fullscreen catalog (`ui/request-display-mode`) with a search box in any language, shop, sort and price (in stock only), calling `search_catalog` directly.

`create_checkout` shows a checkout per shop, in steps. Each line shows its live check ("✓ price checked", or the new price, or sold out). Then **"How would you like to get it?": Delivery or Pickup**, each with its cost (pickup only where the shop says it offers it; otherwise "Not offered by this shop"). **Delivery** shows the fields that shop's own checkout asks for (`checkout.delivery_fields` in `data/merchants.json`, labelled in `checkout.ts`: e.g. Sulakauri's first name, last name, email, phone, city, address and postal code; a florist's recipient, time window and card text), with the city limited to where the shop delivers (changing it re-prices delivery). **Pickup** shows the shop's pickup points (`pickup.points`: name, address, hours; a choice when there are several) and asks only who collects (name, phone). "Continue to payment →" appears once the required fields are filled; it leads to the existing payment step: the chosen way in one line ("Change" until a payment starts), the totals, the 18+ checkbox, and "Pay N ₾ with your bank app", or "Buy at <shop>" / "Order on WhatsApp" (the message already carries the details). With several shops, a total across them follows.

Photos come through a resizer (wsrv.nl: about 6 KB instead of 500 KB), falling back to the shop's original if it fails.

**Paying from the bank app** (when payments are on; today a test bank, see `docs/PAYMENTS.md`). After delivery or pickup, each shop's payment step has "Pay N ₾ with your bank app": the view calls `start_payment` (payer name, phone and address from the step before; for pickup the address is "Pickup at <point>", and `create_checkout` signs a separate pickup payment, `pickup.pay`, for the items only), opens our payment page (`/pay/<order>`: choose a bank, then that bank's approval page, then back to `/pay/<order>/done`), then follows `get_payment_status` every 2.5 s (and at once when the buyer comes back to the tab) until the card shows "✓ Paid … to <shop>" with the bank reference, or "Not paid" and why, with "Try again". Paid shops' items leave the basket, and the assistant is told through `ui/update-model-context`. When the assistant calls `start_payment` itself, the card shows just that payment with "Approve in your bank ↗". A "TEST MODE" badge marks every payment while the test bank is on.

Both point at one view, `ui://georgian-shops/products-<hash>` (`src/shop/view.ts` serves `src/shop/view.html`; the hash covers the HTML and the CSP's allowed sites, so a design change or a new shop's image host gives a new address and clients never reuse a stale cached copy), and return `structuredContent`. The view loads the official MCP Apps client (`@modelcontextprotocol/ext-apps`, pinned) from unpkg. Its CSP allows only that host, the photo resizer and the shops' image hosts, worked out from the catalog. The photo box has a fixed height so whole bottles and covers fit in every browser. The view follows the host's theme and fonts, opens links through the host (`ui/open-link`), and reports its height after each render. Assistants without MCP Apps support get the same data as text.

## 7. Hosting

`src/shop/http.ts` speaks MCP's Streamable HTTP transport, stateless, with JSON responses:

- `POST /mcp`: all shops;
- `POST /m/<id>/mcp`: one shop;
- `GET /merchants`: all merchant profiles (`data/profiles.json`), `GET /merchants/<id>` for one, for the onboarding dashboard;
- `GET /health` and `GET /`;
- `/pay/<order>` and `/pay/<order>/done`: our payment pages; `/sandbox-bank/…`: the test bank's pages and JSON API. Only when `data/payments.json` is in sandbox mode. Locally, `local.ts` serves them on `localhost:8790` (`PAY_PORT`; the next free port if it's taken).
- Mandates (`src/pay/mandate-pages.ts`, `mandates.ts`, `agentic.ts`): `/mandate/<id>[/done]` (choose your bank, and where the bank sends the buyer back); `POST /agora/callbacks/bank` (the bank's signed callbacks); the bank's consent and Face ID at `/sandbox-bank/mandates/<id>`, its app at `/sandbox-bank/app` (agent payments, notifications, demo controls, a mandate's page with pause, resume and revoke, new standing mandates), and its JSON API at `/sandbox-bank/v1/agentic-mandates…`.
- For recording the demo (`src/pay/demo-site.ts`): `/merchant/<id>` (a shop's Agora page: paid orders and refunds), `/agora/control` (the control room), `/demo` (the storyboard: reset, seed, autoplay), `/connect/pay…` (the screens the `demo/extension` checkout button opens; visual only, nothing is created or paid). Pages that can show in the storyboard's frame are sent with `x-frame-options: SAMEORIGIN`.

It's deployed to Google Cloud Run from this repo's `Dockerfile`. See `docs/HOSTING.md`.

## 8. Rules we follow

- Public pages only; robots.txt obeyed; slow and cached.
- No private app APIs without the shop's permission.
- We never hold the buyer's money or see card or bank details: the buyer pays on the shop's site, or approves a payment in their own bank that goes straight to the shop's account (today only with the test bank).
- Alcohol: `age_restricted` carried into checkout.
- Never invent data: missing fields stay missing.
