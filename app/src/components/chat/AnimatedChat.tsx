"use client";

import { ArrowUp, Check, Lock, Pause, Play } from "lucide-react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { Fragment, useEffect, useRef, useState } from "react";
import { heroStory } from "@/content/scenarios";
import { getProduct, getShop } from "@/content/shops";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";
import {
  ActionButton,
  AgeGate,
  BasketBar,
  CheckoutHead,
  Choice,
  gel,
  LineItem,
  MockField,
  PaidBox,
  PickCard,
  PicksHead,
  ShopBox,
  Sums,
  Tap,
  UsedAgora,
  WidgetHeader,
} from "./AgoraWidget";
import { AgoraGlyph, ChatFrame, UserBubble } from "./ChatParts";

/*
 * Hero demo: one conversation, from the question to a paid order, as it looks in the assistant
 * today. The buyer asks; the assistant answers and shows Agora's cards; the buyer adds the top pick
 * to the basket, continues to checkout, chooses delivery, the shop's details fill in, continues to
 * payment and pays in their bank; the card then shows the order as paid. A pointer presses each
 * button. The dots under the chat jump between stages; reduced motion shows one still frame.
 */

const STAGES = ["typing", "sent", "searching", "reply", "cards", "added", "checkout", "form", "pay", "bank", "confirm", "complete", "paid", "out"] as const;
type Stage = (typeof STAGES)[number];
const DURATION: Partial<Record<Stage, number>> = {
  sent: 500, searching: 1400, cards: 2100, added: 1900, checkout: 1900, form: 2600, pay: 2100, bank: 1900, confirm: 1700, complete: 1500, paid: 4200, out: 450,
};
/** Stages that end with the demo pressing a button, and how long before the end it starts. */
const TAPS = new Set<Stage>(["cards", "added", "checkout", "form", "pay", "bank", "confirm"]);
const TAP_MS = 700;
/** The dots under the chat, and the stage each one shows. */
const MARKS: [keyof typeof t.chat.widget.stages, Stage][] = [
  ["ask", "typing"], ["picks", "cards"], ["basket", "added"], ["checkout", "checkout"], ["payment", "pay"], ["paid", "paid"],
];
/** The still frame for reduced motion: the picks, with the top pick in the basket. */
const STILL: Stage = "added";

const W = t.chat.widget;
const at = (s: Stage) => STAGES.indexOf(s);

