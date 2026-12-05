# Agent-Ready Georgia: the hackathon pitch

The idea in plain words, for judges, the submission form and the stage. `docs/IDEA.md` is the working version for the team; this one is what we say out loud.

Rule for the stage: say "MCP" once, to show we know the standard, then say "the way shopping assistants plug into shops".

## One line

**Paste a Georgian shop's website into our onboarding tool, and minutes later any shopping assistant can search that shop and send the buyer straight to its checkout. The shop changes nothing.**

## The 30 seconds

> Ask a shopping assistant for a dry Saperavi under 50 lari that can reach you in Tbilisi today. It searches the web, opens a few pages, guesses at a price it can't confirm, and hands you a link to a search result. The shop that has that bottle, at that price, in stock, never comes up.
>
> We fix that without the shop doing anything. You paste the shop's website into our onboarding tool. It studies the site, works out where the products are and how to read them, and tests itself on a sample. Then our code reads every product page and turns it into clean data: price, stock, grape, vintage, ISBN. Now any assistant searches every shop in one step, gets exact prices and stock, and sends the buyer to the right product page on the shop's own site to pay.
>
> We started with 8000 Vintages: one pasted link, 1,442 wines with exact prices, 972 in stock. Then Biblusi, a bookstore whose titles are mostly in Georgian. And we didn't guess whether it helps: we ran the same questions through an assistant before and after, and we'll show you the numbers.

## The problem

People have started shopping by asking an assistant. In the last year the big assistants began checking out from shops, and the big e-commerce platforms plugged their own merchants in.

Georgian shops mostly aren't on those platforms. They run their own sites: 8000 Vintages runs CS-Cart, Biblusi runs its own web app. Nobody plugs them in, so the assistant falls back to browsing, and browsing goes badly:

- **It only sees what a search engine ranks.** Usually two or three sites. A shop that isn't on top doesn't exist.
- **It misreads the page.** Prices, stock and sizes come out wrong, or "I couldn't confirm".
- **It can't compare.** Checking ten shops means ten slow page loads.
- **It can't read Georgian well.** A book titled only in Georgian is easy to miss.
- **It stops at the checkout form.** Forms are built for people.

The result: the shop with the right product at the right price is not ranked low. It's absent.

## What we do

1. **Paste the link.** The onboarding tool studies the shop's site: its sitemap, a sample of product pages, the spec tables, the delivery and terms pages. It writes a **recipe**: where the products are, what each label means, how the URL words translate (`tetri` = white, `mshrali` = dry). It tests the recipe on a sample and fixes it until the data matches the live pages. The judgment calls happen once per shop.
2. **Read.** Our code then follows the recipe and reads every product page, politely: it obeys robots.txt, makes one request a second, and caches. No code is written per shop. A new shop is a new recipe.
3. **Clean.** Every product becomes the same format: title, price, stock, photos, link, and the details that matter for that kind of product (grape, region and vintage for wine; ISBN, publisher and year for books). Nothing is made up. If the page doesn't say it, we leave it out.
4. **Serve.** Each shop gets its own MCP server, and all shops together make one "Georgia" server. Any assistant that speaks the standard connects with a URL.
5. **Hand off.** When the buyer decides, the assistant gets the exact product links on the shop's site, plus delivery price and time. The buyer pays the shop, on the shop's site, as usual. We never touch the money.
6. **Refresh.** We re-read the shops every day, and every price carries the time it was read.

## Who gets what

| | What changes for them |
|---|---|
| **The buyer** | Asks once, gets a real list with exact prices and stock, and one link to buy. |
| **The shop** | New customers arriving from shopping assistants. Nothing to install, no fee, and it keeps its checkout, its customer and its margin. |
| **The assistant** | Finally has reliable data to answer with, instead of guessing from web pages. |

## Why not just let the assistant browse?

