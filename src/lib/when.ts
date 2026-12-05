// Time in Tbilisi (UTC+4 all year, no daylight saving): how to say a time to the buyer, and the
// deadline a buyer named in their own words. Shared by the checkout and the mandate code.

const TZ = "Asia/Tbilisi";
/** "today 19:00", "tomorrow 09:30", or a dated time further out. */
export const tbilisiTime = (iso: string) => {
  const d = new Date(iso), today = new Date();
  const day = (x: Date) => x.toLocaleDateString("en-GB", { timeZone: TZ });
  const hm = d.toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  if (day(d) === day(today)) return `today ${hm}`;
  if (day(d) === day(new Date(today.getTime() + 86_400_000))) return `tomorrow ${hm}`;
  return d.toLocaleString("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
};

/** A deadline the buyer named ("by 19:00", "before 7 pm", "tonight", "19:00-მდე"), as an ISO time. */
export function deadlineIn(text: string, now = new Date()): string | undefined {
  const t = String(text).toLowerCase();
  const tbNow = new Date(now.getTime() + 4 * 3_600_000);                    // Tbilisi is UTC+4, no daylight saving
  const at = (dayOffset: number, h: number, m: number) => new Date(Date.UTC(tbNow.getUTCFullYear(), tbNow.getUTCMonth(), tbNow.getUTCDate() + dayOffset, h - 4, m)).toISOString();
  const tomorrow = /tomorrow|ხვალ|завтра/.test(t);
  const hit = t.match(/(?:by|before|until|till|no later than|до|არაუგვიანეს)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/) ?? t.match(/(\d{1,2})[:.](\d{2})\s*(am|pm)?\s*(?:-?მდე|o'clock)?/);
  if (hit) {
    let h = Number(hit[1]); const m = Number(hit[2] ?? 0);
    if (hit[3] === "pm" && h < 12) h += 12; if (hit[3] === "am" && h === 12) h = 0;
    if (h > 23 || m > 59) return undefined;
    let iso = at(tomorrow ? 1 : 0, h, m);
    if (!tomorrow && Date.parse(iso) <= now.getTime()) iso = at(1, h, m);   // already past today: the next one
    return iso;
  }
  if (/tonight|this evening|today|დღეს|ამაღამ|сегодня|вечером/.test(t)) return at(tomorrow ? 1 : 0, 23, 59);
  if (tomorrow) return at(1, 23, 59);
  return undefined;
}
