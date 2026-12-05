import { Check, Scale } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { priceTiers, PRICING_CURRENCY, pricingIncludes } from "@/content/pricing";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";

/** Three tiers by catalog size, what every merchant gets, and the promise about ranking. */
export function PricingSection() {
  const p = t.pricing;
  const money = (n: number) => formatPrice(n, PRICING_CURRENCY, { whole: true });
  return (
    <Section id="pricing" labelledBy="pricing-title" className="border-t border-line">
      <SectionHeader id="pricing-title" eyebrow={p.eyebrow} title={p.title} lead={p.lead} align="center" className="mx-auto" />

      <ul className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3">
        {priceTiers.map((tier, i) => (
          <Reveal
            as="li"
            key={tier.id}
            delay={i * 0.06}
            className={cn(
              "flex flex-col rounded-[24px] border bg-surface p-6 sm:p-7",
              tier.featured ? "border-accent-line shadow-[0_0_0_4px_var(--accent-soft)]" : "border-line",
            )}
          >
            <p className="text-[14px] font-medium text-fg">{tier.name}</p>
            <p className="mt-1 text-[13px] text-fg-muted">{tier.products}</p>
            <p className="mt-5 flex items-baseline gap-1.5">
              <span className="type-figure text-[3rem] leading-none text-fg">{money(tier.price)}</span>
              <span className="text-[14px] text-fg-muted">{p.perMonth}</span>
            </p>
            <p className="type-body mt-4 text-fg-muted">{tier.body}</p>
          </Reveal>
        ))}
      </ul>

      <Reveal className="mx-auto mt-4 max-w-5xl">
        <div className="grid gap-6 rounded-[24px] border border-line bg-surface p-6 sm:p-7 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:gap-10">
          <div>
            <h3 className="text-[15px] font-medium text-fg">{p.includesTitle}</h3>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {pricingIncludes.map((x) => (
                <li key={x} className="type-body flex items-start gap-2.5 text-fg-muted">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-3">
            <p className="flex gap-3 rounded-[14px] border border-accent-line bg-bg/50 px-4 py-3 text-[13.5px] leading-relaxed text-fg">
              <Scale aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
              {p.ranking}
            </p>
            <p className="rounded-[14px] border border-line bg-bg/50 px-4 py-3 text-[13px] leading-relaxed text-fg-muted">{p.agreed}</p>
          </div>
        </div>
        <p className="mt-5 text-center text-[13px] text-fg-subtle">{p.shoppersFree}</p>
      </Reveal>
    </Section>
  );
}
