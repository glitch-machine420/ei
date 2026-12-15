/**
 * Build-time debug flag.
 *
 * `__EI_DEBUG__` is replaced by a literal at build time: true for twin/debug
 * builds, false when `EI_RELEASE=1` is set. Everything that only exists to let a
 * test reach inside the app must sit behind this constant, so a release bundle
 * physically cannot contain the hook names (see docs/ei/RELEASE_GATES.md).
 */
export const EI_DEBUG: boolean = typeof __EI_DEBUG__ === 'boolean' ? __EI_DEBUG__ : false;
