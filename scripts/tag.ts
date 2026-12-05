// Re-apply a merchant's field vocabulary (recipe.vocab) and its category rules (category.by_attribute,
// category.by_title) to its imported catalog, without fetching anything. New imports do both
// automatically; use this after editing data/vocab or a recipe's rules. Category words are only
// added (words that came from the URL or the page stay), and a fallback word is dropped once a rule gives a real one.
//
//   node scripts/tag.ts            # every merchant with a catalog
//   node scripts/tag.ts amelie lilat

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { DATA } from "../src/lib/paths.ts";
import { loadMerchants } from "../src/catalog/store.ts";
import { loadRecipe, categoryRules } from "../src/importer/recipe.ts";
import { loadVocab, tagProduct } from "../src/catalog/vocab.ts";
import type { CatalogFile } from "../src/catalog/schema.ts";

const ids = process.argv.slice(2).length ? process.argv.slice(2) : loadMerchants().map(m => m.id);
for (const id of ids) {
  const recipe = loadRecipe(id);
  const file = join(DATA, "catalog", `${id}.json`);
  if (!recipe || !existsSync(file)) continue;
  const vocab = recipe.vocab ? loadVocab(recipe.vocab) : null;
  const fallback = new Set(recipe.category?.fallback ?? []);
  const cat: CatalogFile = JSON.parse(readFileSync(file, "utf8"));
  let recategorized = 0;
  cat.products = cat.products.map(p => {
    const added = categoryRules(recipe, p.attributes, p.title).filter(w => !p.category.includes(w));
    if (added.length) {
      recategorized++;
      p = { ...p, category: [...p.category.filter(w => !fallback.has(w)), ...new Set(added)] };
    }
    return vocab ? tagProduct(p, vocab) : p;
  });
  writeFileSync(file, JSON.stringify(cat, null, 2));
  const has = (k: string) => cat.products.filter(p => p.attributes[k]).length;
  const keys = [...new Set(cat.products.flatMap(p => p.source.derived ?? []))];
  console.log(`${id}: ${cat.products.length} products; ${recategorized} got new category words` + (vocab ? `; tagged with "${recipe.vocab}": ${keys.map(k => `${k} ${has(k)}`).join(", ")}` : ""));
}
