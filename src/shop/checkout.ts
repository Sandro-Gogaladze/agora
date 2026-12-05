// Checkout preparation: turns a basket into one order summary per shop, with delivery worked out
// for the buyer's city, an arrival estimate, a live price/stock check on the shop's own pages,
// totals across shops, and the hand-off (product links, and a ready-to-send WhatsApp order
// where the shop takes orders on WhatsApp). Nothing is ordered or charged here.

import type { CheckoutField, DeliveryRule, Merchant, PickupPoint, Product } from "../catalog/schema.ts";
import { ToolError } from "../mcp/rpc.ts";
import { checkLiveAll, type LiveCheck } from "./live.ts";
import { mandateFlow, merchantAccount, paymentsConfig, paymentsOn } from "../pay/config.ts";
import { mandateCategory } from "../pay/registry.ts";
import { formatIban } from "../pay/iban.ts";
import { signCheckout } from "../pay/orders.ts";
import { deadlineIn, tbilisiTime } from "../lib/when.ts";

export interface CheckoutArgs {
  items: { id: string; quantity?: number }[];
  delivery_area?: string;        // city or Tbilisi district, English or Georgian
  fulfilment?: "delivery" | "pickup"; // default delivery; pickup only where the shop offers it
  pickup_point?: number;         // which of the shop's pickup points (index), default the first
  deliver_at?: string;           // when the buyer wants it, in their words ("today 18:00", "Saturday morning")
  recipient?: { name?: string; phone?: string; address?: string };
  card_message?: string;
  note?: string;
  verify?: boolean;              // default true: re-read each product page on the shop's site now
}

// --- What the shop's checkout asks for ------------------------------------------------------

// Labels and input hints for each detail a shop can ask for (merchants.json names them by key).
const FIELDS: Record<string, { label: string; type?: string; autocomplete?: string; wide?: boolean; placeholder?: string }> = {
  name: { label: "Full name", autocomplete: "name" },
  first_name: { label: "First name", autocomplete: "given-name" },
  last_name: { label: "Last name", autocomplete: "family-name" },
  phone: { label: "Phone", type: "tel", autocomplete: "tel" },
  email: { label: "Email", type: "email", autocomplete: "email" },
  city: { label: "City" },
  address: { label: "Street address", autocomplete: "street-address", wide: true },
  apartment: { label: "Apartment, floor, entrance", autocomplete: "address-line2" },
  postcode: { label: "Postal code", autocomplete: "postal-code" },
  recipient_name: { label: "Recipient's name" },
  recipient_phone: { label: "Recipient's phone", type: "tel" },
  deliver_at: { label: "Delivery date and time", placeholder: "e.g. today 18:00" },
  card_message: { label: "Card text", wide: true },
  note: { label: "Note for the courier", wide: true },
  personal_id: { label: "Personal ID number" },
};
// Places a shop that delivers across Georgia can be asked for; the last one prices as "regions".
export const DELIVERY_CITIES = ["Tbilisi", "Batumi", "Kutaisi", "Rustavi", "Gori", "Zugdidi", "Telavi", "Mtskheta", "Other city or region"];
// A shop that lists nothing gets the details any delivery needs.
const DEFAULT_DELIVERY: CheckoutField[] = ["name*", "phone*", "city*", "address*"];
// Who collects: the shop hands the order over by name and phone (the payment needs both too).
const PICKUP_FIELDS: CheckoutField[] = [{ key: "name", required: true, label: "Your name" }, { key: "phone", required: true, label: "Your phone" }];

export interface ResolvedField {
  key: string; label: string; required: boolean; type: string;
  autocomplete?: string; placeholder?: string; hint?: string; wide?: boolean; options?: string[]; collect?: false;
}

function resolveField(f: CheckoutField): ResolvedField {
  const o = typeof f === "string" ? { key: f.replace(/\*$/, ""), required: f.endsWith("*") } : f;
  const base = FIELDS[o.key] ?? { label: o.key.replace(/_/g, " ").replace(/^./, c => c.toUpperCase()) };
  return {
    key: o.key, label: o.label ?? base.label, required: !!o.required, type: base.type ?? "text",
    ...(base.autocomplete ? { autocomplete: base.autocomplete } : {}),
    ...(base.placeholder ? { placeholder: base.placeholder } : {}),
    ...(base.wide ? { wide: true } : {}),
    ...(o.hint ? { hint: o.hint } : {}),
    ...(o.key === "city" ? { options: o.options?.length ? o.options : DELIVERY_CITIES } : {}),
    ...(o.collect === false ? { collect: false as const } : {}),
  };
}

