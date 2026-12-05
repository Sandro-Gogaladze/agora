/**
 * The merchant page: hero, onboarding animation and the visibility report mock-up.
 *
 * The hero uses 8000 Vintages, the first shop Agora onboarded (1,442 wines imported).
 * The onboarding animation follows Biblusi, as in the demo video. The report numbers are
 * SAMPLE DATA (the report itself isn't built yet).
 */

/** Shop used for the merchant hero. */
export const merchantDemo = {
  shopId: "8000vintages",
  importedProducts: 1442,
  /** The two products shown in the merchant hero's chat window. */
  heroPickIds: ["8000vintages-4860115440018", "8000vintages-4860112290234"],
  /** Why each one is a pick, on its card. */
  heroPickReasons: ["Qvevri Saperavi, 2018", "Everyday red under 20 ₾"],
};

/**
 * The shop that joins Agora in the onboarding animation, as in the demo video: Biblusi.
 * Its legal name and registration number are its published details (data/merchant-registry.json
 * in the main repo); the IBAN is the sandbox test IBAN, labelled TEST. Product count is from shops.ts.
 */
export const onboardingDemo = {
  shopId: "biblusi",
  tagline: "Books, toys and stationery",
  city: "Tbilisi",
  legalName: "შპს „ბიბლუსი“",
  registrationNumber: "205254892",
  iban: "GE60 ZZ29 8694 0142 1384 06",
  /** Pages the pipeline checks its recipe against before importing. */
  sampleSize: 20,
  /** Products shown filling the agent-ready catalog. */
  catalogIds: ["biblusi-28129", "biblusi-27432", "biblusi-20585", "biblusi-25731"],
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
