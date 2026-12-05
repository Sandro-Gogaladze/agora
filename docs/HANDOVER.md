# Agora — project handover

*Everything built so far, how it works, where it lives, and what's next. For new working sessions and for teammates. Last updated 28 Nov 2026.*

---

## Contents

1. [The idea](#1-the-idea)
2. [Status at a glance](#2-status-at-a-glance)
3. [How it works](#3-how-it-works)
4. [Where everything lives](#4-where-everything-lives)
5. [How to use it](#5-how-to-use-it)
6. [The merchants](#6-the-merchants)
7. [Rules for anyone working on this](#7-rules-for-anyone-working-on-this)
8. [Key decisions and why](#8-key-decisions-and-why)
9. [Gotchas we hit (and fixed)](#9-gotchas-we-hit-and-fixed)
10. [What's next](#10-whats-next)
11. [Demo plan](#11-demo-plan)
12. [Code map](#12-code-map)
13. [How we got here](#13-how-we-got-here)

---

## 1. The idea

**AI agents are starting to find and buy products for people through new open protocols, but Georgian merchants don't support any of them.** Their catalogs live on their own websites, e-commerce platforms, Instagram posts and WhatsApp chats, and their payment rails aren't connected to agent checkout. So when someone asks an assistant to buy something, these businesses are invisible: the agent can't see what's available and can't pay.

**Agora is the interoperability layer between merchants and AI agents.** It makes any merchant protocol-compliant, discoverable and payable by agents, without the merchant having to change how they sell.

### In one line

Paste a Georgian shop's website into Claude, and minutes later any AI assistant can search that shop, compare its products and send the buyer straight to checkout. The shop changes nothing.

### Why it matters

- **Agents shop through standards.** MCP is how assistants connect to tools; UCP and ACP are the shopping protocols; AP2 is about agent payments. Shops on the big platforms (Shopify, Wix) get these automatically. We checked 16 Georgian shop sites: only the 2 on Shopify or Wix were agent-ready, purely because their platform did it for them.
- **Most Georgian shops run their own sites** (CS-Cart, WooCommerce, custom apps), or sell on Instagram and WhatsApp. Nobody plugs them in.
- **Browsing is not a substitute.** An assistant that browses sees two or three search results, misreads prices and stock, can't compare across shops in one step, struggles with Georgian-only titles, and stops at checkout forms built for people.
- **The value is the index, not the cable.** MCP is just the connection. What Agora provides is a complete, structured, up-to-date catalog of Georgian shops that any agent can query in one call, plus the per-shop facts (delivery, age rules, checkout) needed to actually buy.

### What's real today vs. the full vision

| Part of the vision | Today | Next |
|---|---|---|
| **Discoverable**: agents can find and search the shop | ✅ Live for 2 shops, in any Claude, with product cards | More shops, more sources |
| **Protocol-compliant**: speaks the standards | ✅ MCP server (Streamable HTTP + stdio), MCP Apps for cards, tool names follow UCP vocabulary | A UCP profile per shop, ACP-style feeds |
| **Payable**: agents can complete the purchase | ⚠️ Hand-off only: the buyer gets the exact product link and pays on the shop's own checkout | Add-to-cart links, then agent payment over Georgian bank rails with a user-approved spending limit (an early prototype exists in `archive/`) |
| **Any merchant, any source** | ✅ Shop websites with product structured data, onboarded from a single link | Sites without structured data, Instagram, Telegram, WhatsApp catalogs |

---

## 2. Status at a glance

| | |
|---|---|
| **Live server** | `https://agent-ready-georgia-360309906000.europe-west1.run.app` |
| **Connect in Claude** | `…run.app/mcp` (all shops) or `…run.app/m/8000vintages/mcp` (one shop) |
| **Health check** | `…run.app/health` → shops and product counts |
| **Shops** | 8000 Vintages: **1,442 wines**, 972 in stock. Biblusi: **200 items** (76 books, 124 toys and other goods) |
| **Works in** | Claude web, desktop and mobile (as a custom connector); Claude Code and Claude Desktop locally |
| **Buyer experience** | Claude researches, writes its recommendation, then shows **3–5 best picks as product cards with photos and a basket** below the text |
| **Onboarding** | Paste a shop's URL into Claude (admin MCP, local only) → analysis → recipe → test → import |
| **Tested** | Official MCP Inspector (stdio and HTTP), smoke test, live tests in claude.ai, card rendering in a test host in light and dark mode |
| **Code** | GitHub repo `Sandro-Gogaladze/agora` (public), Node 24 + TypeScript, **zero dependencies** |
| **Deploys** | Every push to `main` rebuilds Cloud Run automatically (~2 minutes) |

Product name note: the product is **Agora**. Since 5 Dec 2026 the code lives in `Sandro-Gogaladze/agora`, and Cloud Run deploys from it; the earlier repo, `agora-agentic-commerce`, no longer deploys. Keep the repo name lowercase, because the deploy builds its image name from it. The Cloud Run project, service and URL still say `agent-ready-georgia`: renaming the service would change the URL, and with it the connector address in claude.ai and on the website. Some docs and server names still say "Agent-Ready Georgia"; renaming those is a to-do.

---

## 3. How it works

```
 OPERATOR (in Claude, on their laptop)                                   BUYER (in any Claude)
 "Make https://8000vintages.ge agent-ready"                              "A dry qvevri Saperavi under 50 lari,
        │                                                                 delivered in Tbilisi today"
        ▼                                                                          │
 ┌── Admin MCP (private) ─────┐  writes   ┌── data/ ─────────────┐  reads  ┌── Shop MCP (public, Cloud Run) ─┐
 │ analyze_site   read_page   │ ────────► │ recipes/<shop>.json  │ ──────► │ search_catalog     (text)       │
 │ save_merchant  save_recipe │           │ merchants.json       │         │ get_product        (text)       │
 │ test_recipe    start_import│ import ─► │ catalog/<shop>.json  │         │ get_merchant       (text)       │
 │ import_status  get_connection          └──────────────────────┘         │ show_products  ──► product cards│
 └────────────────────────────┘                                            │ create_checkout ─► shop's site  │
                                                                           └─────────────────────────────────┘
```

**The split: Claude does the judgment once per shop; code does the volume.** Claude decides what a product page is, what the labels mean and how the URL words translate. Code then reads thousands of pages the same way, politely.

### 3.1 Onboarding a shop (admin MCP, `src/admin/`)

The operator pastes a link into Claude (Claude Code in the project folder, or Claude Desktop with the local config). The admin server's instructions walk Claude through:

1. **`analyze_site(url)`**: reads robots.txt and the sitemap (or the homepage links if there's none), counts URL shapes, samples ~8 pages, checks for schema.org Product data (JSON-LD), finds spec label/value pairs and policy pages, and lists any crawlers the site blocks and its stated terms of use (Content-Signal). Returns the evidence plus a **draft recipe**.
2. **`read_page` → `save_merchant`**: Claude reads the delivery, terms and payment pages and saves the shop's facts (delivery prices and times, age rules, checkout, catalog language).
3. **`save_recipe`**: Claude fixes the draft (which URLs are products, English attribute keys, translated category words) and saves it.
4. **`test_recipe`**: dry run on a spread sample, with field coverage; Claude compares with the live pages.
5. **`start_import` → `import_status`**: imports every product page in the background, one page per second.
6. **`get_connection`**: how buyers connect.

### 3.2 Recipes (`data/recipes/<shop>.json`)

One JSON file describes one website: where its product pages are (sitemap or listing pages, include/exclude patterns, which URLs are category pages), which language version to read, which page labels map to which attributes, and how URL words become English categories (`tetri` → white, `mshrali` → dry). **No shop-specific code.** A new shop is a new recipe.

### 3.3 Importer and fetcher (`src/importer/`, `src/lib/`)

- The generic importer reads each page's **schema.org Product JSON-LD** first (price, currency, stock, SKU, brand, images), then its **spec table** (any markup: `dt/dd`, `th/td`, `…label/…value` classes), then the URL for categories.
- The **polite fetcher** obeys robots.txt (with a correct parser), waits 1 second between requests to a site, caches pages for 12 hours, and uses an honest bot name.
- Imports run in the background and save every 25 pages, so a half-done import is already searchable.

### 3.4 Shop MCP: what buyers' assistants use (`src/shop/`)

| Tool | Returns | Shown to the buyer |
|---|---|---|
| `search_catalog` | Matches across shops (text, filters: shop, category, price, in stock, attributes like `vintage <= 2020`) | Text only |
| `get_product` | Every field of one product | Text only |
| `get_merchant` | Delivery, payment, age rule, policies, catalog language | Text only |
| `show_products` | The final **3–5 picks**, plus each one's full details for Claude's recommendation | **Product cards with photos** |
| `create_checkout` | Per-shop summary: items, subtotal, delivery, age rule, links to pay on the shop's site | **Checkout card** |

- **Product cards** use **MCP Apps**, the official way for connectors to show interactive UI inside a Claude conversation. They show the photo, name, key details, price, stock, a "Top pick" label and a "View in shop" button. They follow Claude's light or dark theme.
- **The flow:** Claude researches in text, calls `show_products` once with its best picks, then writes a real recommendation *below* the cards (taste, aroma, how it's made, who each wine suits, top pick and why, delivery cost, how to buy).
- **Catalog language:** each shop records which language its imported catalog is in (8000 Vintages: English, Biblusi: Georgian). Claude is told, and an empty search returns a hint to retry in the right language.
- **No money moves.** Every tool is read-only. Checkout is a hand-off to the shop's own page.

### 3.5 Hosting

- `src/shop/http.ts`: stateless Streamable HTTP, no dependencies.
- The `Dockerfile` ships **only** the public shop server plus the catalog. The admin tools and importer never leave the operator's machine.
- Cloud Run builds the Dockerfile on every push to `main`.

---

## 4. Where everything lives

| What | Where | Notes |
|---|---|---|
| **Code** | GitHub, public: `Sandro-Gogaladze/agora`, branch `main` | Invite a teammate under Settings → Collaborators |
| **Local working copy** | `~/Desktop/agora` on Sandro's Mac | Includes local-only files: `CLAUDE.md`, `.mcp.json`, `archive/` |
| **Server** | Google Cloud Run: project `agent-ready-georgia-516009`, service `agent-ready-georgia`, region `europe-west1`, public access | Created under the **School** Google account's organization. Deploys from GitHub through a Cloud Build trigger |
| **Claude connector** | claude.ai → **Plugins → Add → Add custom connector**: name "Georgian Shops", URL `…run.app/mcp`, authentication **No sign-in** | Tools set to "Always allow" |
| **Local Claude setup** | `.mcp.json` in the project folder: `georgia-admin` + `georgia-shops` for Claude Code | Claude Desktop alternative: Settings → Developer → Edit Config |
| **Earlier prototype** | `archive/booking-prototype/` (local only) | The booking and payments version with a mock Georgian bank (NextGenPSD2) and a spending limit |
| **Project rules for sessions** | `CLAUDE.md` (local only) | Read automatically by Claude Code sessions in the folder |

---

## 5. How to use it

### 5.1 As a buyer, in Claude

1. Add the connector (section 4) and switch it on in a chat: **+ → Connectors → Georgian Shops**.
2. Ask, for example: *"Find me a dry Saperavi made in qvevri, under 50 lari, that can be delivered in Tbilisi today."*
3. Expect: a short research phase (collapsed), **3–5 photo cards**, then a recommendation. "View in shop" opens the wine on 8000 Vintages' site.
4. The first time, Claude may ask permission to show the app: **Allow** or **Always allow**.

### 5.2 Onboarding a new shop

In Claude Code in `~/Desktop/hackathon` (approve `georgia-admin` when asked): *"Make https://example.ge agent-ready."* Then check the tested sample against two live product pages yourself, run the import, then commit and push the new catalog file so Cloud Run picks it up. Full checklist: `docs/ADDING_A_MERCHANT.md`.

### 5.3 Commands (Node 22.18+; nothing to install)

```bash
node scripts/smoke.ts                                   # end-to-end check of the shop server
node src/shop/http.ts                                   # shop server over HTTP (PORT, default 8787)
node src/shop/local.ts --merchant 8000vintages          # shop server over stdio
node src/admin/server.ts                                # admin server over stdio
node src/importer/run.ts 8000vintages                   # full import with the saved recipe (~33 min)
node scripts/mcp-call.ts shop search_catalog '{"query":"saperavi qvevri","max_price":50}'
node scripts/mcp-call.ts admin analyze_site '{"url":"https://example.ge"}'
npx @modelcontextprotocol/inspector --cli <url>/mcp --transport http --method tools/list
```

### 5.4 Deploying a change

Commit and push to `main` → Cloud Run rebuilds (~2 minutes) → check `/health`. **If tools or their descriptions changed, remove and re-add the connector in Claude** (see gotcha 9.1).

---

## 6. The merchants

### 8000 Vintages: 8000vintages.ge (wine)

- CS-Cart shop, Georgian and English; imported in English (`?sl=en`).
- **1,442 wines** from 1,942 sitemap links: 500 were dead links (removed wines) or not products. 0 errors.
- Coverage: price 100%, grape 92%, vintage 91%; aroma, taste, colour, technology (qvevri or oak), region, alcohol, volume, and the sommelier's description.
- Delivery: Tbilisi 4.90 ₾, free over 250 ₾, 1–2 hours (orders after 23:45 go next day); regions by bottle count, 3–4 days. Alcohol: 18+.
- Quirks: the product page prints a raw debug dump of the product record (don't rely on it; worth telling the shop). Stock must come from JSON-LD, because the page text shows "Out of stock" for *other* wines.
- Details: `docs/merchants/8000vintages.md`.

### Biblusi: biblusi.ge (books, toys, stationery)

- Nuxt web app, Georgian only; imported through listing pages, because its sitemap's product links are malformed (`/biblusi.ge/products/…`).
- **200 items so far** (newest first): 76 books, 124 toys and other goods. Books are recognised by ISBN, publisher or book language. The full catalog is ~21,400 items, about 6 hours at 1 page per second.
- Delivery: Tbilisi 6 ₾, regions 8 ₾. Author isn't readable yet.
- Details: `docs/merchants/biblusi.md`.

### Survey of 16 Georgian shop sites (for the pitch)

Only **MORE is LOVE** (Shopify) and **winedelivery.ge** (Wix) publish an agent-ready UCP profile, both because of their platform. The rest have no agent checkout: Amelie (flowers; has llms.txt and full product markup), Lovely Roses (WooCommerce; blocks several AI crawlers in robots.txt), Materiel (fashion, WooCommerce), Piel, Naturale, 8000 Vintages, Biblusi, Flowers.ge, Madart, Veli, Zoommer, Extra, Chaos, Anouki.

---

## 7. Rules for anyone working on this

1. **No Claude, Anthropic or AI mentions in commits, PRs or code:** commit messages (no co-author lines or "generated with" footers), PRs, issues, code, comments, strings, tool descriptions, data. Use "shopping assistants", "agents", "the onboarding tool", "MCP clients". **Markdown docs may mention Claude** where the content is Claude-specific, like this file. Before every commit:
   `git grep -n -i -E 'claude|anthropic|\bai\b' -- . ':!data/catalog' ':!*.md' && echo STOP || echo ok`
   Local-only files (`CLAUDE.md`, `.mcp.json`, `archive/`) are listed in `.git/info/exclude`.
2. **Never invent product data.** Every field comes from the shop's page. Missing stays missing; anything inferred is marked.
3. **Be polite to shops:** robots.txt, 1 request per second, cache. No private or internal APIs without permission.
4. **No money handling.** The buyer pays on the shop's own site.
5. **Alcohol:** the 18+ rule travels with every wine checkout.
6. **Site knowledge lives in data** (recipes, merchant notes), not in code.
7. **Paths come from `src/lib/paths.ts`**, never the current folder (Claude Desktop starts servers from `/`).
8. **No dependencies** unless a milestone truly needs one.

---

## 8. Key decisions and why

| Decision | Why |
|---|---|
| **Shops' websites first** (not Instagram, not bookings) | Fully automatic from one link, structured data, real stock. Instagram blocks automated reading. Bookings need live calendars that small businesses don't have |
| **One recipe per site, generic importer** | Turns "write an importer per shop" into "paste a link". The judgment is Claude's; the repetition is code's |
| **MCP server, hosted** | Works in any MCP-capable assistant today. Browsing can't search 1,400 wines with exact stock in one call |
| **Hand the buyer to the shop's checkout** | No license or payment risk, and the shop keeps its customer and margin. Agent payment is the next stage |
| **Text research, cards only for final picks** | Cards on every search flooded the chat with 20 products and empty boxes. One `show_products` call keeps it to 3–5 cards, then advice |
| **Claude writes its recommendation first, cards last** | Cards alone aren't assistance, and the buyer should read the advice before the cards and basket. Claude reads each pick's details with get_product, writes the comparison, then calls show_products as the last step (28 Nov; before, the recommendation came after the cards) |
| **Photos stay with the buyer** | Wine photos are 200–900 KB each, too big to send to Claude (~150k-character result limit). The shop's tasting data is more useful |
| **Tell Claude each catalog's language** instead of a translation table | Claude adapts by itself if it has the facts. It only searched in Georgian because an early tool description told it to |
| **Admin tools stay local** | They write data and fetch arbitrary sites; publishing them needs a login first |
| **Private repo; no Claude or AI mentions in code and commits** | The team's choice for the hackathon. Markdown docs may mention Claude where it's Claude-specific |

---

## 9. Gotchas we hit (and fixed)

1. **Claude caches a connector's tool list.** After changing tools or descriptions, **remove and re-add** the connector; "Refresh" isn't enough. Symptom: old behaviour after a deploy.
2. **Cached view address.** Claude also remembers the card view's address. It now carries a hash of its design (`ui://georgian-shops/products-<hash>`), and the server answers older addresses with the current design. Without that we got *"Unable to reach Georgian Shops"*. The client caches the view's CSP with it, so the hash also covers the allowed image hosts: when the florists were added under the old address, their photos stayed blank in claude.ai (the cached CSP only allowed the wine and book hosts).
3. **Cropped photos in Safari.** A photo box based on `aspect-ratio` let the image stretch the box. Fixed with a fixed-height box and `max-width`/`max-height` images.
4. **The view must report its height.** In strict sandboxes the client library's automatic resize didn't fire, so the view now reports its size after every render.
5. **robots.txt parser bug.** Groups were merged when a site allowed `*` and then blocked specific crawlers (e.g. Lovely Roses), which falsely blocked us. Rewritten: proper groups, Allow and Disallow, longest match wins.
6. **Georgian searches on an English catalog returned 0.** Fixed with catalog-language instructions and an empty-search hint.
7. **Stale sitemaps.** About a quarter of 8000 Vintages' sitemap links are dead; they're skipped, not errors.
8. **Biblusi's sitemap is malformed.** We use listing pages instead.
9. **Google Cloud under a School account.** It worked, but school organizations can block billing or public services. Use a personal account if that happens.
10. **The browser pane blocks iframes by address** (`ERR_BLOCKED_BY_CLIENT`) when testing locally. The test host loads the view inline (`srcdoc`) instead.

---

## 10. What's next

In priority order for the hackathon:

1. **Before/after numbers** (the pitch's proof): run the frozen prompts in `eval/prompts.json` in Claude with the connector **off** (web browsing only) and **on**, 3 runs each. Record time, matches found, wrong facts, whether it reached a buy link.
2. **Demo readiness:** remove and re-add the connector so Claude has the latest instructions. In Cloud Run set **Minimum instances = 1** (no cold start), and set it back afterwards.
3. **Biblusi for the book demo:** import the children's section (or the full catalog overnight, ~6 h) so *"a children's science book in Georgian under 30 lari"* has real matches.
4. **Rename to Agora** in the docs, server names and pitch (optionally the repo and service).
5. **The "payable" part:** add-to-cart links agreed with shops, then agent payment over Georgian bank rails with a user-approved spending limit. The earlier mock-bank prototype in `archive/` is a starting point. Present it as roadmap unless built.
6. **More sources:** sites without structured data (Claude reads the page), Instagram and Telegram shops, WhatsApp catalogs.
7. **Daily refresh** (Cloud Scheduler or a scheduled import) instead of redeploying.
8. **Admin tools over HTTP behind a login**, so onboarding works from any Claude.
9. **Business model** for the pitch (open question): free listings now, then paid claimed listings and order notifications, or a small fee per order once agents pay.

---

## 11. Demo plan

About 2.5 minutes:

1. **Before.** Claude with web browsing, no connector: *"Find me a dry Saperavi made in qvevri, under 50 lari, that can be delivered in Tbilisi today."* Show the clock; it struggles to confirm price and stock.
2. **Paste a link.** In the onboarding chat: *"Make https://8000vintages.ge agent-ready."* Show the analysis, the recipe and the tested sample (the full import is done beforehand).
3. **After.** Same question with Georgian Shops on: research, **five photo cards**, a real recommendation, and Tbilisi delivery 4.90 ₾ in 1–2 hours. Click "View in shop".
4. **The numbers.** One slide: before vs after, plus "2 of 16 Georgian shop sites were agent-ready, both only because of their platform".

**Honest framing on stage:** "discoverable and shoppable today; agent payment is the next step." Don't claim agents can pay yet.

---

## 12. Code map

```
src/
  shop/        PUBLIC  tools.ts (5 buyer tools) · spec.ts (per shop or all, instructions) · view.ts (product cards)
                       http.ts (Cloud Run) · local.ts (stdio)
  admin/       PRIVATE server.ts (onboarding tools) · analyze.ts (site analysis, draft recipe)
  importer/            recipe.ts (generic recipe importer) · jobs.ts (background imports) · run.ts (terminal)
  catalog/             schema.ts (the contract) · store.ts (JSON files)
  mcp/                 rpc.ts (JSON-RPC, tools, resources, MCP Apps) · stdio.ts
  lib/                 http.ts (polite fetcher, robots.txt) · extract.ts (JSON-LD, spec tables) · paths.ts
data/          merchants.json · recipes/ · catalog/ (shipped with the deploy) · jobs/ (local)
docs/          HANDOVER (this file) · IDEA · PITCH · ARCHITECTURE · BUILD_PLAN · DEMO · HOSTING · ADDING_A_MERCHANT · merchants/
eval/          prompts.json (frozen before/after prompts)
scripts/       smoke.ts · mcp-call.ts
Dockerfile     public shop server only
```

---

## 13. How we got here

A short history, so nobody repeats dead ends:

1. **Started as bookings and payments** for tourism (guesthouses, wineries, guides): a booking MCP with a mock Georgian bank built to the national open banking profile (NextGenPSD2), and a user-approved spending limit enforced at the bank layer. Dropped as the focus because availability lives in owners' heads and real payment needs licensed partners. Kept in `archive/`.
2. **Moved to shops.** First Instagram (blocked for automated reading), then **shops' own websites**: open, structured and automatable.
3. **Surveyed 16 Georgian shop sites.** Only the Shopify and Wix ones were agent-ready. That's the gap.
4. **Asked "why not just let the assistant browse?"** The answer shaped the product: the value is the complete, exact, searchable index.
5. **Picked 8000 Vintages and Biblusi.** Hand-written importers came first, then the generic recipe importer and the **paste-a-link admin MCP**. Biblusi was onboarded by a separate live Claude session to prove the flow works.
6. **Restructured the repo** (public shop vs. private admin), set the **no-AI-mentions rule** for code and commits (later relaxed for Markdown docs), pushed to a **private GitHub repo**, and deployed to **Cloud Run** from the browser.
7. **Connected it to claude.ai** as a custom connector: real answers with exact prices.
8. **Added product cards (MCP Apps)**, then refined them from real use: no cropping, only the final 3–5 picks, cards at the end, cache-proof view address, catalog-language hints, and a written recommendation after the cards.
