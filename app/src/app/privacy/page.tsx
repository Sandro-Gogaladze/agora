import type { Metadata } from "next";
import { LegalPage } from "@/components/sections/LegalPage";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.meta.privacy.title, description: t.meta.privacy.description };

export default function PrivacyPage() {
  return <LegalPage title={t.legal.privacy.title} sections={t.legal.privacy.sections} />;
}
