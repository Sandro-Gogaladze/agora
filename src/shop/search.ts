// Product search over the imported catalogs. Generic: nothing here knows about a particular shop.
//
// fold() gives both scripts one spelling: lowercase, no accents, Georgian written in Latin
// letters, and spellings that differ between transliterations blurred (q/k, y/i, ph/f/p, th/t,
// c/k, doubled letters), so "საფერავი" = "Saperavi" and "ქვევრი" = "qvevri". On top of that:
//   - light stemming (English plurals; Georgian case and plural endings);
//   - vocabularies: data/vocab (through ../catalog/vocab.ts, only for products tagged with it,
//     as in termMatchers) and a small built-in list of wine, book, toy and general words;
//   - typo tolerance against the catalog's own words;
//   - rarity-weighted scoring: a word most products have barely counts.

import type { Product } from "../catalog/schema.ts";
import { allVocabs } from "../catalog/vocab.ts";

export interface SearchArgs {
  query?: string; merchant_id?: string; category?: string; attributes?: Record<string, unknown>;
  min_price?: number; max_price?: number; in_stock_only?: boolean;
  sort?: "relevance" | "price_low" | "price_high" | "vintage_old" | "vintage_new";
  limit?: number; offset?: number;
}
export interface SearchResult {
  hits: Product[];
  total: number;
  expanded?: Record<string, string[]>;
  unmatched?: string[];       // query words that matched nothing (after typo tolerance)
  facets: { price: { min: number; max: number } | null; categories: [string, number][]; shops: [string, number][] };
}

// ---------- spelling ----------

const KA: Record<string, string> = {
  "ა": "a", "ბ": "b", "გ": "g", "დ": "d", "ე": "e", "ვ": "v", "ზ": "z", "თ": "t", "ი": "i", "კ": "k", "ლ": "l",
  "მ": "m", "ნ": "n", "ო": "o", "პ": "p", "ჟ": "zh", "რ": "r", "ს": "s", "ტ": "t", "უ": "u", "ფ": "p", "ქ": "k",
  "ღ": "gh", "ყ": "q", "შ": "sh", "ჩ": "ch", "ც": "ts", "ძ": "dz", "წ": "ts", "ჭ": "ch", "ხ": "kh", "ჯ": "j", "ჰ": "h",
};
// Russian letters too (some shops sell Russian books): "Стейнбек" = Steinbeck, "Достоевский" = Dostoevsky.
const RU: Record<string, string> = {
  "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e", "ж": "zh", "з": "z", "и": "i", "й": "i", "к": "k", "л": "l",
  "м": "m", "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ф": "f", "х": "kh", "ц": "ts", "ч": "ch",
  "ш": "sh", "щ": "shch", "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya",
};
const KA_RE = /[Ⴀ-ჿᲐ-Ჿⴀ-⴯]/;
const MARKS = /\p{M}+/gu;

export function fold(s: string): string {
  let t = String(s ?? "").toLowerCase();
  if (/[^\x00-\x7f]/.test(t)) t = t.normalize("NFKD").replace(MARKS, "").replace(/[ა-ჿ]/g, c => KA[c] ?? c).replace(/[а-я]/g, c => RU[c] ?? c);
  return t.replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/ph/g, "p").replace(/th/g, "t").replace(/f/g, "p").replace(/q/g, "k").replace(/y/g, "i").replace(/c(?!h)/g, "k")
    .replace(/([a-z])\1+/g, "$1").trim();
}

