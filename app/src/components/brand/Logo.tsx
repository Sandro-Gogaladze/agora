import { SITE } from "@/content/site";

/**
 * Agora logo, recreated from the brand sheet as clean SVG.
 *
 * The mark sits on a 14 × 11 unit grid (1 unit = 10 in the viewBox):
 *   top pill 4 units wide · crossbar 10 units · two bottom pills 5 units with a 4-unit gap,
 *   every pill 3 units tall with 1-unit gaps.
 * The wordmark is Space Grotesk Medium, converted to outlines and spaced as on the sheet.
 *
 * Colours follow the text colour (`currentColor`), except the crossbar (the middle bar),
 * which is always Amber, the brand yellow, in both themes. `twoTone={false}` makes it
 * one colour.
 *
 * ── LOGO SLOT ───────────────────────────────────────────────────────────────
 * To use your own logo file instead, put it in /public (e.g. /public/brand/agora-logo.svg)
 * and set `SITE.customLogoSrc` in src/content/site.ts. It then replaces this SVG everywhere.
 */

const WORDMARK_PATH =
  "M228.1 100.9L211.8 100.9L240.9-0.9L268.5-0.9L297.5 100.9L281.3 100.9L274.7 76.9L234.8 76.9L228.1 100.9ZM253.6 8.8L238.7 62.4L270.7 62.4L255.9 8.8L253.6 8.8ZM364.3 102.9L364.3 102.9Q353.4 102.9 344.8 98.2Q336.3 93.5 331.3 84.3Q326.4 75.2 326.4 61.9L326.4 61.9L326.4 38.1Q326.4 18.1 337.3 7.6Q348.2-2.9 366.8-2.9L366.8-2.9Q385.1-2.9 395.0 7.0Q404.9 17.0 404.9 33.7L404.9 33.7L404.9 34.4L389.3 34.4L389.3 33.3Q389.3 27.0 386.9 22Q384.4 17.0 379.5 14.1Q374.5 11.2 366.8 11.2L366.8 11.2Q355.2 11.2 348.6 18.2Q342.1 25.3 342.1 37.8L342.1 37.8L342.1 62.2Q342.1 74.6 348.6 81.8Q355.2 89.0 366.9 89.0L366.9 89.0Q378.6 89.0 384.0 82.6Q389.3 76.2 389.3 66L389.3 66L389.3 64.1L362 64.1L362 50.6L404.9 50.6L404.9 100.9L390.4 100.9L390.4 90.6L388.0 90.6Q386.7 93.3 384.2 96.3Q381.6 99.2 376.9 101.1Q372.2 102.9 364.3 102.9ZM483.6 102.9L483.6 102.9Q464.8 102.9 453.8 92.4Q442.7 81.9 442.7 61.9L442.7 61.9L442.7 38.1Q442.7 18.1 453.8 7.6Q464.8-2.9 483.6-2.9L483.6-2.9Q502.4-2.9 513.5 7.6Q524.6 18.1 524.6 38.1L524.6 38.1L524.6 61.9Q524.6 81.9 513.5 92.4Q502.4 102.9 483.6 102.9ZM483.6 88.8L483.6 88.8Q495.7 88.8 502.2 81.8Q508.8 74.7 508.8 62.5L508.8 62.5L508.8 37.5Q508.8 25.3 502.2 18.2Q495.7 11.2 483.6 11.2L483.6 11.2Q471.8 11.2 465.1 18.2Q458.4 25.3 458.4 37.5L458.4 37.5L458.4 62.5Q458.4 74.7 465.1 81.8Q471.8 88.8 483.6 88.8ZM580.3 100.9L564.5 100.9L564.5-0.9L607.3-0.9Q616.8-0.9 624.0 2.4Q631.2 5.6 635.2 11.7Q639.2 17.9 639.2 26.3L639.2 26.3L639.2 27.9Q639.2 37.5 634.6 43.2Q630 49.0 623.5 51.3L623.5 51.3L623.5 53.6Q629.0 53.9 632.3 57.3Q635.7 60.8 635.7 67.2L635.7 67.2L635.7 100.9L619.8 100.9L619.8 69.3Q619.8 65.4 617.8 63.1Q615.7 60.8 611.2 60.8L611.2 60.8L580.3 60.8L580.3 100.9ZM580.3 13.3L580.3 46.5L605.6 46.5Q614 46.5 618.7 42.2Q623.3 37.9 623.3 30.5L623.3 30.5L623.3 29.3Q623.3 21.9 618.7 17.6Q614.1 13.3 605.6 13.3L605.6 13.3L580.3 13.3ZM686.3 100.9L670 100.9L699.1-0.9L726.7-0.9L755.7 100.9L739.5 100.9L732.8 76.9L693.0 76.9L686.3 100.9ZM711.7 8.8L696.9 62.4L728.9 62.4L714.1 8.8L711.7 8.8Z";

type LogoProps = {
  /** "lockup" = mark + wordmark, "mark" = symbol only. */
  variant?: "lockup" | "mark";
  twoTone?: boolean;
  className?: string;
  /** Accessible name. Pass "" when the logo sits next to visible text with the same name. */
  title?: string;
};

export function Logo({ variant = "lockup", twoTone = true, className, title = SITE.name }: LogoProps) {
  const a11y = title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };

  if (SITE.customLogoSrc) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={SITE.customLogoSrc} alt={title} className={className ?? "h-6 w-auto"} />;
  }

  const isMark = variant === "mark";
  return (
    <svg
      viewBox={isMark ? "0 0 140 110" : "0 -3 756 113"}
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className ?? "h-6 w-auto"}
      {...a11y}
    >
      <LogoMarkShapes twoTone={twoTone} />
      {!isMark && <path d={WORDMARK_PATH} />}
    </svg>
  );
}

/** The four pills of the mark, in the 140 × 110 grid. */
export function LogoMarkShapes({ twoTone = true }: { twoTone?: boolean }) {
  return (
    <g>
      <rect x="50" y="0" width="40" height="30" rx="15" />
      <rect x="20" y="40" width="100" height="30" rx="15" fill={twoTone ? "var(--brand-amber)" : undefined} />
      <rect x="0" y="80" width="50" height="30" rx="15" />
      <rect x="90" y="80" width="50" height="30" rx="15" />
    </g>
  );
}
