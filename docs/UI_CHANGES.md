# UI and shopping-experience changes (28 Nov 2026)

Handoff for the session that merges and fixes this work. It covers everything the buyer sees in the chat (the MCP App "product view") and the server changes the view depends on.

**State when written:** none of this is committed or deployed. The live connector (Cloud Run, rebuilt on every push to `main`) still serves the old cards. Everything below passes `node scripts/smoke.ts` and `node scripts/smoke.ts --live`, and was clicked through in a browser with `scripts/view-harness.html`. It has **not** been tried in a real chat client yet (see "Known issues").

---

## 1. What the buyer gets now

| Before | Now |
|---|---|
| 3–5 photo cards with "View in shop" | Cards with a **reason per pick** ("Best value qvevri"), **Add to basket** with +/−, "View in shop ↗", "Why this?" |
| One layout | **Cards / Compare** switch: side-by-side table, differing rows bold, lowest price marked |
| Conversation stops at the cards | **Suggestion chips** under the cards continue the chat with one tap |
| Only the 3–5 picks | **"See all 192 →"** opens a **fullscreen browse** with search (any language), shop, sort, price, in-stock and category filters |
| No basket | **Basket bar**: item count, subtotal, free-delivery progress ("Add 196.65 ₾ more at 8000 Vintages for free delivery in Tbilisi"), "Deliver to" city, **Checkout** |
| Checkout = a list of links, the assistant had to be asked | **Checkout inside the cards**: the order summary replaces the cards in place, with "← Back" |
| Prices as last imported | **Live check** on the shop's own page per item: "✓ In stock at this price on 8000vintages.ge, checked 16:54", or "Price now 27.00 ₾ (was 25.10)", or "Sold out" |
| Delivery = the shop's rules as text | Delivery **priced for the buyer's city or Tbilisi district** (English or Georgian), **arrival estimate** ("arrives today by 18:56"), free-delivery gap, **grand total across shops** |
| 18+ was a line of text | **"I'm 18 or older" checkbox** that unlocks the buy buttons for alcohol shops |
| Florists: open the product page | **"Order on WhatsApp"**: opens the florist's chat with the order already written (items, links, address, time, recipient, card text); a small form rewrites the message |
| 500 KB PNG photos, 2 of 5 blank for seconds | Photos through a resizer (≈6 KB), loaded at once for picks, lazily in browse; falls back to the original |
| "nullnull", clipped buttons, 4 + 1 orphan card | Fixed; 5 picks are one sideways-scrolling row (next card peeks on phones) |

---

## 2. Files

| File | Status | What changed |
|---|---|---|
| [src/shop/view.html](../src/shop/view.html) | **new** | The whole view (HTML, CSS, JS). Moved out of `view.ts` so the page code needs no escaping. |
| [src/shop/view.ts](../src/shop/view.ts) | rewritten | Reads `view.html`, injects the app-client URL (`__APP_CLIENT__`), hashes it into the resource URI, adds `https://wsrv.nl` to the CSP `resourceDomains`. |
| [src/shop/checkout.ts](../src/shop/checkout.ts) | **new** | `buildCheckout`, `quoteDelivery`, `arrivalEstimate`, WhatsApp draft. |
| [src/shop/live.ts](../src/shop/live.ts) | **new** | `checkLive` / `checkLiveAll`: re-read a product page through the polite fetcher (5-minute cache) with the shop's recipe; 9 s budget. |
| [src/shop/search.ts](../src/shop/search.ts) | **new** | `searchProducts`, `fold`: multilingual, typo-tolerant search with sort, paging, totals and facets (written by a helper agent; see §6). |
| [src/shop/tools.ts](../src/shop/tools.ts) | changed | `search_catalog` now calls `searchProducts`; `show_products` takes `reasons`, `layout`, `search`; new `check_availability`; `create_checkout` calls `buildCheckout`. The old `score`, `mixShops`, `attrMatches`, `tokens` and the `termMatchers` import are **removed** (their rules live in `search.ts`). |
| [src/shop/spec.ts](../src/shop/spec.ts) | changed | `check_availability` title; `openWorldHint: true` for tools marked `openWorld`; version 0.5.0; instructions mention reasons, `search`, compare, the basket, checkout details and `check_availability`; catalog-language line softened. |
| [src/catalog/schema.ts](../src/catalog/schema.ts) | changed | `DeliveryRule.price_by_items?: { up_to, price_gel }[]` |
| [src/catalog/store.ts](../src/catalog/store.ts) | changed | `loadCatalog` caches parsed files by mtime+size and returns the same arrays (search index is keyed by product object). |
| [src/importer/recipe.ts](../src/importer/recipe.ts) | changed (1 line) | `cleanTitle` strips leading `, . ; :` (",კაშია"). |
| [data/merchants.json](../data/merchants.json) | changed | 8000 Vintages "Regions of Georgia": `price_by_items` tiers (1–6 = 15 … 31+ = 90). **Only this hunk is mine**; the Songflowers area edit in the same file is the other session's. |
| [data/recipes/8000vintages.json](../data/recipes/8000vintages.json) | changed | `category-60` (gift certificates) → `["other", "gift card"]` instead of `wine`. |
| [data/recipes/biblusi.json](../data/recipes/biblusi.json) | changed | `max_pages` 40 → 240; notes updated. |
| [data/catalog/8000vintages.json](../data/catalog/8000vintages.json) | changed | Categories and titles re-derived from the recipe without fetching: gift cards fixed, 13 titles' double spaces cleaned. |
| `data/catalog/biblusi.json` | **pending** | A 700-item import runs in an isolated copy: `/private/tmp/claude-501/-Users-sandrogogaladze--claude-spares-spare-b8paw9/b7151dba-cb35-4470-92ba-611a28aa07ec/scratchpad/import-run/data/catalog/biblusi.json` (log next to it, `import-biblusi.log`). Copy it over `data/catalog/biblusi.json` when the log says `done`. It was run outside the repo because the importer saves partial files every 25 pages. |
| [Dockerfile](../Dockerfile), [.dockerignore](../.dockerignore) | changed | Image now also copies `src/importer`, `data/recipes` (for live checks) and `data/vocab`. |
| [scripts/smoke.ts](../scripts/smoke.ts) | rewritten | 15 pass/fail checks; `--live` adds live page checks. Exit code 1 on failure. |
| [scripts/view-harness.html](../scripts/view-harness.html) | **new** | Test host for the view (see §8). |
| [docs/ARCHITECTURE.md](ARCHITECTURE.md), [docs/BUILD_PLAN.md](BUILD_PLAN.md), [docs/DEMO.md](DEMO.md) | changed | Tool table, interactive cards section, new M4.7 milestone, demo beat "3b. Buy, in the chat". |

