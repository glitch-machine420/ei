/**
 * The one HTML escaper for all UI templates (G1 item 1, blueprint finding 5).
 *
 * Every `${…}` interpolation of dynamic data into innerHTML templates in
 * src/ui must pass through here (or be allowlisted by scripts/check-escape.mjs
 * as a literal-only expression). Local copies are banned by that lint.
 */
export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}
