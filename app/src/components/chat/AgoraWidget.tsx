import { Check, ChevronRight, Code2, Flag, Maximize2, MousePointer2 } from "lucide-react";
import type { ReactNode } from "react";
import { ProductImage } from "@/components/product/ProductImage";
import { getProduct, getShop } from "@/content/shops";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";
import { AgoraGlyph } from "./ChatParts";

/*
 * Agora inside the assistant, drawn the way it looks there today: the "Used Agora" line, the
 * app header, the product cards (reason, name, shop, price, basket), the basket bar, and the
 * checkout (delivery or pickup, the shop's details, payment). Purely visual: the hero animation,
 * the comparison chats and the merchant mock-ups put these together.
 */

const W = t.chat.widget;
const R = t.chat.real;

export const gel = (n: number) => formatPrice(n, { code: "GEL", symbol: "₾", position: "after" });

/** "Used Agora ›", or "Using Agora…" while the assistant is still working. */
export function UsedAgora({ running, className }: { running?: boolean; className?: string }) {
  return (
    <p className={cn("flex items-center gap-1 text-[13px] text-fg-muted", className)}>
      {running ? (
        <span className="text-shimmer">{W.usingAgora}</span>
      ) : (
        <>
          {W.usedAgora}
          <ChevronRight aria-hidden className="size-3.5" />
        </>
      )}
    </p>
  );
}

/** The line the assistant draws above an app's view: the app, the tool, and its buttons. */
export function WidgetHeader({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2 text-[12px] text-fg-muted", className)}>
      <span className="flex size-5 items-center justify-center rounded-[6px] border border-line-strong bg-surface">
        <AgoraGlyph className="h-2" />
      </span>
      <span className="truncate">{R.panelSource}</span>
      <span aria-hidden className="ml-auto flex shrink-0 items-center gap-2.5 text-fg-subtle">
        <Maximize2 className="size-3.5" />
        <Flag className="size-3.5" />
        <Code2 className="size-3.5" />
      </span>
    </div>
  );
}

/** The picks' title, the Cards/Compare switch and "See all N". */
export function PicksHead({ title, total }: { title: string; total?: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
      <p className="text-[13.5px] leading-snug font-semibold text-fg">{title}</p>
      <div aria-hidden className="flex items-center gap-2 text-[11px]">
        <span className="inline-flex rounded-[7px] border border-line-strong p-0.5">
          <span className="rounded-[5px] bg-btn px-2 py-0.5 text-on-btn">{R.cards}</span>
          <span className="px-2 py-0.5 text-fg-muted">{R.compare}</span>
        </span>
        {total != null && <span className="text-info">{fmt(R.seeAll, { count: total })}</span>}
      </div>
    </div>
  );
}

/** The control the demo is about to press: a soft ring, and a pointer that comes in to press it. */
export function Tap({ on, children, className }: { on?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn("relative block", className)}>
      <span className={cn("block rounded-[10px] transition-[box-shadow,transform] duration-200", on && "scale-[0.97] shadow-[0_0_0_4px_var(--info-soft)]")}>
        {children}
      </span>
      {on && <MousePointer2 aria-hidden className="animate-tap pointer-events-none absolute -right-1.5 -bottom-2.5 z-10 size-[18px] fill-bg text-fg drop-shadow" />}
    </span>
  );
}

