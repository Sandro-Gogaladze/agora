"use client";

import type { Ref } from "react";
import type { Assistant } from "@/content/types";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";

/** The assistant's official logo, when a `logoSrc` file is set. Nothing otherwise. */
export function AgentIcon({ assistant, className }: { assistant: Assistant; className?: string }) {
  if (!assistant.logoSrc) return null;
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-line-strong bg-surface-2 text-[13px] text-fg",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={assistant.logoSrc} alt="" className="size-5 object-contain" />
    </span>
  );
}

type AgentTileProps = {
  assistant: Assistant;
  selected: boolean;
  onSelect: () => void;
  id: string;
  controls: string;
  tabRef: Ref<HTMLButtonElement>;
};

/** One selectable assistant tile (a tab in the "Connect your assistant" tablist). */
export function AgentTile({ assistant, selected, onSelect, id, controls, tabRef }: AgentTileProps) {
  const soon = assistant.status === "coming-soon";
  return (
    <button
      ref={tabRef}
      id={id}
      role="tab"
      type="button"
      aria-selected={selected}
      aria-controls={controls}
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
      className={cn(
        "group relative flex min-w-0 items-center gap-3 rounded-[14px] border p-3 text-left transition-all duration-200",
        selected
          ? "border-accent-line bg-surface shadow-[0_0_0_3px_var(--accent-soft)]"
          : "border-line bg-surface/50 hover:border-line-strong hover:bg-surface",
      )}
    >
      <AgentIcon assistant={assistant} className={cn(selected && "border-accent-line")} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-normal text-fg">{assistant.name}</span>
        <span className="block truncate text-[11px] text-fg-subtle">
          {soon ? t.home.connect.comingSoon : assistant.surface}
        </span>
      </span>
    </button>
  );
}
