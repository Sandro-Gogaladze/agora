# Merchants and sources by field

*Researched 28 Nov 2026. Nine fields. For each one: well-known **websites**, small **Instagram** sellers and **WhatsApp** merchants, with how Agora reads each. Every website was tested with our own `analyze_site` and the polite fetcher (robots.txt, 1 request per second). Live today: wine, flowers, chocolate and books shops (see each field).*

## How we read each source

| Read | What it means | Build needed |
|---|---|---|
| **Markup** | The product page carries schema.org product data (price, stock). | None: today's importer |
| **Feed** | Shopify shop. Its public product list (`/products.json`) gives the whole catalog with prices and stock in a few requests. | Small: a Shopify feed reader |
| **Page** | Prices and cart buttons are in the page's HTML, without product markup. The onboarding agent writes CSS selectors into the recipe. | Medium: a selector step in the recipe |
| **Browser** | The page is built by scripts in the browser, so the plain HTML has no prices. Render it with Playwright. | Medium: a rendering step (first dependency) |
| **Browser?** | The site rejects plain fetchers (403, usually bot protection), but loads fine in a real browser. Try Playwright with our honest bot name; if it's still refused, ask the shop. | Rendering step, plus permission if refused |
| **Ask** | robots.txt asks AI crawlers (GPTBot, ClaudeBot…) to stay away. Our crawler isn't named, but the intent is clear: get permission first. | Permission |
| **Via 8000 Vintages** | No shop of its own; its products are already in Agora through a shop that sells them. | None |
| **IG** | Instagram. Read public posts through Instagram's official **Business Discovery** API (no seller login), then invite the seller to connect and confirm. See the end of this file. | Medium: Meta app + post-to-product step |
| **WA** | WhatsApp catalog. The merchant sends us their catalog link; we read it once at their request, and they approve the draft. | Small: chat onboarding |

"Pages" counts are sitemap URLs, a rough catalog size.

---

## 1. Electronics & home

| Merchant | Source | Address | Read | Notes |
|---|---|---|---|---|
| **Elit Electronics** | Website | ee.ge | **Markup** ✓ | 8/8 samples with price and stock, ~12,900 pages |
| **Zoommer** | Website | zoommer.ge | **Markup** ✓ | ~10,100 pages |
| **Gorgia** | Website | gorgia.ge | **Markup** ✓ | Home improvement. CS-Cart (like 8000 Vintages), ~14,400 pages, Georgian titles |
| **iSpace** | Website | ispace.ge | **Markup** | Apple reseller. Some product data has no price: check |
| **Alta** | Website | alta.ge | **Browser?** | Full catalog with prices in a real browser; rejects plain fetchers |
| **Nova** | Website | nova.ge | **Page** | Building materials and home, ~11,400 product pages with prices |
| **Megatechnica** | Website | megatechnica.ge | **Page** | Prices on listing pages; sitemap lists only 8 URLs, so walk the listings |

Instagram and WhatsApp: not researched for this field (the big shops cover it).

Demo: *"Cheapest MacBook Air in Tbilisi, in stock today"*, compared across Elit, Zoommer and iSpace in one search.

## 2. Wine & spirits