| | Assistant browsing | Assistant + Agent-Ready Georgia |
|---|---|---|
| Finds shops it doesn't know | Only what search shows | Every shop we've onboarded |
| "Saperavi, qvevri, under 50₾, in stock" | Many page loads, often incomplete | One search, about a second |
| Accuracy | Misreads prices and stock | Exact data from the shop's own page, with when it was read |
| Georgian-only titles | Hit and miss | Indexed, with English titles and categories (marked as translated) |
| Checkout | Stops at the form | Exact product links and delivery terms |

## The demo (2.5 minutes)

Full script in `docs/DEMO.md`.

1. **Before.** An assistant with web browsing: *"Find me a dry Saperavi made in qvevri, under 50 lari, that can be delivered in Tbilisi today."* A clock on screen. It struggles.
2. **Paste the link.** *"Make https://8000vintages.ge agent-ready."* The onboarding tool analyses the site, shows the recipe and a tested sample (price, stock, grape, vintage), and starts the import. The full import is done beforehand; we cut to the finished catalog.
3. **After.** The same question, our server connected: a short list with exact prices, vintage and region, in stock, delivery 4.90₾ in 1–2 hours, and the link to buy.
4. **Books, in Georgian.** *"Find a children's science book in Georgian under 30 lari."* The titles are Georgian; the assistant finds them anyway, explains them in English, and links to Biblusi.
5. **The numbers.** One slide: before vs after.

The numbers slide, filled in from the real runs (three runs per prompt, all kept, prompts frozen before tuning):

| | Before (browsing) | After (our server) |
|---|---|---|
| Time to answer | | |
| Matching products found | | |
| Wrong prices or stock | | |
| Reached a buy link | | |

## What we've built

As of Saturday 28 November:

- **The paste-a-link flow.** An admin MCP server whose tools analyse a site, save the shop's facts, write and test a recipe, run the import in the background and hand over the connection details.
- **One generic importer**, driven by the recipe. There's no shop-specific code.
- **8000 Vintages, fully imported:** 1,942 sitemap links, 1,442 wines, every one with a price; 92% with the grape and 91% with the vintage; 972 in stock. 500 links were dead or not products, with zero errors.
- **Biblusi, onboarded through the same flow in a live session:** the first 200 items (76 books, 124 toys and other goods), with books told apart by ISBN.
- **A buyer-side MCP server, live on Google Cloud Run**, one per shop or all shops together, with five tools: search (with filters like grape or vintage), get a product, get a shop's delivery and payment terms, show the final picks, and prepare a checkout that returns the shop's own product links.
- **Product cards in the conversation (MCP Apps):** after researching, the assistant shows its 3–5 best picks as cards with photos, price, stock and a "View in shop" button, then writes a recommendation that compares them using the shop's own tasting data.
- **Tested in a real assistant** as a custom connector: exact prices, the right delivery terms, cards, and a recommendation.
- Both servers pass the official MCP Inspector, and an end-to-end test passes.
- A polite fetcher that obeys robots.txt, waits a second between requests and caches.

Still to do (`docs/BUILD_PLAN.md`): the before/after runs, Biblusi's full catalog, English titles for Georgian books, daily refresh, and agent payment.

## Why Georgia, why now

- **Now:** assistants started buying for people this year. Shops that are plugged in get the sale; the rest are invisible.
- **Georgia:** most shops run their own sites, so no platform will plug them in. The Georgian script makes browsing even worse for an assistant, which makes the gap bigger here than in English-speaking markets.
- **It's small enough to do properly.** Each new shop is a pasted link plus a person checking the tested sample, so we can add shops quickly and still talk to the owners.

## What's next

- **Add-to-cart links**, agreed with each shop, then the assistant placing the order itself.
- **Shops claim their listing**: fix details, add delivery terms, get order notifications.
- **Shops without structured product data**: reading those pages directly. Today we need the structured data that most modern shop sites already publish.
- **Self-serve for owners**: the shop owner pastes their own link and checks the result.
- **Instagram and Telegram shops**, where much Georgian selling happens.

