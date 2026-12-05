// Polite fetcher for merchant websites.
// - honest User-Agent
// - obeys robots.txt (our bot name and "*")
// - at most one request per second per host
// - on-disk cache, so re-running an import doesn't hit the site again

import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { CACHE } from "./paths.ts";

export const BOT_NAME = "AgentReadyGeorgiaBot";
export const USER_AGENT = `Mozilla/5.0 (compatible; ${BOT_NAME}/0.1; hackathon prototype)`;
const CACHE_DIR = join(CACHE, "http");
const MIN_GAP_MS = 1000;

const lastHit = new Map<string, number>();
const robotsCache = new Map<string, { allow: boolean; path: string }[]>();

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function throttle(host: string) {
  const wait = (lastHit.get(host) ?? 0) + MIN_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
}

async function rawGet(url: string): Promise<{ status: number; body: string; url: string }> {
  await throttle(new URL(url).host);
  const res = await fetch(url, { headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml,application/xml,application/json;q=0.9,*/*;q=0.8" }, redirect: "follow" });
  return { status: res.status, body: await res.text(), url: res.url };
}

interface Rule { allow: boolean; path: string }

/**
 * Parse robots.txt into groups. A group is one or more User-agent lines followed by
 * rules; a User-agent line that comes after any other directive starts a new group.
 */
export function parseRobots(body: string): { agents: string[]; rules: Rule[] }[] {
  const groups: { agents: string[]; rules: Rule[] }[] = [];
  let cur: { agents: string[]; rules: Rule[] } | null = null;
  let lastWasAgent = false;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (cur && (key === "allow" || key === "disallow") && val) cur.rules.push({ allow: key === "allow", path: val });
  }
  return groups;
}

// Rules that apply to us: groups naming our bot, else the "*" groups.
async function robotsRules(origin: string): Promise<Rule[]> {
  if (robotsCache.has(origin)) return robotsCache.get(origin)!;
  let rules: Rule[] = [];
  try {
    const { status, body } = await rawGet(origin + "/robots.txt");
    if (status === 200) {
      const groups = parseRobots(body);
      const mine = groups.filter(g => g.agents.includes(BOT_NAME.toLowerCase()));
      rules = (mine.length ? mine : groups.filter(g => g.agents.includes("*"))).flatMap(g => g.rules);
    }
  } catch { /* no robots.txt reachable: nothing disallowed */ }
  robotsCache.set(origin, rules);
  return rules;
}

// robots.txt patterns: "*" = anything, trailing "$" = end of URL. A rule without a
// leading "/" (e.g. "data.php") is treated as matching anywhere in the path.
function ruleMatches(rule: string, path: string) {
  const anchoredEnd = rule.endsWith("$");
  const r = anchoredEnd ? rule.slice(0, -1) : rule;
  const body = r.split("*").map(s => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
  return new RegExp((rule.startsWith("/") ? "^" : "^.*") + body + (anchoredEnd ? "$" : "")).test(path);
}

// The most specific (longest) matching rule decides; Allow wins a tie. No match = allowed.
export async function allowedByRobots(url: string): Promise<boolean> {
  const u = new URL(url);
  const path = u.pathname + u.search;
  let best: Rule | null = null;
  for (const r of await robotsRules(u.origin)) {
    if (!ruleMatches(r.path, path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return !best || best.allow;
}

export interface Page { status: number; body: string; url: string; fromCache: boolean; fetchedAt: string }

export async function fetchPage(url: string, { ttlHours = 12 } = {}): Promise<Page> {
  mkdirSync(CACHE_DIR, { recursive: true });
  const file = join(CACHE_DIR, createHash("sha1").update(url).digest("hex") + ".json");
  if (existsSync(file) && Date.now() - statSync(file).mtimeMs < ttlHours * 3600e3) {
    return { ...JSON.parse(readFileSync(file, "utf8")), fromCache: true };
  }
  if (!(await allowedByRobots(url))) throw new Error(`robots.txt disallows ${url}`);
  const r = await rawGet(url);
  const page = { status: r.status, body: r.body, url: r.url, fetchedAt: new Date().toISOString() };
  if (r.status === 200) writeFileSync(file, JSON.stringify(page));
  return { ...page, fromCache: false };
}
