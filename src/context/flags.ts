/**
 * context.v2 flags. Both are OFF by default and only `shadow` may be turned on
 * in this phase: `v2` on its own would change what is actually sent, which needs
 * the owner's explicit GO (docs/ei/CONTEXT_SPEC.md C8).
 */

export interface ContextFlags {
  v2: boolean;
  shadow: boolean;
}

const KEY = 'ei.context.flags';

export function loadContextFlags(): ContextFlags {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return { v2: false, shadow: false };
    const parsed = JSON.parse(raw) as Partial<ContextFlags>;
    return { v2: parsed.v2 === true, shadow: parsed.shadow === true };
  } catch {
    return { v2: false, shadow: false };
  }
}

export function saveContextFlags(flags: ContextFlags): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(flags));
  } catch {
    /* storage unavailable: flags stay at their in-memory default */
  }
}

/** The flag that decides whether anything v2 happens at all. */
export function shadowEnabled(flags: ContextFlags = loadContextFlags()): boolean {
  return flags.shadow || flags.v2;
}
