"use client";

import { ArrowUp, Check, Pause, Play } from "lucide-react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { Fragment, useEffect, useRef, useState } from "react";
import { ShopLogo } from "@/components/product/ShopLogo";
import { heroStory } from "@/content/scenarios";
import { getProduct, getShop } from "@/content/shops";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";
import { ActionButton, gel, PickCard, PicksHead, Tap, UsedAgora, WidgetHeader } from "./AgoraWidget";
import { AgoraGlyph, ChatFrame, UserBubble } from "./ChatParts";

/*
 * Hero demo: one conversation, from the question to three paid orders. The buyer asks; the
 * assistant answers with picks from three shops and asks for one approval (a mandate: a total,
 * kinds of goods, verified shops, a time limit); the buyer approves once at their bank with Face ID;
 * the assistant then pays each shop, straight to its account, and the card shows all three paid.
 * A pointer presses each button. The dots under the chat jump between stages; reduced motion
 * shows one still frame.
 */

const STAGES = ["typing", "sent", "searching", "reply", "cards", "task", "bank", "faceid", "approved", "pay1", "pay2", "pay3", "paid", "out"] as const;
type Stage = (typeof STAGES)[number];
const DURATION: Partial<Record<Stage, number>> = {
  sent: 500, searching: 1400, cards: 2400, task: 2900, bank: 2600, faceid: 1900, approved: 1000, pay1: 850, pay2: 850, pay3: 850, paid: 4800, out: 450,
};
/** Stages that end with the demo pressing a button, and how long before the end it starts. */
const TAPS = new Set<Stage>(["task", "bank"]);
const TAP_MS = 700;
/** The dots under the chat, and the stage each one shows. */
const MARKS: [keyof typeof t.chat.widget.stages, Stage][] = [
  ["ask", "typing"], ["picks", "cards"], ["approve", "task"], ["bank", "bank"], ["paid", "paid"],
];
/** The still frame for reduced motion: everything paid. */
const STILL: Stage = "paid";

const W = t.chat.widget;
const M = t.chat.mandate;
const at = (s: Stage) => STAGES.indexOf(s);

const s = heroStory;
const orders = s.mandate.orders.map((o) => {
  const product = getProduct(o.productId);
  return { ...o, product, shop: getShop(product.shopId), amount: Math.round((product.price + o.deliveryGel) * 100) / 100 };
});
const planned = orders.reduce((n, o) => n + o.amount, 0);

/** The answer split into plain and **bold** parts, so it can appear letter by letter. */
const parts = s.reply
  .split(/\*\*(.+?)\*\*/g)
  .map((text, i, all) => ({ text, bold: i % 2 === 1, start: all.slice(0, i).reduce((n, x) => n + x.length, 0) }));
const replyLength = parts.reduce((n, p) => n + p.text.length, 0);
function Streamed({ count }: { count: number }) {
  return (
    <>
      {parts.map((p, i) => {
        const shown = p.text.slice(0, Math.max(0, count - p.start));
        return p.bold ? (
          <strong key={i} className="font-semibold">
            {shown}
          </strong>
        ) : (
          <Fragment key={i}>{shown}</Fragment>
        );
      })}
    </>
  );
}

/** How many of the orders are paid at this stage (0–3). */
function paidCount(stage: Stage) {
  if (at(stage) >= at("paid")) return orders.length;
  if (stage === "pay3") return 2;
  if (stage === "pay2") return 1;
  return 0;
}