| Merchant | Source | Address | Read | Notes |
|---|---|---|---|---|
| **8000 Vintages** | Website | 8000vintages.ge | **Live** | 1,442 wines |
| **Teliani Valley, Château Mukhrani, Tbilvino, Askaneli, Badagoni, Shilda** | Website | teliani.com, chateaumukhrani.com, tbilvino.ge, askaneli.ge, badagoni.com, shilda.com | **Via 8000 Vintages** | Information sites, no shop. Already in Agora: 26 Teliani Valley, 19 Château Mukhrani, 17 Tbilvino, 14 Askaneli, 12 Badagoni, 3 Shilda wines |
| **Alcozon** | Website | alcozon.ge | **Live** (feed) | Wine and spirits store, Tbilisi in 15–60 min; 841 products from its Shopify feed |
| **WineDelivery.ge** | Website | www.winedelivery.ge | **Live** (markup) | Wix store, 24/7, Tbilisi in 1–2 h; ~340 wines |
| **Wine Store Orbeliani** | Website | shop.winestoreorbeliani.ge | **Live** (markup) | Natural and qvevri wines from small producers; ~420 wines with region, grape, method, vintage |
| **Wineland** | Website | wineland.ge | **Live** (markup) | Georgian wines with style, grape, region and PDO; ~235 products; delivers across Georgia |
| Living Vino | Website | livingvino.com | Skipped | Now a delivery-only kitchen (Bolt, Wolt, Glovo); its contact page carries injected spam |
| **Wine Gallery** | Website | winegallery.ge | **Browser** | Shop chain; ~140 catalog pages with cart buttons, but no prices in the HTML |
| Wine Not? | Instagram | @winenottbilisi | **IG** | Wine bar and shop, 4,848 followers; delivers via Glovo |
| Karalashvili Wine Shop & Bar | Instagram | @karalashvili.wine.cellar | **IG** | Family wines, DM orders, 2,178 followers |
| Tsangala's Wine Shop & Bar | Instagram | @tsangalaswine | **IG** | Natural and biodynamic wine |
| Wine Horizon | Instagram | @wine_horizon | **IG** | Family qvevri wine, Kavtiskhevi |
| Papepe Wine | Instagram | @papepe_wine | **IG** | Kakheti family natural wine |
| Topuridze Winery | WhatsApp | number on topuridzewinery.ge | **WA** | Takes orders on WhatsApp; catalog not confirmed |

## 3. Books & toys

