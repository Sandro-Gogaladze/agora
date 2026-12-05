"use client";

import { Check, CreditCard, Landmark } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { ProductImage } from "@/components/product/ProductImage";
import type { MandateRun } from "@/content/types";
import { getProduct, getShop } from "@/content/shops";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";
import { gel, Tap } from "./AgoraWidget";
import { Activity, Answer, Panel } from "./RealChat";

/*
 * The comparison's "with Agora" side, as the mandate flow runs today (docs/MANDATES.md): one line,
 * then the mandate card (the buyer picks a bank and approves once with Face ID), the search within
 * the mandate, the top picks, "My choice", and the payment the bank checks against the mandate,
 * check by check, to "Paid". Each part joins the conversation at the time `runTimeline` gives, so
 * the chat grows like a real one. Reduced motion shows the finished conversation at once.
 */

const EASE = [0.22, 1, 0.36, 1] as const;
const R = t.chat.mandate.run;

/** When each part of the run appears, in seconds after the side starts. */
export function runTimeline(run: MandateRun, base: number) {
  const user = base;
  const intro = base + 0.3;
  const mandate = base + 0.55;
  const tap = base + 1.2;
  const faceId = base + 1.55;
  const approved = base + 2.45;
  const header = approved + 0.3;
  const steps = run.activity.steps.map((_, i) => 0.15 * (i + 1));
  const panel = header + 0.15 * (steps.length + 1) + 0.15;
  const choiceText = panel + 0.15 + run.panel.picks.length * 0.12 + 0.3;
  const choice = choiceText + 0.2 + run.choiceText.split(/\n\n+/).length * 0.15;
  const pay = choice + 0.45;
  const checks = run.payment.checks.map((_, i) => pay + 0.4 + i * 0.17);
  const paid = checks[checks.length - 1] + 0.3;
  const done = paid + 0.35;
  const end = done + 0.5;
  return { user, intro, mandate, tap, faceId, approved, header, steps, panel, choiceText, choice, pay, checks, paid, done, end };
}

/** Seconds since `started` turned true, ticking until `end` (at once at `end` with reduced motion). */
export function useRunClock(started: boolean, end: number) {
  const reduced = useReducedMotion();
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!started || reduced) return;
    const t0 = performance.now();
    const id = setInterval(() => {
      const s = (performance.now() - t0) / 1000;
      setNow(s);
      if (s >= end) clearInterval(id);
    }, 80);
    return () => clearInterval(id);
  }, [started, end, reduced]);
  return started && reduced ? end : now;
}

/** One part of the conversation, joining it now: its own variant root, so the RealChat parts animate in from here. */
function Join({ children }: { children: ReactNode }) {
  return (
    <motion.div initial="hidden" animate="show" variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } } }}>
      {children}
    </motion.div>
  );
}

function Pill({ tone, children }: { tone: "info" | "pos"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
        tone === "pos" ? "bg-[color-mix(in_srgb,var(--pos)_14%,transparent)] text-pos" : "bg-[color-mix(in_srgb,var(--info)_14%,transparent)] text-info",
      )}
    >
      {children}
    </span>
  );
}

const Spin = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn("size-2.5 shrink-0 animate-spin rounded-full border-2 border-line-strong border-t-fg motion-reduce:animate-none", className)} />
);

function FaceIdGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" aria-hidden>
      <path d="M6 20V12a6 6 0 0 1 6-6h8M44 6h8a6 6 0 0 1 6 6v8M58 44v8a6 6 0 0 1-6 6h-8M20 58h-8a6 6 0 0 1-6-6v-8" />
      <path d="M22 24v5M42 24v5M32 26v12h-3M24 44c4.5 4 11.5 4 16 0" className="animate-pulse motion-reduce:animate-none" />
    </svg>
  );
}

type MandateState = "ask" | "tap" | "faceid" | "approved";

