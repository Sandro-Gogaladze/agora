/**
 * Shared types for every content file in this folder.
 * Components read content only through these shapes, so swapping sample data for
 * real data means editing the content files, not the components.
 */

/* ----------------------------------------------------------------- shops */

export type Currency = {
  /** ISO 4217 code, e.g. "USD". Used for screen readers and data attributes. */
  code: string;
  /** Symbol shown next to prices, e.g. "$", "€", "₾". */
  symbol: string;
  /** Where the symbol goes. Defaults to "before". */
  position?: "before" | "after";
};

/** Generated placeholder artwork (no photos). Replace with `imageSrc` on a product for real images. */
export type ArtShape =
  | "bottle"
  | "glass"
  | "book"
  | "books"
  | "jacket"
  | "shoe"
  | "backpack"
  | "flask"
  | "mug"
  | "vase"
  | "lamp"
  | "kettle"
  | "headphones"
  | "speaker"
  | "blocks"
  | "rocket"
  | "puzzle"
  | "gift"
  | "tent";

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export type Product = {
  id: string;
  shopId: string;
  name: string;
  /** One short line under the name: size, vintage, format… */
  detail: string;
  price: number;
  /** Optional previous price, shown struck through. */
  compareAt?: number;
  stock: { status: StockStatus; quantity?: number };
  /** Product page on the shop's own site. */
  url: string;
  art: { shape: ArtShape; variant?: 1 | 2 | 3 };
  /** Real product image. When set it replaces the generated artwork. */
  imageSrc?: string;
  imageAlt?: string;
  /**
   * How the photo fills the card. "cover" (default) crops to fill; "contain" shows the
   * whole photo on white, which suits bottles and book covers.
   */
  imageFit?: "cover" | "contain";
  /** Small label on the card, e.g. "Top pick". */
  badge?: string;
};

/** The fields Agora's shops are grouped by on the site. */
export type ShopField = "wine" | "flowers" | "sweets" | "books";

export type Shop = {
  id: string;
  name: string;
  /** Shorter name for tight spots (the "How it works" diagram). Defaults to `name`. */
  shortName?: string;
  domain: string;
  field: ShopField;
  category: string;
  /** The shop's own logo in /public/shops/, shown on a white tile. */
  logoSrc?: string;
  description: string;
  productCount: number;
  /** What the catalog holds, counted from the import (largest first, 3–5 items). */
  breakdown?: { label: string; count: number }[];
  /** ISO timestamp of the last catalog refresh. */
  lastUpdated: string;
  currency: Currency;
  /** Products shown when a visitor selects this shop. */
  previewProductIds: string[];
  /** A prompt visitors can copy to ask about this shop. */
  samplePrompt: string;
};

/* ------------------------------------------------------------ chat & demos */

export type ChatMessage =
  | { kind: "user"; text: string }
  | { kind: "assistant"; text: string; hedge?: boolean }
  | { kind: "tool"; label: string; detail?: string; state?: "done" | "failed" | "running" }
  | { kind: "products"; productIds: string[]; reasons?: string[]; title?: string };

/** A real screenshot that replaces a mocked chat screen. Put files in /public/screens/. */
export type Screenshot = { src: string; alt: string; width: number; height: number };

export type ChatSide = {
  messages: ChatMessage[];
  /** When set, the chat screen shows this image instead of the mock. */
  screenshot?: Screenshot;
};

/**
 * One line in an assistant's activity list ("Searched the web  <query>").
 * `thought` lines are the assistant's own words, shown without a label.
 */
export type ActivityStep = { label?: string; detail: string; link?: boolean; thought?: boolean };

/** The product card panel an assistant shows after its answer (Agora's show_products). */
export type ProductPanel = {
  title: string;
  subtitle: string;
  /** All matches, for "See all N". */
  total: number;
  picks: { productId: string; reason: string }[];
};

/**
 * A realistic chat transcript: the activity list, the answer, and (with Agora) the card panel.
 * `answer` is plain text: blank lines split paragraphs, lines starting "- " are bullets,
 * and **double asterisks** make bold.
 */
export type Transcript = {
  activity: { summary: string; steps: ActivityStep[] };
  answer: string;
  panel?: ProductPanel;
};

