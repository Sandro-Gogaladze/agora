// The interactive product view (an MCP App). Assistants that support MCP Apps render it
// inside the conversation:
//   - show_products: the picks as cards (or a side-by-side comparison), with "Add to basket",
//     suggestion chips that continue the conversation, and a fullscreen "browse" mode;
//   - create_checkout: an order summary per shop, with live-checked prices, delivery and arrival,
//     totals, an 18+ gate for alcohol, and the hand-off (shop links, or a WhatsApp order).
// The basket lives in the view and is reported back to the assistant as context.
// Every card links to the shop's own product page; nothing is charged anywhere.
//
// Spec: MCP Apps (io.modelcontextprotocol/ui). The page itself is src/shop/view.html; the browser
// client comes from the official @modelcontextprotocol/ext-apps package. Its CDN, the photo resizer
// and the shops' image hosts are declared in the resource's CSP, so the sandbox lets them load.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { ResourceDef } from "../mcp/rpc.ts";
import { loadCatalog } from "../catalog/store.ts";

const APP_CLIENT = "https://unpkg.com/@modelcontextprotocol/ext-apps@1.7.5/dist/src/app-with-deps.js";
// Serves smaller copies of the shops' photos (the originals are often 500 KB+ PNGs).
// The view falls back to the original when it can't load the small one.
const IMAGE_RESIZER = "https://wsrv.nl";

const HTML = readFileSync(new URL("./view.html", import.meta.url), "utf8").replace("__APP_CLIENT__", APP_CLIENT);
// The agent-payments view (flow "mandate"): the mandate card, the picks, the best pick and the payment.
const AGENT_HTML = readFileSync(new URL("./agent-view.html", import.meta.url), "utf8").replace("__APP_CLIENT__", APP_CLIENT);

// The sites the view may load from: the app client, the resizer and every shop's image host.
function allowedOrigins(): string[] {
  const images = new Set<string>();
  for (const p of loadCatalog()) for (const i of p.images.slice(0, 1)) { try { images.add(new URL(i).origin); } catch { /* skip */ } }
  return [new URL(APP_CLIENT).origin, IMAGE_RESIZER, ...[...images].sort()];
}

// The address carries a hash of the HTML *and* of the allowed sites. Clients cache the view by its
// address, CSP included: when a new shop brings a new image host, the address must change too,
// or the client keeps the old CSP and the new shop's photos stay blank.
const VIEW_BASE = "ui://georgian-shops/products";
export const VIEW_URI = `${VIEW_BASE}-${createHash("sha256").update(HTML).update("\n" + allowedOrigins().join(" ")).digest("hex").slice(0, 10)}`;

const AGENT_BASE = "ui://georgian-shops/agent";
export const AGENT_VIEW_URI = `${AGENT_BASE}-${createHash("sha256").update(AGENT_HTML).update("\n" + allowedOrigins().join(" ")).digest("hex").slice(0, 10)}`;

/** The view resource, with a CSP that allows the app client, the resizer and the shops' image hosts. */
export function productView(): ResourceDef {
  return {
    uri: VIEW_URI,
    name: "Georgian Shops product view",
    description: "Product cards, comparison, basket and order summary, with links to each shop's own page.",
    mimeType: "text/html;profile=mcp-app",
    // Clients that cached an older tool list still ask for an older address: serve them today's view.
    alsoAnswers: (uri) => uri === VIEW_BASE || uri.startsWith(VIEW_BASE + "-"),
    read: () => ({
      text: HTML,
      _meta: { ui: { csp: { resourceDomains: allowedOrigins() }, prefersBorder: false } },
    }),
  };
}

/** The agent-payments view: mandate card (with its bank), picks, best pick, payment with the mandate checks. */
export function agentView(): ResourceDef {
  return {
    uri: AGENT_VIEW_URI,
    name: "Agora agent payments view",
    description: "The bank mandate card, product picks, the chosen pick and the payment checked against the mandate.",
    mimeType: "text/html;profile=mcp-app",
    alsoAnswers: (uri) => uri === AGENT_BASE || uri.startsWith(AGENT_BASE + "-"),
    read: () => ({
      text: AGENT_HTML,
      _meta: { ui: { csp: { resourceDomains: allowedOrigins() }, prefersBorder: false } },
    }),
  };
}
