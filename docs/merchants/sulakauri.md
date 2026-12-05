# Sulakauri Publishing: sulakauri.ge

Georgian publisher and bookshop chain: about 1,900 books in Georgian (translated and Georgian fiction, world classics, non-fiction, children's and teen books, school and English-learning books), plus some stationery.

Onboarded on 28 Nov 2026. Recipe: `data/recipes/sulakauri.json` (page patterns). Profile: `GET /merchants/sulakauri`.

## The site

- **Platform:** WooCommerce (WordPress), built by WeAreDe. **No product markup** (no JSON-LD), so it's the first shop read with the recipe's `page` patterns (`source.method: "html"`).
- **Product URLs:** `/wignebi/<slug>/`, listed in `product-sitemap.xml` and `product-sitemap2.xml` (1,864 on 28 Nov). Other sitemaps (authors, series, translators, branches) aren't products.
- **Fields on the page:**
  - title in `<h1 class="product_title">`;
  - price in `<p class="price">`, with a decimal comma ("8,90 ₾"). On a sale the current price is in `<ins>` and comes first, and the old one is in `<del>` (kept as `regular_price`);
  - stock from the product block's own class (`instock` / `outofstock`);
  - SKU is the post id (`product-<id>`);
  - author in `.product-author`; translator and series in `.product-meta`;
  - year, pages, format, ISBN and cover type in the "პროდუქტის შესახებ" tab;
  - age label ("6+") in `.product-labels`;
  - short description;
  - photo from `og:image`.
- **Categories** come from the product block's `product_cat-<slug>` classes, mapped to English words in the recipe (e.g. `thargmnili-proza` → translated, `sabavshvo-mxatvruli-tsignebi` → children's fiction, `sakantselario` → stationery). Related items on the same page carry their own classes, so every pattern is anchored to the main product block. Cover type gives `hardcover` / `paperback`.
- **Catalog language:** Georgian.
- **Live checks from the hosted server don't work:** sulakauri.ge answers 403 to requests from Cloud Run (a datacenter address), while the same requests from a home connection get 200 (28 Nov 2026). So on the hosted MCP, `check_availability` and `create_checkout` report Sulakauri items as `not_checked` ("the shop answered 403") and use the imported price. We don't work around it (no disguised requests); the fix is to ask Sulakauri to allow our crawler, or run imports and live checks from an allowed address.

## Imported (28 Nov 2026)

- **1786 products**: 1248 in stock, 1786 with a photo; 0.4–189.9 GEL, median 11.9; 501 on sale.
- **Field coverage:** author 51%, translator 41%, series 42%, ISBN 86%, pages 84%, year 87%, cover 84%, age 33%. Adapted children's books and stationery have no author.
- **Categories:** books 1534, paperback 1190, children 626, fiction 402, education 376, translated 285, hardcover 260, children's fiction 250, stationery 226, study aids 210, georgian authors 158, nonfiction 100, illustrated 87, baby 62.

## Delivery, payment, contact (from the shop's FAQ, terms and contact pages)

- **Tbilisi:** 3 GEL; 1–2 working days. FAQ: delivery costs 3 GEL; books arrive in Tbilisi on the second working day after the order (the terms page says the next working day).
- **Regions of Georgia:** 3 GEL; up to 6 working days. FAQ: 3 GEL delivery (no separate regional price is stated); regions within 6 working days at most.
- **Payment:** Bank card on the shop's own checkout (Visa, MasterCard or American Express from any bank in Georgia); Bank transfer (the account is emailed; the order is accepted once the money arrives).
- **Contact:** +995 32 291 11 65; Aghmashenebeli Ave 150, Tbilisi (info@sulakauri.ge).
- **Bookshops:** Bookshops in malls (Axis Towers, East Point, Gldani Mall, City Mall Saburtalo, Galleria Tbilisi, Gori, Kutaisi, Rustavi) open daily 10:00–22:00; Tsintsadze, Chavchavadze and Batumi branches Mon–Sat 10:00–20:00, Sun 11:00–19:00.
- Returns within 14 days of delivery. Loyalty points: 1 point per 1 GEL spent, 20 points = 1 GEL off. New Year schedule (FAQ): Tbilisi orders placed by 29 Dec arrive on 30 Dec; regional orders placed by 26 Dec arrive by 31 Dec; deliveries resume after 8 Jan.
- Pickup from the bookshops isn't stated for online orders (to confirm).