/** The details a shop's own checkout asks for, for delivery and for pickup. */
export function checkoutFields(m: Merchant | undefined) {
  return {
    delivery: (m?.checkout?.delivery_fields?.length ? m.checkout.delivery_fields : DEFAULT_DELIVERY).map(resolveField),
    pickup: PICKUP_FIELDS.map(resolveField),
  };
}

const pickupOf = (m: Merchant | undefined) => m?.pickup?.points?.length ? m.pickup : undefined;
const pointName = (p: PickupPoint) => [p.name, p.address].filter(Boolean).filter((x, i, a) => i === 0 || !String(a[0]).includes(String(x))).join(", ");

const round = (n: number) => Math.round(n * 100) / 100;
const norm = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// Georgian cities and Tbilisi districts, so "ბათუმი" or "Vake" resolve to the right delivery rule.
const CITIES: Record<string, string> = {
  tbilisi: "თბილისი", batumi: "ბათუმი", kutaisi: "ქუთაისი", rustavi: "რუსთავი", gori: "გორი", zugdidi: "ზუგდიდი",
  poti: "ფოთი", telavi: "თელავი", mtskheta: "მცხეთა", kobuleti: "ქობულეთი", zestaponi: "ზესტაფონი", samtredia: "სამტრედია",
  marneuli: "მარნეული", akhaltsikhe: "ახალციხე", ozurgeti: "ოზურგეთი", borjomi: "ბორჯომი", sighnaghi: "სიღნაღი",
  kvareli: "ყვარელი", gurjaani: "გურჯაანი", senaki: "სენაკი", khashuri: "ხაშური", kaspi: "კასპი", bakuriani: "ბაკურიანი",
  gudauri: "გუდაური", ambrolauri: "ამბროლაური", lagodekhi: "ლაგოდეხი", sagarejo: "საგარეჯო", tskaltubo: "წყალტუბო",
  chiatura: "ჭიათურა", tkibuli: "ტყიბული", mestia: "მესტია", kazbegi: "ყაზბეგი", stepantsminda: "სტეფანწმინდა",
};
const TBILISI_DISTRICTS: Record<string, string> = {
  saburtalo: "საბურთალო", vake: "ვაკე", vera: "ვერა", mtatsminda: "მთაწმინდა", didube: "დიდუბე", isani: "ისანი",
  gldani: "გლდანი", nadzaladevi: "ნაძალადევი", samgori: "სამგორი", krtsanisi: "კრწანისი", chugureti: "ჩუღურეთი",
  "didi dighomi": "დიდი დიღომი", dighomi: "დიღომი", avlabari: "ავლაბარი", ortachala: "ორთაჭალა", tskneti: "წყნეთი",
  mukhiani: "მუხიანი", varketili: "ვარკეთილი", vazisubani: "ვაზისუბანი", lisi: "ლისი", "old tbilisi": "ძველი თბილისი",
  sololaki: "სოლოლაკი", bagebi: "ბაგები", digomi: "დიღომი",
};

// Whole-word match, in either script. Georgian names also match with a case ending
// ("ბათუმში" = in Batumi), so a Georgian word's final "ი" is optional.
function hasPhrase(text: string, phrase: string) {
  const t = norm(text).split(" "), want = norm(phrase).split(" ").map(w => /[\u10D0-\u10FF]/.test(w) ? w.replace(/ი$/, "") : w);
  return t.some((_, i) => want.every((w, j) => t[i + j] !== undefined && (t[i + j] === w || (/[\u10D0-\u10FF]/.test(w) && t[i + j].startsWith(w)))));
}

function placeOf(area: string): { city: string; district?: string } {
  const find = (table: Record<string, string>) =>
    Object.entries(table).sort((x, y) => y[0].length - x[0].length).find(([en, ka]) => hasPhrase(area, en) || hasPhrase(area, ka))?.[0];
  const district = find(TBILISI_DISTRICTS);
  const city = find(CITIES) ?? (district ? "tbilisi" : undefined);
  return { city: city ?? norm(area), district };
}

