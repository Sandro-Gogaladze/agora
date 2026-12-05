/**
 * The animated hero chat (one story, question to paid order) and the "Without Agora vs With Agora"
 * comparison (one question: a bottle of wine).
 *
 * The "with Agora" side uses real products from ./shops.ts, with the prices, details and
 * delivery terms the shops publish (data/merchants.json in the main repo). Match counts
 * come from the imported catalogs. The "without" side illustrates an assistant that only
 * browses the web: it reads the top search results (one shop, `webShopIds`), answers in
 * plain text, can't confirm stock or delivery, and leaves the buying to you.
 *
 * The "without" side is a realistic transcript: the activity list (what the assistant did) and
 * the answer. The "with" side is the mandate flow as Agora runs it today (docs/MANDATES.md): one
 * approval at the bank with Face ID first, then the search within it, the top picks, "My choice",
 * and the payment the bank checks against the mandate, to "Paid". Prices and delivery were checked
 * live on the shops' sites through the Agora MCP (5 Dec 2026); the bank, the mandate, the account
 * and the order number are the sandbox's (made up). Keep them short.
 *
 * `outcomes` is the table under the two chats: speed, choice, visibility, price and stock, tokens,
 * convenience, paying.
 *
 * Metrics: PLACEHOLDERS until the before/after test in docs/DEMO.md is run (time,
 * products found, wrong facts, paid in the chat). They stay hidden on the page until
 * at least one has `placeholder: false`.
 */
import type { HeroStory, Scenario } from "./types";

/**
 * The hero animation: the dinner story of the demo (docs/DEMO.md), with the same real products.
 * Prices and delivery are the shops' own: Songflowers 10 ₾ (same day if ordered before 14:00),
 * Lilat Flowers 15 ₾ (from 60 minutes), 8000 Vintages 4.90 ₾ in Tbilisi (1–2 hours, 18+).
 * With delivery: 75 + 70 + 35.65 = 180.65 ₾. The buyer, the mandate and order numbers and the
 * time are made up; the bank is the sandbox (demo) bank.
 */
export const heroStory: HeroStory = {
  chatTitle: "Dinner tonight",
  prompt: "Dinner tonight: flowers, chocolates and a red wine, delivered in Vake by 19:00. Max 200 ₾.",
  reply:
    "A dinner set from three shops, **180.65 ₾ with delivery**: red roses from **Songflowers** (65 ₾), a Raffaello gift box from **Lilat Flowers** (55 ₾) and **Malasi Saperavi 2022**, a dry red from Kakheti, from 8000 Vintages (30.75 ₾). Ordered now, all three reach Vake today. Approve once at your bank and I'll pay each shop.",
  picksTitle: "Dinner tonight, from three shops",
  picks: [
    { productId: "songflowers-31062", reason: "Red roses for the table" },
    { productId: "lilat-sas-001", reason: "Raffaello in a gift box" },
    { productId: "8000vintages-3003404", reason: "A dry Saperavi for dinner" },
  ],
  mandate: {
    maxGel: 200,
    maxPayments: 3,
    categories: "flowers, sweets and wine",
    until: "today 19:00",
    bank: "TBC Bank",
    ref: "TBC-AG-2613",
    account: "Sandro · ••0001",
    paidAt: "11:42",
    orders: [
      { productId: "songflowers-31062", deliveryGel: 10, orderId: "ORD-345E7AA7" },
      { productId: "lilat-sas-001", deliveryGel: 15, orderId: "ORD-32164DD9" },
      { productId: "8000vintages-3003404", deliveryGel: 4.9, orderId: "ORD-54F2A3BD", ageLimit: true },
    ],
  },
};

