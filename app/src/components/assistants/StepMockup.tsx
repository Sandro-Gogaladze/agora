"use client";

import { Check, LoaderCircle, MousePointer2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { LogoMarkShapes } from "@/components/brand/Logo";
import type { StepMock } from "@/content/types";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ helpers */

/** Elapsed-time clock (ms) that starts on mount. Reduced motion jumps to the end. */
function useClock(end = 6000) {
  const reduced = useReducedMotion();
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const e = now - start;
      setMs(e);
      if (e < end) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced, end]);
  return reduced ? Number.POSITIVE_INFINITY : ms;
}

/** Characters of `text` visible at time `ms`, typing from `start` at `speed` ms/char. */
const typed = (text: string, ms: number, start: number, speed = 28) =>
  text.slice(0, Math.max(0, Math.floor((ms - start) / speed)));

const typingDone = (text: string, start: number, speed = 28) => start + text.length * speed;

/** When each form field starts/ends typing, and when the submit button lights up. */
function scheduleFields(input: { label: string; value: string; mono?: boolean }[]) {
  const fields: { label: string; value: string; mono?: boolean; start: number; end: number }[] = [];
  let cursor = 400;
  for (const f of input) {
    const end = typingDone(f.value, cursor, 24);
    fields.push({ ...f, start: cursor, end });
    cursor = end + 250;
  }
  return { fields, submitAt: cursor + 150 };
}

/** When each terminal line appears (commands are typed, output appears at once). */
function scheduleLines(lines: { kind: "cmd" | "out"; text: string }[]) {
  const out: { kind: "cmd" | "out"; text: string; start: number }[] = [];
  let cursor = 300;
  for (const l of lines) {
    out.push({ ...l, start: cursor });
    cursor = l.kind === "cmd" ? typingDone(l.text, cursor, 22) + 350 : cursor + 250;
  }
  return out;
}

function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("block h-2 rounded-full bg-fg-subtle/20", className)} />;
}

function Cursor({ show, className }: { show: boolean; className?: string }) {
  return (
    <motion.span
      aria-hidden
      className={cn("pointer-events-none absolute z-10 text-fg drop-shadow-[0_2px_4px_rgb(0_0_0/0.35)]", className)}
      initial={false}
      animate={show ? { opacity: 1, x: 0, y: 0 } : { opacity: 0, x: 26, y: 18 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
    >
      <MousePointer2 className="size-4 fill-bg" />
    </motion.span>
  );
}

function Window({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex h-full flex-col overflow-hidden rounded-[14px] border border-line bg-bg", className)}>
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <span className="flex gap-1">
          <span className="size-2 rounded-full bg-fg-subtle/25" />
          <span className="size-2 rounded-full bg-fg-subtle/25" />
          <span className="size-2 rounded-full bg-fg-subtle/25" />
        </span>
        <span className="truncate text-[11px] font-normal text-fg-muted">{title}</span>
      </div>
      <div className="relative flex-1 p-3.5">{children}</div>
    </div>
  );
}

function Pill({ active, children, className }: { active: boolean; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "relative flex items-center rounded-[8px] px-2.5 py-1.5 text-[12px] transition-colors duration-300",
        active ? "bg-accent-soft font-normal text-fg ring-1 ring-accent-line" : "text-fg-muted",
        className,
      )}
    >
      {children}
    </span>
  );
}

function SubmitButton({ label, active }: { label: string; active: boolean }) {
  return (
    <span className="relative inline-flex">
      <span
        className={cn(
          "inline-flex h-8 items-center rounded-[9px] px-3.5 text-[12px] font-normal transition-all duration-300",
          active ? "bg-btn text-on-btn shadow-[0_0_0_4px_var(--accent-soft)]" : "bg-surface-3 text-fg-muted",
        )}
      >
        {label}
      </span>
      <Cursor show={active} className="-right-2 -bottom-3" />
    </span>
  );
}

/* ------------------------------------------------------------------ mocks */

