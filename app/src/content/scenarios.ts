/**
 * The animated hero chat (one story, question to paid order) and the "Without Agora vs With Agora" tabs.
 *
 * The "with Agora" side uses real products from ./shops.ts, with the prices, details and
 * delivery terms the shops publish (data/merchants.json in the main repo). Match counts
 * come from the imported catalogs. The "without" side illustrates an assistant that only
 * browses the web: it reads the top search results (one shop, `webShopIds`), answers in
 * plain text, can't confirm stock or delivery, and leaves the buying to you.
 *
 * Each side is a realistic transcript: the activity list (what the assistant did), the
 * answer, and on the Agora side the product card panel. Keep them short.
 *
 * `outcomes` is the table under the two chats: speed, choice, tokens, convenience, visibility, buying.
 *
 * Metrics: PLACEHOLDERS until the before/after test in docs/DEMO.md is run (time,
 * products found, wrong facts, reached a buy link). They stay hidden on the page until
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
    account: "Nino · ••0001",
    paidAt: "11:42",
    orders: [
      { productId: "songflowers-31062", deliveryGel: 10, orderId: "ORD-345E7AA7" },
      { productId: "lilat-sas-001", deliveryGel: 15, orderId: "ORD-32164DD9" },
      { productId: "8000vintages-3003404", deliveryGel: 4.9, orderId: "ORD-54F2A3BD", ageLimit: true },
    ],
  },
};

export const scenarios: Scenario[] = [
  {
    id: "wine",
    tabLabel: "A bottle of wine",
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
      activity: {
        summary: "Searched Agora, checked 3 shops",
        steps: [
          { thought: true, detail: "I'll search the shops on Agora for a dry qvevri Saperavi under 50 ₾ and check same-day delivery." },
          { label: "Searched Agora", detail: "saperavi qvevri dry" },
          { label: "Used Agora: Shop delivery and terms", detail: "8000vintages" },
          { label: "Used Agora: Shop delivery and terms", detail: "orbeliani" },
          { label: "Used Agora: Shop delivery and terms", detail: "winedelivery" },
        ],
      },
      answer:
        "Three fit, and all of them can reach you in Tbilisi today.\n\n**My top pick: Kvareli Winery Saperavi 2018, 26.35 ₾ (8000 Vintages).** A dry red made in qvevri in Kakheti, delivered in 1–2 hours for 4.90 ₾.\n\n**Also good: Saperavi Qvevri 2022, 32.90 ₾ (Wine Store Orbeliani).** Ripe blackberry and cherry, full-bodied. Same-day delivery if you order before 23:00.",
      panel: {
        title: "Dry qvevri Saperavi under 50 ₾, delivered today",
        subtitle: "8000 Vintages, Wine Store Orbeliani, WineDelivery.ge · 84 matches in all",
        total: 84,
        picks: [
          { productId: "8000vintages-3001037", reason: "Top pick: best value" },
          { productId: "orbeliani-40453", reason: "Same day, order by 23:00" },
          { productId: "winedelivery-656160767a50", reason: "24/7 delivery backup" },
        ],
      },
    },
    webShopIds: ["8000vintages"],
    outcomes: [
      { id: "speed", label: "Speed", without: "Minutes, page by page", with: "Seconds, one search" },
      { id: "choice", label: "Choice", without: "1 bottle from 1 shop", with: "84 matches from 4 wine shops, the best 3 picked" },
      { id: "tokens", label: "Tokens", without: "Many spent reading whole web pages, menus and ads included", with: "Far fewer: only clean product data from each shop" },
      { id: "convenience", label: "Convenience", without: "You open the shops' sites and compare them yourself", with: "Ask once, approve once; it chooses and pays" },
      { id: "visibility", label: "Visibility", without: "Only shops that rank high in a web search", with: "Every shop on Agora, small shops included" },
      { id: "buy", label: "Buying", without: "Go to the shop's site and order yourself", with: "Paid in the chat, under one bank approval" },
    ],
    metrics: [
      { id: "time", label: "Time to answer", without: "3 min 05 s", with: "15 s", placeholder: true },
      { id: "found", label: "Matching products found", without: "0 confirmed", with: "84", placeholder: true },
      { id: "wrong", label: "Wrong facts", without: "3", with: "0", placeholder: true },
      { id: "buy", label: "Reached a buy link", without: "No", with: "Yes", placeholder: true },
    ],
  },
  {
    id: "flowers",
    tabLabel: "Flowers for tomorrow",
    chatTitle: "Red roses for mum's birthday",
    prompt: "Red roses for my mum's birthday, delivered in Vake tomorrow morning, under 200 lari.",
    without: {
      activity: {
        summary: "Read 1 page, searched the web",
        steps: [
          { thought: true, detail: "I'll look for florists in Tbilisi that deliver red roses to Vake." },
          { label: "Searched the web", detail: "red roses delivery Vake Tbilisi tomorrow" },
          { label: "Searched the web", detail: "წითელი ვარდები მიწოდება ვაკე" },
          { label: "Read flowerstore.ge", detail: "https://flowerstore.ge/en/bukety/cvety/11-krasnyh-roz-fd39ef/", link: true },
          { thought: true, detail: "Checking delivery times for tomorrow morning." },
        ],
      },
      answer:
        "**FlowerStore.ge has 11 red roses for around 110 GEL,** which fits the budget. I couldn't confirm that they can deliver to Vake tomorrow morning, so message them before you order.\n\n**What I couldn't check:**\n- Other florists: I only read the top search results.\n- A delivery time for tomorrow morning.\n\nTo order, visit flowerstore.ge or message them on WhatsApp.",
    },
    with: {
      activity: {
        summary: "Searched Agora, checked 3 florists",
        steps: [
          { thought: true, detail: "I'll search the florists on Agora for red roses under 200 ₾ that can reach Vake tomorrow morning." },
          { label: "Searched Agora", detail: "red roses" },
          { label: "Used Agora: Shop delivery and terms", detail: "amelie" },
          { label: "Used Agora: Shop delivery and terms", detail: "lilat" },
          { label: "Used Agora: Shop delivery and terms", detail: "flowerstore" },
        ],
      },
      answer:
        "All three can arrive in Vake tomorrow morning.\n\n**My top pick: My Heart Is Yours, 194 ₾ (Amelie).** Red and pink roses with spray roses, delivered in the 09:00–14:00 window for 15 ₾.\n\n**Also good: 11 red roses in a box with a greeting card, 159 ₾ (Lilat Flowers),** plus 15 ₾ delivery. Tell me the card text and I'll prepare the order.",
      panel: {
        title: "Red roses under 200 ₾ for tomorrow morning",
        subtitle: "Amelie, Lilat Flowers, FlowerStore.ge · 51 matches in all",
        total: 51,
        picks: [
          { productId: "amelie-my-heart-is-yours", reason: "Top pick: red and pink mix" },
          { productId: "lilat-wp-19180", reason: "Comes with a card" },
          { productId: "flowerstore-e219f40b67a4e97b6bfd39ef", reason: "Simplest, 110 ₾" },
        ],
      },
    },
    webShopIds: ["flowerstore"],
    outcomes: [
      { id: "speed", label: "Speed", without: "Minutes, page by page", with: "Seconds, one search" },
      { id: "choice", label: "Choice", without: "1 bouquet from 1 florist", with: "51 matches from 4 florists, the best 3 picked" },
      { id: "tokens", label: "Tokens", without: "Many spent reading whole web pages, menus and ads included", with: "Far fewer: only clean product data from each shop" },
      { id: "convenience", label: "Convenience", without: "You check florists, delivery times and prices yourself", with: "Ask once, approve once; it chooses and pays" },
      { id: "visibility", label: "Visibility", without: "Only shops that rank high in a web search", with: "Every shop on Agora, small shops included" },
      { id: "buy", label: "Buying", without: "Order on the site or WhatsApp yourself", with: "Paid in the chat, delivered to your address" },
    ],
    metrics: [
      { id: "time", label: "Time to answer", without: "2 min 40 s", with: "14 s", placeholder: true },
      { id: "found", label: "Matching products found", without: "0 confirmed", with: "51", placeholder: true },
      { id: "wrong", label: "Wrong facts", without: "2", with: "0", placeholder: true },
      { id: "buy", label: "Reached a buy link", without: "No", with: "Yes", placeholder: true },
    ],
  },
  {
    id: "books",
    tabLabel: "A book in another language",
    chatTitle: "Space book in Georgian",
    prompt: "A children's book about space, in Georgian, under 30 lari.",
    without: {
      activity: {
        summary: "Read 1 page, searched the web",
        steps: [
          { thought: true, detail: "I'll look for Georgian children's books about space." },
          { label: "Searched the web", detail: "children's book about space in Georgian" },
          { label: "Searched the web", detail: "საბავშვო წიგნი კოსმოსი" },
          { label: "Read biblusi.ge", detail: "https://biblusi.ge/", link: true },
          { thought: true, detail: "Trying to read the book titles." },
        ],
      },
      answer:
        "**Biblusi seems to sell children's books in Georgian,** but I couldn't read the titles well enough to pick one about space or confirm a price.\n\n**What I couldn't check:**\n- Other bookshops: I only read the top search results.\n- Prices, stock and delivery.\n\nYou could search biblusi.ge yourself or ask the shop.",
    },
    with: {
      activity: {
        summary: "Searched Agora, checked 2 bookshops",
        steps: [
          { thought: true, detail: "I'll search the bookshops on Agora for a children's book about space, in Georgian, under 30 ₾." },
          { label: "Searched Agora", detail: "კოსმოსი" },
          { label: "Used Agora: Shop delivery and terms", detail: "biblusi" },
          { label: "Used Agora: Shop delivery and terms", detail: "sulakauri" },
        ],
      },
      answer:
        "Two good picks, both in Georgian.\n\n**My top pick: 100 რამ, რაც უნდა ვიცოდეთ კოსმოსის შესახებ (“100 things to know about space”), 22.90 ₾ (Biblusi).** Short texts a child can follow, full of surprising facts.\n\n**Also good: აღმოვაჩინოთ კოსმოსი (“Let's discover space”), 19.90 ₾ (Sulakauri).** A picture book for ages 5–7, delivered in Tbilisi in 1–2 working days for 3 ₾.",
      panel: {
        title: "Children's books about space, in Georgian",
        subtitle: "Biblusi, Sulakauri · 14 matches in all",
        total: 14,
        picks: [
          { productId: "biblusi-20585", reason: "Top pick: easy facts" },
          { productId: "sulakauri-75790", reason: "Picture book, ages 5–7" },
          { productId: "sulakauri-95687", reason: "For first readers, 10.90 ₾" },
        ],
      },
    },
    webShopIds: ["biblusi"],
    outcomes: [
      { id: "speed", label: "Speed", without: "Minutes, page by page", with: "Seconds, one search" },
      { id: "choice", label: "Choice", without: "1 shop, titles it couldn't read", with: "14 matches from 2 bookshops, titles explained in English" },
      { id: "tokens", label: "Tokens", without: "Many spent reading whole web pages, menus and ads included", with: "Far fewer: only clean product data from each shop" },
      { id: "convenience", label: "Convenience", without: "You search each bookshop in Georgian yourself", with: "Ask in your language; titles are explained for you" },
      { id: "visibility", label: "Visibility", without: "Only shops that rank high in a web search", with: "Every shop on Agora, small shops included" },
      { id: "buy", label: "Buying", without: "Search the shop's site and order yourself", with: "Paid in the chat, under one bank approval" },
    ],
    metrics: [
      { id: "time", label: "Time to answer", without: "2 min 10 s", with: "12 s", placeholder: true },
      { id: "found", label: "Matching products found", without: "0 confirmed", with: "14", placeholder: true },
      { id: "wrong", label: "Wrong facts", without: "1", with: "0", placeholder: true },
      { id: "buy", label: "Reached a buy link", without: "No", with: "Yes, both shops", placeholder: true },
    ],
  },
];

/**
 * The "How it works" story, step by step: the buyer's words become a mandate, the bank approves it,
 * Agora searches the mandate's shops and the assistant pays its choice. The product, its price and
 * the 4.90 ₾ Tbilisi delivery are 8000 Vintages' own; the bank, the mandate and the times are made up.
 */
export const howItWorksStory = {
  maxGel: 80,
  choiceProductId: "8000vintages-3003404",
  deliveryGel: 4.9,
  /** Shops in the search picture, in rows of two; the ones the mandate can't pay (not wine) stay dimmed. */
  searchShopIds: ["8000vintages", "orbeliani", "flowerstore", "biblusi", "winedelivery", "wineland"],
};

/**
 * The bank's checks on one payment, in the "Safe by design" section: the last order of the hero's
 * dinner mandate (8000 Vintages, Malasi Saperavi 2022 with delivery), after the other two shops are paid.
 */
export const safetyOrderIndex = 2;
