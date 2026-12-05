# Parnasi: parnasi.ge

Tbilisi bookstore (since 2002): about 15,000 books from many Georgian publishers, plus Russian- and English-language books; fiction, children's and young adult, history, philosophy, art and albums, science, second-hand books, puzzles and gifts.

Onboarded on 28 Nov 2026. Recipe: `data/recipes/parnasi.json`. Profile: `GET /merchants/parnasi`.

## The site

- **Platform:** WooCommerce (WordPress, Woodmart theme) behind Cloudflare. robots.txt allows every crawler.
- **Product data:** JSON-LD on every product page (price, stock, ISBN as SKU, photo, description), plus a details table: ავტორი (author), მთარგმნელი (translator), გამომცემლობა (publisher), ენა (language), გამოცემის წელი (year), გარეკანი (cover), გვერდების რაოდენობა (pages), ISBN.
- **Product URLs:** `/product/<Georgian slug>/` in 15 product sitemaps (`product-sitemap.xml`, `product-sitemap2.xml` … `product-sitemap15.xml`; 14,796 products on 28 Nov). The newest are in the last sitemaps, so the recipe reads them last-first.
- **Categories:** the URL carries none. Genres come from the product block's own classes (`product_cat-<slug>`, read with `page.categories`), mapped to English words (`mxatvruli-literatura` → fiction, `sabavshvo-literatura` → children, `istoria` → history…). Georgian-named categories appear as a term id (`product_cat-21428` = albums). Language and cover give `georgian` / `russian` / `english` and `hardcover` / `paperback`.
- **Titles:** a few carry the shop's own edit notes in brackets: "(замена картинки)" (picture replaced), "(замена названия)", "(замена рассказа)". The recipe's `fields.title_strip` removes them (7 of the 3,000). Other brackets are edition details, such as "(новый перевод)" (new translation), "(покет)" (pocket edition) or "(სქრინი)" on DALI pens, and stay.
- **Catalog language:** mixed. Georgian, plus many Russian and English titles. Russian authors are in Cyrillic ("Стейнбек Дж."); search transliterates Cyrillic.

## Imported (28 Nov 2026): newest 3,000

- **3,000 newest products** (of about 14,800, from the last sitemaps): 2,114 in stock, all with a photo; 4–310 GEL, median 30.
- **Languages** (the details table): Russian 1,495, English 987, Georgian 349, a few French, Spanish, German and others; 118 don't say. So the newest stock is mostly imported Russian and English books.
- **Field coverage:** author 90%, publisher 96%, language 96%, ISBN 99%, year 73%, cover 43%, pages 21%, translator 8%.
- **Categories:** books 2,924, fiction 1,495, russian 1,495, english 987, paperback 914, georgian 352, hardcover 343, children 263, psychology 256, fantasy 186, detective 184, albums 169, philosophy 140, children's fiction 123, history 119, gifts 77. 57 have only `other`.
- Live checks work from the hosted server, although the site is behind Cloudflare (unlike Sulakauri, it doesn't refuse it). A 200-item test batch was checked first.
- New pages are slow (about 2–3 s each), so the 3,000 took about 2 hours at our polite rate; the other ~11,800 would take roughly 8 hours more.

## Delivery, payment, contact (from the shop's delivery policy, terms and contact pages)

- **Tbilisi:** fee set at checkout; 1–2 working days. Delivered by QuickShipper partner couriers; the buyer picks the service at checkout: express (same day or within 24 hours) or next day (1–2 working days). The courier's fee depends on the address, service and parcel weight and is shown at checkout. The site's banner offers free delivery in 3–5 days on orders over 30 GEL and also over 50 GEL (both are shown; to confirm).
- **Regions of Georgia:** fee set at checkout; 2–5 working days. Intercity delivery by QuickShipper partner couriers; fee set by the courier at checkout (address, weight).
- **Payment:** Bank card (Visa, MasterCard) on the shop's own checkout.
- **Contact:** +995 32 2 25 02 55; Ilia Chavchavadze Ave 22, Tbilisi 0179 (info@parnasi.ge); Mon–Sat 11:00–20:00, Sun 11:00–19:00.
