"use client";

import { ArrowDown, Ban, Check, Landmark, TriangleAlert } from "lucide-react";
import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ShopLogo } from "@/components/product/ShopLogo";
import { heroStory, safetyOrderIndex } from "@/content/scenarios";
import { getProduct, getShop } from "@/content/shops";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";

const v = t.home.safety.visual;
const STEP = 380;

/** Elapsed ms since the element scrolled into view (Infinity for reduced motion). */
function useClock(end: number) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduced = useReducedMotion();
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!inView || reduced) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      setMs(now - start);
      if (now - start < end) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduced, end]);
  return { ref, ms: reduced ? Number.POSITIVE_INFINITY : ms };
}

/** The last payment of the hero's dinner mandate, as the bank checks it. */
function payment() {
  const m = heroStory.mandate;
  const amountOf = (o: (typeof m.orders)[number]) => getProduct(o.productId).price + o.deliveryGel;
  const order = m.orders[safetyOrderIndex];
  const shop = getShop(getProduct(order.productId).shopId);
  const spent = m.orders.reduce((n, o) => n + amountOf(o), 0);
  return { m, shop, amount: amountOf(order), left: m.maxGel - spent };
}

export function BankChecks() {
  const { ref, ms } = useClock(800 + v.checks.length * STEP + 600);
  const { m, shop, amount, left } = payment();
  const gel = (n: number, whole = false) => formatPrice(n, shop.currency, { whole });
  const done = ms > 700 ? Math.min(v.checks.length, Math.floor((ms - 700) / STEP) + 1) : 0;
  const paid = done === v.checks.length && ms > 700 + v.checks.length * STEP + 200;

  return (
    <div ref={ref} className="overflow-hidden rounded-[22px] border border-line bg-surface shadow-card">
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[14px] text-fg">
            <Landmark aria-hidden className="size-4 text-accent" />
            {v.title}
          </p>
          <p className="mt-1 truncate text-[12px] text-fg-subtle">{fmt(v.sub, { ref: m.ref, bank: m.bank })}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="type-figure text-[1.375rem] leading-none text-fg tabular-nums">{gel(amount)}</p>
          <p className="mt-1.5 flex items-center justify-end gap-1.5 text-[12px] text-fg-muted">
            <ShopLogo shop={shop} className="size-4 rounded-full border-0" />
            {fmt(v.to, { shop: shop.name })}
          </p>
        </div>
      </div>

      <ol className="flex flex-col gap-2 px-5 py-4">
        {v.checks.map((c, i) => (
          <li key={c} className="flex items-center gap-2.5 text-[13px]">
            <span
              aria-hidden
              className={cn(
                "flex size-[18px] shrink-0 items-center justify-center rounded-full border transition-colors duration-300",
                i < done ? "border-pos bg-pos text-bg" : "border-line-strong text-transparent",
              )}
            >
              <Check className="size-3" strokeWidth={3.5} />
            </span>
            <span className={cn("transition-colors duration-300", i < done ? "text-fg" : "text-fg-subtle")}>{c}</span>
          </li>
        ))}
      </ol>

      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5 text-[13px] transition-colors duration-500",
          paid ? "border-pos-line bg-[color-mix(in_oklab,var(--pos)_10%,transparent)]" : "border-line",
        )}
      >
        <span className={cn("flex items-center gap-1.5 font-semibold transition-colors duration-300", paid ? "text-pos" : "text-fg-subtle")}>
          <Check aria-hidden className="size-4" strokeWidth={3} />
          {fmt(v.paid, { amount: gel(amount) })}
        </span>
        <span className="text-fg-muted tabular-nums">{fmt(v.left, { left: gel(left), max: gel(m.maxGel, true) })}</span>
      </div>
    </div>
  );
}

/** A planted instruction on a product page, and the mandate refusing it. */
export function TrickRefused() {
  return (
    <div className="rounded-[22px] border border-line bg-surface p-5">
      <p className="flex items-center gap-2 text-[12px] text-fg-muted">
        <TriangleAlert aria-hidden className="size-3.5 text-neg" />
        {v.trickTitle}
      </p>
      <p className="mt-2 rounded-[12px] border border-dashed border-neg-line bg-neg-soft px-3.5 py-2.5 font-mono text-[12px] leading-relaxed text-fg">
        {v.trick}
      </p>
      <ArrowDown aria-hidden className="mx-auto my-2 size-4 text-fg-subtle" />
      <p className="flex items-start gap-2.5 text-[13px]">
        <Ban aria-hidden className="mt-0.5 size-4 shrink-0 text-neg" />
        <span>
          <span className="block font-semibold text-fg">{v.refused}</span>
          <span className="block text-fg-muted">{v.refusedWhy}</span>
        </span>
      </p>
    </div>
  );
}
