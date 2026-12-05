# 8000 Vintages — 8000vintages.ge

Georgian wine shop and wine bar ("8000 მოსავალი"). Stores in Tbilisi and Batumi, and a separate Berlin store that ships in Europe. Checked on 27 Nov 2026.

**Onboarded through the admin MCP.** Recipe: `data/recipes/8000vintages.json`. Full import on 27 Nov 2026: 1,942 sitemap links → **1,442 wines** (100% with price, 92% grape, 91% vintage; 972 in stock), 500 skipped (dead links to removed wines, or non-product pages), 0 errors, about 33 minutes at 1 page/s. Attribute labels found automatically: Volume, Alcohol, Color, Aroma, Taste, Technology, Grape, Family Wine Cellar, Origin, Region, Vintage Year.

## The site

- **Platform:** CS-Cart (`index.php?dispatch=…` URLs, `sid_customer_…` cookie).
- **Languages:** Georgian (`?sl=ka`, default) and English (`?sl=en`). Import in English.
- **Age gate:** "I'm 18 years or older" overlay. It doesn't block reading the HTML.

## robots.txt

Allows product and category pages. Disallows `/app/`, `/js/`, `/var/`, `data.php`, `/store_closed.html`, `*.gif` and filter URLs (`*features_hash=`). Blocks Amazonbot completely.
→ Never use the `features_hash` filter URLs. Use the sitemap.

## Finding products

- `https://8000vintages.ge/sitemap.xml`: about 2,780 URLs (each with `en`/`ka` alternates), about 1,970 unique slugs under product categories.
- Product categories (first path segment): `tetri` (white), `witeli` (red), `rose`, `qvevri` (and `qvevri/amber-wine`), `family-wine-cellars`, `otherproducts` (gift boxes, accessories, gift cards), `sale`, `fortified`, `alcohol`, `dafebi`, `category-60`.
- Second segment = colour + style: `…mshrali` dry, `…naxevradmshrali` semi-dry, `…naxevradtkbili` semi-sweet, `…tkbili` sweet, `…ckriala` sparkling, `…shemagrebuli` fortified.
- **Category pages** are the URLs that are a prefix of other URLs. The importer drops them.
- **Expect skips:** some sitemap URLs are 404 (removed wines), and some are not products (gift cards, sale sub-pages). In a 12-page sample, 6 were products.

## Reading a product page

Example: `/witeli/witelimshrali/shilda-rustaveli-saperavi-2023-qvevri/?sl=en`

| Field | Where | Example |
|---|---|---|
| sku | JSON-LD `sku` | `30034111` |
| title | `og:title` (JSON-LD `name` is only the short wine name) | "Shilda Rustaveli Saperavi 2023 Qvevri" |
| brand | JSON-LD `brand.name` (the winery) | "Shilda" |
| price | JSON-LD `offers[0].price` (a long float; round to 2 decimals) | 47.55 GEL |
| stock | JSON-LD `offers[0].availability` | `InStock` |
| images | JSON-LD `image[]` | |
| attributes | English table in the visible text: Volume, Alcohol, Color, Aroma, Technology, Grape, Origin, Region, Vintage Year | 750ml, 13 %, Pomegranate, Qvevri, Saperavi, Kakheti, 2023 |

⚠️ Use JSON-LD for stock, not the page text: the page also shows "Out of stock" for *other* wines in the related-products strip.

⚠️ The page currently prints a raw debug dump of the product record (PHP `print_r` output, including internal fields). **Don't build on it.** It will probably disappear, and it's worth telling the shop.

## Delivery (from /delivery/?sl=en)

- **Tbilisi:** 4.90 ₾, free over 250 ₾, 1–2 hours. Orders after 23:45 arrive the next day.
- **Regions of Georgia:** 3–4 working days, by bottle count: 1–6 = 15 ₾, 7–12 = 30, 13–18 = 45, 19–24 = 60, 25–30 = 75, 31+ = 90.
- **Europe:** from the Berlin store, see `/de/delivery-terms-berlin/`.

## Checkout hand-off

- The cart is `/checkout-cart/`. Add-to-cart is a POST form on the product page (`dispatch[checkout.add..<id>]`, `product_data[<id>][amount]`).
- **For now:** hand the buyer the product page.
- **To check, with the shop's OK:** whether a GET link can pre-fill the cart (`index.php?dispatch=checkout.add&product_data[<id>][product_id]=<id>&product_data[<id>][amount]=1`). Don't test this against the live shop without asking.
- **The checkout page** (seen 5 Dec 2026, as a guest) is `/checkout-checkout/`, CS-Cart's four steps `#step_one` to `#step_four`. Step four is "Billing Options" (`data-ct-checkout="billing_options"`); its payment methods only appear after the guest e-mail step. The order total sits next to "Total cost"; the item count reads "N Product(s)". The demo extension (`demo/extension/`) anchors its button there. The cart page's own script throws a console error (`reading 'push'`); it isn't ours.

## Open questions

- Accepted payment methods on their checkout.
- Whether the Berlin store's catalog is separate (it lives under `/de/`) and worth importing for European buyers.
