/**
 * Path scope enforcement. Every file operation goes through here, so a single
 * place decides whether a path is inside the workspace root. E2 wires this to
 * the real SAF root; the rules and the SECURITY_VIOLATION are already final.
 */

export class SecurityViolation extends Error {
  readonly code = 'SECURITY_VIOLATION';
  constructor(readonly path: string, reason: string) {
    super(`SECURITY_VIOLATION: ${reason}: ${path}`);
    this.name = 'SecurityViolation';
  }
}

/** Lexically normalises a workspace-relative path, rejecting traversal. */
export function normalizeInsideRoot(root: string, candidate: string): string {
  if (!root.startsWith('/')) throw new SecurityViolation(root, 'root must be absolute');
  if (candidate.includes('\0')) throw new SecurityViolation(candidate, 'nul byte');
  // Reject absolute inputs and Windows separators outright: they are never
  // workspace-relative intent.
  if (candidate.startsWith('/')) throw new SecurityViolation(candidate, 'absolute path');
  if (candidate.includes('\\')) throw new SecurityViolation(candidate, 'backslash separator');

  const parts: string[] = [];
  for (const seg of candidate.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      if (parts.length === 0) throw new SecurityViolation(candidate, 'escapes root');
      parts.pop();
    } else {
      parts.push(seg);
    }
  }
  if (parts.length === 0) throw new SecurityViolation(candidate, 'resolves to the root itself');
  return `${root.replace(/\/+$/, '')}/${parts.join('/')}`;
}

/** True when `inner` is the root or below it, after normalisation. */
export function isInsideRoot(root: string, inner: string): boolean {
  const r = root.replace(/\/+$/, '');
  return inner === r || inner.startsWith(`${r}/`);
}
