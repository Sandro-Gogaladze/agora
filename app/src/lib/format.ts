import { locale } from "@/i18n";
import type { Currency } from "@/content/types";

const numberFmt = new Intl.NumberFormat(locale);
const moneyFmt = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wholeMoneyFmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });

/** Price with the currency symbol taken from data, so any currency works. */
export function formatPrice(amount: number, currency: Currency, opts: { whole?: boolean } = {}): string {
  const n = (opts.whole ? wholeMoneyFmt : moneyFmt).format(amount);
  return currency.position === "after" ? `${n} ${currency.symbol}` : `${currency.symbol}${n}`;
}

export function formatNumber(n: number): string {
  return numberFmt.format(n);
}

export function formatCompact(n: number): string {
  return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });

/** "2 hours ago", "yesterday"… relative to `now`. */
export function formatRelative(iso: string, now: number): string {
  const diffSec = Math.round((new Date(iso).getTime() - now) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 60) return rtf.format(diffSec, "second");
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86_400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (abs < 2_592_000) return rtf.format(Math.round(diffSec / 86_400), "day");
  return rtf.format(Math.round(diffSec / 2_592_000), "month");
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(date);
}
