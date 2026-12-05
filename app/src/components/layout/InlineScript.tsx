"use client";

/**
 * Inline script that runs during HTML parsing, before first paint (see Next's
 * "Preventing flash before hydration" guide). On the client it renders as text/plain,
 * which avoids React's dev warning about rendering <script> tags.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
