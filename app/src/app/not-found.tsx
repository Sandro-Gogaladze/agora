import type { Metadata } from "next";
import { LogoMarkShapes } from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.meta.notFound.title };

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <svg viewBox="0 0 140 110" aria-hidden className="h-10 w-auto text-fg-subtle" fill="currentColor">
        <LogoMarkShapes twoTone />
      </svg>
      <p className="eyebrow mt-8 text-fg-subtle">{t.notFound.eyebrow}</p>
      <h1 className="type-display mt-3 text-fg">{t.notFound.title}</h1>
      <p className="type-lead mt-4 text-fg-muted">{t.notFound.lead}</p>
      <ButtonLink href="/" size="lg" className="mt-8">
        {t.notFound.home}
      </ButtonLink>
    </div>
  );
}