const foldCache = new Map<string, string>();
function foldTok(t: string): string {
  let f = foldCache.get(t);
  if (f === undefined) { f = fold(t); foldCache.set(t, f); }
  return f;
}
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(MARKS, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const KA_END = ["ებისთვის", "ისთვის", "ებისა", "ებში", "ებზე", "ებთან", "ებით", "ების", "ებს", "ები", "ისა", "ში", "ზე", "თან", "ით", "ის", "ად", "ს", "ი", "ა"];
function stem(tok: string): { raw: string; f: string } {
  if (KA_RE.test(tok)) {
    for (const e of KA_END) if (tok.length > e.length && tok.endsWith(e)) {
      const r = tok.slice(0, -e.length), f = foldTok(r);
      if (f.length >= 3) return { raw: r, f };
    }
    return { raw: tok, f: foldTok(tok) };
  }
  let r = tok;
  if (tok.length >= 4) {
    if (tok.endsWith("ies") && tok.length > 4) r = tok.slice(0, -3) + "y";
    else if (/(?:ss|x|z|ch|sh)es$/.test(tok)) r = tok.slice(0, -2);
    else if (/[^siu]s$/.test(tok)) r = tok.slice(0, -1);
  }
  const f = foldTok(r);
  return f.length >= 2 ? { raw: r, f } : { raw: tok, f: foldTok(tok) };
}

type Mode = "sub" | "pre" | "tok" | "num";
function modeFor(f: string, ka: boolean): Mode {
  if (/^\d+(?: \d+)*$/.test(f)) return "num";
  if (f.includes(" ") || f.length >= 4) return "sub";
  return f.length === 3 && ka ? "pre" : "tok";
}

// ---------- built-in vocabulary ----------
// Words the data/vocab files don't cover (wine, books, toys, general). One meaning per line,
// English and Georgian; Georgian forms may be stems ("ზღაპ" covers ზღაპარი, ზღაპრის, ზღაპრული).
// These apply to every product. Flower words live in data/vocab/flowers.json.
const BUILT_IN = [
  "wine|wines|ღვინო|ღვინ", "red|წითელი|წითლ", "white|თეთრი", "dry|მშრალი",
  "semi dry|semidry|ნახევრადმშრალი", "semi sweet|semisweet|ნახევრადტკბილი", "sweet|ტკბილი",
  "sparkling|ცქრიალა|შუშხუნა", "amber|ქარვისფერი|ქარვის",
  "book|books|წიგნი|книга|книги", "children|kids|kid|child|childrens|საბავშვო|ბავშვი",
  "history|historical|ისტორია|ისტორიული", "science|scientific|მეცნიერება|მეცნიერ|სამეცნიერო",
  "novel|novels|რომანი", "poetry|poems|poem|პოეზია|ლექსებ", "fairy|fairytale|fairytales|ზღაპარი|ზღაპ",
  "cooking|cookbook|recipes|კულინარია|რეცეპტები", "detective|დეტექტივი", "fantasy|ფენტეზი",
  "biography|memoir|ბიოგრაფია|მემუარები", "psychology|ფსიქოლოგია", "philosophy|ფილოსოფია", "business|ბიზნესი",
  "art|arts|ხელოვნება", "dictionary|ლექსიკონი", "encyclopedia|ენციკლოპედია", "comics|comic|კომიქსი",
  "textbook|სახელმძღვანელო", "hardcover|hardback|hard cover", "paperback|softcover|soft cover", "english|ინგლისური", "georgian|ქართული", "russian|რუსული|русский|русском|русская|русские",
  "toy|toys|სათამაშო", "game|games|თამაში", "puzzle|puzzles|jigsaw|ფაზლი|პაზლი|თავსატეხი", "doll|dolls|თოჯინა",
  "constructor|lego|კონსტრუქტორი|ასაწყობი", "plush|soft toy|რბილი სათამაშო", "dinosaur|dinosaurs|დინოზავრი", "space|cosmos|კოსმოსი",
  "animals|animal|ცხოველები|ცხოველი", "car|cars|მანქანა|ავტომობილი", "ball|ბურთი", "drawing|colouring|coloring|ხატვა",
  "dragon|დრაკონი", "girl|girls|გოგონა|გოგო", "boy|boys|ბიჭი",
  "gift|gifts|present|საჩუქარი|საჩუქ", "flowers|flower|floral|ყვავილები|ყვავილი", "black|შავი",
];
interface Probe { s: 0 | 1; v: string; mode: Mode; w: number }
const GROUPS: Probe[][] = [];
const TRIGGER = new Map<string, number[]>();
for (const line of BUILT_IN) {
  const g = GROUPS.length, probes: Probe[] = [];
  for (const term of line.split("|")) {
    const ka = KA_RE.test(term);
    const toks = term.toLowerCase().split(" ");
    const f = toks.length > 1 ? toks.map(foldTok).join(" ") : stem(toks[0]).f;
    probes.push({ s: ka ? 1 : 0, v: f, mode: modeFor(f, ka), w: 0.9 });
    for (const k of new Set([f, foldTok(term.toLowerCase())])) TRIGGER.set(k, [...(TRIGGER.get(k) ?? []), g]);
  }
  GROUPS.push(probes);
}

// ---------- data/vocab entries (same semantics as termMatchers) ----------
type VEntry = { key: string; res: RegExp[] };
function vocabEntries(): VEntry[] {
  try { return allVocabs().flatMap(v => Object.values(v.groups).flat()); } catch { return []; }
}
const entriesFor = (all: VEntry[], w: string) => all.filter(e => e.key === w || e.res.some(r => r.test(w)));

// ---------- index ----------
interface Idx {
  lat: string[]; ka: string[];      // folded field text per script: title, facets, description (padded with spaces)
  raw?: string[];                   // lowercase original text, built when needed
  p: Product; tagged: boolean; vintage: number | null; rich: number; stock: number;
}
const FW = [3, 2, 1];
const index = new WeakMap<Product, Idx>();
const surface = new Map<string, string>();                 // "l:"/"k:" + folded token → a word as the shop wrote it
const words = new Map<string, { n: number; shops: Set<string>; s: number }>(); // typo vocabulary
const byFirst = new Map<string, string[]>();
const seen = new Set<string>();
const TOKEN = /[\p{L}\p{M}]+|\p{N}+/gu;

function fieldTexts(p: Product): string[] {
  return [[p.title, p.title_en, p.brand].filter(Boolean).join(" "),
    [...p.category, ...Object.values(p.attributes ?? {})].join(" "), p.description ?? ""];
}

function idx(p: Product): Idx {
  let ix = index.get(p);
  if (ix) return ix;
  const addWords = !seen.has(p.id);
  if (addWords) seen.add(p.id);
  const lat: string[] = [], ka: string[] = [];
  for (const text of fieldTexts(p)) {
    const L: string[] = [], K: string[] = [];
    for (const m of text.matchAll(TOKEN)) {
      const tok = m[0], isKa = KA_RE.test(tok), f = foldTok(tok);
      if (!f) continue;
      (isKa ? K : L).push(f);
      if (!addWords) continue;
      const sk = (isKa ? "k:" : "l:") + f;
      if (!surface.has(sk)) surface.set(sk, tok.toLowerCase());
      if (f.length >= 4 && !f.includes(" ") && !/\d/.test(f)) {
        let w = words.get(f);
        if (!w) { w = { n: 0, shops: new Set(), s: 0 }; words.set(f, w); const b = byFirst.get(f[0]) ?? []; b.push(f); byFirst.set(f[0], b); }
        w.n++; w.shops.add(p.merchant_id); w.s |= isKa ? 2 : 1;
      }
    }
    lat.push(` ${L.join(" ")} `); ka.push(` ${K.join(" ")} `);
  }
  const y = String(p.attributes?.vintage ?? "").match(/\b(1[89]\d\d|20\d\d)\b/);
  ix = {
    lat, ka, p, tagged: !!p.source?.derived?.length, vintage: y ? Number(y[1]) : null,
    rich: (p.images?.length ? 1 : 0) + (p.description || Object.keys(p.attributes ?? {}).length >= 3 ? 1 : 0),
    stock: p.in_stock === true ? 2 : p.in_stock === false ? 0 : 1,
  };
  index.set(p, ix);
  return ix;
}
const rawOf = (ix: Idx) => (ix.raw ??= fieldTexts(ix.p).map(t => t.normalize("NFC").toLowerCase()));

function hitIn(t: string, v: string, mode: Mode, mid: number): number {
  if (mode === "sub") {
    let i = t.indexOf(v), best = 0;
    while (i >= 0) { if (t.charCodeAt(i - 1) === 32) return 1; best = mid; i = t.indexOf(v, i + 1); }
    return best;
  }
  const n = " " + v;
  let i = t.indexOf(n);
  while (i >= 0) {
    const e = i + n.length;
    if (mode === "pre" || t.charCodeAt(e) === 32 || (mode === "tok" && (t.startsWith("s ", e) || t.startsWith("es ", e)))) return 1;
    i = t.indexOf(n, i + 1);
  }
  return 0;
}
// Best field weight × position for one probe; `confirm`: the field's original text must also contain it.
function probeHit(ix: Idx, pr: Probe, confirm?: string): number {
  const fs = pr.s ? ix.ka : ix.lat;
  for (let f = 0; f < 3; f++) {
    const h = hitIn(fs[f], pr.v, pr.mode, pr.s ? 0.9 : 0.75);
    if (h && (!confirm || rawOf(ix)[f].includes(confirm))) return FW[f] * h;
  }
  return 0;
}
function rawHit(ix: Idx, s: string): number {
  const r = rawOf(ix);
  for (let f = 0; f < 3; f++) if (r[f].includes(s)) return FW[f];
  return 0;
}
function entryHit(ix: Idx, es: VEntry[]): number {
  const r = rawOf(ix);
  // The patterns also match the English tag names; a plain substring of the key would let
  // "peony-like" count as peony.
  for (let f = 0; f < 3; f++) if (es.some(e => e.res.some(x => x.test(r[f])))) return FW[f];
  return 0;
}

// ---------- query ----------
const STOP = new Set(("a an the for with to of in on and or me my i some something anything please find show want need looking look " +
  "under around about nice good cheap cheaper cheapest best lari laris gel usd eur is are be it its this that these those any all from by at as " +
  "can could would like get give buy have has what which who you your we our us there here very really more most less than up over below above " +
  "max maximum min minimum price priced prices cost budget expensive affordable item items product products one ones thing things kind type " +
  "approx approximately roughly between within per each also just only other else available stock store shop online " +
  "და ან რომ მინდა მინდოდა ლარი ლარამდე ლარის ლარად ლარიანი ლარზე კარგი ძალიან ერთი ეს ის ეგ რა თუ მაქვს მჭირდება გთხოვთ " +
  "მაჩვენე მაჩვენეთ მოძებნე მოძებნეთ იაფი იაფიანი საუკეთესო ლამაზი ფასი ფასად დაახლოებით მდე ნაკლები მეტი ჩემი ჩემთვის არის უნდა კი ასევე").split(" "));
const PRICE_WORD = new Set(["under", "below", "less", "cheaper", "upto", "up", "to", "max", "maximum", "around", "about", "approx", "approximately",
  "roughly", "over", "above", "more", "min", "minimum", "budget", "within", "most", "least", "than", "between", "and", "დაახლოებით"]);
const CUR_AFTER = /^(?:lari|laris|gel|usd|eur|euro|euros|dollar|dollars|ლარ\p{L}*|მდე|₾|\$|€)$/u;

interface Concept {
  label: string; rawNorm: string; ka: boolean; num: boolean;
  user: Probe[]; alts: Probe[]; entries: VEntry[]; lit: string; litStem: string; strict?: string; full: string;
}

function parse(q: string, vocab: VEntry[]): Concept[] {
  q = q.normalize("NFC").toLowerCase().replace(/\d[\d-]{8,}\d/g, m => m.replace(/-/g, "")); // hyphenated ISBNs
  const toks = [...q.matchAll(/[\p{L}\p{M}]+|\p{N}+(?:[.,]\p{N}+)?|[$€₾<>≤≥~]/gu)].map(m => m[0]);
  const drop = new Set<number>();
  // Prices in the query ("under 50", "150 lari", "₾100") are not search words: numbers stay whole-token only.
  for (let i = 0; i < toks.length; i++) {
    if (!/^\d/.test(toks[i])) continue;
    const n = parseFloat(toks[i].replace(",", ".")), year = /^\d{4}$/.test(toks[i]) && n >= 1900 && n <= 2100;
    if (CUR_AFTER.test(toks[i + 1] ?? "") || /^[$€₾<>≤≥~]$/.test(toks[i - 1] ?? "") || (!year && PRICE_WORD.has(toks[i - 1] ?? ""))) {
      drop.add(i);
      if (/^\d/.test(toks[i - 2] ?? "") && /^(?:and|to)$/.test(toks[i - 1] ?? "")) drop.add(i - 2);
    }
  }
  const out: Concept[] = [];
  const seenLabels = new Set<string>();
  toks.forEach((tok, i) => {
    if (drop.has(i) || STOP.has(tok) || /^[$€₾<>≤≥~]$/.test(tok) || seenLabels.has(tok)) return;
    const num = /^\d/.test(tok);
    if (!num && [...tok].length < 2) return;
    seenLabels.add(tok);
    if (num) {
      const v = tok.replace(/[.,]/g, " ");
      out.push({ label: tok, rawNorm: tok, ka: false, num: true, user: [{ s: 0, v, mode: "num", w: 1 }], alts: [], entries: [], lit: tok, litStem: tok, full: v });
      return;
    }
    const ka = KA_RE.test(tok), st = stem(tok), full = foldTok(tok);
    const user: Probe[] = ka
      ? [{ s: 1, v: st.f, mode: modeFor(st.f, true), w: 1 }, { s: 0, v: st.f.length >= 4 ? st.f : full, mode: full.length >= 3 ? "pre" : "tok", w: 1 }]
      : [{ s: 0, v: st.f, mode: modeFor(st.f, false), w: 1 }, { s: 1, v: st.f, mode: modeFor(st.f, false), w: 1 }];
    const groups = new Set([...(TRIGGER.get(st.f) ?? []), ...(TRIGGER.get(full) ?? [])]);
    const alts: Probe[] = [];
    const key = (p: Probe) => `${p.s}|${p.v}|${p.mode}`;
    const have = new Set(user.map(key));
    for (const g of groups) for (const p of GROUPS[g]) if (!have.has(key(p))) { have.add(key(p)); alts.push(p); }
    // A sub-word alternative makes longer ones that contain it redundant.
    const lean = alts.filter(b => !alts.some(a => a !== b && a.s === b.s && a.mode === "sub" && b.v.includes(a.v) && a.v !== b.v));
    const accented = !ka && norm(tok) !== tok && /[^\x00-\x7f]/.test(tok);
    out.push({
      label: tok, rawNorm: norm(st.raw), ka, num: false, user, alts: lean, entries: entriesFor(vocab, tok),
      lit: tok, litStem: st.raw, strict: accented ? tok : undefined, full,
    });
  });
  return out;
}

function conceptHit(c: Concept, ix: Idx): number {
  let best = 0;
  if (c.strict) best = rawHit(ix, c.strict);
  else if (c.entries.length && ix.tagged) {
    best = Math.max(c.ka ? rawHit(ix, c.lit) : 0, entryHit(ix, c.entries) * 0.9); // Latin: whole words below, not "red" in "covered"
    if (!c.ka) for (const pr of c.user) best = Math.max(best, pr.w * probeHit(ix, pr));
  } else {
    // Vocabulary words on untagged products: only the word itself, as the shop wrote it ("roses" ≠ "rosé").
    // Latin words must appear as typed (a stem would turn "roses" into "rose", which every rosé has);
    // Georgian words keep their stem, because their endings change.
    const confirm = c.entries.length ? (c.ka ? c.litStem : c.lit) : undefined;
    for (const pr of c.user) best = Math.max(best, pr.w * probeHit(ix, pr, confirm));
    // A Georgian word that also contains a vocabulary word (რქაწითელი holds წითელ, "red") still reaches an
    // English catalog when the whole word matches in transliteration (Rkatsiteli), not just its stem (ვარდ ≠ Vardzia).
    if (c.ka && c.entries.length) best = Math.max(best, probeHit(ix, { s: 0, v: c.full, mode: "tok", w: 1 }));
  }
  for (const pr of c.alts) if (pr.w * 3 > best) best = Math.max(best, pr.w * probeHit(ix, pr));
  return best;
}

// Optimal string alignment distance, stopping early past `max`.
function dist(a: string, b: string, max: number): number {
  const n = a.length, m = b.length;
  if (Math.abs(n - m) > max) return max + 1;
  let p2 = new Array<number>(m + 1).fill(0), p1 = Array.from({ length: m + 1 }, (_, j) => j), cur = new Array<number>(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    cur[0] = i; let low = i;
    for (let j = 1; j <= m; j++) {
      let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      cur[j] = v; if (v < low) low = v;
    }
    if (low > max) return max + 1;
    [p2, p1, cur] = [p1, cur, p2];
  }
  return p1[m];
}
function typoProbes(c: Concept, shops: Set<string>): Probe[] {
  const w = c.full;
  if (c.num || w.length < 4 || w.includes(" ")) return [];
  const max = w.length >= 8 ? 2 : 1;
  const near: { t: string; d: number; n: number }[] = [];
  for (const t of byFirst.get(w[0]) ?? []) {
    if (Math.abs(t.length - w.length) > max || t === w) continue;
    const info = words.get(t)!;
    if (![...info.shops].some(s => shops.has(s))) continue;
    const d = dist(w, t, max);
    if (d <= max) near.push({ t, d, n: info.n });
  }
  near.sort((x, y) => x.d - y.d || y.n - x.n);
  const probes: Probe[] = [];
  for (const { t } of near.filter(x => x.d === near[0].d).slice(0, 3)) {
    const info = words.get(t)!;
    for (const s of [0, 1] as const) if (info.s & (s ? 2 : 1)) {
      const f = stem(surface.get((s ? "k:" : "l:") + t) ?? t).f;
      probes.push({ s, v: f, mode: modeFor(f, s === 1), w: 0.6 });
    }
  }
  return probes;
}

// Words of the shop's own text that a concept matched, for `expanded`.
function surfaces(c: Concept, ix: Idx, out: Map<string, number>) {
  const add = (s: string) => out.set(s, (out.get(s) ?? 0) + 1);
  if (c.strict) return;
  if (c.entries.length && !ix.tagged && !rawOf(ix).some(r => r.includes(c.litStem))) return surfacesOfAlts(c, ix, add);
  const probes = [...(c.entries.length && ix.tagged && c.ka ? [] : c.user), ...c.alts];
  for (const pr of probes) {
    const fs = pr.s ? ix.ka : ix.lat;
    for (const t of fs) {
      const needle = pr.mode === "sub" ? pr.v : " " + pr.v;
      const i = t.indexOf(needle);
      if (i < 0 || !hitIn(t, pr.v, pr.mode, 1)) continue;
      const at = pr.mode === "sub" ? i : i + 1;
      const s = t.lastIndexOf(" ", at) + 1, e = t.indexOf(" ", at + pr.v.length);
      add(t.slice(s, e < 0 ? undefined : e).split(" ").map(f => surface.get((pr.s ? "k:" : "l:") + f) ?? f).join(" "));
      break;
    }
  }
  if (c.entries.length && ix.tagged) for (const t of rawOf(ix)) for (const e of c.entries) for (const r of e.res) {
    const m = r.exec(t);
    if (m) { const L = t.slice(0, m.index).match(/[\p{L}\p{M}]*$/u)![0], R = t.slice(m.index + m[0].length).match(/^[\p{L}\p{M}]*/u)![0]; add((L + m[0] + R).trim()); }
  }
}

function surfacesOfAlts(c: Concept, ix: Idx, add: (s: string) => void) {
  const m = new Map<string, number>(); // alternatives only: the word itself didn't match here as written
  surfaces({ ...c, user: [], entries: [] }, ix, m);
  for (const s of m.keys()) add(s);
}

// ---------- filters ----------
const catKeys = new Map<string, string>();
function catKey(s: string): string {
  let k = catKeys.get(s);
  if (k === undefined) { k = (s.toLowerCase().match(/[\p{L}\p{M}]+|\p{N}+/gu) ?? []).map(t => stem(t).f).join(" "); catKeys.set(s, k); }
  return k;
}
function categoryMatcher(cat: string, vocab: VEntry[]): (p: Product) => boolean {
  const k = catKey(cat), keys = new Set([k]);
  for (const g of [...(TRIGGER.get(k) ?? []), ...(TRIGGER.get(foldTok(cat.toLowerCase())) ?? [])]) for (const p of GROUPS[g]) keys.add(p.v);
  for (const e of entriesFor(vocab, cat.toLowerCase())) keys.add(catKey(e.key));
  keys.delete("");
  return p => p.category.some(c => keys.has(catKey(c)) || [...keys].some(x => x.includes(" ") && ` ${catKey(c)} `.includes(` ${x} `)));
}
function attrMatches(p: Product, filters: Record<string, unknown> | undefined, vocab: VEntry[]): boolean {
  if (!filters || typeof filters !== "object") return true;
  return Object.entries(filters).every(([k, v]) => {
    if (v == null || v === "") return true;
    const attrs = p.attributes ?? {};
    const key = k in attrs ? k : Object.keys(attrs).find(x => fold(x) === fold(k));
    const have = key ? attrs[key] : undefined;
    if (have == null) return false;
    const m = String(v).trim().match(/^(<=|>=|<|>)\s*(-?\d+(?:[.,]\d+)?)$/);
    if (m) {
      const n = parseFloat(String(have).replace(",", ".")), x = parseFloat(m[2].replace(",", "."));
      return Number.isFinite(n) && (m[1] === "<=" ? n <= x : m[1] === ">=" ? n >= x : m[1] === "<" ? n < x : n > x);
    }
    const h = fold(have), want = String(v).toLowerCase();
    return [fold(want), ...entriesFor(vocab, want).map(e => fold(e.key))].some(x => x && h.includes(x));
  });
}

// ---------- search ----------
const MIN_COVER = 0.5; // a match must cover at least half of the query's information (by rarity)

export function searchProducts(products: Product[], args: SearchArgs): SearchResult {
  const a = args ?? {};
  const limit = Math.min(Math.max(Math.floor(Number(a.limit)) || 10, 1), 30);
  const offset = Math.max(Math.floor(Number(a.offset)) || 0, 0);
  const min = a.min_price != null && Number.isFinite(Number(a.min_price)) ? Number(a.min_price) : null;
  const max = a.max_price != null && Number.isFinite(Number(a.max_price)) ? Number(a.max_price) : null;
  const shop = a.merchant_id ? String(a.merchant_id).trim().toLowerCase() : "";
  const vocab = vocabEntries();
  const catOk = a.category ? categoryMatcher(String(a.category), vocab) : null;
  const cands = products.filter(p =>
    (!shop || p.merchant_id.toLowerCase() === shop) && (min == null || p.price.amount >= min) && (max == null || p.price.amount <= max) &&
    (a.in_stock_only === false || p.in_stock !== false) && (!catOk || catOk(p)) && attrMatches(p, a.attributes, vocab));
  const ix = cands.map(idx);
  const N = ix.length;
  const concepts = parse(String(a.query ?? ""), vocab);
  const score = new Float64Array(N);
  let keep: number[] = ix.map((_, i) => i);
  const unmatched: string[] = [];
  const hitsBy: Float64Array[] = [];
  if (concepts.length) {
    const shops = new Set(cands.map(p => p.merchant_id));
    const idf: number[] = [];
    for (const c of concepts) {
      const s = new Float64Array(N);
      let df = 0;
      for (let i = 0; i < N; i++) if ((s[i] = conceptHit(c, ix[i])) > 0) df++;
      if (!df) {
        c.alts = [...c.alts, ...typoProbes(c, shops)];
        for (let i = 0; i < N; i++) if ((s[i] = conceptHit(c, ix[i])) > 0) df++;
      }
      if (!df) unmatched.push(c.label);
      hitsBy.push(s);
      idf.push(df ? Math.log(1 + (N - df + 0.5) / (df + 0.5)) : 0);
    }
    const totalIdf = idf.reduce((x, y) => x + y, 0);
    const cover = new Float64Array(N);
    let best = 0;
    const hasWords = concepts.some(c => !c.num);
    for (let i = 0; i < N; i++) {
      let raw = 0, cov = 0, word = false;
      for (let c = 0; c < concepts.length; c++) if (hitsBy[c][i] > 0) { raw += hitsBy[c][i] * idf[c]; cov += idf[c]; if (!concepts[c].num) word = true; }
      // A bare number alone isn't a match when the query also has words ("iphone 16" ≠ "16 roses").
      cover[i] = totalIdf && (word || !hasWords) ? cov / totalIdf : 0;
      score[i] = raw * cover[i] * cover[i];
      if (cover[i] > best) best = cover[i];
    }
    const thr = Math.min(MIN_COVER, best) - 1e-9;
    keep = best > 0 ? keep.filter(i => cover[i] > 0 && cover[i] >= thr) : [];
  }
  // Order. Ties go to stock, richer data, then the price nearest the asked range's middle (or the matches' median).
  const prices = keep.map(i => ix[i].p.price.amount).sort((x, y) => x - y);
  const target = min != null && max != null ? (min + max) / 2 : prices.length ? prices[Math.floor(prices.length / 2)] : 0;
  const rel = (x: number, y: number) => {
    const d = score[y] - score[x];
    if (Math.abs(d) > 1e-9 * Math.max(1, Math.abs(score[x]))) return d;
    const X = ix[x], Y = ix[y];
    return Y.stock - X.stock || Y.rich - X.rich || Math.abs(X.p.price.amount - target) - Math.abs(Y.p.price.amount - target) || (X.p.id < Y.p.id ? -1 : 1);
  };
  const vint = (x: number, y: number, dir: number) => {
    const X = ix[x].vintage, Y = ix[y].vintage;
    if (X == null || Y == null) return X == null && Y == null ? 0 : X == null ? 1 : -1;
    return (X - Y) * dir;
  };
  const sort = a.sort ?? "relevance";
  const cmp: (x: number, y: number) => number =
    sort === "price_low" ? (x, y) => ix[x].p.price.amount - ix[y].p.price.amount || rel(x, y)
    : sort === "price_high" ? (x, y) => ix[y].p.price.amount - ix[x].p.price.amount || rel(x, y)
    : sort === "vintage_old" ? (x, y) => vint(x, y, 1) || rel(x, y)
    : sort === "vintage_new" ? (x, y) => vint(x, y, -1) || rel(x, y)
    : rel;
  let order = keep.sort(cmp);
  if (sort === "relevance") order = mixShops(order, i => score[i], i => ix[i].p.merchant_id);
  // Facets over all matches.
  const cats = new Map<string, number>(), shopCount = new Map<string, number>();
  for (const i of order) {
    const p = ix[i].p;
    for (const c of new Set(p.category)) cats.set(c, (cats.get(c) ?? 0) + 1);
    shopCount.set(p.merchant_id, (shopCount.get(p.merchant_id) ?? 0) + 1);
  }
  const top = (m: Map<string, number>, n: number) => [...m.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).slice(0, n);
  // What the query words matched in other spellings or languages, among the results shown and just after.
  const expanded: Record<string, string[]> = {};
  const look = order.slice(0, Math.max(20, offset + limit));
  concepts.forEach((c, k) => {
    if (c.num || unmatched.includes(c.label)) return;
    const seenS = new Map<string, number>();
    for (const i of look) if (hitsBy[k][i] > 0) surfaces(c, ix[i], seenS);
    const other = [...seenS.entries()].filter(([s]) => !/^\d+$/.test(s) && !norm(s).includes(c.rawNorm)).sort((x, y) => y[1] - x[1]).map(([s]) => s);
    if (other.length) expanded[c.label] = [...new Set(other)].slice(0, 3);
  });
  return {
    hits: order.slice(offset, offset + limit).map(i => ix[i].p),
    total: order.length,
    ...(Object.keys(expanded).length ? { expanded } : {}),
    ...(unmatched.length ? { unmatched } : {}),
    facets: {
      price: prices.length ? { min: prices[0], max: prices[prices.length - 1] } : null,
      categories: top(cats, 12),
      shops: top(shopCount, 100),
    },
  };
}

// Don't let one shop fill the list: among matches within 60% of the best score, take each shop's
// next best in turn, shops ordered by their best match; the rest follow in order.
function mixShops(order: number[], score: (i: number) => number, shop: (i: number) => string): number[] {
  if (order.length < 2) return order;
  const cut = score(order[0]) * 0.6;
  const strong = order.filter(i => score(i) >= cut), rest = order.filter(i => score(i) < cut);
  const queues = new Map<string, number[]>();
  for (const i of strong) { const k = shop(i); if (!queues.has(k)) queues.set(k, []); queues.get(k)!.push(i); }
  if (queues.size < 2) return order;
  const out: number[] = [];
  while (out.length < strong.length) for (const q of queues.values()) if (q.length) out.push(q.shift()!);
  return [...out, ...rest];
}
