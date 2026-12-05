// Call one tool on one of our MCP servers from the terminal (handy for testing).
//
//   node scripts/mcp-call.ts admin analyze_site '{"url":"https://8000vintages.ge"}'
//   node scripts/mcp-call.ts shop  search_catalog '{"query":"saperavi"}'
//   node scripts/mcp-call.ts shop:8000vintages search_catalog '{"query":"saperavi"}'

import { spawn } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const [which = "", tool, argsJson = "{}"] = process.argv.slice(2);
const [kind, merchant] = which.split(":");
const script = kind === "admin" ? "src/admin/server.ts" : kind === "shop" ? "src/shop/local.ts" : "";
if (!script || !tool) { console.error("usage: node scripts/mcp-call.ts <admin|shop[:merchant]> <tool> '<json args>'"); process.exit(1); }

const srv = spawn(process.execPath, [join(ROOT, script), ...(merchant ? ["--merchant", merchant] : [])], { stdio: ["pipe", "pipe", "inherit"] });
let buf = "";
srv.stdout.on("data", d => {
  buf += d;
  let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const msg = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
    if (msg.id === 2) {
      const r = msg.result;
      console.log(r?.isError ? "ERROR " : "", r?.content?.[0]?.text ?? JSON.stringify(msg));
      srv.stdin.end();
    }
  }
});
const send = (m: object) => srv.stdin.write(JSON.stringify(m) + "\n");
send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "mcp-call", version: "0" } } });
send({ jsonrpc: "2.0", method: "notifications/initialized" });
send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: tool, arguments: JSON.parse(argsJson) } });
