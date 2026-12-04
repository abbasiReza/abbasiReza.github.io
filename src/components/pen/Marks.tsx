/**
 * Strokes of the blue ballpoint. Each path was drawn by hand as a few curves, and the shared
 * "pen-wobble" filter keeps any line from being perfectly smooth.
 *
 * The strokes are decoration: all are hidden from assistive technology, and the page reads the
 * same without them.
 */

const SVG_PROPS = { 'aria-hidden': true, focusable: false } as const;

/** Ends just short of where it started, or overshoots it: nobody closes a circle exactly. */
const CIRCLES = [
  'M61 4.5 C27 1.5 4.5 9.5 5.5 22.5 C6.5 37 39 41.5 66 40 C97 38.5 116.5 32.5 114.5 19.5 C112.5 7.5 84 2.5 47 6.5',
  'M52 5.5 C22 6.5 3.5 13 6 25 C9 38.5 45 42 72 39.5 C100 37 117 29 113.5 17 C110 6 80 1.5 44 4',
  'M66 5 C34 0.5 7 8.5 5 21 C3 35.5 36 42.5 63 40.5 C93 38.5 115 33.5 115 21 C115 9.5 91 3.5 55 7.5',
];

/** The filter every stroke shares. Rendered once, in the root layout. */
export function PenFilter() {
  return (
    <svg {...SVG_PROPS} width="0" height="0" style={{ position: 'absolute' }}>
      <filter id="pen-wobble" x="-5%" y="-40%" width="110%" height="180%">
        <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="7" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

/** Two quick strokes under a title. Goes inside the (position: relative) heading. */
export function PenUnderline() {
  return (
    <svg {...SVG_PROPS} className="stroke underline" viewBox="0 0 300 16" preserveAspectRatio="none">
      <path className="pen" vectorEffect="non-scaling-stroke" d="M3 8.6 C30 5.2 62 10.1 98 7.1 S170 4.4 215 7.8 S277 9.6 297 5.4" />
      <path className="pen" vectorEffect="non-scaling-stroke" d="M172 12.9 C208 11.2 254 13.1 290 10.4" />
    </svg>
  );
}

/** A circle around a word. Goes inside a (position: relative) inline element; `seed` picks the variant. */
export function PenCircle({ seed = 0 }: { seed?: number }) {
  return (
    <svg {...SVG_PROPS} className="stroke circle" viewBox="0 0 120 44" preserveAspectRatio="none">
      <path className="pen" vectorEffect="non-scaling-stroke" d={CIRCLES[Math.abs(seed) % CIRCLES.length]} />
    </svg>
  );
}

/** A brace down the margin, pointing left at its note. Stretches to its container's height. */
export function PenBrace() {
  return (
    <svg {...SVG_PROPS} className="stroke brace" viewBox="0 0 20 200" preserveAspectRatio="none">
      <path
        className="pen"
        vectorEffect="non-scaling-stroke"
        d="M17 3 C8 4 11.5 31 10.5 70 C10 91 8.5 96.5 3 100 C8.5 103.5 10 109 10.5 130 C11.5 169 8 196 17 197"
      />
    </svg>
  );
}

/** A short arrow to the right, set in a line of handwriting. */
export function PenArrow() {
  return (
    <svg {...SVG_PROPS} className="stroke arrow" viewBox="0 0 40 20">
      <path className="pen" vectorEffect="non-scaling-stroke" d="M2 11.5 C12 9.5 24 11 37 9.5" />
      <path className="pen" vectorEffect="non-scaling-stroke" d="M27.5 3.5 L37.5 9.5 L28.5 16.5" />
    </svg>
  );
}
