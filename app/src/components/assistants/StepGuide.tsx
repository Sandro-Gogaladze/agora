"use client";

import { ArrowUpRight, CircleCheck, Clock, Zap } from "lucide-react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import type { Assistant } from "@/content/types";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";
import { StepMockup } from "./StepMockup";

const AUTOPLAY_MS = 5200;

/**
 * Numbered setup steps for one assistant, each with an animated mock-up.
 * Steps advance on their own while visible, until the visitor picks one.
 */
export function StepGuide({ assistant }: { assistant: Assistant }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.35 });
  const [active, setActive] = useState(0);
  const [userPicked, setUserPicked] = useState(false);
  const steps = assistant.steps;
  const autoplay = !reduced && !userPicked && inView && steps.length > 1;

  useEffect(() => {
    if (!autoplay) return;
    const id = setTimeout(() => setActive((i) => (i + 1) % steps.length), AUTOPLAY_MS);
    return () => clearTimeout(id);
  }, [autoplay, active, steps.length]);

  if (assistant.status === "coming-soon") {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-[20px] border border-dashed border-line-strong px-6 py-16 text-center">
        <Clock aria-hidden className="size-6 text-fg-subtle" />
        <p className="text-base font-normal text-fg">{t.home.connect.comingSoon}</p>
        <p className="max-w-sm text-sm text-fg-muted">{fmt(t.home.connect.comingSoonBody, { name: assistant.name })}</p>
      </div>
    );
  }

  const step = steps[active];

  return (
    <div ref={ref} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10">
      {/* Steps */}
      <div className="flex min-w-0 flex-col">
        <h3 className="sr-only">{fmt(t.home.connect.stepsFor, { name: assistant.name })}</h3>
        {assistant.quickAdd && (
          <>
            <div className="mb-5 flex flex-col gap-2 rounded-[16px] border border-line-strong bg-surface p-4">
              <ButtonLink href={assistant.quickAdd.href} external className="self-start">
                <Zap aria-hidden className="size-4" />
                {assistant.quickAdd.label}
                <ArrowUpRight aria-hidden className="size-4" />
                <span className="sr-only">{t.common.openInNewTab}</span>
              </ButtonLink>
              <p className="text-[13px] text-fg-muted">{assistant.quickAdd.note}</p>
              {assistant.quickAdd.org && (
                <a
                  href={assistant.quickAdd.org.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="self-start text-[12px] font-normal text-fg-subtle underline decoration-line-strong underline-offset-4 hover:text-fg"
                >
                  {assistant.quickAdd.org.label}
                  <span className="sr-only"> {t.common.openInNewTab}</span>
                </a>
              )}
            </div>
            <p className="mb-2 px-1 text-[12px] font-normal text-fg-subtle">{t.home.connect.quickManual}</p>
          </>
        )}
        <ol className="flex flex-col gap-2">
          {steps.map((s, i) => {
            const on = i === active;
            return (
              <li key={s.title}>
                <div
                  className={cn(
                    "relative overflow-hidden rounded-[14px] border transition-colors duration-300",
                    on ? "border-line-strong bg-surface" : "border-transparent hover:bg-surface/60",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActive(i);
                      setUserPicked(true);
                    }}
                    aria-current={on ? "step" : undefined}
                    className="flex w-full items-start gap-3.5 p-3.5 text-left"
                  >
                    <span
                      className={cn(
                        "mt-px flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] tabular-nums transition-colors duration-300",
                        on ? "bg-accent text-on-accent" : "bg-surface-3 text-fg-muted",
                      )}
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="sr-only">{fmt(t.home.connect.stepOf, { n: i + 1, total: steps.length })}: </span>
                      <span className={cn("type-title block", on ? "text-fg" : "text-fg-muted")}>{s.title}</span>
                      <span className={cn("type-body mt-1 block text-fg-muted", !on && "sr-only")}>{s.body}</span>
                    </span>
                  </button>
                  {on && s.copy && (
                    <div className="flex items-center gap-2 px-3.5 pb-3.5 pl-[3.25rem]">
                      <code className="min-w-0 flex-1 truncate rounded-[9px] border border-line bg-bg px-2.5 py-1.5 font-mono text-[12px] text-fg">
                        {s.copy.value.split("\n").length > 1 ? s.copy.value.split("\n")[0] + " …" : s.copy.value}
                      </code>
                      <CopyButton value={s.copy.value} label={s.copy.label} text={t.common.copy} />
                    </div>
                  )}
                  {on && autoplay && (
                    <motion.span
                      key={`${assistant.id}-${active}`}
                      aria-hidden
                      className="absolute bottom-0 left-0 h-px bg-accent"
                      initial={{ width: "0%" }}
                      animate={{ width: "100%" }}
                      transition={{ duration: AUTOPLAY_MS / 1000, ease: "linear" }}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {/* Test it, then what it needs: one line each */}
        <div className="mt-5 flex items-center gap-2 rounded-[14px] border border-line bg-surface py-2 pr-2 pl-3.5">
          <CircleCheck aria-hidden className="size-4 shrink-0 text-accent" />
          <p className="min-w-0 flex-1 text-[13px] leading-snug text-fg">
            <span className="text-fg-muted">{t.home.connect.checkTitle}: </span>
            {assistant.verify.prompt}
          </p>
          <CopyButton value={assistant.verify.prompt} label={t.home.connect.checkTitle} />
        </div>
        <p className="mt-3 px-1 text-[12px] leading-relaxed text-fg-subtle">
          <span className="text-fg-muted">{t.home.connect.requirements}: </span>
          {assistant.requirements}{" "}
          <a
            href={assistant.docsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 whitespace-nowrap text-fg-muted underline decoration-line-strong underline-offset-4 hover:text-fg"
          >
            {t.home.connect.docs}
            <ArrowUpRight aria-hidden className="size-3" />
            <span className="sr-only">{t.common.openInNewTab}</span>
          </a>
        </p>
      </div>

      {/* Mock-up */}
      <div className="relative order-first min-w-0 lg:sticky lg:top-24 lg:order-none lg:self-start">
        <div className="rounded-[22px] border border-line bg-surface-2/40 p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between px-1">
            <span className="text-[11px] font-normal text-fg-subtle">
              {fmt(t.home.connect.stepOf, { n: active + 1, total: steps.length })}
            </span>
            <span className="flex gap-1">
              {steps.map((_, i) => (
                <span
                  key={i}
                  className={cn("h-1 rounded-full transition-all duration-300", i === active ? "w-5 bg-accent" : "w-2 bg-fg-subtle/30")}
                />
              ))}
            </span>
          </div>
          <div className="h-[268px] sm:h-[288px]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${assistant.id}-${active}`}
                className="h-full"
                initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              >
                <StepMockup mock={step.mock} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