## Questions judges will ask

**"Do the shops know? Will they mind?"**
We read only public pages, obey robots.txt, read slowly, and send them buyers. Any shop that asks is removed. We don't use any shop's private API without permission.

**"What happens when a site changes?"**
Each shop has a recipe, re-run daily. If a site changes, the test shows fields going missing and the recipe gets updated. Every price shows when it was read, and the shop's checkout always shows the final price.

**"Does it work on any website?"**
On any shop that publishes structured product data on its pages. Most modern shop platforms do, and both of ours do. Sites without it are next.

**"What did you actually build?"**
The judgment part happens once per shop: what a product page is, what the labels mean. Our code does the part that needs reliability: reading thousands of pages politely, the same way every time, and serving the result to any assistant.

**"Why can't Google Shopping or the big platforms do this?"**
They plug in the platforms they work with. A Georgian shop on its own CS-Cart site isn't one of them, and the Georgian-language data needs local work.

**"What about alcohol?"**
The wine shop is marked age-restricted (18+), and that travels through to the checkout, so the assistant reminds the buyer.

**"How does this make money?"**
*To decide before the pitch.* Options that fit the idea: free listings now, then shops pay for claimed listings and order notifications; or a small fee per order once the assistant places orders itself.

## For the submission form

**Name:** Agent-Ready Georgia

**Tagline:** Georgian shops, ready for shopping agents.

**Short description:**
Paste a Georgian shop's website into our onboarding tool and it becomes a catalog any shopping assistant can search, so the assistant finds the right product at the right price and sends the buyer to the shop's checkout. The shop changes nothing.

**Inspiration:**
People now ask assistants to shop for them, and the big platforms plugged their merchants in. Georgian shops run their own sites, so the assistant falls back to browsing: it sees two or three search results, misreads prices, and can't read Georgian titles well. Good shops with the right product simply don't come up.

**What it does:**
You paste a shop's website into the onboarding tool. It studies the site and writes a recipe for reading it, tests the recipe on a sample, and starts the import. Our code reads the shop's public product pages and turns them into one clean catalog (price, stock, photos, and details like grape, vintage or ISBN). It serves that catalog over MCP, the standard assistants use to connect to tools. An assistant can then search one shop or all of them at once, compare, and hand the buyer the exact product links on the shop's own site, with delivery price and time. The buyer pays the shop directly; we never touch money.

**How we built it:**
Node and TypeScript with no dependencies. Two MCP servers.

- **The admin server** holds the onboarding tools: `analyze_site`, `read_page`, `save_merchant`, `save_recipe`, `test_recipe`, `start_import`, `import_status` and `get_connection`.
- **The buyer server** serves the catalog: `search_catalog`, `get_product`, `get_merchant` and `create_checkout`. Its tool names follow the UCP shopping vocabulary, so agents that shop elsewhere already know them. It runs over HTTP on Google Cloud Run.

Between them sit one generic importer driven by a per-shop recipe (a JSON file, not code) and a polite fetcher (robots.txt, one request a second, cache). The importer reads each page's structured data first and its spec table second, whatever markup the site uses.

**Challenges:**
Every site is built differently. 8000 Vintages is a CS-Cart shop in Georgian and English. Biblusi is a Georgian-only web app whose sitemap points every product to a broken address, so we walk its listing pages instead. The challenge was handling both with one importer and no shop-specific code, by describing each site in a recipe instead. Real sites are messy, too: about a quarter of 8000 Vintages' own sitemap links point to wines that no longer exist. And making an English-speaking assistant find Georgian-only titles, without inventing data, is still the hard part.

**What we learned:**
The shops already publish good data (both have structured product data on every page); it just isn't reachable by shopping assistants. The gap is plumbing, not content.

**What's next:**
Add-to-cart links with each shop, then the assistant placing the order. Shops claiming their listing. Reading sites without structured data. Self-serve onboarding for shop owners. Instagram and Telegram shops.