export type Metric = {
  id: string;
  label: string;
  without: string;
  with: string;
  /** Shows a "Placeholder" badge until you put in measured numbers. */
  placeholder: boolean;
};

/** One row of the side-by-side result: what the buyer gets without and with Agora. */
export type Outcome = { id: string; label: string; without: string; with: string };

export type Scenario = {
  id: string;
  tabLabel: string;
  /** What the person asked (shown once, above both sides). */
  prompt: string;
  /** Title of the chat, shown in the window's top bar. */
  chatTitle: string;
  without: Transcript;
  with: Transcript;
  /** Shops the web search reached (the top results). Agora reaches every shop. */
  webShopIds: string[];
  /** The plain-language result, row by row. Every "with" value must come from the shop data. */
  outcomes: Outcome[];
  /** Measured numbers from the before/after test. Shown only once `placeholder` is false. */
  metrics: Metric[];
};

/**
 * The hero animation: one conversation from the question to three paid orders, as it looks in the
 * assistant (answer, product cards, the mandate to approve, the bank, the payments).
 */
export type HeroStory = {
  chatTitle: string;
  prompt: string;
  /** The answer, with **bold** for the picks. */
  reply: string;
  picksTitle: string;
  picks: { productId: string; reason: string }[];
  /** The one approval at the bank, and the payments the assistant makes under it. */
  mandate: {
    maxGel: number;
    maxPayments: number;
    /** What the bank allows, in words: "flowers, sweets and wine". */
    categories: string;
    until: string;
    bank: string;
    ref: string;
    account: string;
    paidAt: string;
    /** One order per pick, in the same order: the shop's delivery fee and the order number. */
    orders: { productId: string; deliveryGel: number; orderId: string; ageLimit?: boolean }[];
  };
};

/* ------------------------------------------------------------ assistants */

export type SupportLevel = "yes" | "no" | "unconfirmed";

/**
 * Animated UI mock-ups used by the setup step guide (no video).
 * They are deliberately abstract: only labels confirmed in the official docs are
 * written out; everything else is drawn as neutral skeleton bars.
 */
export type StepMock =
  /** A menu path, e.g. ["Customize", "Connectors"]. */
  | { type: "menu"; title: string; trail: string[] }
  | {
      type: "form";
      title: string;
      fields: { label: string; value: string; mono?: boolean }[];
      submit?: string;
    }
  | { type: "status"; title: string; item: string; label: string }
  | {
      type: "choice";
      title: string;
      options: string[];
      selected: number;
      checkbox?: string;
      submit?: string;
    }
  | { type: "toggle"; title: string; items: string[]; on: string }
  | { type: "terminal"; title?: string; lines: { kind: "cmd" | "out"; text: string }[] }
  | { type: "code"; filename: string; code: string }
  | { type: "composer"; typed: string; picker?: string[]; pick?: string };

export type SetupStep = {
  title: string;
  body: string;
  /** Optional copy button (connector URL, command, config snippet). */
  copy?: { label: string; value: string };
  mock: StepMock;
};

export type Assistant = {
  id: string;
  name: string;
  /** Where it runs, e.g. "Web, desktop & mobile". */
  surface: string;
  status: "available" | "coming-soon";
  /** Plan or account requirements in one short line. */
  requirements: string;
  /** Official documentation the steps were taken from. */
  docsUrl: string;
  support: { works: SupportLevel; productCards: SupportLevel };
  /** Two-letter monogram shown on the tile until an official logo is added. */
  monogram: string;
  /** Optional logo file in /public/assistants/ (respect each brand's guidelines). */
  logoSrc?: string;
  /**
   * Optional one-click install: a link that opens the assistant with Agora already filled in.
   * Shown above the steps, which stay as the by-hand fallback.
   */
  quickAdd?: {
    href: string;
    label: string;
    /** What happens after the click, in one line. */
    note: string;
    /** Same link for organization owners (Team/Enterprise). */
    org?: { href: string; label: string };
  };
  steps: SetupStep[];
  verify: { prompt: string; expect: string };
};

/* ------------------------------------------------------------------- faq */

export type FAQItem = { id: string; q: string; a: string };
