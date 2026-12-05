// The one catalog format every merchant is converted into.
// Importers produce Products; the MCP server only ever reads this format.

export interface Product {
  id: string;                 // "<merchant_id>:<source_id>", stable across imports
  merchant_id: string;
  source_id: string;          // the shop's own product id / SKU
  url: string;                // canonical product page on the shop's site (checkout hand-off)
  title: string;              // as the shop shows it (may be Georgian)
  title_en?: string;          // English title when the shop has one, or a translation (mark source)
  brand?: string;             // winery, publisher, label…
  category: string[];         // normalized, English, general → specific: ["wine", "red", "dry"]
  price: { amount: number; currency: "GEL" | "USD" | "EUR" };
  in_stock: boolean | null;   // null = the shop doesn't say
  images: string[];
  attributes: Record<string, string>; // grape, region, vintage, volume_ml, abv | isbn, publisher, year, pages, cover, language…
  description?: string;       // plain text, short
  source: {
    method: "jsonld+html" | "feed" | "html" | "inferred"; // feed: the shop's own product feed (e.g. Shopify /products.json); html: read with the recipe's page patterns (no markup)
    fetched_at: string;       // ISO time the page was read
    derived?: string[];       // attribute keys we derived from the shop's own text with a field vocabulary (data/vocab), not given by the shop
  };
}

export interface DeliveryRule {
  area: string;               // "Tbilisi", "Regions of Georgia", …
  price_gel: number | null;   // null = depends; see note
  free_over_gel?: number;
  min_order_gel?: number;     // the shop delivers only orders of at least this much
  price_by_items?: { up_to: number; price_gel: number }[]; // price by item count, e.g. 1–6 bottles = 15, 7–12 = 30 (last tier covers everything above)
  eta: string;                // "1–2 hours", "3–4 working days"
  note?: string;
}

/** Where a buyer can collect an order, as the shop states it. */
export interface PickupPoint {
  name?: string;
  address: string;
  hours?: string;
}

/**
 * One detail the shop's own checkout asks for a delivered order. In merchants.json a field is either
 * a key ("address", or "address*" when required) or an object; the labels live in src/shop/checkout.ts.
 * Keys: name, first_name, last_name, phone, email, city, address, apartment, postcode,
 * recipient_name, recipient_phone, deliver_at, card_message, note, personal_id.
 */
export type CheckoutField = string | {
  key: string;
  required?: boolean;
  label?: string;
  hint?: string;
  options?: string[];         // city: the places the shop delivers to (one = fixed)
  collect?: boolean;          // false: the shop asks for it on its own site; we don't collect it
};

export interface Merchant {
  id: string;
  name: string;
  name_ka?: string;
  website: string;
  sells: string;              // one line, for the agent
  city: string;
  languages: string[];        // site languages
  catalog_language?: string;  // language of titles and attributes in OUR imported catalog (search words must match it)
  age_restricted?: { min_age: number; note: string };
  delivery: DeliveryRule[];
  /** Collecting an order from the shop, only where the shop says it offers this. Always free. */
  pickup?: { points: PickupPoint[]; note?: string; source?: string };
  payment: string[];
  checkout: {
    kind: "product_page";     // the buyer finishes on the shop's own page
    cart_url?: string;
    note?: string;
    delivery_fields?: CheckoutField[];  // what the shop's checkout asks for a delivered order, in its order
    fields_source?: string;             // where that list comes from
  };
  contact?: { phone?: string; address?: string[] };
  policies?: Record<string, string>; // url per policy
  hours?: string;             // opening or delivery hours, as the shop states them
  socials?: Record<string, string>;  // instagram, facebook, tiktok, whatsapp… links found on the shop's own site
  order_channels?: { kind: "website" | "whatsapp" | "phone" | "instagram"; address: string; note?: string }[];
  notes?: string;             // anything else read from the shop's pages (offers, quirks)
}

export interface CatalogFile {
  merchant_id: string;
  imported_at: string;
  stats: { discovered: number; imported: number; skipped: number; errors: number };
  products: Product[];
}
