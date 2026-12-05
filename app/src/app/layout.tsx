import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { InlineScript } from "@/components/layout/InlineScript";
import { Providers } from "@/components/layout/Providers";
import { SectionScroll } from "@/components/layout/SectionScroll";
import { SITE } from "@/content/site";
import { locale, t } from "@/i18n";
import { themeScript } from "@/lib/theme";
import "./globals.css";

/* Fonts (Google Fonts, self-hosted by next/font), following ElevenLabs' pairing:
   - Inter, with its optical-size axis: at heading sizes the browser switches to the
     Inter Display cut automatically, used at weight 300 as the closest free match for
     ElevenLabs' Waldenburg Light. At text sizes it is regular Inter, as on the brand sheet.
   - Geist Mono: code and URLs (ElevenLabs' mono).
   The wordmark is SVG outlines (Space Grotesk), so it doesn't need a font file. */
const inter = Inter({ subsets: ["latin"], axes: ["opsz"], variable: "--font-inter", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: t.meta.home.title,
  description: t.meta.home.description,
  applicationName: t.meta.siteName,
  openGraph: { siteName: t.meta.siteName, type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0c",
  colorScheme: "dark light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={locale}
      data-theme="dark"
      suppressHydrationWarning
      className={`${inter.variable} ${geistMono.variable}`}
    >
      <head>
        <InlineScript html={themeScript} />
      </head>
      <body className="min-h-dvh overflow-x-clip">
        <a
          href="#main"
          className="sr-only z-[100] rounded-[10px] bg-btn px-4 py-2 text-sm font-normal text-on-btn focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {t.common.skipToContent}
        </a>
        <Providers>
          <Header />
          <main id="main" tabIndex={-1} className="outline-none">
            {children}
          </main>
          <Footer />
          <SectionScroll />
        </Providers>
      </body>
    </html>
  );
}
