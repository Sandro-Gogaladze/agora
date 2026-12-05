# Palitra L: palitral.ge

Georgian publisher's own shop (Palitra L): its books in Georgian (fiction, children's books, business, classics, English-language readers), plus puzzles, diaries and accessories; some titles also as e-books or audiobooks.

Onboarded on 28 Nov 2026. Recipe: `data/recipes/palitral.json` (page patterns, product numbers). Profile: `GET /merchants/palitral`.

## The site

- **Platform:** a Nuxt (Vue) app on Apache, **not** behind Cloudflare. robots.txt disallows only `/user` and `/admin`.
- **No product markup** (no JSON-LD), but product pages are rendered on the server, so the recipe's `page` patterns read them:
  - title in `.product-title h1`;
  - price in `.final-price .price p` ("17.00₾"), the old price in `.original-price`;
  - stock as the text of `<p class="in-stock">` (მარაგშია = in stock, არ არის მარაგში = out of stock);
  - details blocks `<p class="bold-texts">Label:</p> … <p class="colored-texts">value</p>` for author, genre, age, series, ISBN, language, cover, pages, format, year and translator;
  - photo from `og:image` (on `api.palitral.ge`).
- **Finding products:** the sitemap lists 38 pages, and listings and related items load from the shop's app API by script (we don't use that API without permission). But `/product/<number>` opens without the slug, so the recipe walks numbers newest first (`discovery.ids`, from 6600 down). A number without a product shows a blank "palitraL" page and is skipped; so are items with no price yet (coming soon) and items shown at "0.00 ₾".
- **Categories** come from the genre and age fields (recipe `by_attribute` rules): მხატვრული → fiction, საბავშვო / აქტივობების წიგნი → children, ბიზნესი → business, კლასიკა → classics, დღიური → stationery, აქსესუარი → accessories; ages up to 12 → children, 13–18 → teen.
- **Catalog language:** Georgian (some English readers).

## Imported (28 Nov 2026): product numbers 6600–4001

- **1,821 products** from the newest 2,600 numbers (779 numbers had no product, no price yet, or a 0.00 price): 1,126 in stock, all with a photo; 0.10–231 GEL, median 12. 1,147 are on sale (the old price is kept as `regular_price`). Numbers below 4001 aren't imported yet.
- **Field coverage:** author 66%, genre 100%, ISBN 100%, cover 82%, pages 80%, year 91%, translator 24%.
- **Categories:** books 1,706, georgian 1,643, hardcover 735, paperback 678, children 559, fiction 528, detective 81, teen 70, business 65, history 59, accessories 36, classics 35, poetry 32, puzzles 30, english 30, games 19.
- **0.00 ₾ entries:** 81 pages show "0.00 ₾" and "in stock" (mostly English-titled entries such as "Puzzle Books" or "Kokrochina", with short ISBNs like 65410). They look like placeholders, so the importer skips a zero price.
- **Very cheap items are real:** single-story booklets on sale at 1.20 ₾ (from 2.00), "საქართველოს იმედი" issues at 1 ₾; the 0.10 ₾ fairy-tale booklets are out of stock, so search hides them.

## Delivery, payment, contact (from the shop's terms, FAQ and product pages)

- **Tbilisi:** 5 GEL (free over 50 GEL); 3–4 working days. Terms: 5 GEL, at most 4 working days (the FAQ says 3). Free courier delivery on orders of 50 GEL or more (product pages).
- **Regions of Georgia:** 8 GEL (free over 50 GEL); 6–7 working days. Terms: 8 GEL, at most 7 working days from the order (the FAQ says 6). Free courier delivery on orders of 50 GEL or more (product pages).
- **Payment:** Bank card from any Georgian bank on the shop's own checkout; Site balance (top it up first); Online installments, for orders of at least 100 GEL; Bank loyalty points (Plus, MR).
- **Contact:** +995 32 2 38 38 71; Iosebidze St. 49, 0160 Tbilisi. Returns within 14 calendar days through the return form in the buyer's order history. A second phone: +995 32 2 47 00 45.
- Same address as Biblusi's head office (Iosebidze St. 49).
