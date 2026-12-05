import type { Metadata } from "next";
import { LegalPage } from "@/components/sections/LegalPage";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.meta.terms.title, description: t.meta.terms.description };

export default function TermsPage() {
  return <LegalPage title={t.legal.terms.title} sections={t.legal.terms.sections} />;
}
