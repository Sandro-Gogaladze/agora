# Publishing the shop MCP

**Live now:** `https://agent-ready-georgia-360309906000.europe-west1.run.app` on Google Cloud Run (project `agent-ready-georgia-516009`, service `agent-ready-georgia`, region `europe-west1`, public access). It rebuilds automatically on every push to `main` of `Sandro-Gogaladze/agora`, the repo it deploys from since 5 Dec 2026.

`src/shop/http.ts` serves the **buyer-side** tools (`search_catalog`, `show_products`, `get_product`, `get_merchant`, `create_checkout`) and the product-card view over MCP's Streamable HTTP transport:

| URL | Serves |
|---|---|
| `https://<host>/mcp` | all shops |
| `https://<host>/m/8000vintages/mcp` | one shop |
| `https://<host>/health` | status and catalog sizes |
| `https://<host>/` | a page with connect instructions |

It's read-only and stateless, with no dependencies. The admin tools are **not** part of it: they write data and fetch arbitrary websites, so they stay on the operator's machine.

The `Dockerfile` copies only the shop server (`src/shop`, `src/mcp`, `src/catalog`, `src/lib`) and the data it reads (`data/merchants.json`, `data/catalog/`).

Test it locally:

```bash
PORT=8787 node src/shop/http.ts
```

```bash
npx @modelcontextprotocol/inspector --cli http://localhost:8787/mcp --transport http --method tools/list
```

## Google Cloud Run, from this GitHub repo (browser only)

1. **Google Cloud:** at console.cloud.google.com, create a project and attach billing.
2. **Cloud Run → Create service** (some screens say **Deploy container**):
   - **Continuously deploy from a repository** → **Set up with Cloud Build** → connect GitHub → pick `Sandro-Gogaladze/agora`, branch `main`;
   - **Build type: Dockerfile**, path `/Dockerfile` → Save;
   - **Service name** `agent-ready-georgia`, **Region** `us-central1`;
   - **Authentication: Allow public access** (unauthenticated invocations);
   - leave the container port at 8080 → **Create**.
3. Wait for the build (a few minutes). Open `https://<service-url>/health`: it should list the shops with product counts.
4. In any assistant that supports custom MCP connectors, add `https://<service-url>/mcp` (all shops) or `https://<service-url>/m/<merchant>/mcp` (one shop).

**Updating the catalog:** re-import on the operator's machine, commit `data/catalog/`, push. Cloud Run rebuilds by itself.

**After renaming the GitHub repo, or moving to another one:** pushes stop deploying, because the Cloud Build trigger still points at the old name (GitHub shows the push's "Google Cloud Build" check as queued, and nothing builds). Fix: **Cloud Build → Triggers** (region **global**) → the `rmgpgab-agent-ready-georgia-…` trigger → **Source → Repository → Connect new repository** → GitHub (Cloud Build GitHub App) → pick the renamed repo → **Connect** (skip creating a new trigger) → select it in the trigger. **Save**. Keep the repo name lowercase: the build's image name is made from it (`$REPO_NAME`) and must be lowercase, so a name with capitals fails at once with `invalid image name` (the other fix is to replace `$REPO_NAME` in the trigger's inline YAML). The Cloud Run service and its URL don't change. Done on 29 Nov 2026: renamed to `agora-agentic-commerce` (briefly `Agora-Agentic-Commerce`). Done again on 5 Dec 2026: the trigger now builds `Sandro-Gogaladze/agora`, so pushes to `agora-agentic-commerce` no longer deploy. If the new repo isn't in the list, give the Cloud Build GitHub app access to it first: GitHub → Settings → Applications → Google Cloud Build → Configure.

**For the demo:** in the service's settings, set **Minimum instances = 1** so the first request isn't a cold start. That costs a few dollars a month; set it back to 0 afterwards.

**For test payments (the test bank, `docs/PAYMENTS.md`):** in Cloud Run → the service → **Edit & deploy new revision**:
- **Maximum instances = 1** (Containers → Revision scaling): test payments are kept in a file on the instance, and a second instance wouldn't see them;
- **Variables & secrets → add `PAY_SECRET`** with a long random value (e.g. from `openssl rand -hex 32`), so checkouts and payments stay valid across restarts.
A new deploy or restart clears test payments; that's expected for the test bank.

The console's wording changes from time to time; the steps stay the same.

## Other hosts

The same `Dockerfile` runs on Render, Railway or Fly. Free tiers usually sleep when idle, and the first request after a sleep can take up to a minute.

## Quick test from a laptop (a tunnel)

```bash
PORT=8787 node src/shop/http.ts
```

In a second terminal:

```bash
cloudflared tunnel --url http://localhost:8787
```

Use the printed `https://<random>.trycloudflare.com/mcp`. The laptop must stay on, and the address changes each time.

## The connector's logo

The server carries Agora's icon in two ways: in its MCP identity (`serverInfo.title` "Agora" and `serverInfo.icons`, from `src/shop/brand.ts`), and as favicon files at its root (`/favicon.ico`, `/icon.png`, `/icon.svg`, `/apple-touch-icon.png`, linked from `/`). Clients that read MCP icons show it.

claude.ai doesn't read MCP icons for custom connectors yet (anthropics/claude-ai-mcp#152, open). Users there report that it shows Google's favicon for the **last two parts** of the connector's domain, saved when the connector is added. For `…run.app` that is `run.app`, Google's own domain, so no Cloud Run URL can show the Agora logo. To get it:

1. Put the server on a domain Agora owns, e.g. `mcp.<agora-domain>` with a Cloud Run domain mapping. Avoid two-part endings like `.com.ge`, because only the last two parts are used.
2. Make that domain's root (`https://<agora-domain>/`) serve the Agora favicon: the website already has it (`app/src/app/icon.svg`); add a PNG or `favicon.ico` too, since favicon services prefer them. If this server is mapped to the root, it serves them already.
3. Check Google has it: `https://www.google.com/s2/favicons?domain=<agora-domain>&sz=64`. A new favicon can take days to appear.
4. In claude.ai, remove the connector and add it again with the new URL (and update `CONNECTOR_URL` in `app/src/content/site.ts`).

## Later

- Daily refresh on the server (a scheduled import writing to a persistent disk) instead of redeploying.
- The admin tools over HTTP, behind a login.
- Listing in the MCP registry and in assistants' connector directories.
