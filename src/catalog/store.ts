// File-based catalog store: data/catalog/<merchant_id>.json, plus the merchant registry.
// Swap for SQLite/Postgres later without touching importers or the MCP server.

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { CatalogFile, Merchant, Product } from "./schema.ts";
import { DATA } from "../lib/paths.ts";

const CATALOG_DIR = join(DATA, "catalog");

export function loadMerchants(): Merchant[] {
  return JSON.parse(readFileSync(join(DATA, "merchants.json"), "utf8"));
}

export function saveCatalog(file: CatalogFile) {
  mkdirSync(CATALOG_DIR, { recursive: true });
  writeFileSync(join(CATALOG_DIR, `${file.merchant_id}.json`), JSON.stringify(file, null, 2));
}

// Parsed files are kept until the file's mtime or size changes, and the same arrays are returned,
// so callers (and the search index, which is keyed by product) don't re-parse or re-index.
const fileCache = new Map<string, { mtimeMs: number; size: number; products: Product[] }>();
const listCache = new Map<string, { parts: Product[][]; products: Product[] }>();

export function loadCatalog(merchantId?: string): Product[] {
  if (!existsSync(CATALOG_DIR)) return [];
  const files = readdirSync(CATALOG_DIR).filter(f => f.endsWith(".json") && (!merchantId || f === `${merchantId}.json`)).sort();
  const parts = files.map(f => {
    const path = join(CATALOG_DIR, f), st = statSync(path);
    let c = fileCache.get(path);
    if (!c || c.mtimeMs !== st.mtimeMs || c.size !== st.size) {
      c = { mtimeMs: st.mtimeMs, size: st.size, products: (JSON.parse(readFileSync(path, "utf8")) as CatalogFile).products };
      fileCache.set(path, c);
    }
    return c.products;
  });
  if (parts.length === 1) return parts[0];
  const key = merchantId ?? "";
  const hit = listCache.get(key);
  if (hit && hit.parts.length === parts.length && hit.parts.every((p, i) => p === parts[i])) return hit.products;
  const products = parts.flat();
  listCache.set(key, { parts, products });
  return products;
}
