/**
 * Renders copy with `**key words**` marked: the marked words are set in the accent colour
 * and a heavier weight, the rest as plain text. Lets copy in `src/i18n/` stress a few words
 * without holding any markup.
 */
export function Highlight({ text }: { text: string }) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-medium text-accent-text">
        {part}
      </strong>
    ) : (
      part
    ),
  );
}
