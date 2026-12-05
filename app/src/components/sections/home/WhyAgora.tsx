import { Check, Landmark, Search } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { t } from "@/i18n";

const icons = [Search, Landmark];

/**
 * The problem (shops are invisible to agents), then Agora's two parts, discovery and payments:
 * each says what it does and what it brings shoppers and shops.
 */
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

      <ul className="mt-12 grid gap-4 md:grid-cols-2">
        {w.parts.map((part, i) => {
          const Icon = icons[i];
          const audiences = [
            { label: w.forShoppers, items: part.shoppers },
            { label: w.forShops, items: part.shops },
          ];
          return (
            <Reveal as="li" key={part.label} delay={i * 0.08} className="flex flex-col rounded-[24px] border border-line bg-surface p-6 sm:p-8">
              {/* What it does. It grows, so the benefits line up across the two parts. */}
              <div className="md:flex-1">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-[12px] border border-accent-line bg-accent-soft text-accent-text">
                    <Icon aria-hidden className="size-[18px]" />
                  </span>
                  <p className="text-[13px] font-semibold tracking-wide text-accent-text uppercase">{part.label}</p>
                </div>
                <h3 className="mt-6 text-[1.375rem] leading-snug font-light text-fg sm:text-2xl">{part.title}</h3>
                <p className="type-body mt-2 max-w-[34rem] text-fg-muted">{part.body}</p>
              </div>

              {/* What it brings, to each side */}
              <div className="mt-7 grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
                {audiences.map((a) => (
                  <div key={a.label}>
                    <p className="text-[14px] font-medium text-fg">{a.label}</p>
                    <ul className="mt-3 flex flex-col gap-2.5">
                      {a.items.map((x) => (
                        <li key={x} className="type-body flex items-start gap-2.5 text-fg-muted">
                          <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
                          {x}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Reveal>
          );
        })}
      </ul>
    </Section>
  );
}
