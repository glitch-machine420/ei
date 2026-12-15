/**
 * Root breadth assessment.
 *
 * The SAF picker happily returns a whole "Documents" folder. ei then owns
 * everything inside it, which is both risky (trash, deletes) and confusing
 * (hundreds of unrelated files). We never block the choice — the owner is the
 * authority on their storage — but we do warn, we name the reason, and we
 * require an explicit confirmation before the folder is treated as the root.
 *
 * Pure and side-effect free so it can be tested against fake roots.
 */

/** A root holding at least this many entries is treated as "already busy". */
export const BROAD_ROOT_ENTRY_THRESHOLD = 60;

/** Names that are almost always system/user top-level containers, not a project folder. */
const TOP_LEVEL_NAMES = new Set([
  'documents',
  'document',
  'download',
  'downloads',
  'dcim',
  'pictures',
  'movies',
  'music',
  'audio',
  'videos',
  'android',
  'data',
  'obb',
  'internal storage',
  'sd card',
  'storage',
  'emulated',
  '0',
  '/',
]);

export interface RootBreadthInput {
  /** Display name of the chosen folder, as the provider reports it. */
  name?: string | null;
  /** "internal" (primary volume) or "external" (SD card / USB). */
  kind?: 'internal' | 'external' | string | null;
  /** Number of direct children, or -1 when it could not be counted. */
  entryCount?: number | null;
  /** True when the provider reports the folder as a storage root itself. */
  volumeRoot?: boolean | null;
}

export interface RootBreadth {
  /** True when the folder looks too broad to be an ei root. */
  broad: boolean;
  /** Human-readable reasons, empty when not broad. */
  reasons: string[];
  /** Suggested name for a dedicated folder inside it. */
  suggestName: string;
  /** Number of direct children that was actually observed, or null. */
  entryCount: number | null;
}

export function assessRootBreadth(input: RootBreadthInput): RootBreadth {
  const reasons: string[] = [];
  const name = (input.name ?? '').trim();
  const lower = name.toLowerCase();
  const count =
    typeof input.entryCount === 'number' && input.entryCount >= 0 ? input.entryCount : null;

  if (input.volumeRoot === true) reasons.push('this is the whole storage volume');
  if (name.length === 0) reasons.push('the provider did not give this folder a name');
  if (lower && TOP_LEVEL_NAMES.has(lower)) {
    reasons.push(`"${name}" is a top-level folder shared with other apps`);
  }
  if (count !== null && count >= BROAD_ROOT_ENTRY_THRESHOLD) {
    reasons.push(`it already holds ${count} entries`);
  }
  // Counting failed but the folder is a known top-level container: still broad.
  if (count === null && (input.volumeRoot === true || (lower && TOP_LEVEL_NAMES.has(lower)))) {
    reasons.push('its contents could not be counted');
  }

  return {
    broad: reasons.length > 0,
    reasons,
    suggestName: 'ei',
    entryCount: count,
  };
}

/** Message shown above the file list once a broad root is confirmed. */
export function broadRootNotice(breadth: RootBreadth): string {
  return `this folder looks broad: ${breadth.reasons.join('; ')}. "e"i can still use it, but a dedicated "${breadth.suggestName}" folder keeps everything "e"i makes in one place.`;
}
