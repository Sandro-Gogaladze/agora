"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import type { ChatMessage, Screenshot } from "@/content/types";
import { fmt, t } from "@/i18n";
import { PickCard, PicksHead, UsedAgora, WidgetHeader } from "./AgoraWidget";
import { ChatFrame, UserBubble } from "./ChatParts";

type ChatScreenProps = {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  tone?: "neutral" | "muted" | "accent";
  prompt?: string;
  messages: ChatMessage[];
  /** When set, a real screenshot replaces the mock (see content/scenarios.ts). */
  screenshot?: Screenshot;
  className?: string;
};

/**
 * A still conversation, drawn the way the assistant shows it today: the question, "Used Agora",
 * the answer, then Agora's cards. Parts fade in one after another when the screen mounts.
 */
export function ChatScreen({ title, subtitle, badge, tone, prompt, messages, screenshot, className }: ChatScreenProps) {
  if (screenshot) {
    return (
      <ChatFrame title={title} subtitle={subtitle} badge={badge} tone={tone} className={className}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={screenshot.src}
          alt={screenshot.alt || fmt(t.chat.screenshotOf, { label: title })}
          width={screenshot.width}
          height={screenshot.height}
          className="h-auto w-full"
        />
      </ChatFrame>
    );
  }

  const items: ReactNode[] = [];
  if (prompt) items.push(<UserBubble key="prompt">{prompt}</UserBubble>);
  messages.forEach((m, i) => {
    const key = `m${i}`;
    if (m.kind === "user") items.push(<UserBubble key={key}>{m.text}</UserBubble>);
    else if (m.kind === "tool") items.push(<UsedAgora key={key} />);
    else if (m.kind === "assistant")
      items.push(
        <p key={key} className="font-serif text-[14px] leading-[1.6] text-fg/90">
          <span className="sr-only">{t.chat.assistant}: </span>
          {m.text}
        </p>,
      );
    else
      items.push(
        <div key={key} className="flex flex-col gap-3">
          <WidgetHeader />
          {m.title && <PicksHead title={m.title} />}
          <ul className="grid grid-cols-2 gap-2">
            {m.productIds.map((id, k) => (
              <li key={id} className="min-w-0">
                <PickCard productId={id} reason={m.reasons?.[k] ?? ""} top={k === 0 && m.productIds.length > 1} />
              </li>
            ))}
          </ul>
        </div>,
      );
  });

  return (
    <ChatFrame title={title} subtitle={subtitle} badge={badge} tone={tone} className={className} bodyClassName="p-4 sm:p-5">
      <div className="flex flex-col gap-3.5">
        {items.map((node, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            {node}
          </motion.div>
        ))}
      </div>
    </ChatFrame>
  );
}