---

## 3. The view, feature by feature (`src/shop/view.html`)

All rendering goes through `draw()`, which picks a view from `S.view.kind`: `message`, `picks`, `checkout`, `browse`, `product`. `go(v)` switches view and remembers the previous one; `back()` returns. `showResult(result)` decides the view from a tool result: `checkouts[]` → checkout, `results[]` → picks, `id + price` → product.

### Host capabilities and fallbacks

The view asks the host what it supports (`app.getHostCapabilities()`, `availableDisplayModes`) and hides what it can't do:

| Capability | Used for | Without it |
|---|---|---|
| `serverTools` (`tools/call` via `app.callServerTool`) | Checkout in the cards, browse, the WhatsApp details form | "Checkout" sends a chat message instead (if `message` is available); no "Browse"/"See all" button; no details form |
| `message` (`ui/message` via `app.sendMessage`) | Suggestion chips, "Why this?" | Chips and "Why this?" are hidden |
| `updateModelContext` (`ui/update-model-context`) | Telling the assistant the basket and the opened order | Nothing is reported; the assistant only knows what the buyer types |
| `availableDisplayModes` includes `fullscreen` | Browse opens fullscreen | Browse opens inline |
| `openLinks` (`ui/open-link`) | Every shop link and the WhatsApp link | Falls back to `window.open` |

### Cards (`card()`, `picksView()`)
- Header: heading, shop names, "N matches in all" (from `search.total`), Cards/Compare switch, "See all N →" or "Browse →".
- Each card: "Top pick" badge on the first, photo (click opens the shop), **reason** in accent colour (`result.reason`), title (2 lines), meta (brand + 3 key details), price, stock badge, "Add to basket" or a −/N in basket/+ stepper, "View in shop ↗", "Why this?".
- Out-of-stock cards show "Sold out" instead of the basket button.
- Layout: `.row-cards`, one row, `grid-auto-columns: minmax(158px, 1fr)`, sideways scroll with snap.

### Compare (`compare()`)
- Switch in the header, or `show_products({ layout: "compare" })`.
- Columns = picks; rows: photo + title, Price (lowest marked "lowest"), Why (reasons), Shop (bold if they differ), Stock, then every attribute in a fixed order (grape, region, vintage, colour, technology, taste, aroma, alcohol, volume, … publisher, year, language …), with `—` where a pick has none. Rows where the values differ are bold; identical rows are muted. Last row: add-to-basket buttons. The first column is sticky when the table scrolls sideways.

### Suggestion chips (`chips()`)
Shown under picks when `message` is supported. Always: "Something cheaper", "More like the top pick"; with 2+ picks "Compare the top two"; wine "What food goes with these?"; flowers "Can it arrive today?"; books "Who is it for?". Each sends a full English sentence as the buyer's message.

