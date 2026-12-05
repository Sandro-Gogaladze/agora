import type { Product } from "../catalog/schema.ts";

/** One importer per merchant website. Keep site-specific knowledge here and nowhere else. */
export interface Importer {
  merchantId: string;
  /** Product page URLs to read, at most `limit`. */
  discover(limit: number): Promise<string[]>;
  /** Turn one fetched product page into a Product, or null if the page isn't a product. */
  parse(url: string, html: string, fetchedAt: string): Product | null;
  /** Feed importers: one fetched feed page holds many products. When present, it's used instead of parse. */
  parseMany?(url: string, body: string, fetchedAt: string): Product[];
  /** Feed importers: the address to read one product live (for price and stock checks), if not its page. */
  liveUrl?(productUrl: string): string;
}
