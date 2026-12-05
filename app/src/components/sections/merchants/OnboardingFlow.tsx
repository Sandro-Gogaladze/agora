"use client";

import { Check, FileText, Globe, Landmark, LoaderCircle, Pause, Play, X } from "lucide-react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { AgoraGlyph } from "@/components/chat/ChatParts";
import { ProductImage } from "@/components/product/ProductImage";
import { ShopLogo } from "@/components/product/ShopLogo";
import { Reveal } from "@/components/ui/Reveal";
import { CONNECTOR_URL } from "@/content/site";
import { onboardingDemo as demo } from "@/content/merchants";
import { getProducts, getShop } from "@/content/shops";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatNumber, formatPrice } from "@/lib/format";

/**
 * How a shop joins Agora, after the demo video: the shop gives three details, the Agora pipeline
 * verifies, reads, tests and imports it and adds Pay with Agora, and the shop ends up findable and
 * payable by any agent. One clock drives the picture; the steps beside it follow along and jump to
 * their scene when pressed. It plays while on screen and loops; reduced motion shows each scene
 * finished and moves only when a step is pressed.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

/** When each step starts, in ms, and when the loop ends. */
const STEP_AT = [0, 4400, 8800, 14200];
const END = 20000;

/** Join: the three details type in, then Agora lights up. */
const FIELD_AT = [500, 1400, 2300];
const AGORA_AT = 3300;
/** Pipeline tasks: [start, done]. Import counts up between its start and done. */
const TASKS: [number, number][] = [
  [4600, 5700],
  [5700, 6900],
  [6900, 8300],
  [9000, 9900],
  [9900, 12500],
  [12500, 13400],
];
const FINDABLE_AT = TASKS[4][1];
const PAYABLE_AT = TASKS[5][1];
/** Ready: the two cards, then each agent ticks. */
const READY_CARDS_AT = [14400, 14800];
const AGENTS_AT = 15500;

const stepEnd = (i: number) => (STEP_AT[i + 1] ?? END) - 1;
const stepOf = (ms: number) => STEP_AT.reduce((k, at, i) => (ms >= at ? i : k), 0);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

const shopConnectorPath = (id: string) => new URL(CONNECTOR_URL).pathname.replace(/\/mcp$/, `/m/${id}/mcp`);

