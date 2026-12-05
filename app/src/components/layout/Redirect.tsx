"use client";

import { useEffect } from "react";
import { fmt, t } from "@/i18n";

/**
 * Sends an old address to its section on the one-page site (a static site can't redirect on the
 * server). A meta refresh covers browsers without JavaScript; the link covers everything else.
 */
export function Redirect({ to, name }: { to: string; name: string }) {
  useEffect(() => {
    window.location.replace(to);
  }, [to]);
  return (
    <>
      <meta httpEquiv="refresh" content={`0; url=${to}`} />
      <section className="container-page flex min-h-[50vh] items-center justify-center py-32 text-center">
        <a href={to} className="type-lead-lg text-fg-muted underline decoration-line-strong underline-offset-4 hover:text-fg">
          {fmt(t.common.redirecting, { name })}
        </a>
      </section>
    </>
  );
}