export const compareScenario: Scenario = {
  id: "wine",
  chatTitle: "Dry qvevri Saperavi in Tbilisi",
  prompt: "Find me a dry Saperavi made in qvevri, under 50 lari, that can be delivered in Tbilisi today.",
  without: {
    activity: {
      summary: "Read 2 pages, searched the web",
      steps: [
        { thought: true, detail: "I'll search Tbilisi wine shops for a qvevri Saperavi that fits." },
        { label: "Searched the web", detail: "qvevri Saperavi dry buy online Tbilisi delivery" },
        { label: "Searched the web", detail: "საფერავი ქვევრი მიწოდება თბილისი ფასი" },
        { label: "Read 8000vintages.ge", detail: "https://8000vintages.ge/witeli/witelimshrali/kvarlis-marani-saperavi-2018/", link: true },
        { thought: true, detail: "Checking whether it can be delivered today." },
      ],
    },
    answer:
      "My best pick is **Kvareli Winery Saperavi 2018, around 26 GEL, from 8000 Vintages.** The page lists it as a dry red qvevri wine. I couldn't see whether it's in stock right now or whether it can still arrive today, so check the site before you plan around it.\n\n**What I couldn't check:**\n- Other shops: I only read the top search results.\n- Stock and same-day delivery.\n\nTo buy it, go to 8000vintages.ge, add it to the cart and check out there.",
  },
  with: {
    intro: "I'll ask your bank for one approval that covers this: up to 50 ₾ for wine, delivered in Tbilisi today.",
    mandate: {
      bank: "TBC Bank",
      otherBank: "Bank of Georgia",
      ref: "TBC-AG-3187",
      fields: [
        { label: "Total limit", value: "50.00 ₾", code: "PeriodicLimits" },
        { label: "Max per payment", value: "50.00 ₾", code: "MaximumIndividualAmount" },
        { label: "Valid until", value: "Today, 23:59", code: "ValidToDateTime" },
        { label: "Pay to", value: "5 verified wine shops", code: "CreditorAccount" },
        { label: "Categories", value: "Wine", code: "checked per item" },
        { label: "Payments", value: "at most 1", code: "checked by the bank" },
      ],
    },
    activity: {
      summary: "Searched Agora within your mandate",
      steps: [
        { label: "Used Agora: Wait for approval", detail: "approved at TBC Bank" },
        { label: "Searched Agora", detail: "saperavi qvevri dry · within the mandate" },
        { label: "Used Agora: Show products", detail: "3 picks" },
      ],
    },
    panel: {
      title: "Dry qvevri Saperavi under 50 ₾, delivered today",
      subtitle: "Within your mandate · 8000 Vintages, Wine Store Orbeliani, WineDelivery.ge · 84 matches in all",
      total: 84,
      picks: [
        { productId: "8000vintages-3001037", reason: "Best value" },
        { productId: "orbeliani-40453", reason: "Same day, order by 23:00" },
        { productId: "winedelivery-656160767a50", reason: "24/7 delivery backup" },
      ],
    },
    choiceText:
      "Approved. Three fit, and all of them reach you today.\n\n**I'm buying Kvareli Winery Saperavi 2018 from 8000 Vintages, 26.35 ₾.** A dry red made in qvevri in Kakheti, the best value of the three, delivered in 1–2 hours for 4.90 ₾.",
    choice: {
      productId: "8000vintages-3001037",
      reason: "Dry qvevri Saperavi from Kakheti, the best value of the three.",
      deliveryGel: 4.9,
      arrives: "today, in 1–2 hours",
      budgetGel: 50,
    },
    payment: {
      checks: [
        { label: "Mandate approved and active", detail: "TBC Bank TBC-AG-3187 · until 23:59" },
        { label: "Shop is on the mandate", detail: "8000 Vintages · paid to its own account ••9662" },
        { label: "Category is allowed", detail: "Wine · the mandate allows wine" },
        { label: "Account holder is 18 or older", detail: "verified by the bank" },
        { label: "Within the limit per payment", detail: "31.25 ₾ of at most 50.00 ₾" },
        { label: "Within the budget left", detail: "31.25 ₾ of 50.00 ₾ left" },
        { label: "Payments left", detail: "payment 1 of 1" },
        { label: "Bank paid the shop", detail: "from Sandro ••0001 · ref SBX-8F21C4" },
      ],
      orderId: "ORD-7C41E2A9",
    },
    done: "Done. **Paid 31.25 ₾** from your account straight to 8000 Vintages, and the order is with the shop. It arrives in 1–2 hours.",
  },
  webShopIds: ["8000vintages"],
  outcomes: [
    { id: "speed", label: "Speed", without: "Minutes, page by page", with: "Seconds, one search" },
    { id: "choice", label: "Choice", without: "1 bottle from 1 shop", with: "84 matches from 4 wine shops, the best 3 picked" },
    { id: "visibility", label: "Visibility", without: "Only shops that rank high in a web search", with: "Every shop on Agora, small shops included" },
    { id: "stock", label: "Price and stock", without: "Not confirmed: it may be sold out or arrive too late", with: "Checked live on the shop's site before it pays" },
    { id: "tokens", label: "Tokens", without: "Many spent reading whole web pages, menus and ads included", with: "Far fewer: only clean product data from each shop" },
    { id: "convenience", label: "Convenience", without: "You open the shops' sites and compare them yourself", with: "Ask and approve once; it compares, chooses and pays, all in the chat" },
    { id: "pay", label: "Paying", without: "Go to the shop's site, fill in your details and pay there yourself", with: "Approve once at your bank, within your limits; your assistant pays the shop, end to end" },
  ],
  metrics: [
    { id: "time", label: "Time to answer", without: "3 min 05 s", with: "15 s", placeholder: true },
    { id: "found", label: "Matching products found", without: "0 confirmed", with: "84", placeholder: true },
    { id: "wrong", label: "Wrong facts", without: "3", with: "0", placeholder: true },
    { id: "paid", label: "Paid in the chat", without: "No", with: "Yes", placeholder: true },
  ],
};
