import { BadgeCheck, Undo2 } from "lucide-react";
import { ProductImage } from "@/components/product/ProductImage";
import { ShopLogo } from "@/components/product/ShopLogo";
import { sampleOrders } from "@/content/merchants";
import { getProduct, getShop } from "@/content/shops";
import { fmt, t } from "@/i18n";
import { formatPrice } from "@/lib/format";

const o = t.merchants.orders.mock;
const shop = getShop(sampleOrders.shopId);
const gel = (n: number) => formatPrice(n, shop.currency);

type SampleOrder = { productId: string; quantity: number; deliveryGel: number };
const lineOf = (x: SampleOrder) => {
  const product = getProduct(x.productId);
  const items = Math.round(product.price * x.quantity * 100) / 100;
  return { product, items, total: Math.round((items + x.deliveryGel) * 100) / 100 };
};

/** A shop's Agora page, drawn after its own layout: the paid orders, the newest open, and the verification badge. */
export function OrdersMock() {
  const latest = sampleOrders.latest;
  const l = lineOf(latest);
  const all = [latest, ...sampleOrders.earlier];
  const received = all.reduce((n, x) => n + lineOf(x).total, 0);
  const rows: [string, string][] = [
    [o.deliverTo, latest.deliverTo],
    [o.when, latest.when],
    [o.payment, fmt(o.paymentValue, { bank: latest.bank })],
    [o.reference, latest.reference],
    [o.checked, fmt(o.checkedValue, { time: latest.checkedAt })],
  ];

  return (
    <div className="overflow-hidden rounded-[22px] border border-line bg-surface shadow-card">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <ShopLogo shop={shop} className="size-9" />
          <div className="min-w-0">
            <p className="truncate text-sm text-fg">{o.title}</p>
            <p className="truncate text-[12px] text-fg-subtle">{fmt(o.sub, { shop: shop.name })}</p>
          </div>
        </div>
        <span className="flex items-center gap-1.5 rounded-full border border-pos-line px-2.5 py-1 text-[11.5px] text-pos">
          <BadgeCheck aria-hidden className="size-3.5" />
          {o.verified}
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-3 px-5 pt-4">
        <p className="type-figure text-[1.375rem] leading-none text-fg tabular-nums">
          {fmt(o.summary, { n: all.length, total: gel(received) })}
        </p>
        <p className="text-[11.5px] text-fg-subtle">{o.sample}</p>
      </div>

      {/* The newest order, open */}
      <div className="m-4 rounded-[16px] border border-line bg-bg/60 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-[13px] font-semibold text-fg">
              {latest.id}
              <span className="rounded-full bg-[color-mix(in_oklab,var(--pos)_16%,transparent)] px-2 py-0.5 text-[11px] font-normal text-pos">{o.paid}</span>
            </p>
            <p className="mt-0.5 text-[11.5px] text-fg-subtle">{latest.paidAt}</p>
          </div>
          <p className="text-[17px] font-semibold text-fg tabular-nums">{gel(l.total)}</p>
        </div>

        <div className="mt-3 flex items-center gap-3 border-t border-line pt-3">
          <span className="h-11 w-9 shrink-0 overflow-hidden rounded-[6px] bg-white">
            <ProductImage product={l.product} />
          </span>
          <div className="min-w-0 flex-1 text-[12.5px]">
            <p className="flex justify-between gap-3">
              <span className="truncate text-fg">
                {latest.quantity} × {l.product.name}
              </span>
              <span className="text-fg-muted tabular-nums">{gel(l.items)}</span>
            </p>
            <p className="mt-0.5 flex justify-between gap-3 text-fg-muted">
              <span>{o.delivery}</span>
              <span className="tabular-nums">{gel(latest.deliveryGel)}</span>
            </p>
          </div>
        </div>

        <dl className="mt-3 grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-x-3 gap-y-1 border-t border-line pt-3 text-[12px]">
          {rows.map(([k, val]) => (
            <div key={k} className="contents">
              <dt className="text-fg-subtle">{k}</dt>
              <dd className="truncate text-fg">{val}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span aria-hidden className="flex items-center gap-1.5 rounded-[8px] border border-line-strong px-2.5 py-1 text-[12px] text-fg">
            <Undo2 className="size-3.5" />
            {o.refund}
          </span>
          <span className="text-[11.5px] text-fg-subtle">{o.refundNote}</span>
        </div>
      </div>

      {/* Earlier orders, folded */}
      <div className="border-t border-line px-5 py-3.5">
        <p className="text-[12px] text-fg-muted">{o.earlier}</p>
        <ul className="mt-1.5">
          {sampleOrders.earlier.map((x) => {
            const e = lineOf(x);
            return (
              <li key={x.id} className="flex items-center gap-3 border-t border-line py-2 text-[12.5px] first:border-t-0">
                <span className="w-24 shrink-0 font-mono text-[11.5px] text-fg-muted">{x.id}</span>
                <span className="min-w-0 flex-1 truncate text-fg">
                  {x.quantity} × {e.product.name}
                </span>
                <span className="hidden text-[11px] text-pos sm:inline">{o.paid}</span>
                <span className="w-16 text-right text-fg tabular-nums">{gel(e.total)}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
