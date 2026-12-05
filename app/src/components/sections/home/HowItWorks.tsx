import { ArrowDown, ArrowRight } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { fmt, t } from "@/i18n";
import { BankVisual, MandateVisual, PayVisual, SearchVisual } from "./HowItWorksVisuals";

const visuals = [MandateVisual, BankVisual, SearchVisual, PayVisual];
const LINE = "linear-gradient(var(--dir), var(--accent), var(--accent-line))";

/**
 * Ask, approve, find, pay: a numbered marker per step, joined to the next by an arrow
 * (left to right on wide screens, top to bottom on phones and tablets), then what happens and a picture of it.
 */
export function HowItWorks() {
  const h = t.home.how;
  const last = h.steps.length - 1;
  return (
    <Section id="how-it-works" labelledBy="how-title">
      <SectionHeader id="how-title" eyebrow={h.eyebrow} title={h.title} lead={h.lead} />
      <ol className="mt-14 grid gap-12 lg:grid-cols-4 lg:gap-7">
        {h.steps.map((step, i) => {
          const Visual = visuals[i];
          return (
            <Reveal as="li" key={step.title} delay={i * 0.18} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-5 lg:flex lg:flex-col">
              {/* The marker, and the arrow to the next step */}
              <div className="relative flex flex-col items-center lg:flex-row">
                <span className="relative z-10 flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-xl font-medium text-on-accent tabular-nums shadow-[0_0_0_6px_var(--bg)]">
                  {i + 1}
                </span>
                {i < last && (
                  <>
                    {/* phones and tablets: down to the next step */}
                    <span aria-hidden className="absolute top-14 bottom-[-2.75rem] flex w-5 flex-col items-center lg:hidden">
                      <span className="w-0.5 flex-1 rounded-full" style={{ background: LINE.replace("var(--dir)", "to bottom") }} />
                      <ArrowDown className="-mt-1.5 size-5 text-accent" />
                    </span>
                    {/* wide screens: across to the next step */}
                    <span aria-hidden className="ml-3 hidden flex-1 items-center lg:-mr-5 lg:flex">
                      <span className="h-0.5 flex-1 rounded-full" style={{ background: LINE.replace("var(--dir)", "to right") }} />
                      <ArrowRight className="-ml-2 size-5 text-accent" />
                    </span>
                  </>
                )}
              </div>
              <div className="flex min-w-0 flex-col lg:mt-7 lg:flex-1">
                {/* The text grows, so the pictures line up across the steps whatever its length. */}
                <div className="lg:flex-1">
                  <p className="text-[13px] font-semibold tracking-wide text-accent-text uppercase">{fmt(h.step, { n: i + 1 })}</p>
                  <h3 className="mt-1.5 text-[1.375rem] leading-snug font-light text-fg sm:text-2xl">{step.title}</h3>
                  <p className="type-body mt-2 max-w-[30rem] text-fg-muted">{step.body}</p>
                </div>
                <div className="mt-6 max-w-[26rem] rounded-[20px] border border-line bg-surface p-2.5 lg:max-w-none">
                  <Visual />
                </div>
              </div>
            </Reveal>
          );
        })}
      </ol>
    </Section>
  );
}
