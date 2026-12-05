// SHOP MCP over HTTP (MCP "Streamable HTTP" transport, stateless, JSON responses).
// This is the public server: deploy it and anyone can add the URL as a connector in their assistant.
//
//   PORT=8787 node src/shop/http.ts
//
//   POST /mcp              all merchants
//   POST /m/<merchant>/mcp one merchant
//   GET  /health           status + catalog sizes
//   GET  /merchants        merchant profiles (data/profiles.json), /merchants/<id> for one
//   GET  /                 what this is and how to connect
//   GET  /favicon.ico, /icon.png, /icon.svg, /apple-touch-icon.png   Agora's icon
//   /pay/<order>[/done]    our payment pages: choose a bank, then the bank's approval; where the bank sends the buyer back
//   /receipt/<order>?t=…  the buyer's receipt for an order paid under a mandate (receipt.ts)
//   /mandate/<id>[/done]   approving an agent-payment mandate: choose a bank, then its consent screen; where it sends the buyer back
//   POST /agora/callbacks/bank   the bank's signed status callbacks
//   /merchant/<id>, /agora/control, /demo   for recording the demo: a shop's Agora page, the control room, the storyboard (demo-site.ts)
//   /sandbox-bank/…        the test bank for trying payments (only when data/payments.json is in sandbox mode)
//
// Buyers' tools only. The admin tools are not served here.

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createHandler } from "../mcp/rpc.ts";
import { shopSpec } from "./spec.ts";
import { loadMerchants, loadCatalog } from "../catalog/store.ts";
import { loadProfiles } from "../catalog/profiles.ts";
import { handleBank } from "../pay/bank.ts";
import { paymentsOn, setPublicBase } from "../pay/config.ts";
import { handlePay } from "../pay/pages.ts";
import { handleAgoraMandatePages } from "../pay/mandate-pages.ts";
import { handleDemoSite } from "../pay/demo-site.ts";
import { handleReceipt } from "../pay/receipt.ts";
import { brandFile, ICON_LINKS } from "./brand.ts";

const PORT = Number(process.env.PORT || 8787);
const MAX_BODY = 1_000_000;

type Handler = ReturnType<typeof createHandler>;
const handlers = new Map<string, Handler>();
function handlerFor(scope: string | undefined): Handler | null {
  const key = scope ?? "*";
  if (!handlers.has(key)) {
    if (scope && !loadMerchants().some(m => m.id === scope)) return null;
    handlers.set(key, createHandler(shopSpec(scope)));
  }
  return handlers.get(key)!;
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, mcp-session-id, mcp-protocol-version, authorization",
  "access-control-expose-headers": "mcp-session-id",
};

function send(res: ServerResponse, status: number, body?: unknown, type = "application/json") {
  res.writeHead(status, { ...CORS, ...(body !== undefined ? { "content-type": type } : {}) });
  res.end(body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => { size += c.length; if (size > MAX_BODY) { reject(new Error("too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function baseUrl(req: IncomingMessage) {
  const proto = (req.headers["x-forwarded-proto"] as string)?.split(",")[0] || "http";
  return `${proto}://${req.headers["x-forwarded-host"] || req.headers.host}`;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://x");
  if (req.method === "OPTIONS") return send(res, 204);
  // Payment approval links point back at whatever address this server was reached at.
  setPublicBase(baseUrl(req));
  if (paymentsOn() && (handleReceipt(req, res, url) || await handlePay(req, res, url) || await handleAgoraMandatePages(req, res, url, () => readBody(req)) || await handleDemoSite(req, res, url, () => readBody(req)) || await handleBank(req, res, url))) return;

  const m = url.pathname.match(/^\/(?:m\/([a-z0-9-]+)\/)?mcp\/?$/);
  if (m) {
    const handle = handlerFor(m[1]);
    if (!handle) return send(res, 404, { error: `Unknown merchant ${m[1]}` });
    if (req.method !== "POST") { res.setHeader("allow", "POST, OPTIONS"); return send(res, 405, { error: "Use POST (stateless Streamable HTTP; no SSE stream)" }); }
    let parsed: any;
    try { parsed = JSON.parse(await readBody(req)); }
    catch { return send(res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }); }
    const msgs = Array.isArray(parsed) ? parsed : [parsed];
    const out = (await Promise.all(msgs.map(handle))).filter(r => r !== null);
    if (!out.length) return send(res, 202);
    return send(res, 200, Array.isArray(parsed) ? out : out[0]);
  }

  // Merchant profiles for the onboarding dashboard: what each shop sells, how it was read,
  // catalog size and stock, price range, delivery, order channels, sample products.
  const pm = url.pathname.match(/^\/merchants(?:\/([a-z0-9-]+))?\/?$/);
  if (req.method === "GET" && pm) {
    const profiles = loadProfiles();
    if (!pm[1]) return send(res, 200, { merchants: profiles });
    const one = profiles.find(x => x.id === pm[1]);
    return one ? send(res, 200, one) : send(res, 404, { error: `Unknown merchant ${pm[1]}` });
  }

  // Agora's icon at the usual favicon addresses, for anything that shows this server with a logo.
  const icon = (req.method === "GET" || req.method === "HEAD") && brandFile(url.pathname);
  if (icon) {
    res.writeHead(200, { ...CORS, "content-type": icon.type, "content-length": icon.body.length, "cache-control": "public, max-age=86400" });
    return res.end(req.method === "HEAD" ? undefined : icon.body);
  }

  if (req.method === "GET" && url.pathname === "/health") {
    const merchants = loadMerchants().map(x => ({ id: x.id, name: x.name, products: loadCatalog(x.id).length }));
    return send(res, 200, { ok: true, merchants });
  }

  if (req.method === "GET" && url.pathname === "/") {
    const base = baseUrl(req);
    const rows = loadMerchants().map(x => `<li><b>${x.name}</b> (${loadCatalog(x.id).length} products): <code>${base}/m/${x.id}/mcp</code></li>`).join("");
    return send(res, 200, `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Agora</title>${ICON_LINKS}
<style>body{font:16px/1.5 system-ui;max-width:680px;margin:32px auto;padding:0 16px}code{background:#f2f2f2;padding:2px 6px;border-radius:4px}h1{display:flex;align-items:center;gap:12px}</style>
<h1><img src=/icon.svg alt="" width=40 height=40>Agora</h1><p>Georgian shops' own websites as an MCP server any shopping assistant can shop from.</p>
<p><b>All shops:</b> <code>${base}/mcp</code></p><ul>${rows}</ul>
<p>In any assistant that supports MCP connectors: add a custom connector and paste one of the URLs above.</p>`, "text/html; charset=utf-8");
  }

  send(res, 404, { error: "Not found" });
});

server.listen(PORT, () => console.error(`shop MCP over HTTP on :${PORT}  (POST /mcp, /m/<merchant>/mcp)`));
