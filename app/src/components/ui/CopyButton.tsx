"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";
import { buttonClasses } from "./Button";

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // Fallback for browsers/contexts without the async clipboard API.
    try {
      const el = document.createElement("textarea");
      el.value = value;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(el);
      return ok;
    } catch {
      return false;
    }
  }
}

type CopyButtonProps = {
  value: string;
  /** What is being copied, for screen readers: "Copy connector URL". */
  label: string;
  /** Visible text. Omit for an icon-only button. */
  text?: string;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md";
  className?: string;
};

export function CopyButton({ value, label, text, variant = "secondary", size = "sm", className }: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function onClick() {
    const ok = await copyText(value);
    setState(ok ? "copied" : "failed");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2000);
  }

  const iconOnly = !text;
  const status = state === "copied" ? t.common.copied : state === "failed" ? t.common.copyFailed : "";

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        aria-label={iconOnly ? fmt(t.common.copyLabel, { label }) : undefined}
        title={iconOnly ? fmt(t.common.copyLabel, { label }) : undefined}
        className={cn(buttonClasses(variant, size), iconOnly && (size === "sm" ? "w-8 px-0" : "w-10 px-0"), className)}
      >
        <span className="relative inline-flex size-4 items-center justify-center" aria-hidden>
          <Copy
            className={cn(
              "absolute size-3.5 transition-all duration-200",
              state === "copied" ? "scale-50 opacity-0" : "scale-100 opacity-100",
            )}
          />
          <Check
            className={cn(
              "absolute size-4 text-accent transition-all duration-200",
              state === "copied" ? "scale-100 opacity-100" : "scale-50 opacity-0",
            )}
          />
        </span>
        {text && <span>{state === "copied" ? t.common.copied : text}</span>}
        {text && <span className="sr-only">{` (${label})`}</span>}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {status}
      </span>
    </>
  );
}
