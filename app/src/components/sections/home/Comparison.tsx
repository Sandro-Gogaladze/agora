"use client";

import { Check, FileText, Globe, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AgoraGlyph } from "@/components/chat/ChatParts";
import { MandateRunChat, runTimeline, useRunClock } from "@/components/chat/MandateRun";
import { Activity, Answer, ChatWindow, Panel, transcriptTimeline, UserMessage } from "@/components/chat/RealChat";
import { ShopLogo } from "@/components/product/ShopLogo";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { compareScenario } from "@/content/scenarios";
import { shops } from "@/content/shops";
import type { Scenario } from "@/content/types";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";

const EASE = [0.22, 1, 0.36, 1] as const;
const VIEW = { once: true, margin: "0px 0px -80px 0px" } as const;

type Side = "without" | "with";

/**
 * "Without Agora vs with Agora": one question (a bottle of wine), two answers side by side, in chat
 * windows of the same size. Without Agora, the assistant searches the web and answers in text; with
 * Agora, it runs the mandate flow: one approval at the bank, then it finds, chooses and pays the shop.
 * Below them, what the buyer gets, as one table with a "without" and a "with" column.
 */
export function Comparison() {
  const s = compareScenario;
  const measured = s.metrics.filter((m) => !m.placeholder);
  const c = t.home.compare;

  return (
    <Section id="compare" labelledBy="compare-title" className="border-t border-line">
      <SectionHeader id="compare-title" eyebrow={c.eyebrow} title={c.title} lead={c.lead} align="center" className="mx-auto" />

      <div className="mt-12">
        <div className="grid gap-3 md:grid-cols-2">
          <SideCard side="without" scenario={s} />
          <SideCard side="with" scenario={s} />
        </div>

        <Benefits scenario={s} />

        {measured.length > 0 && (
          <div className="mt-3 rounded-[20px] border border-line bg-surface p-4 sm:p-5">
            <h3 className="type-title text-fg">{c.metricsTitle}</h3>
            <dl className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {measured.map((m) => (
                <div key={m.id} className="rounded-[14px] border border-line bg-bg/50 p-3.5">
                  <dt className="text-[12px] leading-snug text-fg-muted">{m.label}</dt>
                  <dd className="mt-3 grid gap-1.5">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] text-fg-subtle">{c.withoutShort}</span>
                      <span className="text-sm text-fg-muted tabular-nums">{m.without}</span>
                    </span>
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] text-fg-muted">{c.withShort}</span>
                      <span className="type-figure text-2xl leading-none text-fg">{m.with}</span>
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </Section>
  );
}

/** Both chat windows are this tall, so the two answers are shown at the same size. */
const CHAT_HEIGHT = "h-[540px] sm:h-[600px]";

function SideCard({ side, scenario }: { side: Side; scenario: Scenario }) {
  const c = t.home.compare;
  const good = side === "with";
  const chat = scenario.without;
  const run = scenario.with;
  // The "without" side searches the web page by page; the "with" side runs Agora's mandate flow.
  const step = 0.42;
  const base = 0.9;
  const tl = transcriptTimeline(chat, base, step);
  const rt = runTimeline(run, base);
  const answerDone = good ? rt.done : tl.done;

  // Like a chat app, keep the newest part of the conversation in view as it appears.
  const body = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!started || good) return;
    const follow = () => body.current?.scrollTo({ top: body.current.scrollHeight, behavior: "smooth" });
    const timers = [tl.answer, tl.panel, tl.done].map((sec) => setTimeout(follow, sec * 1000 + 450));
    return () => timers.forEach(clearTimeout);
  }, [started, good, tl.answer, tl.panel, tl.done]);

  // The "with" side grows as the run goes on: follow each new part, and each check as it turns green.
  const now = useRunClock(started && good, rt.end);
  const reached = good ? [rt.intro, rt.mandate, rt.faceId, rt.approved, rt.header, rt.panel, rt.choiceText, rt.choice, rt.pay, ...rt.checks, rt.paid, rt.done].filter((x) => now >= x).length : 0;
  useEffect(() => {
    if (!reached) return;
    const follow = () => body.current?.scrollTo({ top: body.current.scrollHeight, behavior: "smooth" });
    const timers = [setTimeout(follow, 60), setTimeout(follow, 420)];
    return () => timers.forEach(clearTimeout);
  }, [reached]);

  return (
    <motion.article
      aria-label={good ? c.with : c.without}
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-[22px] border bg-surface",
        good ? "border-accent-line shadow-[0_0_0_4px_var(--accent-soft)]" : "border-line",
      )}
      initial="hidden"
      whileInView="show"
      viewport={VIEW}
      onViewportEnter={() => setStarted(true)}
      variants={{
        hidden: { opacity: 0, y: 16 },
        show: { opacity: 1, y: 0, transition: { duration: 0.6, delay: good ? 0.75 : 0.7, ease: EASE } },
      }}
    >
      {/* 1. Verdict */}
      <header className={cn("flex items-center gap-3 border-b px-5 py-4", good ? "border-accent-line bg-accent-soft" : "border-neg-line bg-neg-soft")}>
        <span
          aria-hidden
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full border",
            good ? "border-accent-line bg-surface" : "border-neg-line bg-surface text-neg",
          )}
        >
          {good ? <AgoraGlyph className="h-3" /> : <Globe className="size-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="type-title text-fg">{good ? c.with : c.without}</h3>
          <p className="truncate text-[12px] text-fg-muted">{good ? c.withSub : c.withoutSub}</p>
        </div>
        <motion.span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-normal",
            good ? "border-accent bg-accent text-on-accent" : "border-neg-line bg-surface text-neg",
          )}
          variants={{
            hidden: { opacity: 0, scale: 0.85 },
            show: { opacity: 1, scale: 1, transition: { duration: 0.4, delay: answerDone + 0.4, ease: EASE } },
          }}
        >
          {good ? <Check aria-hidden className="size-3.5" /> : <X aria-hidden className="size-3.5" />}
          {good ? c.withVerdict : c.withoutVerdict}
        </motion.span>
      </header>

      {/* 2. Which shops it reached */}
      <ShopsReached good={good} reached={scenario.webShopIds} delay={good ? rt.header + rt.steps[1] : tl.steps[tl.steps.length - 1]} />

      {/* 3. The conversation, as it looks in the assistant, in a window the same size on both sides */}
      <div className="flex flex-1 flex-col gap-3 px-4 py-4 sm:px-5">
        <ChatWindow title={scenario.chatTitle} heightClass={CHAT_HEIGHT} bodyRef={body}>
          <UserMessage at={good ? rt.user : tl.user}>{scenario.prompt}</UserMessage>
          {good ? (
            <MandateRunChat run={run} now={now} tl={rt} />
          ) : (
            <>
              <Activity summary={chat.activity.summary} steps={chat.activity.steps} at={{ header: tl.header, steps: tl.steps }} />
              <Answer text={chat.answer} at={tl.answer} />
              {chat.panel && <Panel panel={chat.panel} at={tl.panel} />}
            </>
          )}
        </ChatWindow>
        <Staggered delay={answerDone}>
          <p
            className={cn(
              "flex items-center gap-2.5 rounded-[14px] border px-4 py-3.5 text-[13px]",
              good ? "border-accent-line bg-accent-soft/60 text-fg" : "border-dashed border-neg-line bg-neg-soft/50 text-fg-muted",
            )}
          >
            {good ? <Check aria-hidden className="size-4 shrink-0 text-accent" /> : <FileText aria-hidden className="size-4 shrink-0 text-neg" />}
            {good ? c.withExtras : c.textOnly}
          </p>
        </Staggered>
      </div>
    </motion.article>
  );
}

