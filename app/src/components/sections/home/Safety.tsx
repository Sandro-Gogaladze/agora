import { BadgeCheck, CirclePause, MessageSquareQuote, ScrollText, ShieldCheck, Undo2 } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { t } from "@/i18n";
import { BankChecks, TrickRefused } from "./SafetyVisuals";

const icons = [ShieldCheck, MessageSquareQuote, BadgeCheck, CirclePause, Undo2, ScrollText];

/**
 * Why paying through an assistant is safe: the bank enforces the mandate on the money, Agora checks
 * every request against the buyer's own words, only verified shops are paid, and so on. Beside it,
 * the bank's checks on one payment, and a planted instruction being refused.
 */
export function Safety() {
  const s = t.home.safety;
  return (
    <Section id="safety" labelledBy="safety-title" className="border-t border-line">
      <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
        <div>
          <SectionHeader id="safety-title" eyebrow={s.eyebrow} title={s.title} lead={s.lead} />
          <ul className="mt-12 grid gap-x-8 gap-y-8 sm:grid-cols-2">
            {s.items.map((item, i) => {
              const Icon = icons[i];
              return (
                <Reveal as="li" key={item.title} delay={(i % 2) * 0.06}>
                  <span className="flex size-9 items-center justify-center rounded-[10px] border border-accent-line bg-accent-soft text-accent-text">
                    <Icon aria-hidden className="size-4" />
                  </span>
                  <h3 className="type-title mt-4 text-fg">{item.title}</h3>
                  <p className="type-body mt-1.5 text-fg-muted">{item.body}</p>
                </Reveal>
              );
            })}
          </ul>
        </div>

        <Reveal delay={0.1} className="flex flex-col gap-3 lg:sticky lg:top-24">
          <BankChecks />
          <TrickRefused />
          <p className="px-1 text-[12.5px] text-fg-subtle">{s.visual.sandbox}</p>
        </Reveal>
      </div>
    </Section>
  );
}
