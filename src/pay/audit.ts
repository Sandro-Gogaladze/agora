// Agora's audit log for agent payments: one JSON line per event in .cache/pay/audit.jsonl, each line
// carrying the hash of the line before it, so any edit or deletion breaks the chain (verifyChain).
// Actors: agent (the buyer's assistant, through a tool), agora (our own checks and actions),
// bank (decisions and signed callbacks), user (the buyer, at the bank or on our pages).
// Phone numbers are masked; no account numbers of the buyer are ever written here.

import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CACHE } from "../lib/paths.ts";

export type Actor = "agent" | "agora" | "bank" | "shop" | "user";
export interface AuditEntry {
  seq: number;
  at: string;
  actor: Actor;
  event: string;
  text: string;                 // one plain line for people
  mandate_id?: string;
  order_id?: string;
  data?: Record<string, unknown>;
  prev: string;                 // hash of the previous entry ("" for the first)
  hash: string;
}

const DIR = join(CACHE, "pay");
const FILE = join(DIR, "audit.jsonl");
const GENESIS = "";

export const maskPhone = (p: unknown) => { const d = String(p ?? "").replace(/\D/g, ""); return d ? "•".repeat(Math.max(0, d.length - 2)) + d.slice(-2) : ""; };

// Mask anything that looks like a phone in the data written.
function scrub(v: unknown, key = ""): unknown {
  if (v == null) return v;
  if (/phone/i.test(key) && (typeof v === "string" || typeof v === "number")) return maskPhone(v);
  if (Array.isArray(v)) return v.map(x => scrub(x));
  if (typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, scrub(x, k)]));
  return v;
}

const hashOf = (e: Omit<AuditEntry, "hash">) => createHash("sha256").update(JSON.stringify([e.seq, e.at, e.actor, e.event, e.text, e.mandate_id ?? null, e.order_id ?? null, e.data ?? null, e.prev])).digest("hex");

export function readAudit(): AuditEntry[] {
  if (!existsSync(FILE)) return [];
  return readFileSync(FILE, "utf8").split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) as AuditEntry[];
}

function lastEntry(): AuditEntry | undefined {
  if (!existsSync(FILE)) return undefined;
  const text = readFileSync(FILE, "utf8");
  const end = text.trimEnd().lastIndexOf("\n");
  try { return JSON.parse(text.trimEnd().slice(end + 1)); } catch { return undefined; }
}

export function audit(actor: Actor, event: string, text: string, ref: { mandate_id?: string; order_id?: string } = {}, data?: Record<string, unknown>): AuditEntry {
  mkdirSync(DIR, { recursive: true });
  const last = lastEntry();
  const base: Omit<AuditEntry, "hash"> = {
    seq: (last?.seq ?? 0) + 1, at: new Date().toISOString(), actor, event, text: String(text).slice(0, 400),
    ...(ref.mandate_id ? { mandate_id: ref.mandate_id } : {}), ...(ref.order_id ? { order_id: ref.order_id } : {}),
    ...(data ? { data: scrub(data) as Record<string, unknown> } : {}),
    prev: last?.hash ?? GENESIS,
  };
  const entry: AuditEntry = { ...base, hash: hashOf(base) };
  appendFileSync(FILE, JSON.stringify(entry) + "\n");
  return entry;
}

/** True when every line's hash matches its content and links to the line before. */
export function verifyChain(entries = readAudit()): { ok: boolean; entries: number; broken_at?: number } {
  let prev = GENESIS;
  for (const e of entries) {
    const { hash, ...rest } = e;
    if (e.prev !== prev || hashOf(rest) !== hash) return { ok: false, entries: entries.length, broken_at: e.seq };
    prev = hash;
  }
  return { ok: true, entries: entries.length };
}

export const auditFor = (ref: { mandate_id?: string; order_id?: string }, limit = 12) =>
  readAudit().filter(e => (ref.mandate_id && e.mandate_id === ref.mandate_id) || (ref.order_id && e.order_id === ref.order_id)).slice(-limit);

/** Start over (demo reset): an empty log. */
export function resetAudit() { mkdirSync(DIR, { recursive: true }); writeFileSync(FILE, ""); }