function MenuMock({ mock }: { mock: Extract<StepMock, { type: "menu" }> }) {
  const ms = useClock(3000);
  const [first, ...rest] = mock.trail;
  const s1 = ms > 500;
  const s2 = ms > 1400;
  return (
    <Window title={mock.title}>
      <div className="flex h-full gap-3">
        <div className="flex w-[42%] flex-col gap-2 border-r border-line pr-3">
          <Skeleton className="mt-1 w-3/4" />
          <Skeleton className="w-1/2" />
          <Skeleton className="w-2/3" />
          <span className="relative mt-1">
            <Pill active={s1 && !(rest.length && s2)} className={cn(s2 && rest.length > 0 && "bg-surface-2 text-fg")}>
              {first}
            </Pill>
            <Cursor show={s1 && !(rest.length && s2)} className="right-1 -bottom-2" />
          </span>
          <Skeleton className="mt-1 w-1/2" />
          <Skeleton className="w-3/5" />
        </div>
        <div className="flex flex-1 flex-col gap-2">
          {rest.length > 0 ? (
            <motion.div
              className="flex flex-col gap-2"
              initial={false}
              animate={s1 ? { opacity: 1, x: 0 } : { opacity: 0, x: -8 }}
              transition={{ duration: 0.4 }}
            >
              <span className="mb-1 text-[11px] font-normal text-fg">{first}</span>
              <Skeleton className="w-2/3" />
              {rest.map((r) => (
                <span key={r} className="relative">
                  <Pill active={s2}>{r}</Pill>
                  <Cursor show={s2} className="right-2 -bottom-2" />
                </span>
              ))}
              <Skeleton className="w-1/2" />
              <Skeleton className="w-3/5" />
            </motion.div>
          ) : (
            <>
              <Skeleton className="mt-1 h-16 w-full rounded-[10px]" />
              <Skeleton className="h-16 w-full rounded-[10px]" />
            </>
          )}
        </div>
      </div>
    </Window>
  );
}

function FormMock({ mock }: { mock: Extract<StepMock, { type: "form" }> }) {
  const ms = useClock(8000);
  const { fields, submitAt } = scheduleFields(mock.fields);
  return (
    <Window title={mock.title}>
      <div className="flex h-full flex-col gap-3">
        {fields.map((f) => {
          const shown = typed(f.value, ms, f.start, 24);
          const focused = ms >= f.start && ms < f.end + 200;
          return (
            <div key={f.label} className="flex flex-col gap-1">
              <span className="text-[11px] text-fg-muted">{f.label}</span>
              <span
                className={cn(
                  "flex h-8 items-center truncate rounded-[8px] border bg-surface px-2.5 text-[12px] text-fg transition-colors",
                  f.mono && "font-mono text-[11px]",
                  focused ? "border-accent-line ring-2 ring-accent-soft" : "border-line",
                )}
              >
                {shown}
                {focused && <span className="animate-caret ml-px inline-block h-3.5 w-px bg-fg" />}
              </span>
            </div>
          );
        })}
        {mock.submit && (
          <div className="mt-auto flex justify-end">
            <SubmitButton label={mock.submit} active={ms > submitAt} />
          </div>
        )}
      </div>
    </Window>
  );
}

function ChoiceMock({ mock }: { mock: Extract<StepMock, { type: "choice" }> }) {
  const ms = useClock(4000);
  const picked = ms > 700;
  const ticked = ms > 1500;
  const submit = ms > (mock.checkbox ? 2300 : 1600);
  return (
    <Window title={mock.title}>
      <div className="flex h-full flex-col gap-2">
        {mock.options.map((o, i) => {
          const on = picked && i === mock.selected;
          return (
            <span
              key={o}
              className={cn(
                "relative flex items-center gap-2.5 rounded-[9px] border px-3 py-2 text-[12px] transition-colors duration-300",
                on ? "border-accent-line bg-accent-soft text-fg" : "border-line text-fg-muted",
              )}
            >
              <span
                className={cn(
                  "flex size-3.5 items-center justify-center rounded-full border transition-colors",
                  on ? "border-accent" : "border-line-strong",
                )}
              >
                <motion.span
                  className="size-1.5 rounded-full bg-accent"
                  initial={false}
                  animate={{ scale: on ? 1 : 0 }}
                  transition={{ duration: 0.25 }}
                />
              </span>
              {o}
              {i === mock.selected && <Cursor show={picked && !ticked} className="right-3 -bottom-2" />}
            </span>
          );
        })}
        {mock.checkbox && (
          <span className="relative mt-1 flex items-center gap-2 text-[11px] text-fg-muted">
            <span
              className={cn(
                "flex size-3.5 items-center justify-center rounded-[4px] border transition-colors",
                ticked ? "border-accent bg-accent text-on-accent" : "border-line-strong",
              )}
            >
              {ticked && <Check className="size-2.5" strokeWidth={3} />}
            </span>
            {mock.checkbox}
            <Cursor show={ticked && !submit} className="left-1 -bottom-3" />
          </span>
        )}
        {mock.submit && (
          <div className="mt-auto flex justify-end">
            <SubmitButton label={mock.submit} active={submit} />
          </div>
        )}
      </div>
    </Window>
  );
}

