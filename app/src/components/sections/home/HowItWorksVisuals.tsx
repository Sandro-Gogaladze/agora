"use client";

import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ActionButton, Tap, WidgetHeader } from "@/components/chat/AgoraWidget";
import { AgoraGlyph } from "@/components/chat/ChatParts";
import { ProductImage } from "@/components/product/ProductImage";
import { ShopLogo } from "@/components/product/ShopLogo";
import { howItWorksProductId } from "@/content/scenarios";
import { diagramShopIds, getProduct, getShop } from "@/content/shops";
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

const frame = "relative h-48 overflow-hidden rounded-[16px] border border-line bg-bg";

export function AskVisual() {
  const text = t.home.how.visual.prompt;
  const { ref, ms } = useInViewClock(4000);
  const shown = text.slice(0, Math.max(0, Math.floor((ms - 300) / 45)));
  const done = shown.length >= text.length;
  return (
    <div ref={ref} className={cn(frame, "flex flex-col justify-end gap-2.5 p-4")} aria-hidden>
      <span className="h-2 w-2/5 rounded-full bg-fg-subtle/15" />
      <span className="h-2 w-3/5 rounded-full bg-fg-subtle/15" />
      <div className="mt-2 flex items-center gap-2 rounded-[12px] border border-line-strong bg-surface px-3 py-2.5 text-[13px] text-fg">
        <span className="min-h-5 flex-1">
          {shown}
          {!done && <span className="animate-caret ml-px inline-block h-3.5 w-px translate-y-0.5 bg-fg" />}
        </span>
        <span className={cn("size-6 rounded-[7px] transition-colors duration-300", done ? "bg-btn" : "bg-surface-3")} />
      </div>
    </div>
  );
}

export function SearchVisual() {
  const { ref, ms } = useInViewClock(3500);
  const nodes = diagramShopIds.map(getShop);
  const positions = [
    [16, 26],
    [50, 14],
    [84, 26],
    [16, 74],
    [50, 86],
    [84, 74],
  ];
  const lit = (i: number) => ms > 500 + i * 260;
  const count = nodes.filter((_, i) => lit(i)).length;
  return (
    <div ref={ref} className={frame} aria-hidden>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        {positions.map(([x, y], i) => (
          <line
            key={i}
            x1="50"
            y1="50"
            x2={x}
            y2={y}
            stroke={lit(i) ? "var(--accent)" : "var(--line-strong)"}
            strokeWidth="0.6"
            strokeDasharray="2 2"
            vectorEffect="non-scaling-stroke"
            className={cn("transition-[stroke] duration-500", lit(i) && "animate-flow")}
            style={{ strokeWidth: 1.25 }}
          />
        ))}
      </svg>
      {nodes.map((s, i) => (
        <span
          key={s.id}
          className={cn(
            "absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full border py-0.5 pr-2 pl-0.5 text-[10px] whitespace-nowrap transition-all duration-500",
            lit(i) ? "border-accent-line bg-surface text-fg" : "border-line bg-bg text-fg-subtle",
          )}
          style={{ left: `${positions[i][0]}%`, top: `${positions[i][1]}%` }}
        >
          <ShopLogo shop={s} className="size-5 rounded-full border-0" />
          {s.shortName ?? s.name}
        </span>
      ))}
      <span className="absolute top-1/2 left-1/2 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[14px] border border-line-strong bg-surface shadow-card">
        <AgoraGlyph className="h-4" />
      </span>
      <span className="absolute bottom-2.5 left-3 text-[11px] text-fg-subtle tabular-nums">
        {count < nodes.length ? t.home.how.visual.searching : fmt(t.home.how.visual.shopsFound, { count })}
      </span>
    </div>
  );
}

/** Step 3: ordering right in the chat. Delivery is chosen, then the pointer pays with the bank app. */
export function BuyVisual() {
  const { ref, ms } = useInViewClock(3600);
  const v = t.home.how.visual;
  const product = getProduct(howItWorksProductId);
  const shop = getShop(product.shopId);
  // FlowerStore.ge prices Tbilisi delivery by district: Vake is 15 ₾.
  const delivery = 15;
  const total = formatPrice(product.price + delivery, shop.currency);
  const chosen = ms > 900;
  const pressing = ms > 1700 && ms < 2500;
  const paid = ms > 2500;
  return (
    <div ref={ref} className={cn(frame, "flex flex-col gap-2 p-3")} aria-hidden>
      <WidgetHeader className="text-[10.5px]" />
      <div className="flex items-center gap-2.5 rounded-[10px] border border-line px-2.5 py-2">
        <span className="h-10 w-9 shrink-0 overflow-hidden rounded-[6px] bg-white">
          <ProductImage product={product} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11.5px] text-fg">{product.name}</span>
          <span className="block truncate text-[10px] text-fg-muted">{shop.name}</span>
        </span>
        <span className="text-[12px] font-semibold text-fg tabular-nums">{formatPrice(product.price, shop.currency)}</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <span className={cn("rounded-[8px] border px-2 py-1 text-[11px] text-fg transition-all duration-300", chosen ? "border-info shadow-[inset_0_0_0_1px_var(--info)]" : "border-line")}>
          {v.delivery} · Vake · {formatPrice(delivery, shop.currency)}
        </span>
        <span className="rounded-[8px] border border-line px-2 py-1 text-[11px] text-fg-muted">{v.pickup}</span>
      </div>
      {paid ? (
        <span className="mt-auto flex h-8 items-center justify-center rounded-[9px] border border-pos-line text-[11.5px] font-semibold text-pos">
          {fmt(v.paid, { amount: total })}
        </span>
      ) : (
        <Tap on={pressing} className="mt-auto">
          <ActionButton full>{fmt(v.pay, { amount: total })}</ActionButton>
        </Tap>
      )}
    </div>
  );
}
