import type { Metadata } from "next";
import { Redirect } from "@/components/layout/Redirect";
import { t } from "@/i18n";

export const metadata: Metadata = {
  title: t.meta.pricing.title,
  description: t.meta.pricing.description,
  robots: { index: false },
};

/** Pricing is now a section of the home page; old links land there. */
export default function PricingPage() {
  return <Redirect to="/#pricing" name={t.pricing.eyebrow} />;
}
