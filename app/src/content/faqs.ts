/**
 * FAQs for each page. Draft copy: review the answers against how Agora actually
 * works before launch (especially anything about data, refresh times and billing).
 */
import type { FAQItem } from "./types";

export const shopperFaqs: FAQItem[] = [
  {
    id: "free",
    q: "Is Agora free?",
    a: "Yes, for shoppers it's free. You connect Agora to your assistant at no cost. Shops pay to have their products listed.",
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
    id: "ranking",
    q: "Can I pay to rank higher?",
    a: "No. We never sell ranking. Assistants see every shop on the same terms, and what they pick depends on what the buyer asked for.",
  },
  {
    id: "connect",
    q: "How do I connect my checkout?",
    a: "With the Agora plugin for your shop platform, or with an API key if you run your own system. If you'd rather change nothing, send us your link: we read your site, and buyers order on your own product pages.",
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
