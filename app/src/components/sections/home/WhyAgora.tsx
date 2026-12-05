import { Landmark, Search, ShoppingBasket } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { t } from "@/i18n";

const icons = [Search, ShoppingBasket, Landmark];

/** The problem (shops are invisible to agents) and what Agora does about it. */
export function WhyAgora() {
  const w = t.home.why;
  return (
    <Section id="why" labelledBy="why-title">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
        <SectionHeader id="why-title" eyebrow={w.eyebrow} title={w.title} lead={w.lead} />
        <Reveal delay={0.08} className="flex items-end">
          <p className="type-lead-lg border-l-2 border-accent pl-5 text-fg">{w.answer}</p>
        </Reveal>
      </div>

      <ul className="mt-12 grid gap-2.5 md:grid-cols-3">
        {w.pillars.map((p, i) => {
          const Icon = icons[i];
          return (
            <Reveal as="li" key={p.title} delay={i * 0.08} className="rounded-[22px] border border-line bg-surface p-6">
              <span className="flex size-10 items-center justify-center rounded-[12px] border border-accent-line bg-accent-soft text-accent-text">
                <Icon aria-hidden className="size-[18px]" />
              </span>
              <h3 className="type-title mt-5 text-fg">{p.title}</h3>
              <p className="type-body mt-1.5 text-fg-muted">{p.body}</p>
            </Reveal>
          );
        })}
      </ul>
    </Section>
  );
}
