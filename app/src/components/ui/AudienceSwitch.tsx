import { MessageSquare, Store } from "lucide-react";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";

export type Audience = "shoppers" | "merchants";

const ITEMS = [
  { id: "shoppers", href: "/#shoppers", Icon: MessageSquare },
  { id: "merchants", href: "/#merchants", Icon: Store },
] as const;

/**
 * "For shoppers | For merchants" at the top of each half of the page: says who the part you're
 * reading is for, and takes you to the other one.
 */
export function AudienceSwitch({ active, className }: { active: Audience; className?: string }) {
  return (
    <nav aria-label={t.audience.label} className={className}>
      <ul className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface/70 p-1">
        {ITEMS.map(({ id, href, Icon }) => {
          const on = id === active;
          return (
            <li key={id}>
              <a
                href={href}
                aria-current={on ? "true" : undefined}
                className={cn(
                  "eyebrow flex h-9 items-center gap-2 rounded-full px-4 transition-colors",
                  on ? "bg-accent text-on-accent" : "text-fg-muted hover:bg-surface-2 hover:text-fg",
                )}
              >
                <Icon aria-hidden className="size-4" />
                {t.audience[id]}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
