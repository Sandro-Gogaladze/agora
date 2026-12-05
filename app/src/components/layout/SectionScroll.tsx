"use client";

import { useEffect } from "react";

/**
 * Smooth scrolling for links to a section of the current page ("#pricing", "/#pricing").
 *
 * The browser's own smooth scrolling (CSS `scroll-behavior: smooth`) is cut short on long jumps
 * down this page, so it isn't used: this animates the scroll itself, frame by frame, re-measuring
 * the target as it goes (photos may still be loading), and stops if the visitor scrolls. With
 * reduced motion it jumps. Arriving from another page (e.g. /#pricing) is a normal jump on load.
 */
export function SectionScroll() {
  useEffect(() => {
    let raf = 0;
    const stop = () => cancelAnimationFrame(raf);

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href*='#']") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
      const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!el) return;
      e.preventDefault();
      if (location.hash !== url.hash) history.pushState(null, "", url.hash);

      const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const targetY = () => Math.max(0, Math.min(el.getBoundingClientRect().top + scrollY - offset, document.documentElement.scrollHeight - innerHeight));
      stop();
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return scrollTo({ top: targetY(), behavior: "instant" });

      const startY = scrollY;
      const duration = Math.min(1100, Math.max(350, Math.abs(targetY() - startY) / 9));
      const t0 = performance.now();
      const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / duration);
        scrollTo({ top: startY + (targetY() - startY) * ease(t), behavior: "instant" });
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };

    // The visitor takes over: stop animating.
    const cancelOn = ["wheel", "touchstart", "keydown"] as const;
    document.addEventListener("click", onClick);
    for (const ev of cancelOn) addEventListener(ev, stop, { passive: true });
    return () => {
      stop();
      document.removeEventListener("click", onClick);
      for (const ev of cancelOn) removeEventListener(ev, stop);
    };
  }, []);
  return null;
}
