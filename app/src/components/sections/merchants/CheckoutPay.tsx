import { Check } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";

/**
 * "Pay with Agora" on a shop's own checkout (the plugin, or the API for a shop's own system),
 * drawn on two checkout summaries: 8000 Vintages, which agreed to be shown, and extra.ge, shown as a
 * concept only. The colours follow each site's own buttons; the totals are examples (8000 Vintages: Malasi Saperavi 2022 with Tbilisi delivery). The working
 * demo is the browser extension in demo/extension in the main repo.
 */
const SITES = [
  { id: "8000vintages", name: "8000 Vintages", domain: "8000vintages.ge", label: "pilot", accent: "#912d37", radius: 18, total: "35.65 ₾", items: "1 Product(s)" },
  { id: "extra", name: "extra.ge", domain: "extra.ge", label: "concept", accent: "#7a1dff", radius: 8, total: "280.00 ₾", items: "1 item" },
] as const;

export function CheckoutPay() {
  const c = t.merchants.checkoutPay;
  return (
    <Section id="checkout-pay" labelledBy="checkout-pay-title" className="border-t border-line">
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
        <div>
          <SectionHeader id="checkout-pay-title" eyebrow={c.eyebrow} title={c.title} lead={c.lead} />
          <ul className="mt-8 flex flex-col gap-2.5">
            {c.points.map((p) => (
              <li key={p} className="type-body flex items-start gap-2.5 text-fg-muted">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
                {p}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[13px] text-fg-subtle">{c.note}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {SITES.map((site, i) => (
            <Reveal key={site.id} delay={i * 0.08}>
              <figure className="flex h-full flex-col">
                {/* A light page, as on the shops' own sites, in either theme */}
                <div className="flex-1 overflow-hidden rounded-[18px] border border-line bg-white text-neutral-900 shadow-card">
                  <div className="flex items-center gap-1.5 border-b border-neutral-200 bg-neutral-100 px-3 py-2">
                    <span className="size-2 rounded-full bg-neutral-300" />
                    <span className="size-2 rounded-full bg-neutral-300" />
                    <span className="ml-1.5 flex-1 truncate rounded-[6px] bg-white px-2 py-0.5 text-[10.5px] text-neutral-500">{site.domain}/checkout</span>
                  </div>
                  <div className="p-4">
                    <p className="text-[12px] text-neutral-500">{site.items}</p>
                    <p className="mt-1 flex items-baseline justify-between">
                      <span className="text-[13px] font-semibold">{c.total}</span>
                      <span className="text-[17px] font-bold tabular-nums">{site.total}</span>
                    </p>
                    <p className="mt-4 text-[11px] font-semibold tracking-wide text-neutral-500 uppercase">{c.payment}</p>
                    <div aria-hidden className="mt-2 flex flex-col gap-1.5">
                      {[c.card, c.transfer].map((m) => (
                        <span key={m} className="flex items-center gap-2 rounded-[8px] border border-neutral-200 px-2.5 py-1.5 text-[12px] text-neutral-600">
                          <span className="size-3 rounded-full border border-neutral-300" />
                          {m}
                        </span>
                      ))}
                    </div>
                    <span
                      className="mt-3 flex min-h-10 items-center justify-center gap-2 border-[1.5px] bg-white px-3 text-[13.5px] font-semibold"
                      style={{ borderColor: site.accent, color: site.accent, borderRadius: site.radius }}
                    >
                      <span className="flex size-5 items-center justify-center rounded-full bg-[#180637] text-[10px] font-extrabold text-white">A</span>
                      <span>
                        {c.button} <span className="font-normal">{c.buttonSub}</span>
                      </span>
                    </span>
                    <p className="mt-1.5 text-[10.5px] leading-snug text-neutral-500">{c.approve}</p>
                  </div>
                </div>
                <figcaption className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
                  <span className="text-fg">{site.name}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px]",
                      site.label === "concept" ? "border border-line-strong text-fg-muted" : "bg-accent-soft text-accent-text",
                    )}
                  >
                    {site.label === "concept" ? c.sites.concept : c.sites.pilot}
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </Section>
  );
}
