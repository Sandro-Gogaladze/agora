/**
 * The merchant page: onboarding demo, "inside the assistant" chat and the visibility
 * report mock-up.
 *
 * The onboarding demo and the chat use 8000 Vintages, the first shop Agora onboarded:
 * one pasted link, 1,442 wines imported. The report numbers are SAMPLE DATA (the report
 * itself isn't built yet).
 */
import type { ChatMessage } from "./types";

/** Shop used for the onboarding animation and the in-assistant example. */
export const merchantDemo = {
  shopId: "8000vintages",
  url: "8000vintages.ge",
  importedProducts: 1442,
  nextRefreshHours: 6,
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

/** Visibility report mock-up. SAMPLE numbers: the report isn't built yet. */
export const sampleReport = {
  stats: [
    { id: "shown", label: "Shown in answers", value: 12480, change: 18 },
    { id: "views", label: "Product card views", value: 6912, change: 12 },
    { id: "clicks", label: "Clicks to your site", value: 1936, change: 24 },
    { id: "ctr", label: "Click-through rate", value: 15.5, unit: "%", change: 2.1 },
  ],
  /** Times shown per week, oldest first. */
  weekly: [820, 1040, 980, 1310, 1420, 1690, 1880, 2140],
  topProducts: [
    { productId: "8000vintages-3001037", shown: 2410, clicks: 412 },
    { productId: "8000vintages-4868403010028", shown: 1980, clicks: 301 },
    { productId: "8000vintages-4860115440018", shown: 1460, clicks: 233 },
  ],
  byAssistant: [
    { name: "Claude", share: 41 },
    { name: "ChatGPT", share: 33 },
    { name: "Gemini", share: 14 },
    { name: "Others", share: 12 },
  ],
};
