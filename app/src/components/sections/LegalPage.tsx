import { FileText } from "lucide-react";
import { SITE } from "@/content/site";
import { fmt, fmtNodes, t } from "@/i18n";
import { formatDate } from "@/lib/format";

/** PLACEHOLDER legal page layout. Replace the sections in src/i18n/en.ts (legal.*) with real text. */
export function LegalPage({ title, sections }: { title: string; sections: { h: string; p: string }[] }) {
  return (
    <div className="container-page max-w-3xl pt-16 pb-24 sm:pt-24">
      <p className="flex items-start gap-2.5 rounded-[14px] border border-dashed border-accent-line bg-accent-soft px-4 py-3 text-sm text-fg">
        <FileText aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
        {t.legal.placeholderBanner}
      </p>
      <h1 className="type-display mt-10 text-fg">{title}</h1>
      <p className="mt-3 text-sm text-fg-subtle">{fmt(t.legal.lastUpdated, { date: formatDate(new Date()) })}</p>
      <div className="mt-12 flex flex-col gap-10">
        {sections.map((s, i) => (
          <section key={s.h} aria-labelledby={`legal-${i}`}>
            <h2 id={`legal-${i}`} className="type-title text-fg">
              {i + 1}. {s.h}
            </h2>
            <p className="type-lead mt-2 text-fg-muted">{s.p}</p>
          </section>
        ))}
      </div>
      <p className="mt-14 border-t border-line pt-6 text-sm text-fg-muted">
        {fmtNodes(t.legal.contact, {
          email: (
            <a href={`mailto:${SITE.contactEmail}`} className="text-fg underline decoration-line-strong underline-offset-4">
              {SITE.contactEmail}
            </a>
          ),
        })}
      </p>
    </div>
  );
}
