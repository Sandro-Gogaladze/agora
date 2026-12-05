"use client";

import { Check, LoaderCircle, Lock, Pause, Play } from "lucide-react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { AgoraGlyph } from "@/components/chat/ChatParts";
import { ProductImage } from "@/components/product/ProductImage";
import { StatusChip } from "@/components/sections/merchants/OnboardingFlow";
import { Highlight } from "@/components/ui/Highlight";
import { Reveal } from "@/components/ui/Reveal";
import { onboardingDemo as demo } from "@/content/merchants";
import { getProduct, getShop } from "@/content/shops";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";

/**
 * Pay with Agora being added to a shop's checkout, after the end of the demo video: the shop's
 * payment options, then Pay with Agora drops in beside them, lights up and settles, and the shop
 * turns payable. The shop is Biblusi, as in the onboarding animation above; the page is a concept,
 * light as on the shop's own site in either theme. It plays while on screen and loops; reduced
 * motion shows the finished picture.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

/** When Pay with Agora appears (being added), lights up, and settles, in ms; and when the loop ends. */
const ADD_AT = 1300;
const LIT_AT = 2700;
const SETTLED_AT = 3900;
const END = 9000;

type Stage = "none" | "adding" | "lit" | "added";
const stageAt = (ms: number): Stage => (ms < ADD_AT ? "none" : ms < LIT_AT ? "adding" : ms < SETTLED_AT ? "lit" : "added");

/** Amber, in the brand's own values, for the shop's light page. */
const GLOW = {
  none: "0 0 0 0px rgb(242 169 59 / 0), 0 0 0px 0px rgb(242 169 59 / 0)",
  adding: "0 0 0 0px rgb(242 169 59 / 0), 0 0 0px 0px rgb(242 169 59 / 0)",
  lit: "0 0 0 4px rgb(242 169 59 / 0.28), 0 0 36px 6px rgb(242 169 59 / 0.5)",
  added: "0 0 0 3px rgb(242 169 59 / 0.2), 0 0 0px 0px rgb(242 169 59 / 0)",
};