function ToggleMock({ mock }: { mock: Extract<StepMock, { type: "toggle" }> }) {
  const ms = useClock(2500);
  const on = ms > 900;
  return (
    <Window title={mock.title}>
      <div className="flex flex-col gap-2.5">
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center gap-3 rounded-[10px] border border-line px-3 py-2.5 opacity-70">
            <span className="size-6 rounded-[7px] bg-fg-subtle/15" />
            <Skeleton className={i ? "w-16" : "w-24"} />
            <span className="ml-auto h-4 w-7 rounded-full bg-fg-subtle/20" />
          </div>
        ))}
        {mock.items.map((item) => {
          const active = item === mock.on && on;
          return (
            <div
              key={item}
              className={cn(
                "relative flex items-center gap-3 rounded-[10px] border px-3 py-2.5 transition-colors duration-300",
                active ? "border-accent-line bg-accent-soft" : "border-line",
              )}
            >
              <span className="flex size-6 items-center justify-center rounded-[7px] bg-surface-3">
                <svg viewBox="0 0 140 110" className="h-2.5 w-auto text-fg" fill="currentColor" aria-hidden>
                  <LogoMarkShapes twoTone />
                </svg>
              </span>
              <span className="text-[12px] font-normal text-fg">{item}</span>
              <span
                className={cn(
                  "relative ml-auto flex h-4 w-7 items-center rounded-full px-0.5 transition-colors duration-300",
                  active ? "bg-accent" : "bg-fg-subtle/30",
                )}
              >
                <motion.span
                  className="size-3 rounded-full bg-bg shadow"
                  initial={false}
                  animate={{ x: active ? 12 : 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />
                <Cursor show={ms > 300 && ms < 1900} className="-right-2 -bottom-3" />
              </span>
            </div>
          );
        })}
        <div className="flex items-center gap-3 rounded-[10px] border border-line px-3 py-2.5 opacity-70">
          <span className="size-6 rounded-[7px] bg-fg-subtle/15" />
          <Skeleton className="w-20" />
          <span className="ml-auto h-4 w-7 rounded-full bg-fg-subtle/20" />
        </div>
      </div>
    </Window>
  );
}

function StatusMock({ mock }: { mock: Extract<StepMock, { type: "status" }> }) {
  const ms = useClock(2500);
  const done = ms > 1300;
  return (
    <Window title={mock.title}>
      <div className="flex flex-col gap-2.5">
        <Skeleton className="mb-1 w-1/3" />
        <div
          className={cn(
            "flex items-center gap-3 rounded-[10px] border px-3 py-3 transition-colors duration-500",
            done ? "border-accent-line bg-accent-soft" : "border-line",
          )}
        >
          <span className="flex size-7 items-center justify-center rounded-[8px] bg-surface-3">
            <svg viewBox="0 0 140 110" className="h-3 w-auto text-fg" fill="currentColor" aria-hidden>
              <LogoMarkShapes twoTone />
            </svg>
          </span>
          <span className="text-[12px] font-normal text-fg">{mock.item}</span>
          <span className="ml-auto flex items-center gap-1.5 text-[11px] text-fg-muted">
            {done ? <Check className="size-3.5 text-accent" /> : <LoaderCircle className="size-3.5 animate-spin" />}
            {done ? mock.label : "…"}
          </span>
        </div>
        <div className="flex items-center gap-3 rounded-[10px] border border-line px-3 py-3 opacity-60">
          <span className="size-7 rounded-[8px] bg-fg-subtle/15" />
          <Skeleton className="w-24" />
        </div>
      </div>
    </Window>
  );
}

function TerminalMock({ mock }: { mock: Extract<StepMock, { type: "terminal" }> }) {
  const ms = useClock(9000);
  const timeline = scheduleLines(mock.lines);
  return (
    <Window title={mock.title ?? "Terminal"} className="font-mono">
      <div className="flex flex-col gap-1.5 text-[11px] leading-relaxed">
        {timeline.map((l, i) => {
          if (ms < l.start) return null;
          if (l.kind === "out") {
            return (
              <motion.p key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="break-all text-fg-muted">
                {l.text}
              </motion.p>
            );
          }
          const shown = typed(l.text, ms, l.start, 22);
          const typing = shown.length < l.text.length;
          return (
            <p key={i} className="break-all text-fg">
              <span className="text-accent-text select-none">$ </span>
              {shown}
              {typing && <span className="animate-caret ml-px inline-block h-3 w-1.5 translate-y-0.5 bg-fg/80" />}
            </p>
          );
        })}
      </div>
    </Window>
  );
}

