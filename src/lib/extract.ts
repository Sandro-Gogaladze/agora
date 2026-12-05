// Helpers for reading product data out of HTML.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

export function unescapeHtml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+|#39);/gi, (m, e: string) => {
    if (e[0] === "#") return String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export const stripTags = (s: string) => unescapeHtml(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** Visible text of a page as trimmed, non-empty lines (scripts and styles removed). */
export function textLines(html: string): string[] {
  const t = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, "").replace(/<[^>]+>/g, "\n");
  return unescapeHtml(t).split("\n").map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean);
}

/** For "label / value" tables rendered as consecutive lines: value of the first matching label. */
export function valueAfter(lines: string[], label: string | RegExp): string | undefined {
  const i = lines.findIndex(l => (typeof label === "string" ? l === label : label.test(l)));
  return i >= 0 ? lines[i + 1] : undefined;
}

export function metaContent(html: string, key: string): string | undefined {
  const rx = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']`, "i");
  const m = html.match(rx) || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, "i"));
  return m ? unescapeHtml(m[1]).trim() : undefined;
}

/** Every schema.org Product object in the page's JSON-LD blocks. */
export function jsonLdProducts(html: string): any[] {
  const out: any[] = [];
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: any;
    try { data = JSON.parse(m[1].trim()); } catch { continue; }
    const stack = [data];
    while (stack.length) {
      const it = stack.pop();
      if (Array.isArray(it)) { stack.push(...it); continue; }
      if (!it || typeof it !== "object") continue;
      if (it["@graph"]) stack.push(it["@graph"]);
      const types = [].concat(it["@type"] ?? []).map((t: string) => String(t).replace(/^https?:\/\/schema\.org\//, ""));
      if (types.includes("Product")) out.push(it);
    }
  }
  return out;
}

export function firstOffer(p: any): any {
  const o = p?.offers;
  return Array.isArray(o) ? o[0] ?? {} : o ?? {};
}

/**
 * Label/value pairs from a product page's spec table, whatever markup it uses:
 * <dt>/<dd>, <th>/<td> rows, and "…label" / "…value" class pairs (e.g. CS-Cart's
 * ty-product-feature__label / __value). Returns [label, value] in page order, first wins.
 */
export function labelValuePairs(html: string): [string, string][] {
  const body = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, "");
  const out = new Map<string, string>();
  const add = (l: string, v: string) => {
    const label = stripTags(l).replace(/:\s*$/, "").trim();
    const value = stripTags(v);
    if (label && value && label !== value && label.length <= 40 && value.length <= 200 && !out.has(label)) out.set(label, value);
  };
  for (const m of body.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi)) add(m[1], m[2]);
  for (const m of body.matchAll(/<tr[^>]*>\s*<t[hd][^>]*>([\s\S]*?)<\/t[hd]>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<\/tr>/gi)) add(m[1], m[2]);
  const labelRx = /<(span|div|dt|th|label|p|strong)\b[^>]*class="[^"]*(?:__|-|_|\b)label\b[^"]*"[^>]*>([\s\S]*?)<\/\1>/gi;
  for (const m of body.matchAll(labelRx)) {
    const after = body.slice(m.index! + m[0].length, m.index! + m[0].length + 1500);
    const nextLabel = after.search(/class="[^"]*(?:__|-|_|\b)label\b/i);
    const v = after.match(/<(div|span|dd|td|p)\b[^>]*class="[^"]*(?:__|-|_|\b)value\b[^"]*"[^>]*>([\s\S]*?)<\/\1>/i);
    if (v && (nextLabel < 0 || v.index! < nextLabel)) add(m[2], v[2]);
  }
  return [...out.entries()];
}

export function canonicalUrl(html: string): string | undefined {
  const m = html.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i) || html.match(/<link[^>]+href=["']([^"']+)["'][^>]*rel=["']canonical["']/i);
  return m ? unescapeHtml(m[1]) : undefined;
}

export const inStockFrom = (availability: unknown): boolean | null =>
  availability == null ? null : /InStock|LimitedAvailability|PreOrder/i.test(String(availability));

export const toPrice = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
};
