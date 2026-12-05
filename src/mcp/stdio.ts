// MCP over stdio (newline-delimited JSON-RPC 2.0). Used for local servers
// (desktop and command-line MCP clients). The public HTTP version is src/shop/http.ts.

import { createHandler, type ServerSpec } from "./rpc.ts";
export { ToolError, type ToolDef } from "./rpc.ts";

export function serveStdio(spec: ServerSpec) {
  const handle = createHandler(spec);
  const send = (msg: unknown) => process.stdout.write(JSON.stringify(msg) + "\n");

  let buf = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk: string) => {
    buf += chunk;
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      let parsed: any;
      try { parsed = JSON.parse(line); } catch (e: any) { send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: " + e.message } }); continue; }
      const msgs = Array.isArray(parsed) ? parsed : [parsed];
      Promise.all(msgs.map(handle))
        .then(rs => { const out = rs.filter(r => r !== null); if (out.length) send(Array.isArray(parsed) ? out : out[0]); })
        .catch(e => console.error(e));
    }
  });
  // Exit when the client disconnects.
  process.stdin.on("end", () => process.exit(0));
}
