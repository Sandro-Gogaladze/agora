import type { Metadata } from "next";
import { FAQ } from "@/components/faq/FAQ";
import { Comparison } from "@/components/sections/home/Comparison";
import { ConnectAssistant } from "@/components/sections/home/ConnectAssistant";
import { Hero } from "@/components/sections/home/Hero";
import { HowItWorks } from "@/components/sections/home/HowItWorks";
import { Safety } from "@/components/sections/home/Safety";
import { ShopMarquee } from "@/components/sections/home/ShopMarquee";
import { WhyAgora } from "@/components/sections/home/WhyAgora";
import { MerchantZone } from "@/components/sections/merchants/MerchantZone";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { shopperFaqs } from "@/content/faqs";
import { t } from "@/i18n";

export const metadata: Metadata = {
  title: t.meta.home.title,
  description: t.meta.home.description,
};

/**
 * The whole site on one page, in two halves: shoppers first (how it works, why it's safe, the
 * comparison; leads to: connect your assistant),
 * then merchants on their own background (leads to: the sign-up form). The header links to
 * every main section of both.
 */
export default function HomePage() {
  return (
    <>
      {/* For shoppers */}
      <Hero />
      <ShopMarquee />
      <WhyAgora />
      <HowItWorks />
      <Safety />
      <Comparison />
      <ConnectAssistant />
      <Section id="faq" labelledBy="faq-title" className="border-t border-line">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <SectionHeader id="faq-title" eyebrow={t.home.faq.eyebrow} title={t.home.faq.title} />
          <Reveal>
            <FAQ items={shopperFaqs} />
          </Reveal>
        </div>
      </Section>

      {/* For merchants */}
      <MerchantZone />
    </>
  );
}