/** One product card, as Agora shows it: why it's a pick, photo, name, shop, price, basket. */
export function PickCard({
  productId,
  reason,
  top,
  qty = 0,
  pressed,
  planned,
  bare,
  className,
}: {
  productId: string;
  reason: string;
  top?: boolean;
  qty?: number;
  pressed?: boolean;
  /** Part of the assistant's plan, to be paid under the buyer's mandate: no basket button. */
  planned?: boolean;
  /** No button at all: the picks shown under an approved mandate, where the assistant chooses and buys. */
  bare?: boolean;
  className?: string;
}) {
  const p = getProduct(productId);
  const shop = getShop(p.shopId);
  return (
    <article className={cn("flex h-full min-w-0 flex-col overflow-hidden rounded-[12px] border bg-surface-2", qty || planned ? "border-info-line" : "border-line", className)}>
      <div className="relative aspect-[5/4] overflow-hidden bg-white">
        <ProductImage product={p} />
        {top && <span className="absolute top-1.5 left-1.5 rounded-[6px] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-neutral-900 shadow-sm">{R.topPick}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-0.5 p-2.5">
        <p className="line-clamp-2 text-[11px] leading-snug font-semibold text-info">{reason}</p>
        <h4 className="line-clamp-2 text-[12px] leading-snug font-semibold text-fg">{p.name}</h4>
        <p className="truncate text-[10.5px] text-fg-muted">{shop.name} ↗</p>
        <p className="mt-auto pt-1.5 text-[13px] font-bold text-fg tabular-nums">{formatPrice(p.price, shop.currency)}</p>
        {bare ? null : planned ? (
          <span className="mt-1.5 flex h-8 items-center justify-center gap-1 rounded-[9px] border border-info-line text-[11.5px] font-semibold text-info">
            <Check aria-hidden className="size-3" strokeWidth={3} />
            {t.chat.mandate.planned}
          </span>
        ) : (
        <Tap on={pressed} className="mt-1.5">
          {qty ? (
            <span className="flex h-8 items-center justify-between rounded-[9px] border border-info-line px-2.5 text-[11.5px] font-semibold text-fg">
              <span aria-hidden>−</span>
              {fmt(W.inBasket, { count: qty })}
              <span aria-hidden>+</span>
            </span>
          ) : (
            <span className="flex h-8 items-center justify-center rounded-[9px] border border-line-strong text-[11.5px] font-semibold text-fg">{R.addToBasket}</span>
          )}
        </Tap>
        )}
      </div>
    </article>
  );
}

/** The basket bar under the cards. */
export function BasketBar({ count, total, shop, pressed }: { count: number; total: number; shop: string; pressed?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-line bg-surface px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-[12.5px] font-semibold text-fg tabular-nums">
          {fmt(W.basket, { count: count === 1 ? W.item : fmt(W.items, { count }), total: gel(total) })}
        </p>
        <p className="text-[11px] text-fg-muted">
          {fmt(W.from, { shop })} · <span className="text-info">{W.empty}</span>
        </p>
      </div>
      <Tap on={pressed}>
        <ActionButton>{W.toCheckout}</ActionButton>
      </Tap>
    </div>
  );
}

/** The light, filled button the assistant's app views use. */
export function ActionButton({ children, full }: { children: ReactNode; full?: boolean }) {
  return (
    <span className={cn("inline-flex h-8 items-center justify-center rounded-[9px] bg-btn px-3 text-[11.5px] font-semibold whitespace-nowrap text-on-btn", full && "w-full")}>
      {children}
    </span>
  );
}

/** "← Back to the picks", "Checkout" and when prices were checked. */
export function CheckoutHead() {
  return (
    <div>
      <p className="text-[11.5px] text-info">{W.back}</p>
      <p className="mt-1.5 text-[14px] font-semibold text-fg">{W.checkout}</p>
      <p className="text-[11px] text-fg-muted">{W.checked}</p>
    </div>
  );
}

/** One shop's part of the checkout: its name, item count, and what follows. */
export function ShopBox({ name, count, children }: { name: string; count: number; children: ReactNode }) {
  return (
    <div className="rounded-[12px] border border-line p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[12.5px] font-semibold text-fg">{name}</p>
        <p className="text-[11px] text-fg-muted">{count === 1 ? W.item : fmt(W.items, { count })}</p>
      </div>
      {children}
    </div>
  );
}

/** One line of the order: photo, name, quantity × price with the live check, line total. */
export function LineItem({ productId, qty = 1 }: { productId: string; qty?: number }) {
  const p = getProduct(productId);
  const shop = getShop(p.shopId);
  return (
    <div className="mt-2 flex items-center gap-2.5 border-b border-line pb-2.5">
      <span className="h-11 w-9 shrink-0 overflow-hidden rounded-[6px] bg-white">
        <ProductImage product={p} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] text-fg">{p.name}</span>
        <span className="block text-[10.5px] text-fg-muted tabular-nums">
          {qty} × {formatPrice(p.price, shop.currency)} · <span className="text-pos">{W.priceChecked}</span>
        </span>
      </span>
      <span className="text-[12px] font-semibold text-fg tabular-nums">{formatPrice(p.price * qty, shop.currency)}</span>
    </div>
  );
}

/** "Delivery" or "Pickup", with what it costs. */
export function Choice({ title, sub, on, disabled, pressed }: { title: string; sub: string; on?: boolean; disabled?: boolean; pressed?: boolean }) {
  return (
    <Tap on={pressed}>
      <span
        className={cn(
          "flex flex-col rounded-[10px] border px-2.5 py-2",
          on ? "border-info shadow-[inset_0_0_0_1px_var(--info)]" : "border-line",
          disabled && "opacity-45",
        )}
      >
        <span className="text-[12px] font-semibold text-fg">{title}</span>
        <span className="truncate text-[10.5px] text-fg-muted">{sub}</span>
      </span>
    </Tap>
  );
}

/** A filled-in form field. */
export function MockField({ label, value, wide, delay = 0 }: { label: string; value: string; wide?: boolean; delay?: number }) {
  return (
    <span className={cn("animate-field flex flex-col gap-0.5", wide && "col-span-2")} style={{ animationDelay: `${delay}ms` }}>
      <span className="text-[10px] text-fg-muted">{label}</span>
      <span className="truncate rounded-[7px] border border-line px-2 py-1 text-[11.5px] text-fg">{value}</span>
    </span>
  );
}

/** Items, delivery and total. */
export function Sums({ rows, total }: { rows: [string, string][]; total: [string, string] }) {
  return (
    <div className="mt-2.5 text-[11.5px]">
      {rows.map(([a, b]) => (
        <p key={a} className="flex justify-between gap-2 py-0.5 text-fg">
          <span className="truncate">{a}</span>
          <span className="tabular-nums">{b}</span>
        </p>
      ))}
      <p className="mt-1 flex justify-between gap-2 border-t border-line pt-1.5 text-[12.5px] font-bold text-fg">
        <span>{total[0]}</span>
        <span className="tabular-nums">{total[1]}</span>
      </p>
    </div>
  );
}

/** The ticked age box, for shops with an age limit. */
export function AgeGate({ shop }: { shop: string }) {
  return (
    <p className="mt-2.5 flex items-center gap-2 text-[11.5px] text-fg">
      <span className="flex size-3.5 items-center justify-center rounded-[4px] bg-info text-bg">
        <Check aria-hidden className="size-2.5" strokeWidth={3.5} />
      </span>
      {fmt(W.age, { shop })}
    </p>
  );
}

/** Done: paid, with the order number. */
export function PaidBox({ amount, shop, meta }: { amount: number; shop: string; meta: string }) {
  return (
    <div className="mt-2.5 rounded-[10px] border border-pos-line bg-[color-mix(in_srgb,var(--pos)_9%,transparent)] px-3 py-2.5">
      <p className="text-[12.5px] font-semibold text-pos">{fmt(W.paid, { amount: gel(amount), shop })}</p>
      <p className="mt-0.5 text-[10.5px] text-fg-muted">{meta}</p>
    </div>
  );
}
