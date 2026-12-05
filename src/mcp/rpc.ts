// MCP JSON-RPC handling, independent of transport. stdio.ts and http.ts both use it.
// Supports tools, resources, and MCP Apps (interactive views): a tool can point at a
// ui:// resource via _meta.ui.resourceUri and return structuredContent for that view.

export interface ToolDef {
  description: string;
  inputSchema: Record<string, unknown>;
  run: (args: any) => unknown | Promise<unknown>;
  title?: string;
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
  /** ui:// resource that renders this tool's result (MCP Apps). */
  uiResourceUri?: string;
  /** Also return the result as structuredContent (needed by views; must be an object). */
  structured?: boolean;
  /**
   * The text the model reads, when it should differ from the view's data. MCP Apps hosts give the
   * view `structuredContent` and the model `content`; without this, `content` is the same data as JSON.
   */
  modelText?: (out: any) => string;
  /** Callable, but left out of tools/list (kept for scripts and older clients). */
  hidden?: boolean;
}

export interface ResourceDef {
  uri: string;
  name: string;
  description?: string;
  mimeType: string;
  /** Older addresses of the same resource that clients may still have cached. */
  alsoAnswers?: (uri: string) => boolean;
  read: () => { text: string; _meta?: Record<string, unknown> };
}

export class ToolError extends Error {
  code: string;
  constructor(code: string, msg: string) { super(msg); this.code = code; }
}

export interface ServerSpec {
  name: string;
  version: string;
  /** Display name and icons for clients that show them (MCP 2025-11-25 `Implementation`). */
  title?: string;
  icons?: { src: string; mimeType?: string; sizes?: string[] }[];
  websiteUrl?: string;
  instructions: string;
  tools: Record<string, ToolDef>;
  resources?: ResourceDef[];
}

const SUPPORTED = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

/** Returns a function that answers one JSON-RPC message (null for notifications). */
export function createHandler(spec: ServerSpec) {
  const resources = spec.resources ?? [];

  async function call(name: string, args: any) {
    const tool = spec.tools[name];
    try {
      if (!tool) throw new ToolError("UNKNOWN_TOOL", `Unknown tool ${name}`);
      const out = await tool.run(args ?? {});
      const structured = tool.structured && out && typeof out === "object" && !Array.isArray(out);
      const text = typeof out === "string" ? out : structured && tool.modelText ? tool.modelText(out) : JSON.stringify(out, null, 2);
      return { content: [{ type: "text", text }], ...(structured ? { structuredContent: out } : {}) };
    } catch (e: any) {
      return { content: [{ type: "text", text: JSON.stringify({ error: e.code || "ERROR", message: e.message }) }], isError: true };
    }
  }

  function listTools() {
    return Object.entries(spec.tools).filter(([, t]) => !t.hidden).map(([name, t]) => ({
      name,
      ...(t.title ? { title: t.title } : {}),
      description: t.description,
      inputSchema: t.inputSchema,
      ...(t.annotations ? { annotations: t.annotations } : {}),
      // Nested key is the current MCP Apps form; the flat key keeps older hosts working.
      ...(t.uiResourceUri ? { _meta: { ui: { resourceUri: t.uiResourceUri }, "ui/resourceUri": t.uiResourceUri } } : {}),
    }));
  }

  return async function handle(msg: any): Promise<unknown | null> {
    if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") return { jsonrpc: "2.0", id: msg?.id ?? null, error: { code: -32600, message: "Invalid request" } };
    if (msg.id === undefined || msg.id === null) return null; // notification
    const ok = (result: unknown) => ({ jsonrpc: "2.0", id: msg.id, result });
    const fail = (code: number, message: string) => ({ jsonrpc: "2.0", id: msg.id, error: { code, message } });
    switch (msg.method) {
      case "initialize": {
        const asked = msg.params?.protocolVersion;
        return ok({ protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[1],
          capabilities: { tools: {}, ...(resources.length ? { resources: {} } : {}) },
          serverInfo: { name: spec.name, version: spec.version, ...(spec.title ? { title: spec.title } : {}), ...(spec.icons?.length ? { icons: spec.icons } : {}), ...(spec.websiteUrl ? { websiteUrl: spec.websiteUrl } : {}) },
          instructions: spec.instructions });
      }
      case "ping": return ok({});
      case "tools/list": return ok({ tools: listTools() });
      case "tools/call": return ok(await call(msg.params?.name, msg.params?.arguments));
      case "resources/list":
        return ok({ resources: resources.map(r => ({ uri: r.uri, name: r.name, ...(r.description ? { description: r.description } : {}), mimeType: r.mimeType })) });
      case "resources/templates/list": return ok({ resourceTemplates: [] });
      case "resources/read": {
        const asked = String(msg.params?.uri ?? "");
        const r = resources.find(x => x.uri === asked) ?? resources.find(x => x.alsoAnswers?.(asked));
        if (!r) return fail(-32002, `Resource not found: ${asked}`);
        const { text, _meta } = r.read();
        return ok({ contents: [{ uri: asked, mimeType: r.mimeType, text, ...(_meta ? { _meta } : {}) }] });
      }
      default: return fail(-32601, `Method not found: ${msg.method}`);
    }
  };
}