/** Card 1, the mandate: its fields as in a cVRP consent, the two banks, then Face ID, then approved. */
function MandateCard({ run, state }: { run: MandateRun; state: MandateState }) {
  const m = run.mandate;
  return (
    <div className={cn("rounded-[12px] border bg-surface p-3 transition-colors duration-500", state === "approved" ? "border-pos-line" : "border-line")}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] border border-line-strong">
            <Landmark aria-hidden className="size-3.5 text-fg-muted" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] leading-tight font-semibold text-fg">{R.mandateTitle}</p>
            <p className="truncate text-[10.5px] text-fg-muted">{R.mandateSub}</p>
          </div>
        </div>
        {state === "approved" ? (
          <Pill tone="pos">
            <Check aria-hidden className="size-3" strokeWidth={3} />
            {R.approvedPill}
          </Pill>
        ) : state === "faceid" ? (
          <Pill tone="info">
            <Spin className="size-2 border-[1.5px]" />
            {R.waitingFaceId}
          </Pill>
        ) : (
          <Pill tone="info">{R.needsApproval}</Pill>
        )}
      </div>

      <dl className="mt-2.5 grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-line">
        {m.fields.map((f) => (
          <div key={f.label} className="min-w-0 bg-surface px-2.5 py-1.5">
            <dt className="truncate text-[10px] text-fg-muted">{f.label}</dt>
            <dd className="truncate text-[11.5px] font-semibold text-fg tabular-nums">{f.value}</dd>
            <dd className="truncate font-mono text-[9px] text-fg-subtle">{f.code}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-2.5">
        {(state === "ask" || state === "tap") && (
          <>
            <p className="text-[11px] text-fg-muted">{R.pickBank}</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <span className="flex h-8 items-center justify-center gap-1.5 rounded-[9px] border border-line-strong text-[11.5px] font-semibold text-fg">
                <span aria-hidden className="size-2.5 rounded-full bg-[#ff600a]" />
                {m.otherBank}
              </span>
              <Tap on={state === "tap"}>
                <span className="flex h-8 items-center justify-center gap-1.5 rounded-[9px] border border-line-strong text-[11.5px] font-semibold text-fg">
                  <span aria-hidden className="size-2.5 rotate-45 rounded-[2px] bg-[#00adee]" />
                  {m.bank}
                </span>
              </Tap>
            </div>
          </>
        )}
        {state === "faceid" && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="flex items-center gap-2.5 rounded-[10px] border border-info-line bg-[color-mix(in_srgb,var(--info)_7%,transparent)] px-3 py-2"
          >
            <FaceIdGlyph className="size-7 shrink-0 text-info" />
            <span className="min-w-0">
              <span className="block text-[11.5px] font-semibold text-fg">{fmt(R.confirmAt, { bank: m.bank })}</span>
              <span className="block text-[10.5px] text-fg-muted">{R.bankOpened}</span>
            </span>
          </motion.div>
        )}
        {state === "approved" && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="flex items-center gap-2.5 rounded-[10px] border border-pos-line bg-[color-mix(in_srgb,var(--pos)_9%,transparent)] px-3 py-2"
          >
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-pos text-bg">
              <Check aria-hidden className="size-3.5" strokeWidth={3} />
            </span>
            <span className="min-w-0">
              <span className="block text-[11.5px] font-semibold text-pos">{fmt(R.approvedAt, { bank: m.bank })}</span>
              <span className="block text-[10.5px] text-fg-muted">{fmt(R.finding, { ref: m.ref })}</span>
            </span>
          </motion.div>
        )}
      </div>
    </div>
  );
}

/** Card 3, "My choice": the one pick the assistant buys, its price with delivery, and that it fits the mandate. */
function ChoiceCard({ run }: { run: MandateRun }) {
  const c = run.choice;
  const p = getProduct(c.productId);
  const shop = getShop(p.shopId);
  const total = Math.round((p.price + c.deliveryGel) * 100) / 100;
  return (
    <div className="overflow-hidden rounded-[12px] border border-info-line bg-surface shadow-[0_0_0_3px_var(--info-soft)]">
      <p className="flex items-center gap-1.5 bg-[color-mix(in_srgb,var(--info)_12%,transparent)] px-3 py-1.5 text-[11.5px] font-semibold text-info">
        <Check aria-hidden className="size-3.5" strokeWidth={3} />
        {R.choice}
      </p>
      <div className="flex gap-3 p-3">
        <span className="h-[86px] w-[68px] shrink-0 overflow-hidden rounded-[8px] bg-white">
          <ProductImage product={p} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[12.5px] leading-snug font-semibold text-fg">{p.name}</p>
          <p className="truncate text-[10.5px] text-fg-muted">{shop.name} ↗</p>
          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-info">{c.reason}</p>
          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
            <span className="text-[13.5px] font-bold text-fg">{gel(total)}</span>
            <span className="text-[10.5px] text-fg-muted">{fmt(R.plusDelivery, { price: formatPrice(p.price, shop.currency), fee: gel(c.deliveryGel) })}</span>
          </p>
          <p className="text-[10.5px] text-fg-muted">{fmt(R.arrives, { when: c.arrives })}</p>
          <p className="mt-1 text-[10.5px] font-semibold text-pos tabular-nums">✓ {fmt(R.fits, { total: gel(total), left: gel(c.budgetGel) })}</p>
        </div>
      </div>
    </div>
  );
}