const SPECIAL = /express|exact time|outskirt|suburb|pickup|pick up/i;
const COUNTRYWIDE = /region|other cit|whole country|all of georgia|georgia/i;

export interface DeliveryQuote {
  method?: "delivery" | "pickup";
  point?: PickupPoint;                // pickup: where to collect
  area: string;                       // the shop's own area name that applies
  cost_gel: number | null;            // null = the shop confirms it
  cost_note?: string;
  eta?: string;
  arrives?: string;                   // estimate, in Tbilisi time
  misses_deadline?: { by: string; certain: boolean; text: string };   // later than the time the buyer asked for
  window?: { earliest: string; latest: string };                      // internal: signed into pay.token, not shown
  free_over_gel?: number;
  free_delivery_gap_gel?: number;     // add this much to get free delivery
  below_minimum_gel?: number;         // the order is this much below the shop's minimum for delivery
  note?: string;
  other_options?: string[];           // express, exact time, pickup…
}

function tierPrice(rule: DeliveryRule, items: number) {
  return rule.price_by_items?.slice().sort((a, b) => a.up_to - b.up_to).find(t => items <= t.up_to)?.price_gel ?? null;
}

const describe = (r: DeliveryRule) => `${r.area}: ${r.price_gel === 0 ? "free" : r.price_gel == null ? "price on request" : r.price_gel + " ₾"}, ${r.eta}`;

export function quoteDelivery(m: Merchant, area: string, itemCount: number, subtotal: number, now = new Date(), deliverAt?: string): DeliveryQuote | null {
  const { city, district } = placeOf(area);
  const rules = m.delivery ?? [];
  const named = rules.filter(r => hasPhrase(r.area, city) || (district ? hasPhrase(r.area, district) : false));
  // A city the shop doesn't name: use its countrywide rule ("Regions of Georgia", "Other cities", "all of Georgia").
  const pool = named.length ? named
    : city !== "tbilisi" ? [...new Set([...rules.filter(r => COUNTRYWIDE.test(r.area) && !/tbilisi/i.test(r.area)), ...rules.filter(r => COUNTRYWIDE.test(r.area))])]
    : [];
  const rule = pool.find(r => !SPECIAL.test(r.area)) ?? pool[0];
  if (!rule) return null;

  let cost: number | null = rule.price_by_items ? tierPrice(rule, itemCount) : rule.price_gel;
  let costNote: string | undefined;
  if (cost == null && district && rule.note) {
    // Some shops price Tbilisi by district in their delivery terms ("Vake 15 (25)"): read the "from" price.
    const mm = rule.note.match(new RegExp(`\\b${district}\\b[^\\d]{0,80}?(\\d+(?:\\.\\d+)?)`, "i"));
    if (mm) { cost = Number(mm[1]); costNote = "typical price for this district; the shop confirms it"; }
  }
  if (cost == null) costNote = rule.note ?? "the shop confirms the price";
  // Below the shop's minimum order for delivery: say so (the buyer adds items or picks up instead).
  const short = rule.min_order_gel != null && subtotal < rule.min_order_gel ? round(rule.min_order_gel - subtotal) : 0;
  if (short) costNote = `below the ${rule.min_order_gel} ₾ minimum for delivery: add ${short.toFixed(2)} ₾ more, or pick up`;
  let gap: number | undefined;
  if (rule.free_over_gel != null && cost != null) {
    if (subtotal >= rule.free_over_gel) { cost = 0; costNote = `free over ${rule.free_over_gel} ₾`; }
    else gap = round(rule.free_over_gel - subtotal);
  }
  const when = arrival(rule, now), late = deadlineCheck(when, deliverAt, now);
  return {
    method: "delivery",
    area: rule.area,
    cost_gel: cost,
    ...(costNote ? { cost_note: costNote } : {}),
    eta: rule.eta,
    ...(when ? { arrives: when.label, window: { earliest: when.earliest.toISOString(), latest: when.latest.toISOString() } } : {}),
    ...(late ? { misses_deadline: late } : {}),
    ...(rule.free_over_gel != null ? { free_over_gel: rule.free_over_gel } : {}),
    ...(gap ? { free_delivery_gap_gel: gap } : {}),
    ...(short ? { below_minimum_gel: short } : {}),
    ...(rule.note && rule.note !== costNote ? { note: rule.note } : {}),
    ...(pool.length > 1 ? { other_options: pool.filter(r => r !== rule).map(describe) } : {}),
  };
}

