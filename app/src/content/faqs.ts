/**
 * FAQs for each page. Draft copy: review the answers against how Agora actually
 * works before launch (especially anything about data, refresh times and billing).
 */
import type { FAQItem } from "./types";

export const shopperFaqs: FAQItem[] = [
  {
    id: "free",
    q: "Is Agora free?",
    a: "Yes, for shoppers it's free. You connect Agora to your assistant at no cost. Shops pay a monthly fee to be on Agora; nobody pays a commission on what you buy.",
  },
  {
    id: "shops",
    q: "Which shops are on Agora?",
    a: "Georgian shops selling wine, flowers, chocolate and books, with every product read from the shop's own website. Your assistant searches them all at once, in English or Georgian, and more shops are joining.",
  },
  {
    id: "pay",
    q: "How does paying work?",
    a: "You approve once at your own bank: how much in total, which kinds of goods and until when. Your assistant then chooses and pays, straight from your account to the shop's. Your bank checks every payment against your limits. Agora starts the payment but never holds your money.",
  },
  {
    id: "limits",
    q: "What's the most my assistant can spend?",
    a: "Only what you approved. A mandate made in a chat is capped at 500 ₾ and 48 hours, and ends at its deadline whether you approved it or not. You can pause or revoke it in your bank app at any time.",
  },
  {
    id: "tricks",
    q: "What if my assistant gets it wrong, or a website tries to trick it?",
    a: "It can't pay outside your mandate: your bank refuses any shop, kind of goods or amount you didn't approve. Before anything reaches your bank, Agora also checks the request against your own words, so a limit or category you never mentioned is refused.",
  },
  {
    id: "refund",
    q: "Can I get a refund?",
    a: "Yes. The shop refunds from its Agora page, back to the account that paid, and your mandate gets that budget back.",
  },
  {
    id: "fresh",
    q: "How current are prices and stock?",
    a: "Agora reads them from each shop's own website, and checks the item again on the shop's page right before it's paid. Delivery is priced for your address from the shop's own terms.",
  },
  {
    id: "privacy",
    q: "What does Agora see from my chats?",
    a: "Only what your assistant sends to search or buy, such as “dry red wine under 50”, your mandate's limits, and the delivery details for an order. Agora doesn't receive your conversation history, your assistant account or your bank login.",
  },
  {
    id: "live",
    q: "Is it live?",
    a: "Search is live: real shops, real products and prices. Payments run in a bank sandbox for now, with test accounts and simulated Face ID, so no real money moves yet.",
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
    id: "paid",
    q: "How do I get paid?",
    a: "Straight from the buyer's bank to your account, under the mandate the buyer approved, with a bank reference on every order. First we verify your shop: your company in the public registry, the bank account in its name, your website, and a short agreement. Today payments run in a bank sandbox, with test accounts.",
  },
  {
    id: "ranking",
    q: "Can I pay to rank higher?",
    a: "No. We never sell ranking. Assistants see every shop on the same terms, and what they pick depends on what the buyer asked for.",
  },
  {
    id: "connect",
    q: "How do I connect my checkout?",
    a: "You don't have to: send us your link and assistants can find and pay you through Agora. To offer “Pay with Agora” on your own checkout too, add the Agora plugin for your shop platform, or use an API key if you run your own system.",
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
    a: "Shops on Agora already run on Shopify, WooCommerce, Wix, CS-Cart and custom-built sites, in Georgian and English. If your product pages are public, we can read them; anything unusual we sort out during onboarding.",
  },
  {
    id: "orders",
    q: "What if I can't fulfil an order?",
    a: "Refund it from your Agora page, in full or in part. The money goes back to the account that paid, and the buyer's mandate gets that budget back.",
  },
  {
    id: "reports",
    q: "What will I see?",
    a: "Your Agora page lists every paid order, with its delivery details and bank reference. Visibility reports are coming: how often your products were shown and chosen, by which assistants and for which searches.",
  },
  {
    id: "control",
    q: "Can I hide products or leave?",
    a: "Yes. Tell us which products or categories to leave out, or ask us to take your shop off Agora, and we'll do it.",
  },
];
