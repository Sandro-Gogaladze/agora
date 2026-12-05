import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { FOOTER_LINKS, SITE } from "@/content/site";
import { fmt, t } from "@/i18n";

export function Footer() {
  const columns = [
    { title: t.footer.columns.shoppers, links: FOOTER_LINKS.shoppers },
    { title: t.footer.columns.merchants, links: FOOTER_LINKS.merchants },
    { title: t.footer.columns.legal, links: FOOTER_LINKS.legal },
  ];

  return (
    <footer className="relative border-t border-line">
      <div className="container-page grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <Link href="/" aria-label={t.nav.home} className="-m-1 inline-flex rounded-md p-1 text-fg">
            <Logo className="h-5 w-auto" title="" />
          </Link>
          <p className="type-body mt-4 text-fg-muted">{t.footer.tagline}</p>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="type-body text-fg">{col.title}</h2>
            <ul className="mt-4 flex flex-col gap-2.5">
              {col.links.map((l) => (
                <li key={l.id}>
                  {l.href.includes("#") ? (
                    <a href={l.href} className="type-body text-fg-muted transition-colors hover:text-fg">
                      {t.footer.links[l.id]}
                    </a>
                  ) : (
                    <Link href={l.href} className="type-body text-fg-muted transition-colors hover:text-fg">
                      {t.footer.links[l.id]}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="container-page flex flex-col gap-2 border-t border-line py-6 text-[12px] text-fg-subtle sm:flex-row sm:items-center sm:justify-between">
        <p>{fmt(t.footer.copyright, { year: new Date().getFullYear(), name: SITE.legalName })}</p>
        <p>{t.footer.sampleNote}</p>
      </div>
      {/* Oversized wordmark: a quiet brand sign-off, like a shopfront sign. */}
      <div aria-hidden className="pointer-events-none overflow-hidden">
        <div className="container-page">
          <Logo variant="lockup" title="" className="-mb-[2.5%] h-auto w-full text-fg opacity-[0.045]" />
        </div>
      </div>
    </footer>
  );
}
