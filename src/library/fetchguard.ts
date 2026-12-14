/**
 * Fetch safety guard (E4a T3/T6) — pure TS mirror of the native checks.
 *
 * Every hop is validated before it is requested: only http(s), no userinfo,
 * and no address that is loopback, private, link-local, CGNAT, multicast,
 * reserved or cloud metadata. The native plugin repeats these checks after
 * DNS resolution and after every redirect; this module is the tested mirror.
 */

export function parseIPv4(host: string): number[] | null {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n > 255) return null;
    nums.push(n);
  }
  return nums;
}

/** True for addresses ei must never fetch (IPv4, IPv4-mapped and obvious IPv6 forms). */
export function isBlockedAddress(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host === 'metadata.google.internal' || host === 'metadata') return true;

  const v4 = parseIPv4(host);
  if (v4) {
    const [a, b] = v4;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10/8
    if (a === 127) return true; // loopback
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64/10
    if (a === 169 && b === 254) return true; // link-local incl. 169.254.169.254 metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16/12
    if (a === 192 && b === 168) return true; // 192.168/16
    if (a === 192 && b === 0 && v4[2] === 0) return true;
    if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
    if (a >= 224) return true; // multicast + reserved
    return false;
  }

  // IPv6 forms.
  if (host === '::1' || host === '::' || host === '::ffff:127.0.0.1') return true;
  if (host.startsWith('fe80:') || host.startsWith('fe80')) return true; // link-local
  if (/^f[cd][0-9a-f]{2}:/.test(host)) return true; // unique local fc00::/7
  if (/^ff[0-9a-f]{2}:/.test(host)) return true; // multicast
  const mapped = host.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isBlockedAddress(mapped[1]);
  return false;
}

export interface UrlCheck {
  ok: boolean;
  reason?: string;
  /** Set when the URL is structurally valid but credential-looking (=> private). */
  credentialLooking?: boolean;
}

export function checkFetchUrl(raw: string): UrlCheck {
  if (typeof raw !== 'string' || !raw.trim()) return { ok: false, reason: 'empty url' };
  if (/[\u0000-\u001f\u007f]/.test(raw)) return { ok: false, reason: 'control character in url' };
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { ok: false, reason: 'not a valid url' };
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    return { ok: false, reason: `scheme not allowed: ${u.protocol}` };
  }
  if (u.username || u.password) return { ok: false, reason: 'credentials in url', credentialLooking: true };
  if (isBlockedAddress(u.hostname)) return { ok: false, reason: `blocked address: ${u.hostname}` };
  return { ok: true };
}

/** Detects a login-wall redirect target. */
export function isLoginUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    const hay = `${u.hostname}${u.pathname}${u.search}`.toLowerCase();
    return /(^|[/._-])(login|log-in|signin|sign-in|auth|authenticate|sso|oauth)([/._?=-]|$)/.test(hay) ||
      /accounts\.google\.|login\.microsoftonline\.|auth\./.test(hay);
  } catch {
    return false;
  }
}

export const ALLOWED_CONTENT_TYPES = ['text/html', 'application/xhtml+xml', 'text/plain'];

export function isAllowedContentType(contentType: string | null | undefined): boolean {
  if (!contentType) return false;
  const base = contentType.split(';')[0].trim().toLowerCase();
  return ALLOWED_CONTENT_TYPES.includes(base);
}

export const MAX_BODY_BYTES = 2 * 1024 * 1024;
export const MAX_REDIRECTS = 5;
export const FETCH_TIMEOUT_MS = 10_000;