/**
 * What the buyer gets, side by side: one row per point, "without" and "with" in their own columns.
 * On phones each row stacks, with "Without" and "With" spelled out.
 */
function Benefits({ scenario }: { scenario: Scenario }) {
  const c = t.home.compare;
  const cols = "md:grid-cols-[minmax(0,0.7fr)_minmax(0,1fr)_minmax(0,1fr)]";
  return (
    <Reveal className="mt-6">
      <div role="table" aria-label={c.benefitsLabel} className="overflow-hidden rounded-[22px] border border-line bg-surface">
        <div role="row" className={cn("hidden gap-6 border-b border-line bg-bg/40 px-6 py-4 md:grid", cols)}>
          <span role="columnheader" className="text-[14px] font-medium text-fg-muted">
            {c.benefitsLabel}
          </span>
          <span role="columnheader" className="flex items-center gap-2 text-[14px] font-medium text-neg">
            <Globe aria-hidden className="size-4" />
            {c.without}
          </span>
          <span role="columnheader" className="flex items-center gap-2 text-[14px] font-medium text-fg">
            <AgoraGlyph className="h-3" />
            {c.with}
          </span>
        </div>
        {scenario.outcomes.map((o) => (
          <div role="row" key={o.id} className={cn("grid gap-2.5 border-b border-line px-5 py-4 last:border-b-0 md:items-center md:gap-6 md:px-6", cols)}>
            <span role="rowheader" className="text-[15px] font-medium text-fg">
              {o.label}
            </span>
            <span role="cell" className="flex items-start gap-2.5 text-[14px] leading-snug text-fg-muted">
              <span aria-hidden className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full border border-neg-line text-neg">
                <X className="size-3" strokeWidth={2.5} />
              </span>
              <span>
                <span className="text-fg-subtle md:sr-only">{c.withoutShort}: </span>
                {o.without}
              </span>
            </span>
            <span role="cell" className="flex items-start gap-2.5 text-[14px] leading-snug text-fg">
              <span aria-hidden className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent">
                <Check className="size-3" strokeWidth={3} />
              </span>
              <span>
                <span className="text-fg-subtle md:sr-only">{c.withShort}: </span>
                {o.with}
              </span>
            </span>
          </div>
        ))}
      </div>
    </Reveal>
  );
}