function CodeMock({ mock }: { mock: Extract<StepMock, { type: "code" }> }) {
  const ms = useClock(4000);
  const lines = mock.code.split("\n");
  return (
    <Window title={mock.filename} className="font-mono">
      <ol className="flex flex-col text-[11px] leading-[1.7]">
        {lines.map((line, i) => {
          const visible = ms > 250 + i * 160;
          const key = /agora|url/i.test(line);
          return (
            <motion.li
              key={i}
              className={cn("-mx-3.5 flex gap-3 px-3.5", key && visible && "bg-accent-soft")}
              initial={false}
              animate={{ opacity: visible ? 1 : 0, x: visible ? 0 : -4 }}
              transition={{ duration: 0.3 }}
            >
              <span className="w-4 shrink-0 text-right text-fg-subtle select-none">{i + 1}</span>
              <span className="break-all whitespace-pre-wrap text-fg">{line || " "}</span>
            </motion.li>
          );
        })}
      </ol>
    </Window>
  );
}

function ComposerMock({ mock }: { mock: Extract<StepMock, { type: "composer" }> }) {
  const ms = useClock(7000);
  const typingEnd = typingDone(mock.typed, 400, 26);
  const shown = typed(mock.typed, ms, 400, 26);
  const pickerOpen = !!mock.picker && ms > typingEnd + 150;
  const picked = !!mock.pick && ms > typingEnd + 1100;
  return (
    <Window title={t.chat.yourAssistant}>
      <div className="flex h-full flex-col justify-end gap-2">
        <div className="flex flex-col gap-2 opacity-60">
          <Skeleton className="ml-auto h-6 w-2/5 rounded-[10px]" />
          <Skeleton className="w-4/5" />
          <Skeleton className="w-3/5" />
        </div>
        <div className="relative mt-2">
          {mock.picker && (
            <motion.div
              className="absolute bottom-full left-0 mb-2 w-44 rounded-[10px] border border-line bg-surface p-1 shadow-card"
              initial={false}
              animate={pickerOpen && !picked ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
              transition={{ duration: 0.25 }}
            >
              <Skeleton className="m-2 w-2/3" />
              {mock.picker.map((p) => (
                <span key={p} className="relative block">
                  <Pill active={pickerOpen}>{p}</Pill>
                  <Cursor show={pickerOpen && !picked} className="right-2 -bottom-2" />
                </span>
              ))}
            </motion.div>
          )}
          <div className="flex min-h-9 items-center gap-1.5 rounded-[11px] border border-line-strong bg-surface px-3 py-2 text-[12px] text-fg">
            {picked ? (
              <span className="rounded-[6px] bg-accent-soft px-1.5 py-0.5 font-normal text-fg ring-1 ring-accent-line">
                {mock.pick}
              </span>
            ) : (
              <span className="break-words">{shown}</span>
            )}
            <span className="animate-caret inline-block h-3.5 w-px bg-fg" />
          </div>
        </div>
      </div>
    </Window>
  );
}

/** Renders the animated mock-up for one setup step. Re-key it to replay. */
export function StepMockup({ mock, className }: { mock: StepMock; className?: string }) {
  let content: ReactNode;
  switch (mock.type) {
    case "menu":
      content = <MenuMock mock={mock} />;
      break;
    case "form":
      content = <FormMock mock={mock} />;
      break;
    case "choice":
      content = <ChoiceMock mock={mock} />;
      break;
    case "toggle":
      content = <ToggleMock mock={mock} />;
      break;
    case "status":
      content = <StatusMock mock={mock} />;
      break;
    case "terminal":
      content = <TerminalMock mock={mock} />;
      break;
    case "code":
      content = <CodeMock mock={mock} />;
      break;
    case "composer":
      content = <ComposerMock mock={mock} />;
      break;
  }
  return (
    <div className={cn("h-full", className)} role="img" aria-label={t.home.connect.mockup}>
      <div aria-hidden className="h-full">
        {content}
      </div>
    </div>
  );
}