| Merchant | Source | Address | Read | Notes |
|---|---|---|---|---|
| **Biblusi** | Website | biblusi.ge | **Live** (markup) | 5,000 of ~21,400 items imported (books, LEGO and toys, stationery) |
| **Sulakauri Publishing** | Website | sulakauri.ge | **Live** (page patterns) | All 1,786 books and stationery; author, translator, series, ISBN, pages, cover. Delivery 3 ₾. Live checks from the hosted server get 403 (Cloudflare blocks cloud servers) |
| **Palitra L** | Website | palitral.ge | **Live** (page patterns, product numbers) | Publisher's shop; 1,821 products (its newest 2,600 product numbers); listings load by script, so the recipe walks product numbers. Delivery 5 ₾ Tbilisi, 8 ₾ regions, free over 50 ₾ |
| **Parnasi** | Website | parnasi.ge | **Live** (markup) | Bookstore with ~14,800 products (Georgian, Russian, English); the newest 3,000 imported (half Russian, a third English). Behind Cloudflare, but live checks work from the cloud |
| **Pepela** (Biblusi's toy chain) | Website | pepela.ge | **Browser** | Cart buttons, but prices load by script |
| **SuperStore** | Website | superstore.ge | **Markup** ✓ | Department store; filter to toys |
| **Intelekti** | Website | intelekti.ge | **Ask** | Publisher's shop; product data readable, but blocks GPTBot |
| Diogene | Website | diogene.ge | **Ask** | Publisher's shop (~1,600 pages, no markup); robots.txt blocks AI crawlers and says ai-train=no |
| Itaka Books | Instagram | @itakabooks | **IG** | Georgian, English and Russian books; sends videos to remote buyers |
| EARI | Instagram | @eari_booksofspring | **IG** | Literary bookshop, home delivery |
| Book Corner | Instagram | @book_corner_tbilisi | **IG** | Second-hand books |
| On The Same Page | Instagram | @on.the.same.page.tbilisi | **IG** | English-language bookshop |
| Asteroid B612 | Instagram | @__asteroidb612 | **IG** | Books, posters, postcards |

WhatsApp: none found.

## 4. Flowers & gifts

| Merchant | Source | Address | Read | Notes |
|---|---|---|---|---|
| **Amelie** | Website | amelie.ge | **Markup** ✓ | ~980 pages |
| **Monta&Go** | Website | montago.ge | **Markup** ✓ | Also big on Glovo |
| **Lovely Roses** | Website | lovelyroses.ge | **Ask** | Product data 6/8, ~1,700 pages, but blocks AI crawlers |
| **FlowerStore.ge** | Website | flowerstore.ge | **Markup** ✓ | 8/8, the cleanest data found. Batumi and Tbilisi |
| **Flowers.ge** | Website | flowers.ge | **Browser** | Prices load by script |
| Tasha Flowers | Instagram | @tashaflowershop | **IG** | Same-day delivery, Tbilisi |
| Budbe Flowers | Instagram | @budbe_flowers | **IG** | Custom bouquets, events |
| Afina Flowers Boutique | Instagram | @afina_flowers_boutique | **IG** | Batumi; remote orders with a photo report |
| Royal Bouquet | Instagram | @_royal_bouquet | **IG** | Batumi; weddings, corporate |
| Flowers Shop Tulip | Instagram | @titebitulip | **IG** | Tbilisi |

WhatsApp: FlowerStore.ge and Lilat Flowers take orders in WhatsApp chats; no catalogs found.

## 5. Fashion & accessories

| Merchant | Source | Address | Read | Notes |
|---|---|---|---|---|
| **MORE is LOVE** | Website | moreislove.com | **Feed** | Concept store and online shop for Georgian designers; 250+ products |
| **Anouki** | Website | anouki.com | **Markup** ✓ | |
| **Dalood** | Website | dalood.com | **Markup** ✓ | |
| **Materiel** | Website | materieltbilisi.com | **Page** | Prices on every sampled page |
| **Qisa** | Website | qisabags.com | **Feed** | Leather bags; 119 products |
| **Idée Fixe** | Website | geo.ideefixe.ge | **Feed** | 59 products |
| ჩემი ფეხსაცმელები | Instagram | @chemipekhsatsmelebi | **IG** | Handmade shoes, ~11K followers |
| Visime | Instagram | @visimeshoes | **IG** | Handcrafted shoes, ~3,400 |
| Fotia | Instagram | @fotia_kb | **IG** | Leather bags, 2,680 |
| Madame L | Instagram | @madame_lhandmade | **IG** | Hand-knitted clothing, 1,341 |
| ანის ნაქსოვი ჩანთები | Instagram | @anisnaqsovichantebi | **IG** | Knitted bags to order |
| ჩემი ფეხსაცმელები | WhatsApp | (number in Instagram bio) | **WA** | Takes orders over WhatsApp and Viber |

George Keburia (georgekeburia.com) is a lookbook site with no shop.

## 6. Jewelry & handmade

| Merchant | Source | Address | Read | Notes |
|---|---|---|---|---|
| **Tsvara** | Website | tsvara.ge | **Feed** | Silver and gold jewelry; 143 products, Georgian names |
| **Tixruli Minanqari** | Website | tixruliminanqari.ee | **Feed** | Minankari enamel; 250+ products. Estonian-registered company, made in Tbilisi |
| **Lemar Enamel** | Website | lemarenamel.com | **Feed** | Enamel jewelry; 132 products |
| **Origin Carpets** | Website | origincarpets.com | **Ask** | Antique kilims and rugs; product data readable, but blocks AI crawlers |
| **Blue Tabla** | Website | bluetabla.ge | **Markup** | Textiles, ceramics, silver (CS-Cart) |
| Bakmy enamel workshop | Instagram | @bakmyenamel | **IG** | Minankari, 25 Vertskhli St |
| Nino Rostomashvili | Instagram | @nino_rosto_cloisonne_enamel | **IG** | One-off cloisonné |
| Inbloom Ceramic Studio | Instagram | @inbloom_ceramicstudio | **IG** | Tableware, vessels |
| weseeitems | Instagram | @weseeitems | **IG** | Silver jewelry, ceramics |
| One Village One Product | Instagram | @ovop.georgia | **IG** | Multi-maker shop: ceramics, enamel, slippers, honey |

## 7. Beauty & cosmetics

| Merchant | Source | Address | Read | Notes |
|---|---|---|---|---|
| **PSP** | Website | psp.ge | **Browser?** | Online pharmacy with a beauty section; loads in a real browser, rejects plain fetchers |
| **GPC** | Website | gpc.ge | **Page** | Prices on category pages |
| **Pharmadepot** | Website | pharmadepot.ge | **Page** | Prices on category pages |
| **KoCos** | Website | kocos.ge | **Markup** ✓ | Korean skincare; ~36K on Instagram |
| **Beard.ge** | Website | beard.ge | **Markup** ✓ | Local brand |
| **Skinum** | Website | skinum.ge | **Markup** ✓ | Korean skincare, ~4,700 pages |
| Saponeria | Instagram | @saponeria.spa | **IG** | Handmade soaps, ~16K |
| Korean Beauty Lab Tbilisi | Instagram | @korean_beautylab_tbilisi | **IG** | ~8,955 |
| Korean Cosmetic GE | Instagram | @korean_cosmetic_ge | **IG** | ~4,556 |
| Encanto | Instagram | @encantogeo | **IG** | Candles, soaps |
| Kumpito | Instagram | @kumpito | **IG** | Natural soaps |

Piel Naturals, the best-known local brand: no reachable website, full catalog on Glovo. Reach it through Instagram. WhatsApp: KoCos and Skinum take orders in WhatsApp chats; no catalogs found.

## 8. Food & groceries

| Merchant | Source | Address | Read | Notes |
|---|---|---|---|---|
| **Goodwill** | Website | goodwill.ge | **Browser** | Hypermarket; pages built by script |
| **Agrohub** | Website | agrohub.ge | **Browser** | Cart buttons, prices load by script |
| **Shavi Coffee Roasters** | Website | shavi.coffee | **Feed** | 104 products |
| **Renegade Tea** | Website | renegadetea.com | **Feed** | 59 products |
| **Royal Honey** | Website | royalhoney.ge | **Ask** | Product data 4/4, but blocks ~30 AI crawlers |
| **Always Beeloved** | Website | alwaysbeeloved.com | **Markup** | Raw honey, propolis |
| Sladenkiy Tbilisi | Instagram | @sladenkij_tbilisi | **IG** | Vegan cakes to order |
| One Village One Product | Instagram | @ovop.georgia | **IG** | Honey, spices, tea |
| **Always Beeloved** | WhatsApp | wa.me/c/995577731599 | **WA** | Catalog linked from its own website ✓ |

Nikora and Spar: no online shop found.

## 9. Chocolate & sweets

| Merchant | Source | Address | Read | Notes |
|---|---|---|---|---|
| **Leonidas Georgia** | Website | belgianchocolate.ge | **Live** (feed) | Belgian pralines, gift sets, figures, advent calendars; 70 products; Tbilisi, same day before 15:00 |
| **Davidov Chocolate** | Website | davidovchocolate.com | **Browser** | Tilda site; chocolate strawberries, ~110 pages |
| **Chocola** (Kutaisi) | Website | chocola.ge | **Live** (markup) | Handmade chocolate bars and bonbons; 37 products (made in small batches, 5 in stock on 28 Nov); ships across Georgia |
| Konditer.ge | Website | konditer.ge | Feed (not added) | Baking and confectionery supplies (~1,000); left out of chocolate gifts on purpose |
| Chocolaterie Artisan | Instagram | @artisanchocolaterieandmore | **IG** | Handmade chocolate, patisserie |
| Chicolli | Instagram | @chicolli.shop | **IG** | Luxury handmade chocolate |
| SPACEBOX | Instagram | @spacebox_ | **IG** | Chocolate gift boxes |
| Tbiliberry | Instagram | @tbiliberry | **IG** | Chocolate strawberries, DM orders |
| ChocoTam | Instagram | @chocotam____ | **IG** | Batumi, handmade |
| But First Cacao | Instagram | @but_first_cacao | **IG** | Bean-to-bar bars |
| **Chokolatea** | WhatsApp | wa.me/c/995599167711 | **IG** or Meta catalog | Catalog link confirmed (same number as madloba). A WhatsApp Business app catalog has no API, and scraping it breaks WhatsApp's terms. Automatic routes: their business Instagram (Business Discovery) or a Meta Commerce Manager catalog they connect |
| Davidov Chocolate, Leonidas Georgia | WhatsApp | chat links on their sites | — | Order chats, not catalogs |

Barambo, the most famous Georgian chocolate brand: a brand site with no shop.

---

## Marketplaces

veli.store, extra.ge and mymarket.ge: **partner, don't read.** They hold thousands of sellers, and one agreement covers all of them. MyMarket loads in a real browser but rejects plain fetchers.

## How each source gets in

**Websites: no sign-in.** We read public pages under robots.txt, the same as a search engine. The onboarding agent picks the cheapest way that works: Markup → Feed → Page → Browser. The shop can later **claim** its listing (a code on its site, or an email at its domain) to fix details, hide items or receive orders.

**Sites that reject plain fetchers (Browser?).** A 403 to our fetcher usually means bot protection blocks non-browser programs; Alta, PSP and MyMarket all load in a real browser. Playwright with an **honest bot name**, robots.txt respected and a slow pace is fine. If the site still challenges or blocks that, the block is deliberate, so stop and ask. Don't disguise the crawler as a person or bypass challenges: that's an arms race, breaks the site's terms, and these are exactly the companies we want as partners. For a demo, a message to Alta is faster than a crawler fight, and "Alta agreed" is a stronger slide.

**Instagram: two official ways, no scraping.**
1. **Business Discovery (no seller login).** With our own Instagram business account (linked to a Facebook Page) and a Meta app using Facebook Login (permissions `instagram_basic`, `pages_read_engagement`), we can request any public **Business or Creator** account by username. We get its bio, follower count, website and posts: caption, link, date and usually the photo (`media_url` is sometimes left out, so fall back to the post link). That's enough to build a **draft catalog** before the seller knows us. It should work for our own account while the app is in development mode; production needs Meta's App Review. Meta's platform terms limit how the data is used, so treat it as a draft and get the seller's OK before going live.
2. **Seller connects (Instagram Login).** The seller clicks "Connect Instagram", approves read access, fixes prices, removes non-products and approves the draft. New posts become new drafts.

Unofficial Instagram scrapers exist, but Meta blocks and sues them, and they break often. Not a foundation.

**WhatsApp: the merchant shares, we don't crawl.**
- Merchants on the WhatsApp Business app can publish a **catalog** with a public link (`wa.me/c/<number>`, shown at `whatsapp.com/catalog/<number>`).
- There's **no API** to read a WhatsApp Business app catalog. WhatsApp's robots.txt lets ordinary crawlers into `/catalog/`, but **blocks AI crawlers** (GPTBot, ClaudeBot, PerplexityBot and others) from the whole site. So **don't crawl catalogs.**
- Instead the merchant sends us their catalog link (or forwards products) and asks us to list them. We read it once at their request, build the draft, and they approve. Updates happen when they re-share.
- The long-term route is a catalog in **Meta Commerce Manager**, which has an API and also feeds Instagram and Facebook shops.
- WhatsApp's main job in Agora is **orders**: the order request goes to the merchant's WhatsApp to confirm.
- Search engines index very few Georgian catalog pages, so the way to find WhatsApp merchants is their **Instagram bio** (Business Discovery returns it) or asking them.

## Gaps

- Instagram follower counts come from search snippets; activity isn't confirmed. Check before contacting anyone.
- Electronics Instagram sellers weren't researched. Facebook-only shops were left out.
- WhatsApp catalogs: only Always Beeloved's is confirmed. Chokolatea's link has to come from them.
- Not found: the Santa bookstore's shop address, websites for Arty Flora and Piel Naturals. Aversi's homepage is corporate, and its online shop wasn't checked.
