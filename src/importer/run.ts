// Import one merchant from the terminal (the admin MCP's start_import does the same).
//
//   node src/importer/run.ts 8000vintages            # all product pages
//   node src/importer/run.ts 8000vintages --limit 50
//
// Uses data/recipes/<merchant>.json. Re-runs read from .cache/http (12 h).

import { loadRecipe, recipeImporter } from "./recipe.ts";
import { runImport } from "./jobs.ts";

const id = process.argv[2];
const limitArg = process.argv.indexOf("--limit");
const limit = limitArg > 0 ? Number(process.argv[limitArg + 1]) : 100000;
const recipe = id ? loadRecipe(id) : null;
if (!recipe) { console.error("usage: node src/importer/run.ts <merchant> [--limit N]  (needs data/recipes/<merchant>.json)"); process.exit(1); }

console.log(`${id}: importing with data/recipes/${id}.json`);
const s = await runImport(recipeImporter(recipe), limit, p =>
  process.stdout.write(`\r  ${p.done}/${p.total}  imported ${p.imported}  skipped ${p.skipped}  errors ${p.errors}  ~${p.eta_minutes} min left   `));
console.log(`\n${s.state}: ${s.imported} products saved to data/catalog/${id}.json${s.last_error ? `  (last error: ${s.last_error})` : ""}`);