/** Collecting the order at one of the shop's pickup points: free, no minimum. */
function pickupQuote(pickup: NonNullable<Merchant["pickup"]>, index = 0): DeliveryQuote {
  const point = pickup.points[Math.min(Math.max(0, Math.floor(Number(index) || 0)), pickup.points.length - 1)];
  return {
    method: "pickup", point,
    area: `Pickup at ${pointName(point)}`,
    cost_gel: 0,
    eta: point.hours ? `Open ${point.hours}` : "when the shop confirms",
    ...(pickup.note ? { note: pickup.note } : {}),
  };
}

// --- Arrival estimate, in Tbilisi time ------------------------------------------------------

const TZ = "Asia/Tbilisi";
// Made once: a formatter is costly to create, and a search under a mandate quotes delivery for
// thousands of products (a new one per call took gigabytes and crashed small servers).
const PARTS = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", weekday: "short", day: "numeric", month: "short", hourCycle: "h23" });
const WEEKDAY = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short" });
function tbilisiParts(d: Date) {
  const parts = Object.fromEntries(PARTS.formatToParts(d).map(p => [p.type, p.value]));
  return { minutes: Number(parts.hour) * 60 + Number(parts.minute), label: `${parts.weekday} ${parts.day} ${parts.month}`, hm: `${parts.hour}:${parts.minute}` };
}

/** A short estimate like "today by 18:40", "tomorrow" or "by Thu 4 Dec", or undefined when the terms don't say. */
export function arrivalEstimate(rule: DeliveryRule, now = new Date()): string | undefined {
  return arrival(rule, now)?.label;
}

// The start of a Tbilisi day, `offset` days from the one `d` falls in (Tbilisi is UTC+4 all year).
const dayStart = (d: Date, offset = 0) => { const t = new Date(d.getTime() + 4 * 3_600_000); return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + offset, -4)); };

/**
 * The estimate, and the window it gives: the earliest the order can arrive, and the latest. Terms that
 * name only a day ("tomorrow", "3–4 working days") give that day's start, since they promise no time.
 */
function arrival(rule: DeliveryRule, now: Date): { label: string; earliest: Date; latest: Date } | undefined {
  const text = `${rule.eta} ${rule.note ?? ""}`;
  const local = tbilisiParts(now);
  const cut = text.match(/\b(after|before|until)\s+(\d{1,2}):(\d{2})/i);
  const pastCutoff = cut ? local.minutes > Number(cut[2]) * 60 + Number(cut[3]) : false;
  const day = (d: Date) => new Date(Math.max(now.getTime(), d.getTime()));

  const days = text.match(/(\d+)\s*(?:[–-]\s*(\d+)\s*)?working days?/i);
  if (days) {
    const workingDay = (n: number) => {
      const d = new Date(now);
      while (n > 0) { d.setUTCDate(d.getUTCDate() + 1); const wd = WEEKDAY.format(d); if (wd !== "Sat" && wd !== "Sun") n--; }
      return d;
    };
    const last = workingDay(Number(days[2] ?? days[1]) + (pastCutoff ? 1 : 0));
    return { label: `by ${tbilisiParts(last).label}`, earliest: day(dayStart(workingDay(Number(days[1]) + (pastCutoff ? 1 : 0)))), latest: day(dayStart(last)) };
  }
  const hours = text.match(/(\d+)\s*(?:[–-]\s*(\d+)\s*)?hours?/i);
  const mins = text.match(/(\d+)\s*(?:[–-]\s*(\d+)\s*)?min/i);
  const add = hours ? Number(hours[2] ?? hours[1]) * 60 : mins ? Number(mins[2] ?? mins[1]) : null;
  const first = hours ? Number(hours[1]) * 60 : mins ? Number(mins[1]) : null;
  const tomorrow = { label: "tomorrow", earliest: dayStart(now, 1), latest: dayStart(now, 1) };
  if (add != null && first != null && add <= 6 * 60) {
    if (pastCutoff) return tomorrow;
    const at = new Date(now.getTime() + add * 60_000);
    const p = tbilisiParts(at);
    return { label: p.label === local.label ? `today by ${p.hm}` : `by ${p.hm} tomorrow`, earliest: new Date(now.getTime() + first * 60_000), latest: at };
  }
  if (/same[- ]day/i.test(text)) return pastCutoff ? tomorrow : { label: "today", earliest: now, latest: now };
  return undefined;
}

