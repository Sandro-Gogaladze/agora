import { ArrowRight, Check, Landmark, Radar, Server, Store } from "lucide-react";
import { FAQ } from "@/components/faq/FAQ";
import { CheckoutPay } from "@/components/sections/merchants/CheckoutPay";
import { MerchantForm } from "@/components/sections/merchants/MerchantForm";
import { MerchantHeroVisual } from "@/components/sections/merchants/MerchantHeroVisual";
import { OnboardingFlow } from "@/components/sections/merchants/OnboardingFlow";
import { PricingSection } from "@/components/sections/merchants/PricingSection";
import { ReportMock } from "@/components/sections/merchants/ReportMock";
import { AudienceSwitch } from "@/components/ui/AudienceSwitch";
import { ButtonLink } from "@/components/ui/Button";
import { Highlight } from "@/components/ui/Highlight";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { merchantFaqs } from "@/content/faqs";
import { t } from "@/i18n";

const benefitIcons = [Radar, Store];
const partIcons = [Server, Landmark];

/**
 * The merchants' half of the page, set on its own warmer background so it reads as a separate part:
 * the pitch, onboarding, paying on the shop's own checkout, reports, pricing,
 * the sign-up form and FAQ.
 * "Book a call" and "See pricing" appear once, at the top; the form is the call to action.
 */
export function MerchantZone() {
  const m = t.merchants;
  return (
    <div className="relative border-t-2 border-zone-line bg-zone">
      {/* Opening */}
      <section id="merchants" aria-labelledby="merchants-title" className="relative overflow-hidden">
        <div aria-hidden className="bg-grid mask-radial pointer-events-none absolute inset-0" />
        <div
          aria-hidden
          className="pointer-events-none absolute top-40 right-[-15%] h-[520px] w-[720px] rounded-full blur-3xl"
          style={{ background: "radial-gradient(closest-side, var(--glow), transparent)" }}
        />
        <div className="container-page relative grid items-center gap-14 pt-20 pb-20 sm:pt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12 lg:pt-28 lg:pb-28">
          <div className="max-w-xl">
            <Reveal>
              <AudienceSwitch active="merchants" />
            </Reveal>
            <Reveal delay={0.05}>
              <h2 id="merchants-title" className="type-display mt-8 max-w-[12em] text-fg">
                {m.hero.title}
              </h2>
            </Reveal>
            <Reveal delay={0.12}>
              <p className="type-lead-lg mt-6 max-w-[31rem] text-fg-muted">
                <Highlight text={m.hero.lead} />
              </p>
            </Reveal>
            <Reveal delay={0.18} className="mt-8 flex flex-wrap gap-2.5">
              <ButtonLink href="#book" size="lg">
                {m.hero.primary}
                <ArrowRight aria-hidden className="size-4" />
              </ButtonLink>
              <ButtonLink href="#pricing" size="lg" variant="secondary">
                {m.hero.secondary}
              </ButtonLink>
            </Reveal>
            <Reveal delay={0.24}>
              <ul className="mt-9 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-x-6">
                {m.hero.points.map((p) => (
                  <li key={p} className="type-body flex items-center gap-2 text-fg-muted">
                    <Check aria-hidden className="size-4 text-accent" />
                    {p}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
          <MerchantHeroVisual />
        </div>
      </section>

      {/* Onboarding */}
      <Section id="onboarding" labelledBy="onboarding-title" className="border-t border-line">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
          <SectionHeader id="onboarding-title" eyebrow={m.onboarding.eyebrow} title={m.onboarding.title} lead={m.onboarding.lead} />

          {/* The two parts every shop gets: the MCP server and Pay with Agora */}
          <Reveal delay={0.08} className="lg:pt-2">
            <ul className="divide-y divide-line rounded-[24px] border border-line bg-surface">
              {m.onboarding.parts.map((part, i) => {
                const Icon = partIcons[i];
                return (
                  <li key={part.label} className="flex flex-col gap-4 p-5 sm:flex-row sm:p-6">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] border border-accent-line bg-accent-soft text-accent-text">
                      <Icon aria-hidden className="size-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold tracking-wide text-accent-text uppercase">{part.label}</p>
                      <h3 className="type-title mt-1 text-fg">{part.title}</h3>
                      <p className="type-body mt-1.5 text-fg-muted">{part.body}</p>
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {part.points.map((x) => (
                          <li key={x} className="flex items-center gap-1.5 rounded-full border border-line bg-bg/50 px-2.5 py-1 text-[12px] text-fg-muted">
                            <Check aria-hidden className="size-3 text-accent" strokeWidth={2.5} />
                            {x}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        </div>

        <OnboardingFlow />
      </Section>

      {/* Pay with Agora on the shop's own checkout */}
      <CheckoutPay />

      {/* What you get + reports */}
      <Section id="reports" labelledBy="benefits-title" className="border-t border-line">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
          <div>
            <SectionHeader id="benefits-title" eyebrow={m.benefits.eyebrow} title={m.benefits.title} lead={m.benefits.lead} />
            <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2">
              {m.benefits.items.map((b, i) => {
                const Icon = benefitIcons[i];
                return (
                  <Reveal as="li" key={b.title} delay={i * 0.06}>
                    <span className="flex size-9 items-center justify-center rounded-[10px] border border-line-strong bg-surface">
                      <Icon aria-hidden className="size-4 text-accent" />
                    </span>
                    <h3 className="type-title mt-4 text-fg">{b.title}</h3>
                    <p className="type-body mt-1.5 text-fg-muted">{b.body}</p>
                  </Reveal>
                );
              })}
            </ul>
          </div>
          <Reveal delay={0.1} className="lg:pt-4">
            <ReportMock />
          </Reveal>
        </div>
      </Section>

      <PricingSection />

      {/* Sign up */}
      <Section id="book" labelledBy="book-title" className="border-t border-line">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <SectionHeader id="book-title" eyebrow={m.form.eyebrow} title={m.form.title} lead={m.form.lead} />
          <Reveal delay={0.08}>
            <MerchantForm />
          </Reveal>
        </div>
      </Section>

      {/* FAQ */}
      <Section id="merchant-faq" labelledBy="mfaq-title" className="border-t border-line">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <SectionHeader id="mfaq-title" eyebrow={m.faq.eyebrow} title={m.faq.title} />
          <Reveal>
            <FAQ items={merchantFaqs} />
          </Reveal>
        </div>
      </Section>
    </div>
  );
}