/** The answer split into plain and **bold** parts, so it can appear letter by letter. */
const parts = heroStory.reply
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

  const s = heroStory;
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
  }, [still, paused, inView, stage, typed, replied, s.prompt.length]);

  // Like a chat app, keep the newest part of the conversation in view.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const follow = () => el.scrollTo({ top: el.scrollHeight, behavior: still ? "auto" : "smooth" });
    const timers = [setTimeout(follow, 60), setTimeout(follow, 480)];
    return () => timers.forEach(clearTimeout);
  }, [current, still, replyDone]);

  const press = (st: Stage) => tapping && !still && current === st;
  const top = s.picks[0];
  const product = getProduct(top.productId);
  const shop = getShop(product.shopId);
  const total = product.price + s.checkout.deliveryGel;
  const view = i <= at("added") ? "picks" : i <= at("form") ? "checkout" : "pay";
  const bankOpen = current === "bank" || current === "confirm" || current === "complete";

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
          {t.chat.sampleConversation}: {s.prompt} — {heroStory.reply.replace(/\*\*/g, "")} {t.chat.heroFlow}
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
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={view}
                    className="flex flex-col gap-3"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.3 }}
                  >
                    {view === "picks" && (
                      <>
                        <PicksHead title={s.picksTitle} total={s.total} />
                        <ul className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0">
                          {s.picks.map((p, k) => (
                            <motion.li
                              key={p.productId}
                              className="w-[142px] shrink-0 sm:w-auto"
                              initial={still ? false : { opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.4, delay: still ? 0 : k * 0.12 }}
                            >
                              <PickCard productId={p.productId} reason={p.reason} top={k === 0} qty={k === 0 && i >= at("added") ? 1 : 0} pressed={k === 0 && press("cards")} />
                            </motion.li>
                          ))}
                        </ul>
                        {i >= at("added") && (
                          <motion.div initial={still ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
                            <BasketBar count={1} total={product.price} shop={shop.name} pressed={press("added")} />
                          </motion.div>
                        )}
                      </>
                    )}

                    {view === "checkout" && (
                      <>
                        <CheckoutHead />
                        <ShopBox name={shop.name} count={1}>
                          <LineItem productId={product.id} />
                          <p className="mt-2.5 text-[12px] font-semibold text-fg">{W.how}</p>
                          <div className="mt-1.5 grid grid-cols-2 gap-2">
                            <Choice title={W.delivery} sub={`${gel(s.checkout.deliveryGel)} · ${W.arrives}`} on={i >= at("form")} pressed={press("checkout")} />
                            <Choice title={W.pickup} sub={W.pickupNone} disabled />
                          </div>
                          {i >= at("form") && (
                            <>
                              <div className="mt-2.5 grid grid-cols-2 gap-x-2 gap-y-1.5">
                                {s.checkout.fields.map((f, k) => (
                                  <MockField key={f.label} label={f.label} value={f.value} wide={f.wide} delay={still ? 0 : k * 120} />
                                ))}
                              </div>
                              <Sums
                                rows={[[W.itemsLabel, gel(product.price)], [`${W.delivery} · ${W.arrives}`, gel(s.checkout.deliveryGel)]]}
                                total={[W.total, gel(total)]}
                              />
                              <Tap on={press("form")} className="mt-2.5">
                                <ActionButton full>{W.toPayment}</ActionButton>
                              </Tap>
                            </>
                          )}
                        </ShopBox>
                      </>
                    )}

                    {view === "pay" && (
                      <>
                        <CheckoutHead />
                        <ShopBox name={shop.name} count={1}>
                          <LineItem productId={product.id} />
                          <div className="mt-2.5 flex items-start justify-between gap-2 rounded-[9px] bg-surface-3/70 px-2.5 py-2">
                            <span className="min-w-0">
                              <span className="block text-[12px] font-semibold text-fg">{W.delivery}</span>
                              <span className="block truncate text-[10.5px] text-fg-muted">{s.checkout.address}</span>
                            </span>
                            {current === "pay" && <span className="text-[11px] text-info">{W.change}</span>}
                          </div>
                          <Sums rows={[[W.itemsLabel, gel(product.price)], [W.delivery, gel(s.checkout.deliveryGel)]]} total={[W.total, gel(total)]} />
                          <AgeGate shop={shop.name} />
                          {current === "pay" && (
                            <Tap on={press("pay")} className="mt-2.5 w-fit">
                              <ActionButton>{fmt(W.pay, { amount: gel(total) })}</ActionButton>
                            </Tap>
                          )}
                          {bankOpen && (
                            <p className="mt-2.5 flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[11.5px] text-fg">
                              <span className="size-3 shrink-0 animate-spin rounded-full border-2 border-line-strong border-t-fg motion-reduce:animate-none" />
                              {fmt(W.waiting, { amount: gel(total) })}
                            </p>
                          )}
                          {current === "paid" && (
                            <PaidBox amount={total} shop={shop.name} meta={`${s.checkout.paidAt} · order ${s.checkout.orderId}`} />
                          )}
                        </ShopBox>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        </motion.div>

        {/* The bank's page, opened by "Pay with your bank app" */}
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
              <div className="flex items-center gap-2 border-b border-neutral-200 bg-neutral-100 px-3 py-2">
                <span className="flex gap-1">
                  <span className="size-2 rounded-full bg-neutral-300" />
                  <span className="size-2 rounded-full bg-neutral-300" />
                </span>
                <span className="flex flex-1 items-center gap-1.5 truncate rounded-[6px] bg-white px-2 py-0.5 text-[10.5px] text-neutral-500">
                  <Lock className="size-2.5 shrink-0" />…/pay/{s.checkout.orderId}
                </span>
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={current}
                  className="p-4"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.25 }}
                >
                  {current === "bank" && (
                    <>
                      <p className="text-[11px] text-neutral-500">{W.bank.amount}</p>
                      <p className="mt-1 text-[26px] leading-none font-light tabular-nums">{gel(total)}</p>
                      <p className="mt-1.5 text-[11px] text-neutral-500">{fmt(W.bank.to, { shop: shop.name, order: s.checkout.orderId })}</p>
                      <p className="mt-4 text-[11px] text-neutral-500">{W.bank.choose}</p>
                      <div className="mt-1.5 grid grid-cols-2 gap-2">
                        <span className="flex items-center justify-between rounded-[10px] border-2 border-[#6b5ce7] px-2.5 py-2 text-[12px] font-semibold">
                          Bank of Georgia
                          <span className="flex size-4 items-center justify-center rounded-full bg-[#6b5ce7] text-white">
                            <Check className="size-2.5" strokeWidth={3.5} />
                          </span>
                        </span>
                        <span className="flex items-center rounded-[10px] border border-neutral-200 px-2.5 py-2 text-[12px] font-semibold">TBC Bank</span>
                      </div>
                      <Tap on={press("bank")} className="mt-3">
                        <span className="flex h-9 items-center justify-center rounded-[10px] bg-[#6b5ce7] text-[12.5px] font-semibold text-white">{W.bank.pay}</span>
                      </Tap>
                    </>
                  )}
                  {current === "confirm" && (
                    <>
                      <p className="text-[15px] font-bold">{W.bank.transfer}</p>
                      <dl className="mt-3 divide-y divide-neutral-200 rounded-[10px] border border-neutral-200 text-[11.5px]">
                        {[
                          [W.bank.account, s.checkout.account],
                          [W.bank.creditor, shop.name],
                          [W.bank.amount, gel(total)],
                        ].map(([a, b]) => (
                          <div key={a} className="flex justify-between gap-2 px-3 py-2">
                            <dt className="text-neutral-500">{a}</dt>
                            <dd className="truncate font-medium tabular-nums">{b}</dd>
                          </div>
                        ))}
                      </dl>
                      <Tap on={press("confirm")} className="mt-3">
                        <span className="flex h-9 items-center justify-center rounded-[10px] bg-[#ee7a33] text-[12.5px] font-semibold tracking-wide text-white uppercase">
                          {W.bank.confirm}
                        </span>
                      </Tap>
                    </>
                  )}
                  {current === "complete" && (
                    <div className="flex flex-col items-center py-4 text-center">
                      <span className="flex size-14 items-center justify-center rounded-full bg-[#8bc34a] text-white">
                        <Check className="size-7" strokeWidth={3} />
                      </span>
                      <p className="mt-4 text-[16px] font-bold">{W.bank.complete}</p>
                      <p className="mt-1 text-[12px] text-neutral-500">
                        {gel(total)} · {shop.name}
                      </p>
                      <p className="mt-2 text-[12px] text-neutral-500">{W.bank.back}</p>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </ChatFrame>
    </div>
  );
}
