import type { Metadata } from "next";
import { Redirect } from "@/components/layout/Redirect";
import { t } from "@/i18n";

export const metadata: Metadata = {
  title: t.meta.merchants.title,
  description: t.meta.merchants.description,
  robots: { index: false },
};

/** The merchants' content is now a part of the home page; old links land there. */
export default function MerchantsPage() {
  return <Redirect to="/#merchants" name={t.audience.merchants} />;
}
