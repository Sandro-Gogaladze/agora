/**
 * The merchant part of the page: onboarding demo, "inside the assistant" chat and the
 * paid-orders mock-up.
 *
 * The onboarding demo and the chat use 8000 Vintages, the first shop Agora onboarded:
 * one pasted link, 1,442 wines imported. The orders are SAMPLE DATA (see below).
 */
import type { ChatMessage } from "./types";

/** Shop used for the onboarding animation and the in-assistant example. */
export const merchantDemo = {
  shopId: "8000vintages",
  url: "8000vintages.ge",
  importedProducts: 1442,
  /** The two products shown in the merchant hero's chat window. */
  heroPickIds: ["8000vintages-4860115440018", "8000vintages-4860112290234"],
  /** Why each one is a pick, on its card. */
  heroPickReasons: ["Qvevri Saperavi, 2018", "Everyday red under 20 ₾"],
};

/** The conversation shown in "Your shop, the way buyers see it". */
export const merchantChat: { prompt: string; messages: ChatMessage[] } = {
  prompt: "Two bottles for dinner tonight, one red and one amber, under 100 ₾ together.",
  messages: [
    { kind: "tool", label: "Used Agora" },
    {
      kind: "assistant",
      text: "8000 Vintages has both in stock: Binekhi Mtsvane Qvevri 2014 (63 ₾), an aged amber wine that's ready to drink, and Kvareli Winery Saperavi 2018 (26.35 ₾), a dry red. Together 89.35 ₾, delivered in Tbilisi in 1–2 hours for 4.90 ₾.",
    },
    {
      kind: "products",
      title: "Red and amber for tonight, under 100 ₾",
      productIds: ["8000vintages-4868403010028", "8000vintages-3001037"],
      reasons: ["Aged amber, ready to drink", "Dry red, best value"],
    },
  ],
};

/**
 * The "Orders received via Agora" mock-up: a shop's Agora page after a day of agent payments.
 * SAMPLE orders: the products, prices and 4.90 ₾ Tbilisi delivery are 8000 Vintages' own; the buyers,
 * order ids, bank references and times are made up (the first is the hero's dinner order).
 */
export const sampleOrders = {
  shopId: "8000vintages",
  latest: {
    id: "ORD-54F2A3BD",
    productId: "8000vintages-3003404",
    quantity: 1,
    deliveryGel: 4.9,
    paidAt: "11:42",
    deliverTo: "Nino · 555 000 001 · Vake, Tbilisi",
    when: "today by 19:00",
    bank: "TBC Bank",
    reference: "SBX-7Q2K9C",
    checkedAt: "11:41",
  },
  earlier: [
    { id: "ORD-2B71C04A", productId: "8000vintages-3001037", quantity: 2, deliveryGel: 4.9, paidAt: "10:15" },
    { id: "ORD-9D3E1F65", productId: "8000vintages-4868403010028", quantity: 1, deliveryGel: 4.9, paidAt: "09:03" },
  ],
};