export function OnboardingFlow() {
  const o = t.merchants.onboarding;
  const reduced = useReducedMotion();
  const still = !!reduced;
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.35 });
  const [paused, setPaused] = useState(false);
  const [ms, setMs] = useState(0);
  const clock = useRef(0);
  const [picked, setPicked] = useState(0);

  useEffect(() => {
    if (still || paused || !inView) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      clock.current = (clock.current + (now - last)) % END;
      last = now;
      setMs(clock.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [still, paused, inView]);

  const now = still ? stepEnd(picked) : ms;
  const step = stepOf(now);
  const jump = (i: number) => {
    setPicked(i);
    clock.current = STEP_AT[i];
    setMs(STEP_AT[i]);
  };

  const shop = getShop(demo.shopId);

  return (
    <div ref={ref} className="mt-14">
      {/* The picture, full width, like the video */}
      <Reveal className="relative">
        <p className="sr-only">{fmt(o.animationLabel, { name: shop.name, total: formatNumber(shop.productCount) })}</p>
        <div className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-card">
          <header aria-hidden className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-surface-3">
              <AgoraGlyph className="h-3" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] text-fg">{o.mock.pipeline}</span>
              <span className="block truncate font-mono text-[11px] text-fg-subtle">{shop.domain}</span>
            </span>
            <span className="flex shrink-0 gap-1.5">
              <StatusChip ok={now >= FINDABLE_AT} on={o.mock.findable} off={o.mock.cantFind} />
              <StatusChip ok={now >= PAYABLE_AT} on={o.mock.payable} off={o.mock.cantPay} />
            </span>
          </header>

          <div aria-hidden className="relative h-[700px] overflow-hidden p-4 sm:h-[480px] sm:p-8">
            {/* The video's backdrop: a faint grid and a warm glow */}
            <div className="bg-grid mask-radial pointer-events-none absolute inset-0" />
            <div
              className="pointer-events-none absolute top-1/2 left-1/2 h-[380px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-80 blur-3xl"
              style={{ background: "radial-gradient(closest-side, var(--glow), transparent)" }}
            />
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step === 0 ? "join" : step === 3 ? "ready" : "pipeline"}
                className="relative h-full"
                initial={{ opacity: 0, y: still ? 0 : 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: still ? 0 : -10 }}
                transition={{ duration: 0.4, ease: EASE }}
              >
                {step === 0 ? <JoinScene ms={now} /> : step === 3 ? <ReadyScene ms={now} /> : <PipelineScene ms={now} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {!still && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="absolute right-3 bottom-3 z-10 flex h-7 items-center gap-1.5 rounded-full border border-line bg-surface/85 px-2.5 text-[11px] text-fg-muted backdrop-blur hover:text-fg"
          >
            {paused ? <Play aria-hidden className="size-3" /> : <Pause aria-hidden className="size-3" />}
            {paused ? t.common.play : t.common.pause}
          </button>
        )}
      </Reveal>

      {/* The steps, as chapters under the picture: each fills as it plays, and jumps there when pressed */}
      <ol className="mt-6 grid gap-x-6 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {o.steps.map((s, i) => {
          const on = i === step;
          const len = (STEP_AT[i + 1] ?? END) - STEP_AT[i];
          return (
            <Reveal as="li" key={s.title} delay={i * 0.06}>
              <button type="button" onClick={() => jump(i)} aria-pressed={on} className="group block w-full rounded-[10px] text-left">
                <span aria-hidden className="block h-1 overflow-hidden rounded-full bg-surface-3">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${clamp01((now - STEP_AT[i]) / len) * 100}%` }} />
                </span>
                <span className="mt-4 flex items-baseline gap-2.5">
                  <span className={cn("text-[13px] font-semibold tabular-nums transition-colors duration-300", on ? "text-accent-text" : "text-fg-subtle")}>
                    0{i + 1}
                  </span>
                  <span className={cn("type-title transition-colors duration-300", on ? "text-fg" : "text-fg-muted group-hover:text-fg")}>{s.title}</span>
                </span>
                <span className={cn("type-body mt-1.5 block transition-colors duration-300", on ? "text-fg-muted" : "text-fg-subtle")}>{s.body}</span>
              </button>
            </Reveal>
          );
        })}
      </ol>

      <Reveal delay={0.2} className="mt-10 flex flex-wrap items-center gap-1.5">
        <p className="mr-2 text-[11px] tracking-wide text-fg-subtle uppercase">{o.worksWith}</p>
        <ul className="contents">
          {o.platforms.map((p) => (
            <li key={p} className="rounded-full border border-line bg-surface/60 px-2.5 py-1 text-[12px] text-fg-muted">
              {p}
            </li>
          ))}
        </ul>
      </Reveal>
    </div>
  );
}

/** "Findable" / "Can't pay" and the like: accent when true, red when not. */
export function StatusChip({ ok, on, off }: { ok: boolean; on: string; off: string }) {
  return (
    <span
      className={cn(
        "flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors duration-500",
        ok ? "border-accent-line bg-accent-soft text-accent-text" : "border-neg-line text-neg",
      )}
    >
      {ok ? <Check className="size-3" strokeWidth={2.5} /> : <X className="size-3" strokeWidth={2.5} />}
      {ok ? on : off}
    </span>
  );
}

/* ------------------------------------------------------------------ 1. Join */

/** Dashed lines between the shop, its three details and Agora (wide screens only). */
function Fan({ dir, lit }: { dir: "out" | "in"; lit: boolean[] }) {
  const ys = [15, 50, 85];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="hidden h-full w-full sm:block">
      {ys.map((y, k) => (
        <motion.path
          key={y}
          d={dir === "out" ? `M0 50 C 55 50, 45 ${y}, 100 ${y}` : `M0 ${y} C 55 ${y}, 45 50, 100 50`}
          fill="none"
          stroke="var(--accent-line)"
          strokeWidth="1.5"
          strokeDasharray="3 4"
          vectorEffect="non-scaling-stroke"
          className="animate-flow"
          initial={false}
          animate={{ opacity: lit[k] ? 1 : 0 }}
          transition={{ duration: 0.4 }}
        />
      ))}
    </svg>
  );
}

function JoinScene({ ms }: { ms: number }) {
  const m = t.merchants.onboarding.mock;
  const shop = getShop(demo.shopId);
  const fields = [
    { icon: Globe, label: m.website, value: shop.domain },
    { icon: FileText, label: m.legalName, value: `${demo.legalName} · ${demo.registrationNumber}` },
    { icon: Landmark, label: m.iban, value: demo.iban, tag: m.test },
  ];
  const shown = FIELD_AT.map((at) => ms >= at);
  const lit = ms >= AGORA_AT;

  return (
    <div className="mx-auto flex h-full max-w-[760px] flex-col justify-center gap-4 sm:grid sm:grid-cols-[minmax(0,8.5rem)_2rem_minmax(0,1fr)_2rem_6.5rem] sm:content-center sm:items-center sm:gap-0">
      {/* The shop */}
      <div className="flex items-center gap-3 rounded-[16px] border border-line-strong bg-surface-2 p-3 shadow-card sm:flex-col sm:items-start sm:gap-2.5">
        <ShopLogo shop={shop} className="size-10" />
        <span className="min-w-0">
          <span className="block text-[14px] text-fg">{shop.name}</span>
          <span className="block text-[11px] leading-snug text-fg-subtle">
            {demo.tagline}
            <br />
            {demo.city}
          </span>
        </span>
      </div>

      <div className="self-stretch">
        <Fan dir="out" lit={shown} />
      </div>

      {/* Its three details, typed in one by one */}
      <div className="flex flex-col gap-2.5">
        {fields.map((f, k) => {
          const typed = Math.max(0, Math.floor((ms - FIELD_AT[k]) / 32));
          const Icon = f.icon;
          return (
            <motion.div
              key={f.label}
              className="flex items-center gap-2.5 rounded-[12px] border border-accent-line bg-bg/60 px-2.5 py-2.5"
              initial={false}
              animate={{ opacity: shown[k] ? 1 : 0.25, y: shown[k] ? 0 : 4 }}
              transition={{ duration: 0.35, ease: EASE }}
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] border border-accent-line bg-accent-soft text-accent-text">
                <Icon className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-subtle uppercase">
                  {f.label}
                  {f.tag && <span className="rounded-[4px] border border-line-strong px-1 text-[8.5px] leading-[13px]">{f.tag}</span>}
                </span>
                <span className="block min-h-[18px] truncate font-mono text-[11.5px] text-fg">{f.value.slice(0, typed)}</span>
              </span>
            </motion.div>
          );
        })}
      </div>

      <div className="self-stretch">
        <Fan dir="in" lit={[lit, lit, lit]} />
      </div>

      {/* Agora */}
      <div className="flex flex-col items-center gap-2">
        <motion.span
          className={cn(
            "flex size-16 items-center justify-center rounded-[18px] border bg-surface-2 transition-colors duration-500",
            lit ? "border-accent-line" : "border-line",
          )}
          initial={false}
          animate={{ boxShadow: lit ? "0 0 0 6px var(--accent-soft), 0 0 40px 0 var(--glow)" : "0 0 0 0px transparent, 0 0 0 0 transparent" }}
          transition={{ duration: 0.6 }}
        >
          <AgoraGlyph className="h-4" />
        </motion.span>
        <span className="text-[13px] text-fg">{m.agora}</span>
        <span className={cn("min-h-4 text-center text-[11px] leading-snug text-accent-text transition-opacity duration-500", lit ? "opacity-100" : "opacity-0")}>{m.starting}</span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- 2–3. Pipeline */

type TaskState = "todo" | "run" | "done";
const taskState = (ms: number, [start, done]: [number, number]): TaskState => (ms < start ? "todo" : ms < done ? "run" : "done");

function PipelineScene({ ms }: { ms: number }) {
  const m = t.merchants.onboarding.mock;
  const shop = getShop(demo.shopId);
  const catalog = getProducts(demo.catalogIds);
  const total = shop.productCount;
  const [importStart, importDone] = TASKS[4];
  const p = clamp01((ms - importStart) / (importDone - importStart));
  const eased = 1 - Math.pow(1 - p, 2);
  const imported = Math.round(total * eased);
  const payState = taskState(ms, TASKS[5]);

  const sub = (k: number) => {
    const raw = m.tasks[k].sub;
    if (k === 3) return fmt(raw, { n: demo.sampleSize });
    if (k === 4) return fmt(raw, { done: formatNumber(imported), total: formatNumber(total) });
    return raw;
  };

  return (
    <div className="mx-auto grid h-full max-w-[880px] gap-3 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] sm:gap-4">
      {/* The pipeline's checklist */}
      <div className="rounded-[16px] border border-line bg-bg/50 p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-7 items-center justify-center rounded-[8px] bg-surface-3">
            <AgoraGlyph className="h-2.5" />
          </span>
          <span>
            <span className="block text-[12.5px] text-fg">{m.pipeline}</span>
            <span className="block text-[11px] text-fg-subtle">{fmt(m.onboarding, { name: shop.name })}</span>
          </span>
        </div>
        <ol className="mt-3.5 flex flex-col gap-2.5 border-t border-line pt-3.5">
          {m.tasks.map((task, k) => {
            const state = taskState(ms, TASKS[k]);
            return (
              <li key={task.title} className="flex gap-2.5">
                <span
                  className={cn(
                    "mt-px flex size-[18px] shrink-0 items-center justify-center rounded-full text-[10px] tabular-nums transition-colors duration-300",
                    state === "done" ? "bg-accent text-on-accent" : state === "run" ? "text-accent" : "border border-line-strong text-fg-subtle",
                  )}
                >
                  {state === "done" ? <Check className="size-3" strokeWidth={3} /> : state === "run" ? <LoaderCircle className="size-[18px] animate-spin" /> : k + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-[12.5px] leading-tight transition-colors", state === "todo" ? "text-fg-subtle" : "text-fg")}>{task.title}</span>
                  <span className={cn("mt-0.5 block truncate text-[11px] leading-tight text-fg-subtle transition-opacity", state === "todo" ? "opacity-50" : "opacity-100")}>
                    {sub(k)}
                  </span>
                  {k === 4 && state !== "todo" && (
                    <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-surface-3">
                      <span className="block h-full rounded-full bg-accent" style={{ width: `${eased * 100}%` }} />
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* What comes out: the catalog, then Pay with Agora on the checkout */}
      <div className="flex min-w-0 flex-col gap-3">
        <p className="text-[10.5px] tracking-wide text-fg-subtle uppercase">{m.catalog}</p>
        <div className="rounded-[16px] border border-line bg-bg/50 p-3">
          <div className="flex items-baseline justify-between text-[11px]">
            <span className="text-fg-muted">{shop.name}</span>
            <span className="text-fg-subtle tabular-nums">{fmt(m.catalogCount, { count: formatNumber(imported) })}</span>
          </div>
          <div className="mt-2.5 grid grid-cols-4 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
            {catalog.map((product, k) => {
              const on = eased >= (k + 1) / (catalog.length + 1);
              return (
                <motion.div
                  key={product.id}
                  className="relative overflow-hidden rounded-[8px] border border-line"
                  initial={false}
                  animate={{ opacity: on ? 1 : 0.08, scale: on ? 1 : 0.94 }}
                  transition={{ duration: 0.4, ease: EASE }}
                >
                  <div className="aspect-[4/3] overflow-hidden bg-white">
                    <ProductImage product={product} />
                  </div>
                  <span className="absolute bottom-1 left-1 rounded-[5px] bg-surface/90 px-1 text-[9.5px] text-fg tabular-nums">
                    {formatPrice(product.price, shop.currency)}
                  </span>
                </motion.div>
              );
            })}
          </div>
        </div>

        <p className={cn("text-[10.5px] tracking-wide text-fg-subtle uppercase transition-opacity duration-500", payState === "todo" ? "opacity-0" : "opacity-100")}>
          {m.checkout}
        </p>
        <motion.div
          className="flex items-center gap-3 rounded-[14px] border border-accent-line bg-surface-2 p-3"
          initial={false}
          animate={{
            opacity: payState === "todo" ? 0 : 1,
            y: payState === "todo" ? 6 : 0,
            boxShadow: payState === "done" ? "0 0 0 4px var(--accent-soft)" : "0 0 0 0px transparent",
          }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-surface-3">
            <AgoraGlyph className="h-3" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-fg">{m.payWithAgora}</span>
            <span className="block truncate text-[11px] text-fg-subtle">{fmt(m.plugin, { domain: shop.domain })}</span>
          </span>
          {payState === "done" ? (
            <Check className="size-4 shrink-0 text-accent" strokeWidth={2.5} />
          ) : (
            <LoaderCircle className="size-4 shrink-0 animate-spin text-accent" />
          )}
        </motion.div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ 4. Ready */

function ReadyScene({ ms }: { ms: number }) {
  const m = t.merchants.onboarding.mock;
  const shop = getShop(demo.shopId);
  const cards = [
    { label: fmt(m.server, { name: shop.name }), big: "MCP", small: shopConnectorPath(shop.id), checks: m.serverChecks },
    { label: fmt(m.checkoutPlugin, { name: shop.name }), big: "Pay", small: m.withAgora, checks: m.payChecks },
  ];

  return (
    <div className="mx-auto flex h-full max-w-[760px] flex-col justify-center gap-5">
      <div className="text-center">
        <p className="text-[1.375rem] leading-snug font-light text-fg sm:text-2xl">{fmt(m.readyTitle, { name: shop.name })}</p>
        <p className="mx-auto mt-1.5 max-w-[30rem] text-[13px] text-fg-muted">{m.readySub}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map((c, k) => (
          <motion.div
            key={c.big}
            className="rounded-[16px] border border-accent-line bg-surface-2 p-4"
            initial={false}
            animate={{ opacity: ms >= READY_CARDS_AT[k] ? 1 : 0, y: ms >= READY_CARDS_AT[k] ? 0 : 8 }}
            transition={{ duration: 0.45, ease: EASE }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[11px] text-fg-subtle">{c.label}</span>
              <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] text-accent-text">
                <span className="size-1.5 rounded-full bg-accent" />
                {m.live}
              </span>
            </div>
            <p className="mt-2 flex items-baseline gap-2">
              <span className="type-figure text-[2.25rem] leading-none text-fg">{c.big}</span>
              <span className="truncate font-mono text-[11px] text-fg-subtle">{c.small}</span>
            </p>
            <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
              {c.checks.map((x) => (
                <li key={x} className="flex items-center gap-1 text-[11.5px] text-fg-muted">
                  <Check className="size-3 text-accent" strokeWidth={2.5} />
                  {x}
                </li>
              ))}
            </ul>
          </motion.div>
        ))}
      </div>

      <div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {m.agents.map((a, k) => {
            const ok = ms >= AGENTS_AT + k * 350;
            return (
              <li
                key={a}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-[12px] border bg-bg/50 px-3 py-2.5 text-[12.5px] text-fg transition-colors duration-500",
                  ok ? "border-accent-line" : "border-line",
                )}
              >
                <span className="truncate">{a}</span>
                <span
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded-full transition-colors duration-300",
                    ok ? "bg-accent text-on-accent" : "bg-surface-3",
                  )}
                >
                  {ok && <Check className="size-2.5" strokeWidth={3} />}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2.5 text-center text-[10.5px] tracking-wide text-fg-subtle uppercase">{m.agentsNote}</p>
      </div>
    </div>
  );
}
