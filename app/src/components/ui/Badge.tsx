import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "accent" | "outline";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-2 text-fg-muted border-line",
  accent: "bg-accent-soft text-accent-text border-accent-line",
  outline: "bg-transparent text-fg-muted border-line-strong",
};

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] leading-4 font-normal",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A small status dot. `pulse` adds a soft ring animation (disabled for reduced motion). */
export function Dot({ className, pulse }: { className?: string; pulse?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-1.5 shrink-0 rounded-full bg-accent", pulse && "animate-pulse-dot", className)}
    />
  );
}