function Staggered({ children, delay, className }: { children: ReactNode; delay: number; className?: string }) {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 8 },
        show: { opacity: 1, y: 0, transition: { duration: 0.45, delay, ease: EASE } },
      }}
    >
      {children}
    </motion.div>
  );
}

/** Every shop on Agora as a logo: the ones this side reached light up. */
function ShopsReached({ good, reached, delay }: { good: boolean; reached: string[]; delay: number }) {
  const c = t.home.compare;
  const lit = new Set(good ? shops.map((x) => x.id) : reached);
  const count = fmt(c.shopsOf, { n: lit.size, total: shops.length });
  return (
    <div className="border-b border-line px-5 py-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[11px] tracking-wide text-fg-subtle uppercase">{c.shopsChecked}</p>
        <motion.p
          className={cn("text-[13px] tabular-nums", good ? "text-fg" : "text-neg")}
          variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { delay: delay + 0.4 } } }}
        >
          {count}
        </motion.p>
      </div>
      <ul aria-label={`${c.shopsChecked}: ${count}`} className="mt-3 flex flex-wrap gap-1.5">
        {shops.map((x, i) => {
          const on = lit.has(x.id);
          return (
            <motion.li
              key={x.id}
              title={x.name}
              className={cn(!on && "grayscale")}
              variants={{
                hidden: { opacity: 0.18, scale: 0.9 },
                show: {
                  opacity: on ? 1 : 0.22,
                  scale: 1,
                  transition: { duration: 0.35, delay: delay + (good ? i * 0.04 : on ? 0.3 : 0), ease: EASE },
                },
              }}
            >
              <ShopLogo shop={x} className="size-7 rounded-[7px]" />
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
