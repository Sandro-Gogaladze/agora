# Biblusi — biblusi.ge

Georgian bookstore chain ("ბიბლუსი"), with stores across Georgia. It sells books (mostly Georgian, plus English titles from Bloomsbury, TASCHEN, Profile Books and others) **and also toys, stationery and seasonal decorations** (LEGO, Funko, puzzles, MILAN notebooks, Christmas ornaments). Among the newest ~1,000 items (Nov 2026, Christmas season), about two thirds are not books. Checked on 27 Nov 2026.

Onboarded through the admin MCP flow on 27 Nov 2026. Recipe: `data/recipes/biblusi.json`.

## The site

- **Platform:** a Nuxt (Vue) app, rendered on the server, so the HTML already contains the data.
- **Language:** Georgian only. Titles, labels and descriptions are in Georgian (English books keep English titles).
- **robots.txt:** none (404), so nothing is disallowed. Still be slow and cached.
- **Sitemap:** `/sitemap.xml` now exists (about 22,000 URLs, 21,976 of them products), but **every product `<loc>` is malformed**: `https://biblusi.ge/biblusi.ge/products/13427` (the host is repeated in the path), which returns 404. So the recipe doesn't use it. If the recipe ever gets a URL-rewrite option (`/biblusi.ge/products/N` → `/products/N`), the sitemap would give the whole catalog in one request.
- **Data API:** the app loads data from `apiv1.biblusi.ge/api` (its robots.txt allows everything). **We don't use it** without Biblusi's permission: it's their private app API, not a public one. Public pages are enough.

## Finding products

- Listing: `https://biblusi.ge/products?page=N`, 25 items per page, newest first, about 857 pages (≈21,400 items) in Nov 2026. Category listings look like `/products?page=1&category=291&category_id=310`.
- Product links on the listing: `href="/products/<id>"` (canonical form `/products/<id>/<slug>`).
- The recipe's `discovery.listing.max_pages` is **240** (newest ~6,000 items). `test_recipe` walks every listing page before sampling, so it's slow with this setting (the listing pages are cached for 24 h). Raise it to 900 for the whole catalog.
- Product ids go up to roughly 28,850 in Nov 2026. Not all exist; don't loop over ids.

## Reading a product page

| Field | Where | Example |
|---|---|---|
| sku | JSON-LD `sku` (= the product id) | `28263` |
| title | JSON-LD `name` (same as `og:title`) | "მარკეტინგი არ მუშაობს" |
| price | JSON-LD `offers.price` (the current, discounted price; the old price is only in the page text) | 19.99 GEL |
| stock | JSON-LD `offers.availability`; page text "მარაგშია" = in stock | `InStock` |
| url | JSON-LD `offers.url` | `/products/28263/მარკეტინგი-არ-მუშაობს` |
| image | JSON-LD `image[]` (on `apiv1.biblusi.ge/storage/…`) | |
| description | JSON-LD `description` (HTML, often empty `<p> </p>`) | |
| details | "მახასიათებლები" table | see below |

The details table is `<span class="ques">label</span> <span>value</span>` (no "value" class, so `labelValuePairs` doesn't see it). The recipe importer reads it as consecutive text lines; a missing value can't shift the next label in, because labels known to the recipe are never taken as values. The table appears twice on the page (mobile and desktop), with the same values.

Labels seen (recipe key in brackets):

- Books: ISBN (`isbn`), გამომცემლობა (`publisher`), გამოცემის წელი (`year`), ყდა / ყდის ტიპი (`cover`: რბილი = soft, მაგარი = hard, Paperback, Hardcover), გვერდების რაოდენობა (`pages`), ფორმატი (`format`), წიგნის ენა (`language`: ქართული = Georgian, English), მთარგმნელი (`translator`), ასაკი (`age`).
- Toys, stationery, decorations: ISBN (really an EAN barcode), ბრენდი (`brand`), ასაკი (`age`), ზომა (`size`), ფერი (`colour`), მასალა (`material`), მწარმოებელი ქვეყანა (`made_in`), ქვეყანა (`country`), ნაწილი (`pieces`), ფიგურა (`figures`), ფურცლის ტიპი (`paper_type`).

**Category:** product URLs carry none, so the recipe uses `category.by_attribute`: a 978/979 ISBN, a publisher or a book language → `books` (+ `georgian` / `english` from the language); everything else → `other`.

**Author:** not in JSON-LD or the details table. It's only the text of a link to `/author/<id>` (e.g. "სარა ჯ. მაასი" → `/author/1039`). The recipe can't read it yet.

**Odd values are the shop's own:** the old note blamed our importer for `cover: "660"`, but the page itself is wrong. Product 28848 shows ასაკი (age) = "Paperback" and ყდა (cover) = "660"; product 28026 shows გვერდების რაოდენობა (pages) = "14.5X20.5"; product 28143 shows ასაკი = "+". We keep what the page says.

## Imported (28 Nov 2026)

- **5,000 newest items** (`node src/importer/run.ts biblusi --limit 5000`, about 1.5 hours at one page per second): **2,113 books** (1,243 in Georgian, 309 in English by the language field) and 2,857 other items (LEGO, toys, puzzles, stationery, decorations), all in stock and all with a photo. The listing seems to show only items in stock.
- Cover type gives the category words `hardcover` (474) and `paperback` (965): `მაგარი` / `Hardcover` and `რბილი` / `Softcover` / `Paperback` (recipe `by_attribute` rules).
- The rest of the ~21,400 items: raise `max_pages` and run a bigger `--limit`.

## Delivery (from product pages, Nov 2026)

- Tbilisi 6 ₾, 3–4 working days; regions 8 ₾, 4–5 working days.
- Express "in 45 minutes", fee depends on the address (area not stated).
- The terms page (`/terms`) is older: Tbilisi 5 ₾ and up to 5 working days after processing; regions 7 ₾ and up to 7 working days (up to 10 in bad weather). Orders are processed within 2 days of payment.

## Payment, returns, stores

- Payment: by bank card on the site's checkout (terms page). Product pages offer "buy in installments" (lender to confirm). The site loads Apple Pay (to confirm).
- Returns (terms page): 14 calendar days without a reason, using the return form (`/return`) sent to info@biblusi.ge, the hotline or Facebook chat; the buyer sends the item back within 7 days and pays the direct return cost; refund within 14 days. Items costing 30 ₾ or less can't be returned without a reason. Defective items: 2-year legal guarantee.
- Company: LLC Biblusi (ID 205254892), Iosebidze St. 49, Saburtalo, Tbilisi; +995 32 248 68 44; info@biblusi.ge.
- About 50 stores (Biblusi and Pepela branches) in Tbilisi, Batumi, Kutaisi, Rustavi, Zugdidi, Gori, Telavi, Borjomi, Bakuriani and more: `/contact`.

## Checkout hand-off

The basket is `/basket`. Adding to the basket is done by the app (not a plain link), so hand the buyer the product page.

## Open questions

- Payment card types; installment lender.
- Which area the 45-minute delivery covers.
- Store pickup: stores are listed, but the product page doesn't offer pickup.