/** The mandate card: the rules, one row per shop, the budget, and where things stand. */
function MandateCard({ stage, pressed }: { stage: Stage; pressed: boolean }) {
  const approved = at(stage) >= at("approved");
  const paid = paidCount(stage);
  const paying = stage === "pay1" ? 0 : stage === "pay2" ? 1 : stage === "pay3" ? 2 : -1;
  const spent = orders.slice(0, paid).reduce((n, o) => n + o.amount, 0);
  const done = paid === orders.length;
  const status = done ? M.usedUp : approved ? M.active : M.pending;
  const rules = [
    fmt(M.rules.total, { max: gel(s.mandate.maxGel), n: s.mandate.maxPayments }),
    fmt(M.rules.kinds, { kinds: s.mandate.categories }),
    M.rules.shops,
    fmt(M.rules.until, { until: s.mandate.until }),
  ];
  return (
    <div className="rounded-[12px] border border-line bg-surface p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-fg">{approved ? M.yours : M.title}</p>
          {!approved && <p className="text-[11px] text-fg-muted">{M.sub}</p>}
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
            done ? "bg-surface-3 text-fg-muted" : approved ? "bg-[color-mix(in_srgb,var(--pos)_14%,transparent)] text-pos" : "bg-[color-mix(in_srgb,var(--info)_14%,transparent)] text-info",
          )}
        >
          {status}
        </span>
      </div>

      {!approved && (
        <ul className="mt-2 grid gap-1 text-[11px] text-fg">
          {rules.map((r) => (
            <li key={r} className="flex gap-1.5">
              <Check aria-hidden className="mt-0.5 size-3 shrink-0 text-info" strokeWidth={3} />
              {r}
            </li>
          ))}
        </ul>
      )}

      <ul className="mt-2.5 divide-y divide-line rounded-[10px] border border-line">
        {orders.map((o, k) => (
          <li key={o.orderId} className="flex items-center gap-2 px-2.5 py-1.5">
            <ShopLogo shop={o.shop} className="size-6 shrink-0 rounded-full" />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-fg">
                <span className="truncate">{o.shop.name}</span>
                {o.ageLimit && <span className="rounded-[4px] border border-line-strong px-1 text-[9px] font-bold text-fg-muted">{M.ageLimit}</span>}
              </span>
              <span className="block truncate text-[10.5px] text-fg-muted">
                {o.product.name} · {fmt(M.withDelivery, { fee: gel(o.deliveryGel) })}
              </span>
            </span>
            <span className="shrink-0 text-right text-[11.5px] tabular-nums">
              {k < paid ? (
                <span className="flex items-center gap-1 font-semibold text-pos">
                  <Check aria-hidden className="size-3" strokeWidth={3} />
                  {gel(o.amount)}
                </span>
              ) : k === paying ? (
                <span className="flex items-center gap-1.5 text-fg-muted">
                  <span className="size-2.5 animate-spin rounded-full border-2 border-line-strong border-t-fg motion-reduce:animate-none" />
                  {M.paying}
                </span>
              ) : (
                <span className="font-semibold text-fg">{gel(o.amount)}</span>
              )}
            </span>
          </li>
        ))}
      </ul>

      {approved && (
        <div className="mt-2.5">
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
            <span className="block h-full rounded-full bg-pos transition-[width] duration-500" style={{ width: `${(spent / s.mandate.maxGel) * 100}%` }} />
          </div>
          <p className="mt-1 text-[10.5px] text-fg-muted tabular-nums">
            {fmt(M.spent, { spent: gel(spent), max: gel(s.mandate.maxGel), left: gel(s.mandate.maxGel - spent) })}
          </p>
        </div>
      )}

      {stage === "task" && (
        <Tap on={pressed} className="mt-2.5">
          <ActionButton full>
            {M.approve} · {gel(planned)}
          </ActionButton>
        </Tap>
      )}
      {(stage === "bank" || stage === "faceid") && (
        <p className="mt-2.5 flex items-center gap-2 rounded-[10px] border border-line px-3 py-2 text-[11.5px] text-fg">
          <span className="size-3 shrink-0 animate-spin rounded-full border-2 border-line-strong border-t-fg motion-reduce:animate-none" />
          {fmt(M.waiting, { bank: s.mandate.bank })}
        </p>
      )}
      {approved && (
        <p className={cn("mt-2 text-[10.5px]", done ? "font-semibold text-pos" : "text-fg-muted")}>
          {done ? M.done : fmt(M.approved, { bank: s.mandate.bank, ref: s.mandate.ref })}
        </p>
      )}
    </div>
  );
}