/**
 * Whether an arrival window meets the buyer's deadline ("today by 19:00", in their words). Says nothing
 * when the deadline or the shop's terms give no time to compare.
 */
export function deadlineCheck(window: { label: string; earliest: Date; latest: Date } | undefined, deliverAt: string | undefined, now = new Date()) {
  const by = deliverAt ? deadlineIn(deliverAt, now) : undefined;
  if (!window || !by) return undefined;
  const t = Date.parse(by), byText = tbilisiTime(by);
  if (window.earliest.getTime() > t) return { by: byText, certain: true, text: `The buyer wants it by ${byText}; by the shop's terms it arrives ${window.label}, which is later.` };
  if (window.latest.getTime() > t) return { by: byText, certain: false, text: `The buyer wants it by ${byText}; the shop's terms say ${window.label}, so it may be later.` };
  return undefined;
}

// --- WhatsApp order draft -------------------------------------------------------------------

function whatsappDraft(m: Merchant, lines: { title: string; quantity: number; unit: number; url: string }[], subtotal: number, a: CheckoutArgs, pickupAt?: PickupPoint) {
  const ch = m.order_channels?.find(c => c.kind === "whatsapp");
  const digits = ch?.address.match(/wa\.me\/(\d+)/)?.[1] ?? ch?.address.replace(/\D/g, "");
  if (!ch || !digits) return undefined;
  const english = (m.languages ?? []).some(l => /english/i.test(l));
  const L = english
    ? { hi: `Hello ${m.name}! I'd like to order:`, total: "Items total", where: "Delivery", pickup: "Pickup", when: "When", who: "Recipient", collector: "Collected by", card: "Card text", note: "Note", via: "(sent via Agent-Ready Georgia)" }
    : { hi: `გამარჯობა, ${m.name}! მსურს შევუკვეთო:`, total: "ჯამი", where: "მიწოდება", pickup: "გატანა მაღაზიიდან", when: "მიწოდების დრო", who: "მიმღები", collector: "წაიღებს", card: "ბარათის ტექსტი", note: "შენიშვნა", via: "(Agent-Ready Georgia-ს მეშვეობით)" };
  const r = a.recipient ?? {};
  // Readable links (Georgian slugs stay Georgian), and the area only where the address doesn't already say it.
  const readable = (u: string) => { try { return decodeURI(u); } catch { return u; } };
  const extra = (a.delivery_area ?? "").split(",").map(x => x.trim()).filter(x => x && !norm(r.address ?? "").includes(norm(x)));
  const where = pickupAt ? "" : [r.address, ...extra].filter(Boolean).join(", ");
  const text = [
    L.hi,
    ...lines.map(l => `• ${l.quantity} × ${l.title} — ${l.unit.toFixed(2)} ₾\n  ${readable(l.url)}`),
    `${L.total}: ${subtotal.toFixed(2)} ₾`,
    pickupAt ? `${L.pickup}: ${pointName(pickupAt)}` : null,
    where ? `${L.where}: ${where}` : null,
    a.deliver_at ? `${L.when}: ${a.deliver_at}` : null,
    r.name || r.phone ? `${pickupAt ? L.collector : L.who}: ${[r.name, r.phone].filter(Boolean).join(", ")}` : null,
    a.card_message ? `${L.card}: "${a.card_message}"` : null,
    a.note ? `${L.note}: ${a.note}` : null,
    L.via,
  ].filter(Boolean).join("\n");
  return { url: `https://wa.me/${digits}?text=${encodeURIComponent(text)}`, phone: `+${digits}`, text };
}

