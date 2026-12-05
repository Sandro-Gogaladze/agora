"use client";

import { BadgeCheck, Check } from "lucide-react";
import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { CONNECTOR_URL } from "@/content/site";
import { merchantDemo } from "@/content/merchants";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

/** The shop's own connector link (the server serves each shop at /m/<id>/mcp). */
const shopConnectorUrl = CONNECTOR_URL.replace(/\/mcp$/, `/m/${merchantDemo.shopId}/mcp`);

/** Shared clock: starts when the onboarding row scrolls into view. */
function useRowClock(end = 7500) {
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  const reduced = useReducedMotion();
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!inView || reduced) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      setMs(now - start);
      if (now - start < end) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduced, end]);
  return { ref, ms: reduced ? Number.POSITIVE_INFINITY : ms };
}

const box = "relative h-40 overflow-hidden rounded-[14px] border border-line bg-bg p-3.5";

function PasteMock({ ms }: { ms: number }) {
  const url = merchantDemo.url;
  const shown = url.slice(0, Math.max(0, Math.floor((ms - 300) / 55)));
  const done = shown.length >= url.length;
  return (
    <div className={cn(box, "flex flex-col justify-center gap-2")}>
      <span className="text-[11px] text-fg-muted">{t.merchants.onboarding.mock.urlLabel}</span>
      <div className="flex items-center gap-2">
        <span className="flex h-9 flex-1 items-center truncate rounded-[9px] border border-line-strong bg-surface px-2.5 font-mono text-[12px] text-fg">
          {shown}
          {!done && <span className="animate-caret ml-px inline-block h-3.5 w-px bg-fg" />}
        </span>
        <span
          className={cn(
            "flex h-9 items-center rounded-[9px] px-3 text-[12px] font-normal transition-all duration-300",
            done ? "bg-btn text-on-btn shadow-[0_0_0_4px_var(--accent-soft)]" : "bg-surface-3 text-fg-subtle",
          )}
        >
          {t.merchants.onboarding.mock.go}
        </span>
      </div>
    </div>
  );
}

function ImportMock({ ms }: { ms: number }) {
  const total = merchantDemo.importedProducts;
  const p = Math.min(1, Math.max(0, (ms - 1500) / 2200));
  const eased = 1 - Math.pow(1 - p, 3);
  return (
    <div className={cn(box, "flex flex-col justify-center gap-3")}>
      <div className="flex items-baseline justify-between text-[11px] text-fg-muted">
        <span>{p < 1 ? t.merchants.onboarding.mock.importing : t.merchants.onboarding.mock.products}</span>
        <span className="type-figure text-xl text-fg">{formatNumber(Math.round(total * eased))}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
        <div className="h-full rounded-full bg-accent" style={{ width: `${eased * 100}%` }} />
      </div>
      <ul className="flex flex-col gap-1.5">
        {[0.25, 0.55, 0.85].map((at, i) => (
          <li key={i} className="flex items-center gap-2">
            <span
              className={cn(
                "flex size-3.5 items-center justify-center rounded-full transition-colors duration-300",
                eased >= at ? "bg-accent text-on-accent" : "bg-surface-3",
              )}
            >
              {eased >= at && <Check className="size-2.5" strokeWidth={3} />}
            </span>
            <span className={cn("h-1.5 rounded-full bg-fg-subtle/20", ["w-3/5", "w-2/5", "w-1/2"][i])} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function VerifyMock({ ms }: { ms: number }) {
  const m = t.merchants.onboarding.mock;
  const done = ms > 3900 ? Math.min(m.verifyChecks.length, Math.floor((ms - 3900) / 380) + 1) : 0;
  const verified = done === m.verifyChecks.length && ms > 3900 + m.verifyChecks.length * 380 + 150;
  return (
    <div className={cn(box, "flex flex-col justify-center gap-2")}>
      <span className="flex items-center justify-between gap-2 text-[11px] text-fg-muted">
        {m.verifyTitle}
        <BadgeCheck className={cn("size-4 transition-colors duration-300", verified ? "text-accent" : "text-fg-subtle/40")} />
      </span>
      <ul className="flex flex-col gap-1.5">
        {m.verifyChecks.map((c, i) => (
          <li key={c} className="flex items-center gap-2 text-[11.5px]">
            <span
              className={cn(
                "flex size-3.5 shrink-0 items-center justify-center rounded-full transition-colors duration-300",
                i < done ? "bg-accent text-on-accent" : "bg-surface-3",
              )}
            >
              {i < done && <Check className="size-2.5" strokeWidth={3} />}
            </span>
            <span className={cn("truncate transition-colors duration-300", i < done ? "text-fg" : "text-fg-subtle")}>{c}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LiveMock({ ms }: { ms: number }) {
  const on = ms > 5800;
  return (
    <div className={cn(box, "flex flex-col justify-center gap-3")}>
      <span className="flex items-center gap-1.5 text-[11px] text-fg-muted">
        <span className={cn("size-1.5 rounded-full", on ? "animate-pulse-dot bg-accent" : "bg-fg-subtle/40")} />
        {t.merchants.onboarding.mock.liveIn}
      </span>
      <p className="text-[11px] text-fg-subtle">{t.merchants.onboarding.mock.yourLink}</p>
      <p
        className={cn(
          "truncate rounded-[8px] border px-2.5 py-2 font-mono text-[11px] transition-colors duration-500",
          on ? "border-accent-line bg-accent-soft text-fg" : "border-line text-fg-subtle",
        )}
      >
        {shopConnectorUrl}
      </p>
      <p className={cn("text-[11px] text-accent-text transition-opacity duration-500", on ? "opacity-100" : "opacity-0")}>
        ✓ {t.merchants.onboarding.mock.verified}
      </p>
    </div>
  );
}

const mocks = [PasteMock, ImportMock, VerifyMock, LiveMock];

export function OnboardingSteps() {
  const { ref, ms } = useRowClock();
  return (
    <ol ref={ref} className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
      {t.merchants.onboarding.steps.map((s, i) => {
        const Mock = mocks[i];
        return (
          <Reveal as="li" key={s.title} delay={i * 0.08} className="relative flex flex-col rounded-[20px] border border-line bg-surface p-3">
            <Mock ms={ms} />
            <div className="px-2 pt-4 pb-2">
              <p className="type-caption text-accent-text tabular-nums">0{i + 1}</p>
              <h3 className="type-title mt-2 text-fg">{s.title}</h3>
              <p className="type-body mt-1.5 text-fg-muted">{s.body}</p>
            </div>
          </Reveal>
        );
      })}
    </ol>
  );
}
