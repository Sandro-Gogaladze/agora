import { ArrowRight } from "lucide-react";
import { AnimatedChat } from "@/components/chat/AnimatedChat";
import { AudienceSwitch } from "@/components/ui/AudienceSwitch";
import { ButtonLink } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { shops, totalProducts } from "@/content/shops";
import { t } from "@/i18n";
import { formatNumber } from "@/lib/format";

/** Headline numbers, from the shop data: shops, products, approvals, money held. */
const stats = [
  { value: formatNumber(shops.length), label: t.home.hero.stats.shops },
  { value: formatNumber(Math.floor(totalProducts / 100) * 100) + "+", label: t.home.hero.stats.products },
  { value: "1", label: t.home.hero.stats.approvals },
  { value: "0 ₾", label: t.home.hero.stats.held },
];

/** The top of the page and of its shoppers' half. */
export function Hero() {
  return (
    <section id="shoppers" aria-labelledby="hero-title" className="relative overflow-hidden">
      {/* Backdrop: faint grid + a warm glow behind the product */}
      <div aria-hidden className="bg-grid mask-radial pointer-events-none absolute inset-0 -top-16" />
      <div
        aria-hidden
        className="pointer-events-none absolute top-24 right-[-10%] h-[520px] w-[720px] rounded-full opacity-80 blur-3xl"
        style={{ background: "radial-gradient(closest-side, var(--glow), transparent)" }}
      />

      <div className="container-page relative grid items-center gap-14 pt-12 pb-20 sm:pt-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14 lg:pt-20 lg:pb-28">
        <div className="max-w-2xl">
          <Reveal>
            <AudienceSwitch active="shoppers" />
          </Reveal>
          <Reveal delay={0.05}>
            <h1 id="hero-title" className="type-display mt-8 text-fg">
              {t.home.hero.title}
            </h1>
            <p className="type-subtitle mt-3 text-fg-muted">{t.home.hero.titleMuted}</p>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="type-lead-lg mt-6 max-w-[31rem] text-fg-muted">{t.home.hero.lead}</p>
          </Reveal>
          <Reveal delay={0.18} className="mt-8 flex flex-wrap gap-2.5">
            <ButtonLink href="#connect" size="lg">
              {t.home.hero.primary}
              <ArrowRight aria-hidden className="size-4" />
            </ButtonLink>
            <ButtonLink href="#how-it-works" size="lg" variant="secondary">
              {t.home.hero.secondary}
            </ButtonLink>
          </Reveal>
          <Reveal delay={0.24}>
            <dl aria-label={t.home.hero.statsLabel} className="mt-11 grid max-w-[34rem] grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-6 sm:grid-cols-4">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col-reverse gap-1">
                  <dt className="text-[12.5px] leading-snug text-fg-subtle">{s.label}</dt>
                  <dd className="type-figure text-[1.625rem] leading-none text-fg tabular-nums">{s.value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>

        <Reveal delay={0.15} y={28} className="relative min-w-0">
          <h2 className="sr-only">{t.home.hero.demoLabel}</h2>
          <AnimatedChat />
        </Reveal>
      </div>
    </section>
  );
}
