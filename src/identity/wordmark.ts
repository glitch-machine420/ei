/**
 * ei wordmark — hand-built SVG, no stock imagery, no network font.
 *
 * Cursive, connected "ei" drawn as two continuous strokes on a 240x120
 * canvas. The "e" loop flows straight into the "i" stem (connected script),
 * and the stem exits with a small tail. Stroke-only so it inherits
 * `currentColor` and stays razor sharp at any size.
 */

export const WORDMARK_VIEWBOX = '0 0 240 120';

/** The main connected "ei" stroke. */
export const WORDMARK_PATH =
  'M 30 74 ' +
  'C 30 47, 74 33, 87 55 ' +
  'C 97 72, 68 88, 43 79 ' +
  'C 61 92, 94 89, 112 72 ' +
  'C 120 63, 127 47, 134 30 ' +
  'C 136 50, 136 65, 135 77 ' +
  'C 134 86, 141 90, 151 84';

/** The dot of the "i" (filled, deliberately detached). */
export const WORDMARK_DOT = { cx: 137, cy: 17, r: 6.5 };

export function wordmarkSvg(className = 'ei-wordmark'): string {
  const dot = WORDMARK_DOT;
  return (
    `<svg class="${className}" viewBox="${WORDMARK_VIEWBOX}" role="img" aria-label="ei" xmlns="http://www.w3.org/2000/svg">` +
    `<path d="${WORDMARK_PATH}" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${dot.cx}" cy="${dot.cy}" r="${dot.r}" fill="currentColor"/>` +
    `</svg>`
  );
}

/** Inline app icon geometry, used by tools/icon generation. */
export const ICON_PATH = WORDMARK_PATH;
