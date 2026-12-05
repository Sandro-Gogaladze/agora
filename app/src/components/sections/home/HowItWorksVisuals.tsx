"use client";

import { ScanFace } from "lucide-react";
import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { WidgetHeader } from "@/components/chat/AgoraWidget";
import { AgoraGlyph } from "@/components/chat/ChatParts";
import { ProductImage } from "@/components/product/ProductImage";
import { ShopLogo } from "@/components/product/ShopLogo";
import { heroStory, howItWorksProductId } from "@/content/scenarios";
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

/** Step 2: one item from the order, delivery chosen for the buyer's district, price and stock checked on the shop's site. */
export function OrderVisual() {
  const { ref, ms } = useInViewClock(2600);
  const v = t.home.how.visual;
  const product = getProduct(howItWorksProductId);
  const shop = getShop(product.shopId);
  // FlowerStore.ge prices Tbilisi delivery by district: Vake is 15 ₾.
  const delivery = 15;
  const chosen = ms > 900;
  const checked = ms > 1800;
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
      <span className={cn("mt-auto flex h-8 items-center justify-center rounded-[9px] border text-[11.5px] font-semibold transition-colors duration-300", checked ? "border-pos-line text-pos" : "border-line text-fg-subtle")}>
        {v.checked}
      </span>
    </div>
  );
}

/** Step 3: one approval at the bank (Face ID), then each shop paid in turn. */
export function PayVisual() {
  const { ref, ms } = useInViewClock(4200);
  const v = t.home.how.visual;
  const m = heroStory.mandate;
  const rows = m.orders.map((o) => {
    const product = getProduct(o.productId);
    return { id: o.orderId, shop: getShop(product.shopId), amount: product.price + o.deliveryGel };
  });
  const scanning = ms > 1000 && ms < 1900;
  const approved = ms >= 1900;
  const paid = approved ? Math.min(rows.length, Math.floor((ms - 1900) / 550) + 1) : 0;
  return (
    <div ref={ref} className={cn(frame, "flex flex-col gap-2 p-3")} aria-hidden>
      <span
        className={cn(
          "flex h-8 items-center justify-center gap-1.5 rounded-[9px] text-[11.5px] font-semibold transition-colors duration-300",
          approved ? "border border-pos-line text-pos" : scanning ? "border border-info text-info" : "bg-btn text-on-btn",
        )}
      >
        {scanning ? (
          <>
            <ScanFace className="size-3.5 animate-pulse motion-reduce:animate-none" />
            {v.faceId}
          </>
        ) : (
          fmt(v.approve, { max: formatPrice(m.maxGel, rows[0].shop.currency, { whole: true }), n: rows.length })
        )}
      </span>
      <ul className="flex flex-col gap-1.5">
        {rows.map((r, i) => (
          <li key={r.id} className="flex items-center gap-2 rounded-[9px] border border-line px-2 py-1.5">
            <ShopLogo shop={r.shop} className="size-5 rounded-full border-0" />
            <span className="min-w-0 flex-1 truncate text-[11px] text-fg">{r.shop.name}</span>
            <span className={cn("text-[11px] tabular-nums transition-colors duration-300", i < paid ? "font-semibold text-pos" : "text-fg-muted")}>
              {i < paid ? `✓ ${v.paid} ` : ""}
              {formatPrice(r.amount, r.shop.currency)}
            </span>
          </li>
        ))}
      </ul>
      <span className={cn("mt-auto text-center text-[11px] transition-opacity duration-300", paid === rows.length ? "text-pos opacity-100" : "opacity-0")}>
        {fmt(v.allPaid, { n: rows.length })}
      </span>
    </div>
  );
}