// --- Paying from a bank account (open banking) -------------------------------------------------

// A shop can be paid when the whole amount is known: delivery priced, and above the shop's minimum.
// The token signs exactly this order; start_payment only accepts it unchanged.
function payOption(mid: string, m: Merchant | undefined, items: { id: string; quantity: number; unit_price: { amount: number }; category?: string; live?: { checked_at?: string; status?: string } }[], delivery: DeliveryQuote | null, checkedAt?: string) {
  if (!m) return { available: false, reason: "Unknown shop" };
  if (!delivery) return { available: false, reason: "Choose a delivery city first" };
  if (delivery.cost_gel == null) return { available: false, reason: "The shop confirms the delivery cost first; pay on their site" };
  if (delivery.below_minimum_gel) return { available: false, reason: `Below the shop's minimum for delivery: add ${delivery.below_minimum_gel.toFixed(2)} ₾ more` };
  const subtotal = round(items.reduce((s, i) => s + i.unit_price.amount * i.quantity, 0));
  const total = round(subtotal + delivery.cost_gel);
  // When every item was confirmed on the shop's live page, the latest of those checks.
  const live = items.map(i => i.live?.status === "confirmed" || i.live?.status === "price_changed" ? i.live.checked_at ?? checkedAt : undefined);
  const verifiedLiveAt = live.every(Boolean) ? live.sort().at(-1) : undefined;
  const way = delivery.method === "pickup" ? delivery.area : `Delivery: ${delivery.area}`;
  const signed = signCheckout(mid, items.map(i => ({ id: i.id, quantity: i.quantity, unit: i.unit_price.amount, category: i.category })), delivery.cost_gel, total,
    { verified_live_at: verifiedLiveAt, arrives: delivery.arrives ?? delivery.eta, way, window: delivery.window });
  const payee = merchantAccount(mid, m.name);
  const mandate = mandateFlow();
  return {
    available: true, method: mandate ? "mandate" : "bank_app", amount: total, currency: "GEL", token: signed.token, expires_at: signed.expires_at,
    payee: { name: payee.holder, iban: formatIban(payee.iban) },
    ...(verifiedLiveAt ? { verified_live_at: verifiedLiveAt } : {}),
    ...(mandate ? { categories: [...new Set(items.map(i => i.category).filter(Boolean))] } : {}),
    ...(paymentsConfig().mode === "sandbox" ? { sandbox: true } : {}),
  };
}

// --- The checkout itself ----------------------------------------------------------------------

// What the buyer and the assistant see of a quote: the arrival window is only for the pay token.
const shown = ({ window: _w, ...q }: DeliveryQuote) => q;

