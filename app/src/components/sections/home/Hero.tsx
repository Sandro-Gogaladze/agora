import { ArrowRight } from "lucide-react";
import { AnimatedChat } from "@/components/chat/AnimatedChat";
import { AudienceSwitch } from "@/components/ui/AudienceSwitch";
import { ButtonLink } from "@/components/ui/Button";
import { Highlight } from "@/components/ui/Highlight";
import { Reveal } from "@/components/ui/Reveal";
import { t } from "@/i18n";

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
            <p className="type-lead-lg mt-6 max-w-[31rem] text-fg-muted">
              <Highlight text={t.home.hero.lead} />
            </p>
          </Reveal>
          <Reveal delay={0.18} className="mt-8 flex flex-wrap gap-2.5">
            <ButtonLink href="#connect" size="lg">
              {t.home.hero.primary}
              <ArrowRight aria-hidden className="size-4" />
            </ButtonLink>
            <ButtonLink href="#why" size="lg" variant="secondary">
              {t.home.hero.secondary}
            </ButtonLink>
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
