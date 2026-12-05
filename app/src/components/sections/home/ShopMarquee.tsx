import { ShopLogo } from "@/components/product/ShopLogo";
import { shops } from "@/content/shops";
import { fmt, t } from "@/i18n";

/** A slow ticker of every shop on Agora (static for reduced motion). */
export function ShopMarquee() {
  const row = [...shops, ...shops];
  const label = fmt(t.home.marquee.label, { count: shops.length });
  return (
    <div className="border-y border-line bg-surface/40">
      <div className="container-page flex items-center gap-6 py-5">
        <p className="type-caption hidden shrink-0 text-fg-subtle sm:block">{label}</p>
        <div className="mask-fade-x relative flex-1 overflow-hidden">
          <ul aria-label={label} className="animate-marquee flex w-max gap-10">
            {row.map((s, i) => (
              <li key={`${s.id}-${i}`} aria-hidden={i >= shops.length} className="flex items-center gap-2.5 whitespace-nowrap">
                <ShopLogo shop={s} className="size-8 rounded-[8px]" />
                <span className="text-[15px] text-fg-muted">{s.name}</span>
                <span className="text-[12px] text-fg-subtle">{s.category}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