export async function buildCheckout(products: Product[], merchants: Merchant[], a: CheckoutArgs) {
  // One line per product: repeated ids add up, quantities are whole numbers from 1 to 99.
  const qty = new Map<string, number>();
  for (const it of a.items ?? []) {
    if (!it?.id) continue;
    const q = Math.min(99, Math.max(1, Math.floor(Number(it.quantity) || 1)));
    qty.set(it.id, Math.min(99, (qty.get(it.id) ?? 0) + q));
  }
  if (!qty.size) throw new ToolError("NO_ITEMS", "Give at least one product id from search_catalog.");
  const found: Product[] = [];
  for (const id of qty.keys()) {
    const p = products.find(x => x.id === id);
    if (!p) throw new ToolError("NOT_FOUND", `No product ${id}. Use ids returned by search_catalog.`);
    found.push(p);
  }

  const verify = a.verify !== false;
  const live = verify ? await checkLiveAll(found) : new Map<string, LiveCheck>();
  const problems: { id: string; title: string; reason: string }[] = [];
  const ok = found.filter(p => {
    const l = live.get(p.id);
    if (l?.status === "out_of_stock") { problems.push({ id: p.id, title: p.title, reason: `sold out on ${l.source} (checked ${l.checked_at ?? "just now"})` }); return false; }
    if (!l || l.status === "not_checked") {
      if (p.in_stock === false) { problems.push({ id: p.id, title: p.title, reason: `out of stock when last read (${p.source.fetched_at})` }); return false; }
    }
    return true;
  });
  if (!ok.length) throw new ToolError("OUT_OF_STOCK", "None of these can be bought right now: " + problems.map(x => `${x.title}: ${x.reason}`).join("; "));

  const now = new Date();
  const byMerchant = new Map<string, Product[]>();
  for (const p of ok) byMerchant.set(p.merchant_id, [...(byMerchant.get(p.merchant_id) ?? []), p]);

  const checkouts = [...byMerchant.entries()].map(([mid, ps]) => {
    const m = merchants.find(x => x.id === mid);
    const items = ps.map(p => {
      const l = live.get(p.id);
      const unit = l?.price && (l.status === "confirmed" || l.status === "price_changed") ? l.price.amount : p.price.amount;
      const quantity = qty.get(p.id)!;
      return {
        id: p.id, title: p.title, quantity,
        // The category Agora declares to the bank for this item under a mandate (signed into pay.token).
        category: mandateCategory(p, mid),
        unit_price: { amount: unit, currency: p.price.currency },
        line_total: round(unit * quantity),
        url: p.url, image: p.images[0],
        ...(l ? { live: { status: l.status, checked_at: l.checked_at, source: l.source, ...(l.status === "price_changed" ? { was: p.price.amount } : {}), ...(l.reason ? { reason: l.reason } : {}) } } : {}),
        ...(!l ? { price_read_at: p.source.fetched_at } : {}),
      };
    });
    const count = items.reduce((s, i) => s + i.quantity, 0);
    const subtotal = round(items.reduce((s, i) => s + i.line_total, 0));
    // Delivery to the buyer's city, or pickup where the shop offers it (free, so the amount is known).
    const pickup = pickupOf(m);
    const pickingUp = a.fulfilment === "pickup" && !!pickup;
    const delivery = pickingUp ? pickupQuote(pickup!, a.pickup_point) : m && a.delivery_area ? quoteDelivery(m, a.delivery_area, count, subtotal, now, a.deliver_at) : null;
    const draft = m ? whatsappDraft(m, items.map(i => ({ title: i.title, quantity: i.quantity, unit: i.unit_price.amount, url: i.url })), subtotal, a, pickingUp ? delivery!.point : undefined) : undefined;
    // The payment for what was asked, and, where the shop offers pickup, one for collecting it instead,
    // so the order card can switch to pickup without preparing the order again.
    const checkedAt = verify ? now.toISOString() : undefined;
    const pay = paymentsOn() ? payOption(mid, m, items, delivery, checkedAt) : undefined;
    const pickupPay = paymentsOn() && pickup ? (pickingUp ? pay : payOption(mid, m, items, pickupQuote(pickup), checkedAt)) : undefined;
    return {
      merchant_id: mid, merchant: m?.name ?? mid, website: m?.website,
      status: "requires_escalation",   // the buyer finishes on the shop's own site
      items,
      subtotal: { amount: subtotal, currency: "GEL" },
      fulfilment: pickingUp ? "pickup" : "delivery",
      // What the order card asks before payment: delivery or pickup, then the details this shop needs.
      pickup: pickup ? { available: true, points: pickup.points, ...(pickup.note ? { note: pickup.note } : {}), ...(pickupPay ? { pay: pickupPay } : {}) } : { available: false },
      fields: checkoutFields(m),
      delivery: (delivery && shown(delivery)) ?? (a.delivery_area
        ? { area: a.delivery_area, cost_gel: null, cost_note: `${m?.name ?? mid} lists no delivery for ${a.delivery_area}; see the options`, other_options: (m?.delivery ?? []).map(describe) }
        : { area: "not given", cost_gel: null, cost_note: "Ask the buyer which city (and Tbilisi district) to deliver to.", other_options: (m?.delivery ?? []).map(describe) }),
      total: { amount: round(subtotal + (delivery?.cost_gel ?? 0)), currency: "GEL", delivery_included: delivery?.cost_gel != null },
      ...(m?.age_restricted ? { age_restricted: m.age_restricted, requires_age_confirmation: true } : {}),
      payment: m?.payment,
      continue_urls: items.map(i => i.url),
      ...(m?.checkout?.cart_url ? { cart_url: m.checkout.cart_url } : {}),
      ...(draft ? { whatsapp_order: draft } : {}),
      ...(pay ? { pay } : {}),
      instructions: draft
        ? `Send the prepared WhatsApp message to ${m?.name} (they confirm and take payment), or open each link and order on the site.`
        : `Open each link, add the item(s) to the cart on ${m?.name ?? mid}'s site and pay there.${m?.checkout?.note ? " " + m.checkout.note : ""}`,
    };
  });

  const itemsTotal = round(checkouts.reduce((s, c) => s + c.subtotal.amount, 0));
  const deliveryKnown = round(checkouts.reduce((s, c) => s + (c.delivery.cost_gel ?? 0), 0));
  const unknown = checkouts.filter(c => c.delivery.cost_gel == null).map(c => c.merchant);
  const changed = checkouts.flatMap(c => c.items.filter(i => i.live?.status === "price_changed").map(i => `${i.title}: ${i.live!.was} → ${i.unit_price.amount} ₾`));
  return {
    checkouts,
    totals: { items: itemsTotal, delivery: deliveryKnown, total: round(itemsTotal + deliveryKnown), currency: "GEL", ...(unknown.length ? { delivery_to_confirm: unknown } : {}) },
    ...(problems.length ? { problems } : {}),
    checked_live: verify,
    prepared_at: now.toISOString(),
    request: { delivery_area: a.delivery_area, ...(a.fulfilment ? { fulfilment: a.fulfilment } : {}), ...(a.pickup_point != null ? { pickup_point: a.pickup_point } : {}), deliver_at: a.deliver_at, recipient: a.recipient, card_message: a.card_message, note: a.note },
    next: [
      "The buyer now sees this order below your text. For each shop they choose delivery or pickup (where the shop offers it: see pickup), fill in the details that shop asks for (fields), then continue to payment. Don't repeat it; end your reply, adding one short, plain line in the buyer's language only for what follows here. Nothing has been ordered or charged.",
      changed.length ? `Prices changed on the shop's site since our catalog read them: ${changed.join("; ")}. Say so.` : "",
      problems.length ? "Some items can't be bought now (see problems): offer alternatives with search_catalog." : "",
      checkouts.some(c => (c.delivery.free_delivery_gap_gel ?? Infinity) <= 60) ? "Free delivery is within 60 ₾ for at least one shop (free_delivery_gap_gel): you may suggest one more item to reach it." : "",
      checkouts.some(c => c.delivery.below_minimum_gel) ? "At least one shop won't deliver an order this small (below_minimum_gel): say so, and suggest adding items or picking up." : "",
      checkouts.some(c => c.delivery.misses_deadline?.certain) ? `Too late for the buyer's time at ${checkouts.filter(c => c.delivery.misses_deadline?.certain).map(c => c.merchant).join(", ")} (delivery.misses_deadline): tell the buyer before anything is paid, and offer another shop, pickup or a later time.` : "",
      checkouts.some(c => c.delivery.misses_deadline && !c.delivery.misses_deadline.certain) ? `${checkouts.filter(c => c.delivery.misses_deadline && !c.delivery.misses_deadline.certain).map(c => c.merchant).join(", ")} may arrive after the buyer's time (delivery.misses_deadline): say so in a few words.` : "",
      checkouts.some(c => c.age_restricted) ? "At least one shop has an age limit (age_restricted): the buyer confirms their age; never buy for someone under it." : "",
      checkouts.some(c => (c as any).pay?.available) && mandateFlow() ? "Each shop with pay.available can be paid under the buyer's bank mandate: call pay with the mandate_id, that shop's pay.token, and the buyer's name, phone and delivery address (ask; never invent them); age_confirmed for alcohol. If there's no active mandate yet, call create_mandate first." :
      checkouts.some(c => (c as any).pay?.available) ? "Each shop with pay.available can be paid from the buyer's bank app right in the order card" + (paymentsConfig().mode === "sandbox" ? " (TEST MODE: a test bank, no real money)" : "") + ". If the buyer asks you to pay instead, call start_payment per shop with its pay.token and their name, phone and delivery address (ask; never invent them); for pickup, call create_checkout with fulfilment 'pickup' first and give 'Pickup at <the point>' as the address." : "",
    ].filter(Boolean).join(" "),
  };
}
