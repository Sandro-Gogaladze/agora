"use client";

import { Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { NAV_LINKS } from "@/content/site";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";
import { ThemeToggle } from "./ThemeToggle";

const norm = (p: string) => (p.length > 1 ? p.replace(/\/$/, "") : p);
const sectionId = (href: string) => href.split("#")[1];
const GROUPS = ["shoppers", "merchants"] as const;
/** A section counts as "the one you're reading" once its top passes this far down the window. */
const SPY_OFFSET = 140;

export function Header() {
  const pathname = norm(usePathname() || "/");
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const [current, setCurrent] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Close the mobile menu after navigation.
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  // On the one-page home, mark the nav link of the section being read.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      setScrolled(window.scrollY > 8);
      if (pathname !== "/") return setCurrent(null);
      let at: string | null = null;
      for (const l of NAV_LINKS) {
        const el = document.getElementById(sectionId(l.href));
        if (el && el.getBoundingClientRect().top <= SPY_OFFSET) at = l.id;
      }
      setCurrent(at);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    menuRef.current?.querySelector<HTMLElement>("a")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const cta = { href: "/#connect", label: t.nav.ctaShopper };
  const links = NAV_LINKS.map((l) => ({ ...l, label: t.nav[l.id], current: l.id === current }));
  const grouped = GROUPS.map((g) => ({ id: g, label: t.nav.groups[g], links: links.filter((l) => l.group === g) }));

  return (
    <header
      className={cn(
        "sticky top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300",
        scrolled || open ? "border-b border-line bg-bg/80 backdrop-blur-xl" : "border-b border-transparent",
      )}
    >
      <div className="container-page flex h-16 items-center gap-6">
        <Link href="/" aria-label={t.nav.home} className="-m-1 rounded-md p-1 text-fg">
          <Logo className="h-[22px] w-auto" title="" />
        </Link>

        <nav aria-label={t.nav.label} className="hidden flex-1 lg:block">
          <ul className="flex items-center gap-0.5">
            {grouped.map((g, gi) => (
              <Fragment key={g.id}>
                {gi > 0 && <li aria-hidden className="mx-2 h-5 w-px bg-line-strong" />}
                {g.links.map((l) => (
                  <li key={l.id}>
                    <a
                      href={l.href}
                      aria-current={l.current ? "location" : undefined}
                      className={cn(
                        "relative rounded-[9px] px-3 py-2 text-[15px] transition-colors",
                        l.current ? "text-fg" : "text-fg-muted hover:text-fg",
                      )}
                    >
                      {l.label}
                      {l.current && <span aria-hidden className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-accent" />}
                    </a>
                  </li>
                ))}
              </Fragment>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
          <ThemeToggle />
          <ButtonLink href={cta.href} size="sm" className="max-sm:hidden">
            {cta.label}
          </ButtonLink>
          <button
            ref={buttonRef}
            type="button"
            className="flex size-9 items-center justify-center rounded-[10px] text-fg hover:bg-surface-2 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            ref={menuRef}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden lg:hidden"
          >
            <nav aria-label={t.nav.label} className="container-page pt-2 pb-6">
              {grouped.map((g) => (
                <div key={g.id} className="mt-3 first:mt-0">
                  <p className="pt-2 pb-1 text-[12px] font-medium tracking-wide text-accent-text uppercase">{g.label}</p>
                  <ul className="flex flex-col">
                    {g.links.map((l) => (
                      <li key={l.id} className="border-b border-line">
                        <a
                          href={l.href}
                          onClick={() => setOpen(false)}
                          aria-current={l.current ? "location" : undefined}
                          className={cn("flex py-3.5 text-base", l.current ? "text-fg" : "text-fg-muted")}
                        >
                          {l.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <ButtonLink href={cta.href} size="lg" className="mt-5 w-full sm:hidden" onClick={() => setOpen(false)}>
                {cta.label}
              </ButtonLink>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
