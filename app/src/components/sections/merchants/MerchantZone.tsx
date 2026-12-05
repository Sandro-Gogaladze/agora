import { ArrowRight, ChartColumn, Check, PackageCheck, Undo2, Wallet } from "lucide-react";
import { ChatScreen } from "@/components/chat/ChatScreen";
import { AgoraGlyph } from "@/components/chat/ChatParts";
import { FAQ } from "@/components/faq/FAQ";
import { CheckoutPay } from "@/components/sections/merchants/CheckoutPay";
import { MerchantForm } from "@/components/sections/merchants/MerchantForm";
import { MerchantHeroVisual } from "@/components/sections/merchants/MerchantHeroVisual";
import { OnboardingSteps } from "@/components/sections/merchants/OnboardingSteps";
import { OrdersMock } from "@/components/sections/merchants/OrdersMock";
import { PricingSection } from "@/components/sections/merchants/PricingSection";
import { AudienceSwitch } from "@/components/ui/AudienceSwitch";
import { ButtonLink } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { merchantFaqs } from "@/content/faqs";
import { merchantChat } from "@/content/merchants";
import { t } from "@/i18n";

const orderIcons = [Wallet, PackageCheck, Undo2, ChartColumn];

/**
 * The merchants' half of the page, set on its own warmer background so it reads as a separate part:
 * the pitch, onboarding (link, import, verification), how buyers see the shop, the paid orders it gets,
 * paying on the shop's own checkout, pricing, the sign-up form and FAQ.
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
              <p className="type-lead-lg mt-6 max-w-[31rem] text-fg-muted">{m.hero.lead}</p>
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
        <SectionHeader id="onboarding-title" eyebrow={m.onboarding.eyebrow} title={m.onboarding.title} lead={m.onboarding.lead} />
        <OnboardingSteps />
      </Section>

      {/* Inside the assistant */}
      <Section id="inside" labelledBy="inside-title" className="border-t border-line">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
          <div>
            <SectionHeader id="inside-title" eyebrow={m.inside.eyebrow} title={m.inside.title} lead={m.inside.lead} />
            <ul className="mt-10 flex flex-col gap-2.5">
              {m.inside.callouts.map((c, i) => (
                <Reveal as="li" key={c.title} delay={i * 0.08} className="flex gap-4 rounded-[16px] border border-line bg-surface/60 p-4">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-[12px] text-on-accent tabular-nums">
                    {i + 1}
                  </span>
                  <span>
                    <span className="type-title block text-fg">{c.title}</span>
                    <span className="type-body mt-0.5 block text-fg-muted">{c.body}</span>
                  </span>
                </Reveal>
              ))}
            </ul>
          </div>
          <Reveal delay={0.1}>
            <ChatScreen
              title={t.chat.yourAssistant}
              badge={
                <span className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-1 text-[11px] text-fg-muted">
                  <AgoraGlyph />
                  {t.chat.agoraConnected}
                </span>
              }
              prompt={merchantChat.prompt}
              messages={merchantChat.messages}
            />
          </Reveal>
        </div>
      </Section>

      {/* Paid orders on the shop's Agora page */}
      <Section id="orders" labelledBy="orders-title" className="border-t border-line">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
          <div>
            <SectionHeader id="orders-title" eyebrow={m.orders.eyebrow} title={m.orders.title} lead={m.orders.lead} />
            <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2">
              {m.orders.items.map((b, i) => {
                const Icon = orderIcons[i];
                return (
                  <Reveal as="li" key={b.title} delay={(i % 2) * 0.06}>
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
            <OrdersMock />
          </Reveal>
        </div>
      </Section>

      {/* Pay with Agora on the shop's own checkout */}
      <CheckoutPay />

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
