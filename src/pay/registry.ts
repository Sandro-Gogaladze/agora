// Who can be paid under a bank mandate: data/merchant-registry.json. The shops and their legal
// details are real (copied from each shop's own site); the IBANs and the verification flags are
// sandbox values. Only shops whose three checks pass and whose agreement is signed can be payees.
// Also: which mandate category a product falls under (the category Agora declares to the bank).

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Merchant, Product } from "../catalog/schema.ts";
import { DATA } from "../lib/paths.ts";
import type { Payee } from "./store.ts";

export interface RegistryEntry {
  merchant_id: string;
  name: string;
  legal_name?: string;
  legal_form?: string;
  registration_number?: string;
  source?: string;
  sector: "flowers" | "wine" | "sweets" | "books" | string;
  iban: string;
  checks: { registry: boolean; iban_holder_match: boolean; website_link: boolean };
  agreement_signed: boolean;
  test: boolean;
  note?: string;
}

/** The categories a mandate can name. */
export const MANDATE_CATEGORIES = ["flowers", "wine", "spirits", "sweets", "books", "gift_cards", "stationery", "accessories", "toys", "other"] as const;

let cache: { at: number; shops: RegistryEntry[] } | null = null;
export function registry(): RegistryEntry[] {
  if (cache && Date.now() - cache.at < 5000) return cache.shops;
  const file = join(DATA, "merchant-registry.json");
  const shops = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")).shops ?? []) as RegistryEntry[] : [];
  cache = { at: Date.now(), shops };
  return shops;
}

export const registryEntry = (merchantId: string) => registry().find(r => r.merchant_id === merchantId);
export const isVerified = (r: RegistryEntry | undefined) => !!r && r.checks.registry && r.checks.iban_holder_match && r.checks.website_link && r.agreement_signed;

export function payeeOf(r: RegistryEntry): Payee {
  return { merchant_id: r.merchant_id, name: r.name, ...(r.legal_name ? { legal_name: r.legal_name } : {}), ...(r.registration_number ? { registration_number: r.registration_number } : {}), iban: r.iban };
}

/**
 * The category Agora declares to the bank for one product. In order: gift cards and gift boxes,
 * spirits, chocolate (sweets), stationery / accessories / toys as themselves, the catalog's "other",
 * and otherwise the shop's sector. A florist's chocolate-only gift (the shop's details say it holds
 * chocolate or sweets and name no flowers) counts as sweets; a bouquet with chocolates stays flowers.
 */
export function mandateCategory(p: Pick<Product, "category"> & Partial<Pick<Product, "title" | "description" | "attributes">>, m?: Pick<Merchant, "id"> | string): string {
  const c = (p.category ?? []).map(x => String(x).toLowerCase());
  if (c.some(x => x === "gift card" || x === "gift box" || x === "gift cards" || x === "gift certificate")) return "gift_cards";
  if (c.includes("spirits")) return "spirits";
  if (c.some(x => /\bchocolate\b/.test(x))) return "sweets";
  for (const w of ["stationery", "accessories", "toys"]) if (c.includes(w)) return w;
  if (c.includes("other")) return "other";
  const id = typeof m === "string" ? m : m?.id;
  const sector = (id && registryEntry(id)?.sector) || "other";
  if (sector === "flowers" && chocolateOnly(p)) return "sweets";
  return sector;
}

const SWEETS = /chocolate|sweets|candy|praline|შოკოლად|ტკბილეულ|კანფეტ|шоколад|конфет/i;
const FLOWERS = /flower|bouquet|rose|tulip|peon|lil(y|ies)|orchid|chrysanth|hydrangea|ყვავილ|თაიგულ|ვარდ|ტიტ|იორდასალამ|ქრიზანთემ|ორქიდე|цвет|букет|роз/i;
function chocolateOnly(p: Partial<Pick<Product, "title" | "description" | "attributes">>) {
  const at = (p.attributes ?? {}) as Record<string, unknown>;
  if (!SWEETS.test(String(at.includes ?? "")) || at.flowers) return false;
  // A box of sweets, not a bouquet, vase or basket of flowers with sweets in it.
  const arrangement = String(at.arrangement ?? "").split(",").map(x => x.trim()).filter(Boolean);
  if (arrangement.some(x => x !== "box")) return false;
  const text = `${p.title ?? ""} ${p.description ?? ""}`;
  return !FLOWERS.test(text) && !/champagne|prosecco|wine|შამპანურ|ღვინ|шампан|вин/i.test(text);
}

/** Alcohol: the shop has an age limit, or the item is wine or spirits. */
export const ageRestricted = (category: string, m?: Pick<Merchant, "age_restricted">) => !!m?.age_restricted || category === "wine" || category === "spirits";

/** The mandate categories each shop sells, from its catalog. */
export function shopCategories(products: Product[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const p of products) {
    const set = out.get(p.merchant_id) ?? new Set<string>();
    set.add(mandateCategory(p, p.merchant_id));
    out.set(p.merchant_id, set);
  }
  return out;
}

/** Every verified shop that sells at least one of these categories: the default payees, so there are fallbacks. */
export function payeesFor(categories: string[], products: Product[], only?: string[]): Payee[] {
  const sells = shopCategories(products);
  return registry()
    .filter(r => isVerified(r) && (!only?.length || only.includes(r.merchant_id)))
    .filter(r => categories.some(c => sells.get(r.merchant_id)?.has(c)))
    .map(payeeOf);
}