/** The bank's consent sheet (the demo bank, in TBC's style), then Face ID. */
function BankSheet({ stage, pressed }: { stage: Stage; pressed: boolean }) {
  const B = M.bank;
  const rules = [
    fmt(M.rules.total, { max: gel(s.mandate.maxGel), n: s.mandate.maxPayments }),
    fmt(M.rules.kinds, { kinds: s.mandate.categories }),
    M.rules.shops,
    fmt(M.rules.until, { until: s.mandate.until }),
    B.stop,
  ];
  return (
    <>
      <div className="flex items-center gap-2 bg-[#192529] px-3 py-2 text-white">
        <span aria-hidden className="size-3.5 rotate-45 rounded-[3px] bg-[#00adee]" />
        <span className="text-[11.5px] font-semibold">
          {s.mandate.bank} · {B.title}
        </span>
        <span className="ml-auto rounded-[4px] bg-[#fff3cd] px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-[#604400] uppercase">{M.demo}</span>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={stage} className="p-4" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.25 }}>
          {stage === "bank" ? (
            <>
              <p className="text-[15px] font-bold">{B.ask}</p>
              <p className="mt-0.5 text-[10.5px] text-neutral-500">{B.who}</p>
              <p className="mt-3 text-[10px] font-semibold tracking-wide text-neutral-500 uppercase">{B.rules}</p>
              <ul className="mt-1.5 divide-y divide-neutral-200 rounded-[8px] border border-neutral-200 text-[11px]">
                {rules.map((r) => (
                  <li key={r} className="flex gap-1.5 px-2.5 py-1.5">
                    <span aria-hidden className="font-bold text-[#00adee]">
                      ✓
                    </span>
                    {r}
                  </li>
                ))}
              </ul>
              <p className="mt-2.5 flex justify-between text-[11px]">
                <span className="text-neutral-500">{B.from}</span>
                <span className="font-medium">{s.mandate.account}</span>
              </p>
              <Tap on={pressed} className="mt-3">
                <span className="flex h-9 items-center justify-center rounded-[6px] bg-[#00adee] text-[12.5px] font-semibold text-white">{B.confirm}</span>
              </Tap>
            </>
          ) : (
            <div className="flex flex-col items-center py-5 text-center">
              <svg viewBox="0 0 64 64" className="size-16 text-neutral-900" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" aria-hidden>
                <path d="M6 20V12a6 6 0 0 1 6-6h8M44 6h8a6 6 0 0 1 6 6v8M58 44v8a6 6 0 0 1-6 6h-8M20 58h-8a6 6 0 0 1-6-6v-8" />
                <path d="M22 24v5M42 24v5M32 26v12h-3M24 44c4.5 4 11.5 4 16 0" className="animate-pulse motion-reduce:animate-none" />
              </svg>
              <p className="mt-3 text-[14px] font-semibold">{B.faceId}</p>
              <p className="mt-0.5 text-[11px] text-neutral-500">{B.checking}</p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </>
  );
}