/** Card 4, the payment: the bank's checks against the mandate turn green one by one, then "Paid". */
function PaymentCard({ run, ticked, paid }: { run: MandateRun; ticked: number; paid: boolean }) {
  const c = run.choice;
  const p = getProduct(c.productId);
  const shop = getShop(p.shopId);
  const total = Math.round((p.price + c.deliveryGel) * 100) / 100;
  const n = run.payment.checks.length;
  const progress = paid ? 100 : Math.round((ticked / (n + 1)) * 100);
  return (
    <div className={cn("rounded-[12px] border bg-surface transition-colors duration-500", paid ? "border-pos-line" : "border-line")}>
      <div className="flex items-start gap-2.5 px-3 pt-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] border border-line-strong">
          <CreditCard aria-hidden className="size-3.5 text-fg-muted" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] leading-tight font-semibold text-fg">{paid ? R.placed : R.processing}</p>
          <p className="truncate text-[10.5px] text-fg-muted">{paid ? R.straight : R.bankChecking}</p>
        </div>
        {paid ? (
          <Pill tone="pos">
            <Check aria-hidden className="size-3" strokeWidth={3} />
            {R.paidPill}
          </Pill>
        ) : (
          <Pill tone="info">
            <Spin className="size-2 border-[1.5px]" />
            {R.checking}
          </Pill>
        )}
      </div>

      <div className="mx-3 mt-2.5 flex items-center gap-2.5 rounded-[10px] border border-line px-2.5 py-2">
        <span className="h-10 w-8 shrink-0 overflow-hidden rounded-[6px] bg-white">
          <ProductImage product={p} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11.5px] font-semibold text-fg">{p.name}</span>
          <span className="block truncate text-[10.5px] text-fg-muted">{shop.name}</span>
        </span>
        <span className="shrink-0 text-right tabular-nums">
          <span className="block text-[12px] font-bold text-fg">{gel(total)}</span>
          <span className="block text-[9.5px] text-fg-muted">{fmt(R.plusDelivery, { price: formatPrice(p.price, shop.currency), fee: gel(c.deliveryGel) })}</span>
        </span>
      </div>

      <div className="mx-3 mt-2.5 h-1.5 overflow-hidden rounded-full bg-surface-3">
        <span className={cn("block h-full rounded-full transition-[width,background-color] duration-300", paid ? "bg-pos" : "bg-info")} style={{ width: `${Math.max(4, progress)}%` }} />
      </div>

      <p className="mx-3 mt-2.5 text-[10.5px] text-fg-muted">
        {R.checkedAgainst}{" "}
        <span className="font-semibold text-fg">{run.mandate.ref}</span>
      </p>
      <ul className="mt-1 px-3 pb-1">
        {run.payment.checks.map((ck, i) => {
          const ok = i < ticked;
          return (
            <li key={ck.label} className="flex items-start gap-2 border-t border-line py-1.5 first:border-t-0">
              <span
                aria-hidden
                className={cn(
                  "mt-px flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-300",
                  ok ? "border-pos bg-pos text-bg" : "border-line-strong text-transparent",
                )}
              >
                <Check className="size-2.5" strokeWidth={3.5} />
              </span>
              <span className="min-w-0">
                <span className={cn("block text-[11px] leading-snug transition-colors duration-300", ok ? "text-fg" : "text-fg-subtle")}>{ck.label}</span>
                <span className={cn("block truncate text-[10px] leading-snug text-fg-muted transition-opacity duration-300", ok ? "opacity-100" : "opacity-0")}>{ck.detail}</span>
              </span>
            </li>
          );
        })}
      </ul>

      {paid && (
        <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="px-3 pb-3">
          <div className="flex items-center gap-2.5 rounded-[10px] border border-pos-line bg-[color-mix(in_srgb,var(--pos)_9%,transparent)] px-3 py-2">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-pos text-bg">
              <Check aria-hidden className="size-3.5" strokeWidth={3} />
            </span>
            <span className="min-w-0">
              <span className="block text-[12px] font-semibold text-pos tabular-nums">{fmt(R.paidTo, { amount: gel(total), shop: shop.name })}</span>
              <span className="block text-[10.5px] text-fg-muted">{fmt(R.wentToShop, { when: c.arrives })}</span>
            </span>
          </div>
          <p className="mt-1.5 text-[9.5px] text-fg-subtle tabular-nums">
            {fmt(R.meta, { order: run.payment.orderId, left: gel(Math.round((c.budgetGel - total) * 100) / 100) })}
          </p>
        </motion.div>
      )}
    </div>
  );
}

/** Everything after the question, as it stands `now` seconds into the run. */
export function MandateRunChat({ run, now, tl }: { run: MandateRun; now: number; tl: ReturnType<typeof runTimeline> }) {
  const state: MandateState = now >= tl.approved ? "approved" : now >= tl.faceId ? "faceid" : now >= tl.tap ? "tap" : "ask";
  const ticked = tl.checks.filter((s) => now >= s).length;
  return (
    <>
      {now >= tl.intro && (
        <Join>
          <Answer text={run.intro} at={0} />
        </Join>
      )}
      {now >= tl.mandate && (
        <Join>
          <MandateCard run={run} state={state} />
        </Join>
      )}
      {now >= tl.header && (
        <Join>
          <Activity summary={run.activity.summary} steps={run.activity.steps} at={{ header: 0, steps: tl.steps }} />
        </Join>
      )}
      {now >= tl.panel && (
        <Join>
          <Panel panel={run.panel} at={0} bare />
        </Join>
      )}
      {now >= tl.choiceText && (
        <Join>
          <Answer text={run.choiceText} at={0} />
        </Join>
      )}
      {now >= tl.choice && (
        <Join>
          <ChoiceCard run={run} />
        </Join>
      )}
      {now >= tl.pay && (
        <Join>
          <PaymentCard run={run} ticked={ticked} paid={now >= tl.paid} />
        </Join>
      )}
      {now >= tl.done && (
        <Join>
          <Answer text={run.done} at={0} />
        </Join>
      )}
    </>
  );
}
