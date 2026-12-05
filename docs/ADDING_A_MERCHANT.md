# Adding a merchant

## The normal way: paste the link

Connect the admin MCP (`node src/admin/server.ts`, stdio) to your MCP-capable assistant on the operator's machine, then say:

> Make https://example.ge agent-ready.

The server's instructions walk the assistant through:

1. `analyze_site`: robots.txt, sitemap, sample pages, and a draft recipe.
2. `read_page` on the delivery/terms pages, then `save_merchant`.
3. Fix the draft recipe, then `save_recipe`.
4. `test_recipe`: compare 2–3 products with the live pages; fix the recipe until it's right.
5. `start_import`, then `import_status`.
6. `get_connection`: how buyers' assistants connect.

**Your job as the operator:** check step 4 yourself. Open two product pages next to the sample and confirm price, stock and attributes match.

## When it doesn't fit

| What you see | What to do |
|---|---|
| `analyze_site` says 0 product pages have JSON-LD | Shopify shop: use the feed (below). Otherwise add `page` patterns to the recipe: regexes on the HTML for price, stock, SKU and attributes. Use `read_page` with `html_around` (e.g. the price as shown) to see the raw HTML, and anchor each pattern to the product's own block (related items share the markup). See `data/recipes/sulakauri.json` and `docs/ARCHITECTURE.md`. |
| No sitemap, or a broken one | Use `discovery.listing` in the recipe: a listing URL with `{page}` and a regex for product links (see `data/recipes/biblusi.json`). If the listings load products by script but product pages open by number, use `discovery.ids` (see `data/recipes/palitral.json`). Don't call the shop's app API without permission. |
| Many 404s in `test_recipe` | Normal for stale sitemaps (8000 Vintages: about a quarter). They're skipped. |
| Stock looks wrong | Check that stock comes from JSON-LD. Page text often includes other products. |
| Attributes missing | Look at `label_value_pairs` in `analyze_site`'s samples; the label in the recipe must match exactly. |
| Category can't come from the URL | Use `category.by_attribute` (e.g. an ISBN means books) and `category.fallback`. |

## From the terminal

```bash
node scripts/mcp-call.ts admin analyze_site '{"url":"https://example.ge"}' > /tmp/analysis.json
```

Edit the `draft_recipe` in that file, wrap it as `{"recipe": {...}}` in `my-recipe.json`, then:

```bash
node scripts/mcp-call.ts admin save_recipe "$(cat my-recipe.json)"
```

```bash
node scripts/mcp-call.ts admin test_recipe '{"merchant_id":"example"}'
```

```bash
node src/importer/run.ts example
```

Use `run.ts` for the import, not `start_import` through `mcp-call.ts`: that script stops the server when the call returns, which would stop a background import too.

If the shop runs on Shopify (`/products.json` answers), don't read its pages: use the feed. The recipe needs only `"discovery": { "feed": { "kind": "shopify" } }` and a `category.by_type` map from the shop's product types to our words. The whole catalog arrives in a few requests.

If the shop belongs to a field with a vocabulary in `data/vocab/` (for example flowers), add `"vocab": "flowers"` to its recipe, so every product gets English tags at import. A Georgian-only shop then turns up for English searches too.

Then rebuild the merchant profiles for the dashboard (and `GET /merchants`):

```bash
node scripts/profiles.ts
```

Always write what you learned into `docs/merchants/<id>.md`.
