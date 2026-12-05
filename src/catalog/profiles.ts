// Merchant profiles: everything we know about each onboarded merchant, in one record, for the
// onboarding dashboard ("onboarded merchants") and for anyone who wants a shop overview.
// Built by scripts/profiles.ts (it reads the shop's pages through the polite fetcher's cache),
// saved to data/profiles.json, and served read-only at GET /merchants by the shop server.

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { DATA } from "../lib/paths.ts";
import type { DeliveryRule } from "./schema.ts";

export interface MerchantProfile {
  id: string;
  name: string;
  name_ka?: string;
  website: string;
  logo?: string;                       // the shop's own og:image or icon, as it publishes it
  sells: string;
  city: string;
  hours?: string;
  languages: string[];
  catalog_language?: string;
  status: "live" | "importing" | "not_imported";
  source: {
    kind: "website";
    read_method: string;               // e.g. "product markup (schema.org JSON-LD)"
    platform: string;                  // detected from the homepage, e.g. "WooCommerce"
    pages_read: string;                // which part of the site the recipe reads, e.g. "/en/product/"
    sitemaps: string[];
    product_pages_found: number;
  };
  permission: { robots_allows_us: boolean; crawlers_blocked: string[] };
  catalog: {
    products: number;
    in_stock: number;
    out_of_stock: number;
    stock_unknown: number;
    with_photos: number;
    price: { min: number; median: number; max: number; currency: string } | null;
    categories: Record<string, number>;
    imported_at?: string;
    discovered?: number;
    skipped?: number;
    errors?: number;
  };
  highlights: { id: string; title: string; price: number; currency: string; image: string; url: string }[];
  delivery: DeliveryRule[];
  payment: string[];
  order_channels: { kind: string; address: string; note?: string }[];
  contact?: { phone?: string; address?: string[] };
  socials: Record<string, string>;
  policies: Record<string, string>;
  age_restricted?: { min_age: number; note: string };
  notes?: string;
  mcp: { this_shop: string; all_shops: string };   // paths on the shop server
  profile_built_at: string;
}

export function loadProfiles(): MerchantProfile[] {
  const f = join(DATA, "profiles.json");
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : [];
}