export function CheckoutPayDemo() {
  const c = t.merchants.checkoutPay;
  const m = c.mock;
  const status = t.merchants.onboarding.mock;
  const still = !!useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const [paused, setPaused] = useState(false);
  const [ms, setMs] = useState(0);
  const clock = useRef(0);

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

  const now = still ? END - 1 : ms;
  const stage = stageAt(now);
  const added = stage === "lit" || stage === "added";
  const payable = now >= SETTLED_AT;

  const shop = getShop(demo.shopId);
  const product = getProduct(demo.catalogIds[0]);
  const price = formatPrice(product.price, shop.currency);

  return (
    <div ref={ref} className="min-w-0">
      <Reveal delay={0.1} className="relative">
        <p className="sr-only">{fmt(c.animationLabel, { name: shop.name })}</p>

        {/* A warm glow behind the window */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 h-[80%] w-[110%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-80 blur-3xl"
          style={{ background: "radial-gradient(closest-side, var(--glow), transparent)" }}
        />

        <div aria-hidden className="relative mb-2.5 flex items-center justify-between gap-3">
          <p className="min-w-0 text-[11.5px] leading-snug text-fg-subtle">
            <span className="font-medium text-accent-text">{m.concept}</span> · {m.conceptNote}
          </p>
          <StatusChip ok={payable} on={status.payable} off={status.cantPay} />
        </div>

        <div aria-hidden className="relative overflow-hidden rounded-[18px] border border-line bg-surface shadow-card">
          {/* The browser */}
          <div className="flex items-center gap-3 border-b border-line px-3.5 py-2.5">
            <span className="flex w-12 shrink-0 gap-1.5">
              {[0, 1, 2].map((k) => (
                <span key={k} className="size-2.5 rounded-full bg-surface-3" />
              ))}
            </span>
            <span className="mx-auto flex max-w-[16rem] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[7px] bg-bg/60 px-3 py-1 font-mono text-[11px] text-fg-muted">
              <Lock className="size-3 shrink-0" />
              <span className="truncate">
                {shop.domain}
                {m.path}
              </span>
            </span>
            <span className="w-12 shrink-0" />
          </div>

          {/* The shop's checkout */}
          <div className="grid gap-3 bg-[#f3f3f6] p-3 text-neutral-900 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] sm:p-4">
            {/* Its payment options, and Pay with Agora joining them */}
            <div className="rounded-[14px] bg-white p-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.06)]">
              <p className="text-[12.5px] font-semibold">{m.paymentMethod}</p>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                {m.methods.map((x, k) => (
                  <span
                    key={x}
                    className={cn(
                      "flex h-9 items-center justify-center rounded-[8px] border px-1 text-center text-[11px] leading-tight",
                      k === 0 ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 text-neutral-600",
                    )}
                  >
                    {x}
                  </span>
                ))}
              </div>

              <div className="mt-1.5 h-[46px]">
                <motion.div
                  className="flex h-full items-center gap-2.5 rounded-[10px] border px-3"
                  style={{ borderStyle: added ? "solid" : "dashed" }}
                  initial={false}
                  animate={{
                    opacity: stage === "none" ? 0 : stage === "adding" ? 0.65 : 1,
                    y: stage === "none" ? -6 : 0,
                    borderColor: added ? "#ba7d2d" : "#d4d4d8",
                    backgroundColor: added ? "#fdf6e9" : "#fafafa",
                    boxShadow: GLOW[stage],
                  }}
                  transition={{ duration: 0.5, ease: EASE }}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-[6px] transition-colors duration-500",
                      added ? "bg-[#0b0b0c]" : "bg-neutral-300",
                    )}
                  >
                    <AgoraGlyph className="h-2 text-white!" />
                  </span>
                  <span className={cn("min-w-0 flex-1 truncate text-[12.5px] font-semibold transition-colors duration-500", !added && "text-neutral-400")}>
                    {m.payWithAgora}
                  </span>
                  {added ? (
                    <span className="flex shrink-0 items-center gap-1 text-[10.5px] font-medium text-[#7a5018]">
                      <span className="flex size-4 items-center justify-center rounded-full bg-[#ba7d2d] text-white">
                        <Check className="size-2.5" strokeWidth={3} />
                      </span>
                      {m.added}
                    </span>
                  ) : (
                    <span className="flex shrink-0 items-center gap-1 text-[10.5px] text-neutral-500">
                      <LoaderCircle className="size-3.5 animate-spin" />
                      {m.adding}
                    </span>
                  )}
                </motion.div>
              </div>
            </div>

            {/* The order (wider screens) */}
            <div className="hidden flex-col rounded-[14px] bg-white p-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.06)] sm:flex">
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold">
                {m.yourOrder}
                <span className="rounded-full bg-neutral-100 px-1.5 text-[10px] font-medium text-neutral-500">1</span>
              </p>
              <div className="mt-2.5 flex items-center gap-2.5">
                <span className="size-11 shrink-0 overflow-hidden rounded-[6px] border border-neutral-200 bg-white">
                  <ProductImage product={product} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[11.5px]">{product.name}</span>
                  <span className="block text-[11px] font-semibold tabular-nums">{price}</span>
                </span>
              </div>
              <p className="mt-auto flex items-baseline justify-between border-t border-neutral-100 pt-2.5 text-[12px]">
                <span className="font-semibold">{m.total}</span>
                <span className="font-bold tabular-nums">{price}</span>
              </p>
              <span className="mt-2.5 flex h-8 items-center justify-center rounded-[8px] bg-neutral-200 text-[11.5px] font-semibold text-neutral-500">
                {m.placeOrder}
              </span>
            </div>
          </div>
        </div>

        {/* One line for each half of the loop, as in the video, and the pause button */}
        <div className="relative mt-3 flex items-start gap-3">
          <div aria-hidden className="min-h-10 min-w-0 flex-1">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={payable ? 1 : 0}
                className="text-[13px] leading-snug text-fg-muted"
                initial={{ opacity: 0, y: still ? 0 : 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: still ? 0 : -4 }}
                transition={{ duration: 0.3, ease: EASE }}
              >
                <Highlight text={m.captions[payable ? 1 : 0]} />
              </motion.p>
            </AnimatePresence>
          </div>
          {!still && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface/85 px-2.5 text-[11px] text-fg-muted backdrop-blur hover:text-fg"
            >
              {paused ? <Play aria-hidden className="size-3" /> : <Pause aria-hidden className="size-3" />}
              {paused ? t.common.play : t.common.pause}
            </button>
          )}
        </div>
      </Reveal>
    </div>
  );
}
