import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Reveal } from "./Reveal";

export function Section({
  id,
  children,
  className,
  labelledBy,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
  labelledBy?: string;
}) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn("relative py-24 sm:py-32 lg:py-36", className)}>
      <div className="container-page">{children}</div>
    </section>
  );
}

/** The amber label above a section title, set as a pill so it stands out. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "eyebrow inline-flex items-center gap-2.5 rounded-full border border-accent-line bg-accent-soft px-3.5 py-1.5 text-accent-text",
        className,
      )}
    >
      <span aria-hidden className="h-[6px] w-[12px] shrink-0 rounded-full bg-accent" />
      {children}
    </p>
  );
}

/** Eyebrow + title + lead, the standard opening of every section. */
export function SectionHeader({
  id,
  eyebrow,
  title,
  lead,
  align = "left",
  className,
  children,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  lead?: string;
  align?: "left" | "center";
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Reveal className={cn("max-w-3xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <Eyebrow className="mb-5">{eyebrow}</Eyebrow>}
      <h2 id={id} className={cn("type-heading max-w-[16em] text-fg", align === "center" && "mx-auto")}>
        {title}
      </h2>
      {lead && <p className={cn("type-lead-lg mt-5 max-w-[36rem] text-fg-muted", align === "center" && "mx-auto")}>{lead}</p>}
      {children}
    </Reveal>
  );
}
