/**
 * FAQs for each page. Draft copy: review the answers against how Agora actually
 * works before launch (especially anything about data, refresh times and billing).
 */
import type { FAQItem } from "./types";

export const shopperFaqs: FAQItem[] = [
  {
    id: "what",
    q: "What does Agora do?",
    a: "It helps in two steps. First, it makes Georgian shops visible to your assistant, so it finds real products with exact prices, stock and delivery in one search. Then it handles payment end to end: you approve once at your own bank, with limits you set, and your assistant pays each shop.",
  },
  {
    id: "free",
    q: "Is Agora free?",
    a: "Yes, for shoppers it's free. You connect Agora to your assistant at no cost. Shops pay to be on Agora.",
  },
  {
    id: "fresh",
    q: "How current are prices and stock?",
    a: "Agora reads prices and stock from each shop's own website, and checks them again live on the shop's site when you go to order. The shop's checkout always shows the final price.",
  },
  {
    id: "pay",
    q: "How does paying work?",
    a: "You approve once at your own bank, with limits: how much in total, which kinds of goods, which shops and until when. Your assistant then pays each shop under that approval, straight from your account to the shop's. Your bank checks every payment against your limits, and you can pause or stop it in your bank app at any time. Agora never holds your money. Today this runs in a bank sandbox, with no real money; the rest of Agora is live.",
  },
  {
    id: "privacy",
    q: "What does Agora see from my chats?",
    a: "Only what your assistant sends to search or order, such as “dry red wine under 50”, plus the delivery details you choose to give for an order. Agora doesn't receive your conversation history or your assistant account.",
  },
];

/** Merchant questions, pricing included (one FAQ at the end of the "For merchants" part). */
export const merchantFaqs: FAQItem[] = [
  {
    id: "what",
    q: "What does Agora do for my shop?",
    a: "Two things. It makes your products discoverable and visible in every AI assistant connected to Agora, read from the website you already have. And it lets buyers' agents pay you end to end, straight to your account, so a paid order reaches you without you doing anything.",
  },
  {
    id: "price",
    q: "How much does Agora cost?",
    a: "$49, $99 or $149 a month, by the size of your catalog: up to 1,000 products, up to 10,000, or more. Shoppers never pay.",
  },
  {
    id: "commission",
    q: "Do you take a commission on sales?",
    a: "No. You pay a monthly fee and nothing per order. The buyer pays from their bank account straight to yours; Agora starts the payment at the buyer's bank but never holds the money.",
  },
  {
    id: "approve",
    q: "Do I need to approve each order or payment?",
    a: "No. The buyer approves the payment once at their own bank, and their agent pays you straight to your account. The paid order then comes to you; there's nothing for you to confirm or chase.",
  },
  {
    id: "ranking",
    q: "Can I pay to rank higher?",
    a: "No. We never sell ranking. Assistants see every shop on the same terms, and what they pick depends on what the buyer asked for.",
  },
  {
    id: "connect",
    q: "How do I connect my checkout?",
    a: "Pay with Agora is added to your checkout as a payment method: with the Agora plugin for your shop platform, or with an API key if you run your own system. That's what lets agents pay you, through the buyer's bank mandate. Your MCP server needs nothing from you: send us your link and we build it from your site.",
  },
  {
    id: "contract",
    q: "Is there a contract?",
    a: "No. You pay monthly and can cancel at any time.",
  },
  {
    id: "refresh",
    q: "How often is my catalog updated?",
    a: "We re-import your catalog regularly, and every order is first checked live against your site, so a buyer never orders at an old price. Automatic daily refresh is coming.",
  },
  {
    id: "platforms",
    q: "Which shop platforms do you support?",
    a: "Shops on Agora already run on Shopify, WordPress, Wix, CS-Cart and custom-built sites. If your product pages are public, we can read them; anything unusual we sort out during onboarding.",
  },
  {
    id: "reports",
    q: "What's in the reports?",
    a: "Reports are coming soon: how often your products were shown in assistant answers, how often shoppers clicked through to your site, and which products and searches led them there.",
  },
  {
    id: "control",
    q: "Can I hide products or leave?",
    a: "Yes. Tell us which products or categories to leave out, or ask us to take your shop off Agora, and we'll do it.",
  },
];
