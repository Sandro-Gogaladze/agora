import type { ArtShape } from "@/content/types";
import { cn } from "@/lib/cn";

/**
 * Placeholder product artwork: simple geometric silhouettes in the brand's two tones
 * on a soft gradient. Colours come from CSS tokens, so it follows the theme.
 * Not a photo of any real product. Set `imageSrc` on a product to use a real image.
 */

const M = "var(--art-main)";
const A = "var(--art-accent)";
const S = "var(--art-shade)";

type V = 1 | 2 | 3;

/** Pick main/accent by variant so products of the same shape still look different. */
const pick = (v: V, a: string, b: string) => (v === 2 ? b : a);

function Shape({ shape, v }: { shape: ArtShape; v: V }) {
  switch (shape) {
    case "bottle":
      return (
        <g>
          <rect x="55" y="9" width="10" height="22" rx="3" fill={M} />
          <rect x="54" y="7" width="12" height="8" rx="2" fill={v === 3 ? S : A} />
          <path d="M47 38 Q47 29 55 27 H65 Q73 29 73 38 V76 Q73 81 68 81 H52 Q47 81 47 76 Z" fill={M} />
          <rect x="50" y="48" width="20" height="20" rx="2.5" fill={pick(v, A, S)} />
          <rect x="54" y="53" width="12" height="2.5" rx="1.25" fill={v === 2 ? A : M} opacity={0.85} />
        </g>
      );
    case "glass":
      return (
        <g>
          <path d="M44 12 H76 Q79 41 60 50 Q41 41 44 12 Z" fill={M} />
          <path d="M46.5 27 H73.5 Q71 42 60 46 Q49 42 46.5 27 Z" fill={A} />
          <rect x="58.5" y="49" width="3" height="23" fill={M} />
          <rect x="47" y="71" width="26" height="5" rx="2.5" fill={M} />
        </g>
      );
    case "book":
      return (
        <g>
          <rect x="40" y="12" width="42" height="66" rx="3" fill={pick(v, M, A)} />
          <rect x="40" y="12" width="7" height="66" rx="2" fill={S} />
          <rect x="53" y="26" width="22" height="3.5" rx="1.75" fill={pick(v, A, M)} />
          <rect x="53" y="33" width="15" height="3" rx="1.5" fill={S} />
          {v === 3 ? (
            <circle cx="64" cy="58" r="8" fill={A} />
          ) : (
            <rect x="53" y="60" width="18" height="3" rx="1.5" fill={pick(v, A, M)} opacity={0.7} />
          )}
        </g>
      );
    case "books":
      return (
        <g>
          <rect x="33" y="62" width="54" height="13" rx="2.5" fill={M} />
          <rect x="38" y="49" width="46" height="13" rx="2.5" fill={A} />
          <rect x="35" y="36" width="50" height="13" rx="2.5" fill={M} opacity={0.78} />
          <rect x="41" y="23" width="40" height="13" rx="2.5" fill={A} opacity={0.85} />
          <rect x="77" y="62" width="3" height="13" fill={S} />
          <rect x="44" y="49" width="3" height="13" fill={S} />
        </g>
      );
    case "jacket":
      return (
        <g>
          <path
            d="M45 17 L54 13 Q60 21 66 13 L75 17 L91 41 L82 47 L76 38 V79 H44 V38 L38 47 L29 41 Z"
            fill={v === 2 ? A : M}
          />
          <path d="M54 13 Q60 25 66 13 L63.5 11 Q60 16 56.5 11 Z" fill={v === 2 ? M : A} />
          <rect x="59" y="21" width="2" height="58" fill={S} />
          {v !== 2 && <rect x="48" y="52" width="8" height="2.5" rx="1.25" fill={A} />}
          {v === 3 && <rect x="64" y="52" width="8" height="2.5" rx="1.25" fill={A} />}
        </g>
      );
    case "shoe":
      return (
        <g>
          <path
            d="M27 64 Q27 50 39 48 L53 44 Q58 35 67 39 L76 47 Q87 50 93 57 Q97 61 95 67 L29 69 Q27 69 27 64 Z"
            fill={M}
          />
          <rect x="26" y="65" width="71" height="9" rx="4.5" fill={A} />
          <path d="M57 45 L63 51 M61 42.5 L67 48.5 M65 41 L71 47" stroke={S} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case "backpack":
      return (
        <g>
          <path d="M50 22 Q50 11 60 11 Q70 11 70 22" fill="none" stroke={M} strokeWidth="4" />
          <rect x="41" y="20" width="38" height="58" rx="11" fill={M} />
          <rect x="46" y="49" width="28" height="22" rx="6" fill={A} />
          <rect x="47" y="34" width="26" height="3" rx="1.5" fill={S} />
        </g>
      );
    case "flask":
      return (
        <g>
          <rect x="51" y="8" width="18" height="11" rx="3" fill={A} />
          <rect x="47" y="18" width="26" height="61" rx="9" fill={M} />
          <rect x="47" y="40" width="26" height="15" fill={S} />
          <rect x="47" y="40" width="26" height="3" fill={A} />
        </g>
      );
    case "mug":
      return (
        <g>
          <rect x="66" y="40" width="26" height="36" rx="5" fill={M} opacity={0.55} />
          <rect x="33" y="30" width="38" height="46" rx="6" fill={M} />
          <path d="M71 41 H77 Q86 41 86 52 Q86 63 77 63 H71" fill="none" stroke={M} strokeWidth="5" />
          <rect x="33" y="40" width="38" height="6" fill={A} />
          <circle cx="43" cy="58" r="1.6" fill={S} />
          <circle cx="54" cy="64" r="1.6" fill={S} />
          <circle cx="61" cy="55" r="1.6" fill={S} />
        </g>
      );
    case "vase":
      return (
        <g>
          <path d="M52 13 H68 L66 24 Q81 36 79 56 Q77 77 60 79 Q43 77 41 56 Q39 36 54 24 Z" fill={M} />
          <path d="M42.5 48 Q60 55 77.5 48 L78.6 55 Q60 62 41.4 55 Z" fill={A} />
        </g>
      );
    case "lamp":
      return (
        <g>
          <path d={v === 2 ? "M44 14 H76 Q86 30 84 42 H36 Q34 30 44 14 Z" : "M43 15 H77 L86 42 H34 Z"} fill={A} />
          <rect x="58" y="42" width="4" height="20" fill={M} />
          <path d="M47 79 Q45 63 60 59 Q75 63 73 79 Z" fill={M} />
        </g>
      );
    case "kettle":
      return (
        <g>
          <path d="M43 12 H77 L67 33 H53 Z" fill={A} />
          <rect x="51" y="33" width="18" height="4" rx="1" fill={M} />
          <path d="M49 38 H71 L77 74 Q77 79 72 79 H48 Q43 79 43 74 Z" fill={M} />
          <rect x="45.5" y="58" width="29" height="4" fill={S} />
        </g>
      );
    case "headphones":
      return (
        <g>
          <path
            d="M35 54 V45 Q35 19 60 19 Q85 19 85 45 V54"
            fill="none"
            stroke={M}
            strokeWidth="6"
            strokeLinecap="round"
          />
          <rect x="28" y="46" width="17" height="29" rx="7.5" fill={pick(v, A, M)} />
          <rect x="75" y="46" width="17" height="29" rx="7.5" fill={pick(v, A, M)} />
        </g>
      );
    case "speaker":
      return v === 2 ? (
        <g>
          {[34, 63].map((x) => (
            <g key={x}>
              <rect x={x} y="18" width="23" height="60" rx="5" fill={M} />
              <circle cx={x + 11.5} cy="33" r="5" fill={A} />
              <circle cx={x + 11.5} cy="57" r="8.5" fill={A} />
            </g>
          ))}
        </g>
      ) : (
        <g>
          <rect x="31" y="33" width="58" height="42" rx="14" fill={M} />
          <circle cx="60" cy="54" r="13" fill={A} />
          <circle cx="60" cy="54" r="5" fill={M} opacity={0.6} />
          <rect x="43" y="26" width="34" height="7" rx="3.5" fill={S} />
        </g>
      );
    case "blocks":
      return (
        <g>
          <rect x="35" y="61" width="50" height="16" rx="3" fill={M} />
          <path d="M39 61 V41 H81 V61 H71 Q71 49 60 49 Q49 49 49 61 Z" fill={A} />
          <rect x="52" y="22" width="16" height="17" rx="3" fill={M} />
        </g>
      );
    case "rocket":
      return (
        <g>
          <path d="M53 55 H67 L63.5 70 Q60 76 56.5 70 Z" fill={A} opacity={0.75} />
          <path d="M60 9 Q75 24 72 55 H48 Q45 24 60 9 Z" fill={M} />
          <circle cx="60" cy="32" r="6.5" fill={A} />
          <path d="M48 42 L37 61 L48 57 Z M72 42 L83 61 L72 57 Z" fill={A} />
        </g>
      );
    case "puzzle":
      return (
        <g>
          <rect x="37" y="19" width="23" height="23" rx="2.5" fill={M} />
          <rect x="62" y="19" width="23" height="23" rx="2.5" fill={A} />
          <rect x="37" y="44" width="23" height="23" rx="2.5" fill={A} />
          <rect x="62" y="44" width="23" height="23" rx="2.5" fill={M} />
          <circle cx="61" cy="30.5" r="4" fill={M} />
          <circle cx="48.5" cy="43" r="4" fill={M} />
          <circle cx="73.5" cy="43" r="4" fill={A} />
          <circle cx="61" cy="55.5" r="4" fill={A} />
        </g>
      );
    case "gift":
      return (
        <g>
          <rect x="38" y="38" width="44" height="40" rx="3" fill={M} />
          <rect x="35" y="29" width="50" height="12" rx="3" fill={M} />
          <rect x="57" y="29" width="6" height="49" fill={A} />
          <path d="M60 29 Q47 13 45 22 Q45 29 60 29 Q75 29 75 22 Q73 13 60 29 Z" fill={A} />
        </g>
      );
    case "tent":
      return (
        <g>
          <path d="M60 15 L93 77 H27 Z" fill={M} />
          <path d="M60 39 L73 77 H47 Z" fill={A} />
          <path d="M60 15 L60 8" stroke={M} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
  }
}

const GLOW_POS: Record<V, string> = { 1: "30% 20%", 2: "75% 25%", 3: "50% 10%" };

export function ProductArt({
  shape,
  variant = 1,
  className,
}: {
  shape: ArtShape;
  variant?: V;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn("relative h-full w-full overflow-hidden", className)}
      style={{
        background: `radial-gradient(circle at ${GLOW_POS[variant]}, var(--glow), transparent 60%), linear-gradient(160deg, var(--art-bg-a), var(--art-bg-b))`,
      }}
    >
      <svg viewBox="0 0 120 90" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid meet">
        <ellipse cx="60" cy="81" rx="30" ry="3.2" fill={S} />
        <Shape shape={shape} v={variant} />
      </svg>
    </div>
  );
}
