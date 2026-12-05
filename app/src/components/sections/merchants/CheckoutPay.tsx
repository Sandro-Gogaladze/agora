import { Check } from "lucide-react";
import { CheckoutPayDemo } from "@/components/sections/merchants/CheckoutPayDemo";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { t } from "@/i18n";

/**
 * Pay with Agora: what a shop adds to its website so agents can pay it, beside a small animation
 * of it being added to a shop's checkout (after the end of the demo video).
 */
export function CheckoutPay() {
  const c = t.merchants.checkoutPay;
  return (
    <Section id="checkout-pay" labelledBy="checkout-pay-title" className="border-t border-line">
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
        <div>
          <SectionHeader id="checkout-pay-title" eyebrow={c.eyebrow} title={c.title} lead={c.lead} />
          <ul className="mt-8 flex flex-col gap-2.5">
            {c.points.map((p, i) => (
              <Reveal as="li" key={p} delay={0.1 + i * 0.05} className="type-body flex items-start gap-2.5 text-fg-muted">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
                {p}
              </Reveal>
            ))}
          </ul>
          <p className="mt-6 text-[13px] text-fg-subtle">{c.note}</p>
        </div>

        <CheckoutPayDemo />
      </div>
    </Section>
  );
}
