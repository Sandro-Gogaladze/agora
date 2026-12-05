# The idea

## One line

**We turn Georgian shops' own websites into agent-ready MCP servers, so any shopping assistant can search them, compare them and send the buyer straight to checkout, without the shop changing anything.**

## The problem

People are starting to shop by asking an assistant: *"find me a dry Saperavi under 50 lari, delivered in Tbilisi today"*. Georgian shops have websites, often good ones, but an assistant can't shop from them reliably:

- It only finds what a search engine puts on top, usually 2–3 sites.
- Reading pages one by one is slow, and it misreads prices, sizes and stock.
- It can't compare across shops in one step.
- It can't get through checkout forms built for people.

So the shop that has the right bottle at the right price never comes up.

## What we do

1. **Paste the link.** Paste a shop's website into the onboarding tool. It studies the site (sitemap, product pages, spec tables, delivery terms), writes a recipe for it, tests the recipe on a sample, and imports every product page into one clean catalog: title, price, stock, attributes (grape, vintage, ISBN, publisher…), photos, product link. The judgment calls happen once per shop; code reads the thousands of pages.
2. **Serve.** Each shop gets its own MCP server, and all shops together form one "Georgia" MCP server.
3. **Hand off.** When the buyer decides, the assistant gets the exact product links on the shop's own site, plus delivery price and time. The buyer pays on the shop's site as usual. We never touch money.
4. **Refresh.** Re-import daily so prices and stock stay true.

The shop does nothing. Later, shops can claim their listing, and the assistant can place the order itself.

## Why not just let the assistant browse?

| | Assistant browsing | Assistant + our MCP |
|---|---|---|
| Find shops it doesn't know | Only what search shows | Every onboarded shop |
| "Saperavi, qvevri, under 50₾, in stock" | Many page loads, often incomplete | One call, about a second |
| Accuracy | Misreads prices and stock | Exact data from the shop's own markup, with the time it was read |
| Georgian-only titles | Hit and miss | Indexed, with English categories |
| Checkout | Stops at the form | Exact product links + delivery terms |

We prove this with numbers in the demo (`docs/DEMO.md`): the same prompts, an assistant with browsing against the same assistant with our MCP.

## Starting merchants

| | 8000 Vintages | Biblusi |
|---|---|---|
| Sells | Georgian wines (1,442 imported), gift boxes, accessories | Books in Georgian and English, plus toys and stationery |
| Site | 8000vintages.ge (CS-Cart, Georgian + English) | biblusi.ge (Nuxt app, Georgian) |
| Data we can read | Exact price, stock, grape, region, vintage, volume, alcohol | Exact price, stock, ISBN, publisher, year, cover, language |
| Why it's a good test | Rich attributes, perfect for "find me a wine like…" | Georgian-only titles: shows we handle the language gap |

## What's in, what's out (for the hackathon)

**In:** the paste-a-link onboarding flow, the recipe importer, the catalog, per-shop and combined MCP servers, checkout hand-off, a hosted endpoint, the before/after test.

**Out (roadmap):** the assistant paying by itself, order tracking, shops claiming listings, Instagram/Telegram shops, sites without structured product data.
