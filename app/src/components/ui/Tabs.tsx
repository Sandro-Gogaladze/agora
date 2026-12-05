"use client";

import { motion } from "motion/react";
import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

/**
 * Keyboard support for any tablist (WAI-ARIA pattern, automatic activation):
 * ←/→ (and ↑/↓) move and select, Home/End jump to the ends.
 */
export function useTabKeyboard(ids: string[], value: string, onChange: (id: string) => void) {
  const refs = useRef(new Map<string, HTMLElement>());

  function onKeyDown(e: KeyboardEvent) {
    const i = ids.indexOf(value);
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % ids.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + ids.length) % ids.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = ids.length - 1;
    if (next < 0) return;
    e.preventDefault();
    onChange(ids[next]);
    refs.current.get(ids[next])?.focus();
  }

  const register = (id: string) => (el: HTMLElement | null) => {
    if (el) refs.current.set(id, el);
    else refs.current.delete(id);
  };

  return { onKeyDown, register };
}

export const tabId = (prefix: string, id: string) => `${prefix}-tab-${id}`;
export const panelId = (prefix: string, id: string) => `${prefix}-panel-${id}`;

/** Segmented pill tabs with a sliding indicator. Render panels with `panelId()`/`tabId()`. */
export function Tabs({
  items,
  value,
  onChange,
  label,
  idPrefix,
  className,
}: {
  items: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  idPrefix: string;
  className?: string;
}) {
  const { onKeyDown, register } = useTabKeyboard(
    items.map((i) => i.id),
    value,
    onChange,
  );

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        "scrollbar-none inline-flex max-w-full gap-1 overflow-x-auto rounded-[14px] border border-line bg-surface p-1",
        className,
      )}
    >
      {items.map((item) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            ref={register(item.id)}
            id={tabId(idPrefix, item.id)}
            role="tab"
            type="button"
            aria-selected={selected}
            aria-controls={panelId(idPrefix, item.id)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative h-9 shrink-0 rounded-[10px] px-3.5 text-sm font-normal transition-colors duration-200 sm:px-4",
              selected ? "text-on-btn" : "text-fg-muted hover:text-fg",
            )}
          >
            {selected && (
              <motion.span
                layoutId={`${idPrefix}-indicator`}
                className="absolute inset-0 rounded-[10px] bg-btn"
                transition={{ type: "spring", bounce: 0.15, duration: 0.5 }}
              />
            )}
            <span className="relative">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