export function AnimatedChat({ className }: { className?: string }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  const [paused, setPaused] = useState(false);
  const [stage, setStage] = useState<Stage>("typing");
  const [picked, setPicked] = useState<Stage | null>(null);
  const [typed, setTyped] = useState(0);
  const [replied, setReplied] = useState(0);
  const [tapping, setTapping] = useState(false);

  const still = !!reduced;
  const current: Stage = still ? (picked ?? STILL) : stage;
  const i = at(current);

  const jump = (to: Stage) => {
    setPicked(to);
    setTyped(to === "typing" ? 0 : s.prompt.length);
    setReplied(at(to) > at("reply") ? replyLength : 0);
    setTapping(false);
    setStage(to);
  };
  const replyDone = replied >= replyLength;

  useEffect(() => {
    if (still || paused || !inView) return;
    let timers: ReturnType<typeof setTimeout>[] = [];
    const go = (next: Stage) => {
      setTapping(false);
      setStage(next);
    };
    if (stage === "typing") {
      timers.push(typed < s.prompt.length ? setTimeout(() => setTyped((n) => n + 1), 22 + (typed % 5) * 6) : setTimeout(() => go("sent"), 450));
    } else if (stage === "reply") {
      timers.push(replied < replyLength ? setTimeout(() => setReplied((n) => Math.min(n + 4, replyLength)), 20) : setTimeout(() => go("cards"), 300));
    } else if (stage === "out") {
      timers.push(
        setTimeout(() => {
          setTyped(0);
          setReplied(0);
          go("typing");
        }, DURATION.out),
      );
    } else {
      const d = DURATION[stage] ?? 500;
      if (TAPS.has(stage)) timers.push(setTimeout(() => setTapping(true), d - TAP_MS));
      timers.push(setTimeout(() => go(STAGES[at(stage) + 1]), d));
    }
    return () => {
      timers.forEach(clearTimeout);
      timers = [];
    };
  }, [still, paused, inView, stage, typed, replied]);

  // Like a chat app, keep the newest part of the conversation in view.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const follow = () => el.scrollTo({ top: el.scrollHeight, behavior: still ? "auto" : "smooth" });
    const timers = [setTimeout(follow, 60), setTimeout(follow, 480)];
    return () => timers.forEach(clearTimeout);
  }, [current, still, replyDone]);

  const press = (st: Stage) => tapping && !still && current === st;
  const bankOpen = current === "bank" || current === "faceid";

  return (
    <div ref={ref} className={cn("relative", className)}>
      <ChatFrame
        title={s.chatTitle}
        badge={
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-1 text-[11px] text-fg-muted">
            <AgoraGlyph />
            {t.chat.agoraConnected}
          </span>
        }
        bodyClassName="relative"
        footer={
          <div className="border-t border-line p-3">
            <div className="flex items-center gap-2 rounded-[14px] border border-line-strong bg-bg/60 py-1.5 pr-1.5 pl-3.5">
              <p className="min-h-5 flex-1 truncate text-[13px] text-fg" aria-hidden>
                {i === 0 ? s.prompt.slice(0, still ? s.prompt.length : typed) : <span className="text-fg-subtle">{t.chat.real.reply}</span>}
                {i === 0 && !still && <span className="animate-caret ml-px inline-block h-4 w-px translate-y-[3px] bg-fg" />}
              </p>
              <span
                aria-hidden
                className={cn(
                  "flex size-7 items-center justify-center rounded-[9px] transition-colors duration-300",
                  i === 0 && (still || typed >= s.prompt.length) ? "bg-btn text-on-btn" : "bg-surface-3 text-fg-subtle",
                )}
              >
                <ArrowUp className="size-3.5" />
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 px-0.5">
              <div className="flex flex-wrap items-center gap-1">
                {MARKS.map(([label, to], k) => {
                  const on = i >= at(to) && (k === MARKS.length - 1 || i < at(MARKS[k + 1][1]));
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => jump(to)}
                      aria-pressed={on}
                      className={cn("rounded-full px-2 py-0.5 text-[11px] transition-colors", on ? "bg-surface-3 text-fg" : "text-fg-subtle hover:text-fg")}
                    >
                      {W.stages[label]}
                    </button>
                  );
                })}
              </div>
              {!still && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 text-[11px] text-fg-subtle hover:text-fg"
                >
                  {paused ? <Play aria-hidden className="size-3" /> : <Pause aria-hidden className="size-3" />}
                  {paused ? t.common.play : t.common.pause}
                </button>
              )}
            </div>
          </div>
        }
      >
        <p className="sr-only">
          {t.chat.sampleConversation}: {s.prompt} — {s.reply.replace(/\*\*/g, "")} {t.chat.heroFlow}
        </p>
        <motion.div
          ref={scroller}
          aria-hidden
          className="scrollbar-none h-[520px] overflow-hidden sm:h-[560px]"
          animate={{ opacity: current === "out" && !still ? 0 : 1 }}
          transition={{ duration: 0.35 }}
        >
          <div className="flex flex-col gap-3.5 p-4">
            {i >= at("sent") && (
              <motion.div initial={still ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
                <UserBubble>{s.prompt}</UserBubble>
              </motion.div>
            )}
            {i >= at("searching") && <UsedAgora running={current === "searching"} />}
            {i >= at("reply") && (
              <p className="font-serif text-[14px] leading-[1.6] text-fg/90">
                <Streamed count={i > at("reply") || still ? replyLength : replied} />
              </p>
            )}
            {i >= at("cards") && (
              <motion.div className="flex flex-col gap-3" initial={still ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
                <WidgetHeader />
                <PicksHead title={s.picksTitle} />
                <ul className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0">
                  {s.picks.map((p, k) => (
                    <motion.li
                      key={p.productId}
                      className="w-[142px] shrink-0 sm:w-auto"
                      initial={still ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: still ? 0 : k * 0.12 }}
                    >
                      <PickCard productId={p.productId} reason={p.reason} planned={i >= at("task")} />
                    </motion.li>
                  ))}
                </ul>
                {i >= at("task") && (
                  <motion.div initial={still ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
                    <MandateCard stage={current} pressed={press("task")} />
                  </motion.div>
                )}
              </motion.div>
            )}
          </div>
        </motion.div>

        {/* The bank's consent, opened by "Approve at your bank" */}
        <AnimatePresence>
          {bankOpen && (
            <motion.div
              key="dim"
              aria-hidden
              className="absolute inset-0 bg-bg/55"
              initial={still ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            />
          )}
          {bankOpen && (
            <motion.div
              key="bank"
              aria-hidden
              className="absolute inset-x-3 bottom-3 overflow-hidden rounded-[14px] bg-white text-neutral-900 shadow-[0_20px_60px_-20px_rgb(0_0_0/0.6)]"
              initial={still ? false : { opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <BankSheet stage={current} pressed={press("bank")} />
            </motion.div>
          )}
        </AnimatePresence>
      </ChatFrame>
    </div>
  );
}