### Basket (`basket`, `setQty()`, `basketBar()`, `tellModel()`)
- State: a `Map` of `{ id, merchant_id, shop, free_over, title, price, image, url, qty }`, quantity 1–99.
- Saved to `localStorage["georgian-shops-basket"]` and broadcast on a `BroadcastChannel` of the same name, so several card views in one conversation share it **when the sandbox allows storage** (all wrapped in try/catch).
- Bar (on picks, browse and product views only): "Basket · N items", shops, subtotal, a free-delivery progress bar and line (Tbilisi only, using `merchants[id].free_over_gel` from `show_products`), "Deliver to" select (Tbilisi, Batumi, Kutaisi, Rustavi, Gori, Zugdidi, Telavi, Mtskheta, "Other region of Georgia" → sent as "regions of Georgia"), "Clear", "Checkout".
- Every change is reported to the assistant 500 ms later: "The buyer's basket in the product cards: 2 × … [id] at 25.10 ₾; … Subtotal … Deliver to: Tbilisi. To buy, call create_checkout with these ids and quantities." plus `structuredContent: { basket, delivery_area }`.

### Checkout in the cards (`checkoutBasket()`, `tellCheckout()`)
"Checkout" → button shows "Checking…" → `create_checkout({ items, delivery_area })` through the host → the order summary replaces the cards (with "← Back") → the assistant is told the per-shop totals, arrival and grand total.

