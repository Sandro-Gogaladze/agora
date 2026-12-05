# Demo and testing

## The 2.5-minute demo

1. **Before (40 s).** A shopping assistant with web browsing, no MCP:
   *"Find me a dry Saperavi made in qvevri, under 50 lari, that can be delivered in Tbilisi today."*
   Show the clock. It finds a few pages, maybe one shop, and can't confirm stock or price.
2. **Paste the link (40 s).** In the onboarding chat: *"Make https://8000vintages.ge agent-ready."* The onboarding tool analyzes the site, shows the draft recipe and a tested sample (price, stock, grape, vintage), and starts the import. Have the full import done beforehand, so this step only shows the analysis and the test, then switches to the finished catalog.
3. **After (50 s).** The same prompt, the shop MCP connected (hosted URL): a short research phase, then **3–5 product cards with photos** (exact price, vintage, region, in stock, "View in shop"), then a recommendation comparing them, with *"delivery 4.90₾, 1–2 hours"*. Click "View in shop" to land on the wine's page.
3b. **Buy, in the chat (25 s).** On the cards: "Add to basket" on two bottles (the bar shows "Add 196 ₾ more for free delivery"), then **Checkout**. The order summary checks each bottle on 8000vintages.ge live ("✓ In stock at this price, checked 16:54"), says "arrives today by 18:56", ticks 18+, and "Buy on 8000 Vintages" opens the shop. For flowers: "Order on WhatsApp" opens the florist's chat with the order, address, time and card text already written; the buyer presses send.
4. **Books, in Georgian (30 s).** *"Find a children's science book in Georgian under 30 lari."* The titles are Georgian; the assistant still finds them, explains them in English, and links to Biblusi.
5. **The numbers (10 s).** One slide with the before/after table below.

## Test prompts

They're in `eval/prompts.json`. Freeze them before you tune anything, so nobody can say the prompts were picked to fit the tool.

## What to measure

For every prompt, run it in the same assistant **with browsing and no MCP** (before), then **with the shop MCP connected** (after). Fresh chat each time, three runs each, keep every result.

| Measure | How |
|---|---|
| Time | Seconds from sending to the final answer |
| Items found | Products that match the request |
| Wrong facts | Price, stock or attribute that doesn't match the shop's page |
| Reached a buy link | Gave a working product link on the shop's site |
| Gave up / asked to check the site | yes/no |

Write the results into `eval/results.md` (or a sheet). The slide is the average of the three runs.
