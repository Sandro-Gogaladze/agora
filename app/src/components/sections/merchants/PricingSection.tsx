import { Check } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { priceFactors, priceRange, PRICING_CURRENCY, pricingIncludes } from "@/content/pricing";
import { fmt, t } from "@/i18n";
import { formatPrice } from "@/lib/format";

/** One price range for merchants (no fixed plans): what sets the price, and what's always included. */
export function PricingSection() {
  const p = t.pricing;
  const money = (n: number) => formatPrice(n, PRICING_CURRENCY, { whole: true });
  return (
    <Section id="pricing" labelledBy="pricing-title" className="border-t border-line">
      <SectionHeader id="pricing-title" eyebrow={p.eyebrow} title={p.title} lead={p.lead} align="center" className="mx-auto" />

      <Reveal className="mx-auto mt-12 max-w-4xl">
        <div className="overflow-hidden rounded-[28px] border border-accent-line bg-surface shadow-[0_0_0_4px_var(--accent-soft)]">
          <div className="grid md:grid-cols-2">
            <div className="border-b border-line p-7 sm:p-9 md:border-r md:border-b-0">
              <p className="text-[14px] font-medium text-fg-muted">{p.planLabel}</p>
              <p className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="type-figure text-[3.25rem] leading-none text-fg sm:text-[4rem]">
                  {fmt(p.range, { min: money(priceRange.min), max: money(priceRange.max) })}
                </span>
                <span className="text-[15px] text-fg-muted">{p.perMonth}</span>
              </p>
              <p className="type-body mt-4 text-fg-muted">{p.rangeNote}</p>

              <h3 className="mt-8 text-[15px] font-medium text-fg">{p.factorsTitle}</h3>
              <ul className="mt-3 flex flex-col gap-3">
                {priceFactors.map((f) => (
                  <li key={f.title} className="type-body">
                    <span className="text-fg">{f.title}: </span>
                    <span className="text-fg-muted">{f.body}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col p-7 sm:p-9">
              <h3 className="text-[15px] font-medium text-fg">{p.includesTitle}</h3>
              <ul className="mt-4 flex flex-col gap-3">
                {pricingIncludes.map((x) => (
                  <li key={x} className="type-body flex items-start gap-2.5 text-fg-muted">
                    <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
                    {x}
                  </li>
                ))}
              </ul>
              <div className="mt-8 md:mt-auto md:pt-8">
                <p className="rounded-[14px] border border-line bg-bg/50 px-4 py-3 text-[13px] leading-relaxed text-fg-muted">{p.agreed}</p>
              </div>
            </div>
          </div>
        </div>
        <p className="mt-5 text-center text-[13px] text-fg-subtle">{p.shoppersFree}</p>
      </Reveal>
    </Section>
  );
}
