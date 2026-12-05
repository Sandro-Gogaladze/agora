# Build plan

Tick boxes as you go. Each milestone ends with something you can show.

## M0 — Skeleton ✅

- [x] Polite fetcher (robots.txt, 1 request/s, cache)
- [x] Catalog format + file store
- [x] Shop MCP over stdio with 4 tools; per-merchant or all shops
- [x] Smoke test (`node scripts/smoke.ts`)

## M0.5 — Paste a link → MCP ✅

- [x] Admin MCP (`src/admin/server.ts`): analyze_site, read_page, save_merchant, save_recipe, test_recipe, start_import, import_status, get_connection, list_merchants
- [x] Generic recipe importer (no site-specific code) + background jobs with progress
- [x] 8000 Vintages onboarded through the admin tools: recipe saved, 1,942 product URLs, test sample 100% price/stock/grape
- [x] Biblusi onboarded through the admin flow in a live session: recipe with `discovery.listing` (its sitemap's product URLs are malformed), first 200 items imported
- [x] Search: weighted ranking + attribute filters (`{"vintage": "<=2020"}`)
- [x] Both servers pass the official MCP Inspector

## M1 — Full imports, clean data

- [x] 8000 Vintages: full import. About a quarter of sitemap URLs are 404 (removed wines); counted, not fixed.
- [ ] Biblusi: full import (raise `discovery.listing.max_pages` to 900, ~6 h at 1 page/s). 5,000 newest items imported on 28 Nov (2,113 books); 240 listing pages now.
- [x] Titles: stray leading punctuation removed (",კაშია"); 8000 Vintages gift certificates filed as `gift card`, not `wine`.
- [x] Biblusi: details table. `cover: "660"` was the shop's own page, not our bug; the importer never takes a known label as a value.
- [x] Biblusi: category. The shop also sells toys and stationery, so `category.by_attribute` gives `books` (978/979 ISBN, publisher or book language) or `other`.
- [ ] Biblusi: author (only the text of a `/author/<id>` link; the recipe can't read it yet).
- [ ] A quick report: products imported, % with price, % with stock, % with each attribute.

**Done when:** both catalogs are complete and the report numbers are on a slide.

## M2 — Test with a shopping assistant

- [x] Connect the shop MCP to an assistant as a custom connector (hosted URL) and run the main wine prompt: exact prices, delivery terms, cards, recommendation.
- [ ] Try every other prompt in `eval/prompts.json`.
- [ ] Improve tool descriptions where the assistant picks the wrong tool or filter.
- [x] Georgian ↔ English in search: each shop records its catalog language, the assistant is told, and an empty search returns a hint (no translation table needed).
- [ ] Run the **baseline**: the same prompts in an assistant with web browsing and no MCP. Record time, items found, wrong facts, whether it reached a product link.

**Done when:** the "after" beats the "before" on every prompt, and you have the numbers.

## M3 — Storage and freshness

- [ ] Move the catalog to SQLite (one file, `data/catalog.db`) if search gets slow.
- [ ] `npm run refresh`: re-import every shop; mark products not seen this run as gone.
- [ ] Faster refresh from category/listing pages (price and stock) instead of every product page.
- [ ] Block list for shops that opt out.

## M4 — Host it

- [x] The same tools over Streamable HTTP (`src/shop/http.ts`, no dependencies). Passes the MCP Inspector over HTTP.
- [x] Routes: `/mcp` (all shops) and `/m/<merchant>/mcp` (one shop), plus `/health` and `/`.
- [x] `Dockerfile` that ships only the public shop server + catalog.
- [x] Private GitHub repo.
- [x] Google Cloud Run service from the repo (browser only, see `docs/HOSTING.md`), added as a custom connector. Live at `https://agent-ready-georgia-360309906000.europe-west1.run.app/mcp`.
- [ ] Test from a second account or a phone: "it works for anyone, not just my laptop".

**Done when:** a judge can paste the URL into their own assistant and search wine.

## M4.5 — Product cards in the conversation ✅

- [x] MCP Apps view (`src/shop/view.ts`): photo cards, product detail, checkout summary; follows the host theme; opens shop links through the host
- [x] `show_products`: the final 3–5 picks, best first, shown below the research; search and product details stay text only
- [x] The assistant writes its recommendation first (from each pick's full details via get_product), then shows the cards and basket as the last step of the reply
- [x] Fixed-height photo box (no cropping in Safari); the view reports its own height
- [x] Content-hashed view address, and older addresses still answered (survives cached connectors)

## M4.7 — Shopping in the conversation ✅

- [x] Basket in the cards (+/−, subtotal, free-delivery progress, "Deliver to"), reported to the assistant as context
- [x] Checkout from the cards: the order summary appears in place
- [x] Live check: `create_checkout` and `check_availability` re-read the shop's page now (price changed / sold out / ✓ confirmed)
- [x] Delivery worked out per city and Tbilisi district, English or Georgian (per-bottle tiers, countrywide rules, district prices), arrival estimate in Tbilisi time, grand total across shops
- [x] 18+ checkbox before alcohol links unlock
- [x] WhatsApp order draft for florists that take orders there, with a form for address, time, recipient and card text
- [x] Reasons on cards, compare table, suggestion chips that continue the chat, fullscreen browse with filters
- [x] Photos through a resizer (≈6 KB instead of ≈500 KB), with the original as fallback

## M4.8 — Paying from a bank account (test bank) ✅

- [x] Signed checkout per shop (`pay.token`): the amount comes from what the buyer saw, never from the conversation
- [x] `start_payment` / `get_payment_status`, with one order per checkout, age and delivery-detail checks
- [x] Test bank in NextGenPSD2 shape: approval page, test accounts (one with a low balance), test code, expiry, the shop's account and the orders it received
- [x] Cards: delivery form, "Pay with your bank app", waiting / paid / not paid states, TEST MODE badge
- [x] The rail: our payment page (`/pay/<order>`: choose a bank), the bank's approval, back to `/pay/<order>/done`; banks behind one interface; NextGenPSD2 client for real banks, tested against the test bank's API
- [ ] Real provider (Flitt open banking, or our own payment-initiation registration with the NBG), a database for orders, merchant order notifications

## M5 — Language and smarts

- [ ] Biblusi: `title_en` and English categories, translated at import time and marked `source.method: "inferred"`.
- [x] Search across scripts and typos: Georgian script is transliterated (საფერავი = Saperavi, ქვევრი = qvevri), near-misses match (saperavy), rare words weigh more than common ones, numbers match whole (50 ≠ 750ml); `sort`, `offset`, `total` and facets for browsing.
- [ ] Wine: normalise grape and region spellings in the data itself (Saperavi/საფერავი, Kakheti/კახეთი).
- [x] Read product pages that have no structured data: recipe `page` patterns (regexes on the HTML), first used for Sulakauri Publishing (1,786 items, author/translator/series/ISBN). Admin `read_page` has `html_around` for writing them.
- [x] Book cover type as category words (`hardcover`, `paperback`) for both book shops; "plush" no longer matches softcover books, "poetry" no longer matches dictionaries.

## M6 — Demo

- [ ] Final before/after run: 3 times each prompt, all results kept.
- [ ] Rehearse `docs/DEMO.md`. Record a backup video.

## Later (roadmap slide)

- Add-to-cart links (check with each shop), then the assistant placing the order itself
- Shops claim their listing; order notifications
- Self-serve onboarding for shop owners
- Instagram and Telegram shops
- The admin tools over HTTP, behind a login
