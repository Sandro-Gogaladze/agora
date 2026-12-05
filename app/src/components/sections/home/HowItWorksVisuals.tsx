"use client";

import { Check, Landmark, ScanFace } from "lucide-react";
import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { AgoraGlyph } from "@/components/chat/ChatParts";
import { ProductImage } from "@/components/product/ProductImage";
import { ShopLogo } from "@/components/product/ShopLogo";
import { howItWorksStory } from "@/content/scenarios";
import { getProduct, getShop } from "@/content/shops";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";

/** Starts once when scrolled into view; returns elapsed ms (Infinity for reduced motion). */
function useInViewClock(end: number) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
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

const frame = "relative h-52 overflow-hidden rounded-[16px] border border-line bg-bg";
const v = t.home.how.visual;
const choice = getProduct(howItWorksStory.choiceProductId);
const choiceShop = getShop(choice.shopId);
const gel = (n: number, whole = false) => formatPrice(n, choiceShop.currency, { whole });

/** Step 1: the buyer's own words, and the mandate drafted from them, field by field. */
export function MandateVisual() {
  const { ref, ms } = useInViewClock(3200);
  const rows = [
    [v.fields.limit, gel(howItWorksStory.maxGel, true)],
    [v.fields.kinds, v.values.kinds],
    [v.fields.until, v.values.until],
    [v.fields.to, v.values.to],
  ];
  const shown = ms > 1100 ? Math.min(rows.length, Math.floor((ms - 1100) / 380) + 1) : 0;
  return (
    <div ref={ref} className={cn(frame, "flex flex-col gap-2.5 p-3")} aria-hidden>
      <p
        className={cn(
          "ml-auto max-w-[92%] rounded-[12px] rounded-br-[4px] bg-surface-3 px-2.5 py-1.5 text-[11px] leading-snug text-fg transition-all duration-500",
          ms > 250 ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
        )}
      >
        {v.prompt}
      </p>
      <div
        className={cn(
          "rounded-[11px] border border-accent-line bg-surface px-2.5 py-2 transition-opacity duration-500",
          ms > 900 ? "opacity-100" : "opacity-0",
        )}
      >
        <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wide text-accent-text uppercase">
          <AgoraGlyph className="h-2" />
          {v.draft}
        </p>
        <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[11px]">
          {rows.map(([k, val], i) => (
            <div key={k} className="contents">
              <dt className={cn("text-fg-subtle transition-opacity duration-300", i < shown ? "opacity-100" : "opacity-0")}>{k}</dt>
              <dd className={cn("truncate text-right text-fg transition-opacity duration-300", i < shown ? "opacity-100" : "opacity-0")}>{val}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/** Step 2: the bank's own screen. One Face ID, and the mandate is active. */
export function BankVisual() {
  const { ref, ms } = useInViewClock(3400);
  const scanning = ms > 1300 && ms < 2300;
  const active = ms >= 2300;
  return (
    <div ref={ref} className={cn(frame, "flex items-center justify-center p-3")} aria-hidden>
      {/* A light screen, like a bank app, in either theme */}
      <div className="w-full max-w-[15rem] overflow-hidden rounded-[14px] bg-white text-neutral-900 shadow-card">
        <p className="flex items-center gap-1.5 bg-[#0b5cab] px-3 py-1.5 text-[10.5px] font-semibold text-white">
          <Landmark className="size-3" />
          {v.bank}
        </p>
        <div className="px-3 pt-2.5 pb-3">
          <p className="text-[12.5px] leading-snug font-semibold">{v.ask}</p>
          <p className="mt-1 text-[10.5px] leading-snug text-neutral-500">{fmt(v.rules, { max: gel(howItWorksStory.maxGel, true) })}</p>
          <span
            className={cn(
              "mt-3 flex h-8 items-center justify-center gap-1.5 rounded-[8px] text-[11.5px] font-semibold transition-colors duration-300",
              active ? "bg-[#e7f6ec] text-[#17803d]" : scanning ? "bg-[#e8f1fb] text-[#0b5cab]" : "bg-[#0b5cab] text-white",
            )}
          >
            {active ? (
              <>
                <Check className="size-3.5" strokeWidth={3} />
                {v.active}
              </>
            ) : scanning ? (
              <>
                <ScanFace className="size-3.5 animate-pulse motion-reduce:animate-none" />
                {v.scanning}
              </>
            ) : (
              <>
                <ScanFace className="size-3.5" />
                {v.faceId}
              </>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Step 3: Agora searches the shops; the ones the mandate can't pay (not wine) stay dim,
 * then the assistant's choice is shown. Shops sit in rows of two, against the frame's edges.
 */
export function SearchVisual() {
  const { ref, ms } = useInViewClock(4200);
  const nodes = howItWorksStory.searchShopIds.map(getShop);
  const rows = ["14%", "38%", "62%"];
  /** Where each node's line ends, in % of the frame (x, y). */
  const ends = [
    [24, 14],
    [78, 14],
    [8, 38],
    [92, 38],
    [24, 62],
    [78, 62],
  ];
  const inMandate = (i: number) => nodes[i].field === choiceShop.field;
  const wanted = nodes.filter((_, i) => inMandate(i)).length;
  const order = (i: number) => nodes.slice(0, i).filter((_, j) => inMandate(j)).length;
  const lit = (i: number) => inMandate(i) && ms > 500 + order(i) * 320;
  const searched = nodes.filter((_, i) => lit(i)).length;
  const chosen = ms > 2600;
  return (
    <div ref={ref} className={frame} aria-hidden>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        {ends.map(([x, y], i) => (
          <line
            key={i}
            x1="50"
            y1="38"
            x2={x}
            y2={y}
            stroke={lit(i) ? "var(--accent)" : "var(--line-strong)"}
            strokeDasharray="2 2"
            vectorEffect="non-scaling-stroke"
            className={cn("transition-[stroke] duration-500", lit(i) && "animate-flow")}
            style={{ strokeWidth: 1.25, opacity: inMandate(i) ? 1 : 0.35 }}
          />
        ))}
      </svg>
      {nodes.map((s, i) => {
        const side = i % 2 ? { right: 8 } : { left: 8 };
        const top = rows[Math.floor(i / 2)];
        return inMandate(i) ? (
          <span
            key={s.id}
            className={cn(
              "absolute flex -translate-y-1/2 items-center gap-1.5 rounded-full border py-0.5 pr-2 pl-0.5 text-[10px] whitespace-nowrap transition-all duration-500",
              lit(i) ? "border-accent-line bg-surface text-fg" : "border-line bg-bg text-fg-subtle",
              chosen && s.id === choiceShop.id && "shadow-[0_0_0_3px_var(--accent-soft)]",
            )}
            style={{ ...side, top }}
          >
            <ShopLogo shop={s} className="size-5 rounded-full border-0" />
            {s.shortName ?? s.name}
          </span>
        ) : (
          // Not in the mandate: only the logo, dimmed and crossed out.
          <span key={s.id} className="absolute flex -translate-y-1/2 items-center opacity-45 grayscale" style={{ ...side, top }}>
            <ShopLogo shop={s} className="size-6 rounded-full" />
            <span className="absolute inset-x-[-3px] top-1/2 h-px -rotate-45 bg-fg-muted" />
          </span>
        );
      })}
      <span className="absolute top-[38%] left-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[12px] border border-line-strong bg-surface shadow-card">
        <AgoraGlyph className="h-3.5" />
      </span>
      <div className="absolute inset-x-2.5 bottom-2.5 h-11">
        <span
          className={cn(
            "absolute inset-0 flex items-center px-1 text-[11px] text-fg-subtle tabular-nums transition-opacity duration-300",
            chosen ? "opacity-0" : "opacity-100",
          )}
        >
          {searched < wanted ? v.searching : v.shopsFound}
        </span>
        <span
          className={cn(
            "absolute inset-0 flex items-center gap-2 rounded-[10px] border border-accent-line bg-surface px-2 transition-all duration-500",
            chosen ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
          )}
        >
          <span className="h-8 w-7 shrink-0 overflow-hidden rounded-[5px] bg-white">
            <ProductImage product={choice} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[9.5px] font-semibold tracking-wide text-accent-text uppercase">{v.choice}</span>
            <span className="block truncate text-[11px] text-fg">{choice.name}</span>
          </span>
          <span className="text-[11.5px] font-semibold text-fg tabular-nums">{gel(choice.price)}</span>
        </span>
      </div>
    </div>
  );
}

/** Step 4: the bank's checks turn green one by one, then the shop is paid and gets the order. */
export function PayVisual() {
  const { ref, ms } = useInViewClock(4200);
  const total = choice.price + howItWorksStory.deliveryGel;
  const done = ms > 600 ? Math.min(v.checks.length, Math.floor((ms - 600) / 420) + 1) : 0;
  const paid = ms > 600 + v.checks.length * 420 + 250;
  return (
    <div ref={ref} className={cn(frame, "flex flex-col gap-1.5 p-3")} aria-hidden>
      <ul className="flex flex-col gap-1">
        {v.checks.map((c, i) => (
          <li key={c} className="flex items-center gap-2 text-[11px]">
            <span
              className={cn(
                "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-300",
                i < done ? "border-pos bg-pos text-bg" : "border-line-strong text-transparent",
              )}
            >
              <Check className="size-2.5" strokeWidth={3.5} />
            </span>
            <span className={cn("transition-colors duration-300", i < done ? "text-fg" : "text-fg-subtle")}>{c}</span>
          </li>
        ))}
      </ul>
      <span
        className={cn(
          "mt-auto flex h-9 items-center gap-2 rounded-[9px] border px-2.5 text-[11.5px] font-semibold transition-colors duration-300",
          paid ? "border-pos-line text-pos" : "border-line text-fg-subtle",
        )}
      >
        <ShopLogo shop={choiceShop} className="size-5 rounded-full border-0" />
        <span className="truncate">{fmt(v.paid, { amount: gel(total) })}</span>
      </span>
      <span className={cn("text-center text-[10.5px] text-fg-muted transition-opacity duration-300", paid ? "opacity-100" : "opacity-0")}>
        ✓ {fmt(v.orderSent, { shop: choiceShop.name })}
      </span>
    </div>
  );
}
