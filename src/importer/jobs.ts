// Runs an import and keeps a progress file (data/jobs/<merchant>.json), so a long
// import can run in the background of the admin MCP and be checked on.

import { writeFileSync, readFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fetchPage } from "../lib/http.ts";
import { saveCatalog } from "../catalog/store.ts";
import type { Product } from "../catalog/schema.ts";
import type { Importer } from "./types.ts";
import { DATA } from "../lib/paths.ts";

export interface JobStatus {
  merchant_id: string;
  state: "discovering" | "importing" | "done" | "failed";
  started_at: string;
  finished_at?: string;
  total: number;
  done: number;
  imported: number;
  skipped: number;
  errors: number;
  eta_minutes?: number;
  last_error?: string;
  updated_at?: string;
}

const JOBS = () => join(DATA, "jobs");
const running = new Set<string>();

export function readJob(id: string): JobStatus | null {
  const f = join(JOBS(), `${id}.json`);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null;
}

function writeJob(s: JobStatus) {
  s.updated_at = new Date().toISOString();
  mkdirSync(JOBS(), { recursive: true });
  writeFileSync(join(JOBS(), `${s.merchant_id}.json`), JSON.stringify(s, null, 2));
}

// Running here, or in another process (e.g. the terminal runner) that wrote progress in the last 2 minutes.
export const isRunning = (id: string) => {
  if (running.has(id)) return true;
  const j = readJob(id);
  return !!j && (j.state === "importing" || j.state === "discovering") && !!j.updated_at && Date.now() - Date.parse(j.updated_at) < 120_000;
};

export async function runImport(imp: Importer, limit: number, onProgress?: (s: JobStatus) => void): Promise<JobStatus> {
  const id = imp.merchantId;
  running.add(id);
  const s: JobStatus = { merchant_id: id, state: "discovering", started_at: new Date().toISOString(), total: 0, done: 0, imported: 0, skipped: 0, errors: 0 };
  writeJob(s);
  const products: Product[] = [];
  const save = () => saveCatalog({ merchant_id: id, imported_at: new Date().toISOString(), stats: { discovered: s.total, imported: s.imported, skipped: s.skipped, errors: s.errors }, products });
  try {
    const urls = await imp.discover(limit);
    s.state = "importing"; s.total = urls.length; writeJob(s);
    const t0 = Date.now();
    for (const url of urls) {
      try {
        const page = await fetchPage(url);
        if (imp.parseMany) {   // a feed page: many products at once
          const ps = page.status === 200 ? imp.parseMany(url, page.body, page.fetchedAt) : [];
          if (ps.length) { products.push(...ps); s.imported += ps.length; } else s.skipped++;
        } else {
          const p = page.status === 200 ? imp.parse(url, page.body, page.fetchedAt) : null;
          if (p) { products.push(p); s.imported++; } else s.skipped++;
        }
      } catch (e: any) { s.errors++; s.last_error = `${url}: ${e.message}`; }
      s.done++;
      s.eta_minutes = Math.round(((Date.now() - t0) / s.done) * (s.total - s.done) / 60000);
      if (s.done % 25 === 0) { writeJob(s); save(); }
      onProgress?.(s);
    }
    s.state = "done";
  } catch (e: any) {
    s.state = "failed"; s.last_error = e.message;
  } finally {
    s.finished_at = new Date().toISOString(); s.eta_minutes = 0;
    if (s.imported) save();
    writeJob(s);
    running.delete(id);
  }
  return s;
}