### Order summary (`checkoutView()`, `shopBlock()`, `liveLine()`)
Shown both for the in-card checkout and when the assistant calls `create_checkout` itself.
- Header "Your order", "Prices and stock checked on the shops' own sites · 16:56".
- Red box "Can't be bought right now" for `problems[]`.
- Per shop: name and host; each line with thumbnail, title, "2 × 25.10 ₾ = 50.20 ₾", the live line (✓ green / price changed amber / sold out red / "Couldn't check live (reason)" grey), and "Open".
- Items, Delivery (shop's area name · "arrives today by 18:56 (estimate)", cost or "to confirm" with the shop's note), free-delivery progress ("Add 199.80 ₾ more for free delivery"), Total ("without delivery" if unknown), "Other delivery options" (collapsed).
- Alcohol: "I'm 18 or older (8000 Vintages sells alcohol)" checkbox; until ticked, "Open" and "Buy on …" are disabled. State is per view (`S.ageOk`), not saved.
- Buttons: "Buy on <shop>" (one item) / "Open all N on <shop>" (opens each link in turn), and for WhatsApp shops "Order on WhatsApp" (green).
- WhatsApp shops: "Add delivery details" form (address, when, recipient's name and phone, card text, note), open by default unless the assistant already passed details. Submitting re-runs `create_checkout` with `verify: false`, **keeps the earlier live checks**, redraws, and flashes "Message updated…". "Message to <shop>" shows the exact text.
- With 2+ shops: a grand-total box (items, delivery, "plus X to confirm", grand total).
- Footer: "Nothing is ordered or charged here: you finish and pay on each shop's own site, or by sending the WhatsApp message."

### Browse (`openBrowse()`, `runBrowse()`, `browseView()`, `closeBrowse()`)
- Opens from "See all N →"/"Browse →"; asks for fullscreen (`app.requestDisplayMode({ mode: "fullscreen" })`), adds `.full` to `<html>`.
- Prefilled from `show_products.search` (query, shop, category, prices) or, if absent, the picks' single shop.
- Toolbar: search box ("Search, in any language: saperavi, საფერავი, roses…", 350 ms debounce), shop select (names of every shop in the facets), sort (Best match, price low/high, oldest/newest vintage), min/max price, in-stock checkbox; category chips from `facets.categories` with counts (toggle).
- Results: a grid of the same cards (lazy photos), "Show more" pages with `offset` (24 per page), "N matches · also matched saperavy → saperavi".
- Stale responses are dropped (`browseSeq`). "Done" or the host leaving fullscreen (`onhostcontextchanged` with `displayMode: "inline"`) returns to the picks.

### Photos (`thumb()`, `img()`)
`https://wsrv.nl/?url=<original>&w=340&h=340&fit=inside&we&output=webp&q=82` (120 px for checkout lines, 180 px in compare). On error the `<img>` switches to the original URL. Picks load eagerly; browse loads lazily. Every image load re-reports the height.

### Loading, size and theme
- `ontoolinput`: spinner with "Getting your picks ready…" or, for checkout (`arguments.items`), "Checking prices and stock on the shops' own sites…".
- `reportSize()` after every draw and image load (skipped in fullscreen).
- Theme: host variables, fonts and light/dark via `applyDocumentTheme`, `applyHostStyleVariables`, `applyHostFonts`; CSS fallbacks for hosts that send none (new tokens: `--bg`, `--warn`, `--accent`, `--inv-bg`, `--inv-fg`).
- All times are 24-hour.

---

## 4. Server ↔ view contract

### `show_products` input (new fields)
`reasons: string[]` (same order as `ids`, ≤ 80 chars kept), `layout: "cards" | "compare"`, `search: { query, merchant_id, category, min_price, max_price, in_stock_only }`.

### `show_products` result
```jsonc
{
  "picks": true, "heading": "…", "layout": "cards", "count": 5,
  "results": [{ "id", "merchant_id", "title", "brand", "category", "price": { "amount", "currency" }, "in_stock",
                "details", "url", "image", "reason", "attributes", "description", "price_read_at" }],
  "shops": { "8000vintages": "8000 Vintages" },
  "merchants": { "8000vintages": { "name": "8000 Vintages", "free_over_gel": 250, "age_restricted": true } },
  "search": { "query": "saperavi qvevri", "max_price": 50, "total": 192 },   // only if the assistant passed `search`
  "next": "…instructions for the written recommendation…"
}
```

### `create_checkout` input (new fields)
`delivery_area` (city or "Vake, Tbilisi", English or Georgian), `deliver_at`, `recipient: { name, phone, address }`, `card_message`, `note`, `verify` (default `true`).

### `create_checkout` result
```jsonc
{
  "checkouts": [{
    "merchant_id", "merchant", "website", "status": "requires_escalation",
    "items": [{ "id", "title", "quantity", "unit_price", "line_total", "url", "image",
                "live": { "status": "confirmed|price_changed|out_of_stock|not_checked", "checked_at", "source", "was", "reason" } }],
    "subtotal": { "amount", "currency" },
    "delivery": { "area", "cost_gel": 4.9, "cost_note", "eta", "arrives": "today by 18:56", "free_over_gel", "free_delivery_gap_gel", "note", "other_options": [] },
    "total": { "amount", "currency", "delivery_included" },
    "age_restricted": { "min_age": 18, "note" }, "requires_age_confirmation": true,
    "payment": [], "continue_urls": [], "cart_url",
    "whatsapp_order": { "url": "https://wa.me/…?text=…", "phone", "text" },
    "instructions": "…"
  }],
  "totals": { "items", "delivery", "total", "currency", "delivery_to_confirm": ["Camellia"] },
  "problems": [{ "id", "title", "reason" }],
  "checked_live": true, "prepared_at": "ISO", "request": { "delivery_area", "deliver_at", "recipient", "card_message", "note" },
  "next": "…"
}
```
Rules in `checkout.ts`: repeated ids are merged (max 99); items sold out live (or out of stock in the catalog when not checked live) go to `problems`; if nothing is left it throws `OUT_OF_STOCK`. The live price is used when the check succeeded.

Delivery (`quoteDelivery`): whole-word place matching in either script (`hasPhrase`; so "Lisi" ≠ "Tbilisi", "ბათუმში" = Batumi); the rule naming the city or district wins, preferring a plain one over express, exact time, outskirts or pickup; an unnamed city other than Tbilisi falls back to the countrywide rule (region, other cities, whole country, all of Georgia); `price_by_items` tiers by total quantity; `min_order_gel` (a shop that delivers only orders of at least that much) gives `below_minimum_gel` and a warning line in the order summary; a district's "from" price is read from the rule's note (FlowerStore's district list) and labelled "typical price for this district; the shop confirms it"; `free_over_gel` gives 0 or the gap.

Arrival (`arrivalEstimate`, Asia/Tbilisi): reads "N–M hours/minutes", "N–M working days" (skips weekends), "same day", and a cutoff "after/before/until HH:MM" from the rule's `eta` + `note`. These are estimates from the shop's own words.

WhatsApp (`whatsappDraft`): first `order_channels` entry of kind `whatsapp`; English if the shop's `languages` include English, else Georgian; product links decoded to readable Georgian; the area is appended only where the address doesn't already say it; ends with "(sent via Agent-Ready Georgia)".

### `check_availability` (new tool)
`{ ids: string[] (≤ 8) }` → `{ checks: [{ title, url, id, status, price, catalog_price, in_stock, checked_at, source, reason }] }`. No UI. Marked `openWorldHint: true` (as is `create_checkout`).

### `search_catalog` result (new fields)
`total`, `offset`, `facets: { price: { min, max } | null, categories: [name, count][], shops: [id, count][] }`, `also_matched` (query word → spellings or translations used), `shops` now names every shop in the facets. New inputs: `sort`, `offset`.

---

## 5. What the assistant is told (`spec.ts` instructions, tool descriptions)

- `show_products`: pass a short reason per pick and the search used; use `layout: "compare"` when the buyer asks to compare; the buyer sees a compare switch and a basket.
- `create_checkout`: call it with the items and the city (ask if unknown; for flowers also when, recipient and card text); it checks live, quotes delivery and arrival, totals across shops, and hands off to the shop or a WhatsApp order. The buyer may also check out in the cards, and the assistant then gets the basket as context.
- `check_availability` answers "is it still in stock?".
- Search understands English and Georgian in either script and small typos; the catalog language still works best.
- `show_products.next` mentions the basket and compare; `create_checkout.next` asks to state total, arrival and how to finish, and flags price changes, problems, a free-delivery gap ≤ 60 ₾ and the 18+ rule.

---

## 6. Search (`src/shop/search.ts`), as it affects the UI

- `fold()`: lowercase, accents stripped, Georgian → Latin (national system), then q→k, y→i, ph→p, th→t, f→p, c→k (not "ch"), doubled letters collapsed. საფერავი = Saperavi, ქვევრი = qvevri, Harry = ჰარი.
- Stemming: English plurals, Georgian case/plural endings. Numbers match whole tokens; numbers next to price words ("under 50", "100 ლარამდე") are ignored.
- Bilingual word list built in (wine, books, toys, general words) + `data/vocab` entries on **tagged** products only (`source.derived`), so "roses" doesn't find rosé.
- **Fix made during review:** a Georgian query word that contains a vocabulary word (რქაწითელი contains წითელ "red", მწვანე is "green") was blocked on untagged (English) catalogs. It now matches there when the **whole** transliterated word matches (Rkatsiteli, Mtsvane), but not a bare stem (ვარდ ≠ Vardzia).
- Typos: only for a word with no hit at all; edit distance 1 (4–7 letters) or 2 (8+), same first letter.
- Ranking: rarity × field weight (title 3, facets 2, description 1), coverage², at least half the query's weight must match; ties → in stock, richer data, nearest to the middle of min/max (or the median). Shop mixing (60% of the best score, round-robin) before paging.
- About 2.5 ms a query after a 43 ms first call (index build).

---

## 7. Deploy changes

The Docker image now includes `src/importer` and `data/recipes` (live checks parse the shop's page with its recipe) and `data/vocab`. Cloud Run's container file system is writable, so the fetcher's cache works there. Live checks need outbound internet from Cloud Run (default: allowed).

---

## 8. How to test

```bash
node scripts/smoke.ts          # 15 checks, catalog only
node scripts/smoke.ts --live   # plus live checks on the shops' pages
```

The view without a chat client:

```bash
PORT=8787 node src/shop/http.ts
cd scripts && python3 -m http.server 8765
# open http://localhost:8765/view-harness.html  (append #https://<host>/mcp to test another server)
```

The page renders three scenarios (5 wines with reasons; flowers in compare; wine + book + flowers checkout to "Vake, Tbilisi") and acts as the host: it grants `serverTools`, `message`, `updateModelContext`, `openLinks` and fullscreen, proxies tool calls, and logs messages, context updates and opened links in the dark box (bottom right; `window.__log` holds them all). **`view.html` is read when the server starts: restart the server after editing it.**

Checked so far: adding/removing items, basket bar and context updates, checkout in the cards (live ✓ on 8000vintages.ge, biblusi.ge, lilatflowers.ge), the 18+ gate, the WhatsApp form and link, compare, browse (Georgian query, filters, Done), and 375 px width.

---

## 9. Known issues and things to verify (start here)

**Not yet verified in a real chat client**
1. Which capabilities claude.ai actually grants (`serverTools`, `message`, `updateModelContext`, fullscreen). If one is missing, its feature hides itself; confirm nothing looks broken when that happens (e.g. no Checkout button when neither `serverTools` nor `message` is available).
2. Whether the sandbox allows `localStorage`/`BroadcastChannel`. If not, each card view has its own basket and a new `show_products` starts empty.
3. Whether the CSP with `https://wsrv.nl` is accepted, and that the fallback to original photos works if not.
4. "Open all N" opens links one after another; the host may block or confirm each.
5. Fullscreen sizing on mobile, and leaving fullscreen with the host's own close button.

**Behaviour to review**
6. Chips and form labels are English only; `hostContext.locale` could pick Georgian.
7. ~~Compare shows raw attribute keys when a shop's keys are Georgian (e.g. Songflowers' `რაოდენობა`).~~ **Fixed (§11):** those pairs were option-picker text; the Songflowers and Camellia recipes now take none (Camellia keeps `height`). Flowers show the English tags (flowers, colours, arrangement, stems, occasion).
8. The free-delivery hint in the basket bar only uses the Tbilisi threshold.
9. Arrival estimates and district prices are parsed from the shop's free text; any new wording in `merchants.json` may not parse (then nothing is shown, not a wrong value).
10. The WhatsApp link carries the address, phone and card text in its URL. By design, the buyer opens it and presses send themselves.
11. The age-gate tick is per view and resets on redraw from a new result.
12. `create_checkout` with `verify` on adds about 1–3 s (one request per second per shop host); the view shows a spinner meanwhile.

**Search weak spots** (from the helper's report)
13. No phrase detection: "dry" also matches semi-dry; "fairy tale" is two words.
14. On untagged Georgian catalogs a stem like ვარდ also matches ვარდისფერი (pink).
15. Georgian words whose stem changes when inflected (ზღაპარი → ზღაპრის) need forms in the word list.
16. Typos are only tried for words with no hit; price sort ignores currency.
17. Flower synonyms now live in two places: the built-in list in `search.ts` and `data/vocab/flowers.json`. Move the built-in list into `data/vocab` files (wine, books) later.

**Data**
18. ~~Biblusi: 700-item catalog waiting in the scratchpad copy (see §2)~~ **Done (§11):** 700 items in `data/catalog/biblusi.json` (293 books). Toys still fall under `other` (no category data on the pages).

---

## 10. Merge notes with the other session

- `tools.ts`: the other session's `score()`, `mixShops()` and `termMatchers` use were **replaced** by `searchProducts()`. Their rules are kept inside `search.ts`: vocabulary only on tagged products, shop mixing among strong matches. Port any later change to the old `score()` into `search.ts`.
- `search.ts` imports only `allVocabs()` from `src/catalog/vocab.ts` (already committed in `d602d69`); it needs none of the other session's uncommitted edits.
- `data/merchants.json` has edits from both sessions: only the 8000 Vintages `price_by_items` block is from this work.
- `src/importer/recipe.ts` `cleanTitle` (the other session's function) gained one line stripping leading punctuation.
- Commit message rule (CLAUDE.md): no "Claude", "Anthropic" or "AI" in commits or code, no `Co-Authored-By`. Run the `git grep` check before committing.

---

## 11. Merge and review (28 Nov, evening)

What the merging session changed and checked after this handoff.

**Merged**
- `search.ts` keeps the vocabulary rules from the old `score()`, plus three fixes found by running 20 buyer prompts against it:
  - **"roses" found rosé wines.** On untagged products a vocabulary word was confirmed by its stem ("rose"). Latin words are now confirmed as typed ("roses"); Georgian words keep the stem, because their endings change.
  - **"iphone 16" returned bouquets of 16 roses.** A product must now match at least one real word of the query, not just a number. "16 roses", ISBNs and "saperavi 2019" still work.
  - **"peony-like" counted as peony.** `entryHit` matched the English key as a plain substring; it now uses only the vocabulary's patterns (which also match the English tag names).
- `data/vocab/flowers.json`: "peony-like" (პიონისებ…, peony-like/-shaped) excluded; the other Georgian spelling პეონ… added; "dried" only as "dried flowers".
- `data/merchants.json`: both edits kept: the 8000 Vintages `price_by_items` tiers and Songflowers' area "Tbilisi and all of Georgia" (its page: 10 ₾ anywhere in Georgia).

**Fixed**
- The order summary wrapped amounts on phones ("6.00" / "₾" on two lines): `.sum` values no longer wrap.
- `scripts/view-harness.html` had no mobile viewport tag, so a 375 px test rendered at 980 px. Added.
- Junk attributes from option pickers (Songflowers `რაოდენობა`, Camellia `size`): a recipe with `"attributes": {}` now takes no label/value pairs (before, an empty map meant "take all"). Both shops re-imported from the fetcher's cache.
- Biblusi: the 700-item catalog is in the repo.
- **Florist photos were blank in claude.ai** (seen live, 28 Nov): the client caches the view *with its CSP* under its address, and the address was a hash of the HTML only, so adding the florists' image hosts didn't change it. The address now hashes the HTML and the allowed sites (`view.ts`).

**Checked, all passing**
- `node scripts/smoke.ts` and `--live`.
- 20 buyer prompts (flowers, wine, books, cross-shop, checkout), each answer checked against the catalog and merchant data.
- In the harness: basket +/−, the basket bar and its free-delivery gap, checkout in the cards (live ✓, Tbilisi 4.90 ₾ arriving "today by 19:16"), the 18+ gate, the WhatsApp form and message (address, time, recipient, card text), compare, See all → browse (Georgian query, filters) → Done, and 375 px width.
- Florist delivery for Vake (English and Georgian), Batumi, Kutaisi and Rustavi at 10:00, 15:00, 19:30 and 22:30: prices and same-day cutoffs match the shops' pages (Amelie same-day until 20:00, Songflowers before 14:00, FlowerStore and Camellia 24/7).

**Still open**
- §9.1–5: only a real chat client can tell (capabilities, storage, CSP, opening links, fullscreen).
- Late-night estimates where the shop's hours aren't in the delivery rule: Monta&Go at 22:30 says "by 01:30" (it delivers until 01:00); Lilat at 22:30 says "by 23:30" (its delivery hours aren't stated; branches close at 22:00).
- Typo tolerance can mislead: "wreath" (no hit) matches "wheat" in a bouquet description.
- The WhatsApp message ends "(sent via Agent-Ready Georgia)"; the product is now called Agora.

- **Text first, cards last** (asked by the user, 28 Nov): the instructions, the `show_products` and `create_checkout` descriptions and their `next` notes now have the assistant research, read each pick with `get_product`, write its whole answer, and call `show_products` (or `create_checkout`) as the last step, so the cards, basket and order summary appear below the text. A chat client draws a tool's view where the call happens; the view itself didn't change.

- **Wine shops and the Shopify feed** (28 Nov): Wine Store Orbeliani, Wineland and WineDelivery.ge imported through product markup; Alcozon (841 products) through its Shopify feed (`src/importer/shopify.ts`), with live checks on `/products/<handle>.js`. JSON-LD images given as `ImageObject.contentUrl` (Wix) are now read, with `og:image` as fallback. `DeliveryRule.min_order_gel` added (Alcozon: 50 ₾); checkout reports `below_minimum_gel`, the summary shows it in amber, and the assistant is told to mention it.

---

## 12. Easier for buyers (28 Nov, late)

Goal: a buyer who has never seen this should understand the cards and the order at a glance, and the assistant's answer should be short and plain.

**Cards** (`view.html`)
- Every card says **"Sold by <shop>"**. With picks from 5 shops, the buyer couldn't tell who sells what before.
- One link per card, "View in shop ↗". "Why this?" is gone: the reason line on the card and the assistant's text already say why.
- The brand is left out of the detail line when the title already contains it.
- "In stock" is plain green text; "Out of stock" keeps its badge.
- Header: "5 picks from 5 shops · 365 matches in all" instead of a list of five shop names.
- At most 3 suggestion chips, the same for every kind of product: "Which one should I choose?", "Can it arrive today?", "Cheaper options".
- While the basket is empty, one line under the cards explains it: "Add to basket to see delivery and the total. Nothing is charged here: you pay on the shop's own website."
- Basket bar: "Your basket · N items / from <shop>", "Empty basket", and **"Review order →"** instead of "Checkout" (which sounded like paying).
- Keyboard focus is visible (`:focus-visible`).

**Order summary**
- A "Nothing is bought yet." line at the **top** says how to finish: press "Buy at <shop>" and pay there, or, for several shops, "you pay each shop separately". The old small print at the bottom is gone.
- One buy button per shop: "Buy at <shop> ↗" / "Open N items at <shop> ↗". The per-item "Open" only shows when a shop has 2+ items.
- A disabled buy button says why: "Tick the box above to continue" (18+).
- Failed live checks no longer show technical reasons ("the shop answered 503"); the buyer sees "Couldn't check <site> just now; price from <date>" (the reason stays in the tooltip).
- Below the shop's minimum, only that message shows (not also the free-delivery bar).
- "to confirm" → "Shop will confirm"; "Grand total" → "Total for all shops" + "Paid separately to each shop."

**What the assistant is told** (`spec.ts`, `tools.ts`, `checkout.ts`)
- Write in the buyer's language (Georgian buyers get Georgian script), card reasons and heading too.
- Plain words for a non-expert; explain a specialist term once.
- Nothing in the instructions, tool descriptions or cards assumes a kind of product (wine, books, flowers are just today's shops): examples are generic, the age check says "age limit" rather than "alcohol", vintage sorting appears only where products have a vintage, and search results list any attributes a new kind of shop gives.
- About 150–200 words, fixed shape: one sentence answer → one bullet per pick (linked name, price, shop, what it's like, who it suits) → top pick and why → one line on delivery and how to buy.
- No tables or headings, ids, tool names or words like catalog/database/MCP; don't narrate the searches.
- Ask one short question only if it really can't choose.
- The same short rule is repeated in `search_catalog.next` and `get_product.next` (`WRITING` in `tools.ts`), because clients cache the server instructions.
- Tool titles the buyer sees while the assistant works: "Show product cards", "Read product details", "Read delivery and shop rules", "Check price and stock on the shop's site", "Prepare your order".

Checked: `node scripts/smoke.ts` passes; clicked through in `scripts/view-harness.html` (cards, add to basket, Review order, 18+ gate, 3-shop order, compare) at desktop and 375 px. Not yet tried in a real chat client.

---

## 13. Answer first, then a simpler purchase, then delivery or pickup (28 Nov, night)

Seen in claude.ai: the assistant wrote its answer, called `show_products`, then thought "checking whether a visible reply was sent" and wrote the answer **again under the cards**, so the cards sat in the middle. The cards also carried too much of the shops' data, and checkout asked for an address before the buyer had said how they want the order.

**Reply order**
- `show_products` now gives the model a short text (`modelText` in `ToolDef`, `src/mcp/rpc.ts`): one line per pick, then "Your text before this call is visible to the buyer… end your turn now, with no further text. Anything you write now would appear under the cards and repeat your answer." The cards still get everything as `structuredContent`, which the MCP Apps spec keeps out of the model's context. Before, the model got the cards' full JSON (descriptions, attributes) as a new tool result and took it as something to answer.
- The same rule is in the server instructions, the `show_products` description and `search_catalog.next` / `get_product.next`: text written before `show_products` is shown; after it, no second message.
- `show_products` results no longer include `description` or `price_read_at` (the recommendation is written from `get_product` before the call).

**Cards** (`view.html`)
- A card is now: "Top pick", photo, the reason (from the assistant), name, the shop's name as the link to the product on its site ("8000 Vintages ↗"), price, "Add to basket". Removed: the detail line (brand · grape · region…), "In stock" (only "Sold out" shows), the separate "View in shop" link.
- Header: the heading, Cards/Compare, "See all N →". Removed: "N picks from N shops · N matches in all", the suggestion chips, the "Add to basket to see delivery…" line.
- Basket bar: "Basket · 2 items · 286.60 ₾", "from 2 shops · Empty", **"Continue to checkout →"**. The "Deliver to" select and free-delivery bar moved into checkout (delivery is chosen there).
- Browse: search, shop, sort (best match, lowest, highest price), min and max price. Removed: the category chips, the in-stock checkbox (always in stock only), the "also matched" line. Compare is unchanged except that "Stock" shows only when a pick is sold out.

**Checkout, per shop**
1. Items, each with a short live note ("✓ price checked", or the new price, or sold out).
2. **"How would you like to get it?"**: *Delivery* (cost and arrival, worked out for the city) or *Pickup* ("Free · Alco Brand Vake", or "Free · 4 places"; "Not offered by this shop" where it isn't).
3. *Delivery*: the fields **this shop's checkout asks for** (`checkout.delivery_fields`), city limited to where it delivers (one place = "Tbilisi only"; changing it re-prices delivery). *Pickup*: the pickup point(s) with address and hours (radio choice when there are several), the shop's pickup note, and who collects (name, phone).
4. Items / Delivery or Pickup / Total, then "To continue, fill in: …" until the required fields are valid, then **"Continue to payment →"**. Typing updates this part without redrawing the inputs; values are shared by field across shops.
5. Payment step: the chosen way in one line with "Change" (hidden once a payment is waiting or done), totals, the 18+ box, and the **unchanged** payment UI: "Pay N ₾ with your bank app" → waiting → paid, or "Buy at <shop>" / "Order on WhatsApp".
- With several shops, a total across them ("Delivery or pickup: choose for each shop" until every shop has one).

**What is unchanged in payment**: `src/pay/*` is untouched; `start_payment`, the payment pages, the bank pages and `get_payment_status` work exactly as before. In the view, `paySection`, `waitingBox`, `paidBox`, `setPay`, `follow` and `paymentView` are as they were. Two places changed only where they get their input: `payShop` takes the payer's name, phone and address from the delivery/pickup step (`payerFor`) instead of the old "Delivery details" form, and `recoverPayments` also tries the pickup payment's token.

**Server**
- `create_checkout` takes `fulfilment: "delivery" | "pickup"` and `pickup_point`. Each shop in the result has `fulfilment`, `pickup: { available, points, note, pay }` and `fields: { delivery, pickup }` (resolved: key, label, required, type, autocomplete, options, hint). Pickup prices delivery at 0 (no minimum) and signs its own payment, `pickup.pay`, for the items only, so the card can switch to pickup without a new order. The WhatsApp draft says "Pickup: <point>" and "Collected by: <name, phone>" instead of an address.
- When the card re-asks the server (a new city, or the WhatsApp message with the buyer's details), it keeps the payment token it already had whenever the amount is the same, so a card that claude.ai reloads still finds a payment made with it.
- `data/merchants.json`: `pickup` for 5 shops and `checkout.delivery_fields` + `fields_source` for all 17. Types in `schema.ts` (`PickupPoint`, `CheckoutField`).

**Where the fields and pickup points come from** (each shop's `fields_source` / `pickup.source`; pages read 28 Nov 2026 with the polite fetcher)
- Stated by the shop: Sulakauri (terms list the required checkout fields), Palitra L (FAQ/terms; also the personal ID number, which is named in the form as "asked on the shop's own checkout; not collected here"), Parnasi (delivery policy), Amelie, Lilat, Camellia, FlowerStore, Monta&Go, Orbeliani (delivery/terms pages).
- Platform standard, **to confirm**: 8000 Vintages (CS-Cart; the form only shows with a filled cart), Alcozon and Leonidas (Shopify), WineDelivery (Wix), Songflowers (WooCommerce). Not stated anywhere: Biblusi, Wineland, Chocola (basics: name, phone, city, address).
- Pickup: Alcozon (2 points from its store's pickup list; no minimum), Amelie (studio; collect within 24 h), Wineland (Davit Gamrekeli St 3), Lilat (4 branches, by arrangement), Chocola (Kutaisi; its locations page loads the addresses in the browser, so no street address yet). No pickup: WineDelivery says it has no physical store; the others don't mention pickup for online orders (8000 Vintages, Orbeliani and FlowerStore have shops, but their delivery pages don't offer it).

**A decision to revisit**: pickup asks for the name and phone of who collects. The payment step (unchanged, as asked) requires both, and the shop sees them with the order. Dropping them would mean changing what `start_payment` accepts.

**Checked**
- `node scripts/smoke.ts`: 39 checks, including the model text of `show_products`, Alcozon's fields and pickup points, pickup = items only even below the delivery minimum, Sulakauri's required fields and no pickup, Palitra L's ID not collected, a pickup WhatsApp draft, and a pickup order paid through the unchanged `start_payment`.
- Headless Chrome, clicking inside the view: picks → compare → browse → basket → Continue to checkout → pickup at Alcozon (name/phone → Continue to payment) and delivery at 8000 Vintages (its fields → Continue to payment) → pay Alcozon through the test bank → the card shows "✓ Paid 120.00 ₾" by itself and hides "Change". Also an assistant-made pickup order at Lilat (4 points, name and phone prefilled) and a two-shop order (Amelie delivery form; Sulakauri "Pickup: Not offered"), at 760 px and 390 px.
- **Not yet checked in claude.ai**: whether the model now ends its turn after the cards. Only a real conversation can tell; the change makes the stop explicit in the one message the model reads after the call.
