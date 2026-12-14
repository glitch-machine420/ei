/**
 * URL acceptance, canonicalisation and credential redaction (E4a T1).
 *
 * Only http(s) is accepted. Tracking parameters are stripped, query parameters
 * sorted and trailing slashes removed so duplicate links merge. Credential-like
 * parameters and userinfo are redacted before anything is stored; a URL that
 * had them is marked private and never fetched into model context.
 */

const TRACKING = /^(utm_.*|fbclid|gclid|mc_cid|mc_eid|igshid)$/i;

const CREDENTIAL_KEYS = new Set([
  'token', 'access_token', 'refresh_token', 'id_token', 'auth', 'authorization',
  'key', 'api_key', 'apikey', 'api-key', 'password', 'passwd', 'pwd', 'secret',
  'client_secret', 'session', 'sessionid', 'session_id', 'sid', 'sig', 'signature',
  'code', 'jwt', 'bearer', 'credential', 'credentials', 'otp', 'pin', 'pass',
]);

export const REDACTED = '[REDACTED]';

export interface ParsedLink {
  /** Sanitised URL safe to store (no credential values, no fragment). */
  url: string;
  canonicalUrl: string;
  domain: string;
  credentialLooking: boolean;
}

export type ParseLinkResult = { ok: true; value: ParsedLink } | { ok: false; reason: string };

function isCredentialKey(key: string): boolean {
  return CREDENTIAL_KEYS.has(key.toLowerCase());
}

function looksLikeCredentialValue(value: string): boolean {
  return /^(?:bearer\s+)?[A-Za-z0-9._~+/-]{20,}={0,2}$/.test(value) && /[0-9]/.test(value) && /[A-Za-z]/.test(value);
}

/**
 * Validates a raw string as an http(s) link and returns its stored + canonical form.
 * Rejects non-strings, control characters, other schemes and unparseable URLs.
 */
export function parseLink(raw: unknown): ParseLinkResult {
  if (typeof raw !== 'string') return { ok: false, reason: 'link is not text' };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, reason: 'empty link' };
  if (trimmed.length > 8192) return { ok: false, reason: 'link too long' };
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return { ok: false, reason: 'control character in link' };

  let u: URL;
  try {
    u = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'not a valid URL' };
  }
  const protocol = u.protocol.toLowerCase();
  if (protocol !== 'http:' && protocol !== 'https:') {
    return { ok: false, reason: `unsupported scheme ${protocol.replace(':', '')}` };
  }
  if (!u.hostname) return { ok: false, reason: 'missing host' };

  let credentialLooking = false;
  if (u.username || u.password) {
    credentialLooking = true;
    u.username = '';
    u.password = '';
  }

  // Redact credential-like parameters in place; detect them before touching values.
  for (const key of [...u.searchParams.keys()]) {
    const values = u.searchParams.getAll(key);
    if (isCredentialKey(key) || values.some((v) => looksLikeCredentialValue(v) && /token|key|secret|auth|session/i.test(key))) {
      credentialLooking = true;
      u.searchParams.set(key, REDACTED);
    }
  }

  u.hash = '';
  // Canonical: drop tracking params, sort the rest, strip trailing slash.
  const pairs: [string, string][] = [];
  for (const key of [...new Set([...u.searchParams.keys()])]) {
    if (TRACKING.test(key)) continue;
    for (const value of u.searchParams.getAll(key)) pairs.push([key, value]);
  }
  pairs.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])));
  const query = pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  const host = u.host.toLowerCase();
  let path = u.pathname || '/';
  if (path.length > 1) path = path.replace(/\/+$/, '');
  if (path === '') path = '/';
  const canonicalUrl = `${u.protocol.toLowerCase()}//${host}${path}${query ? `?${query}` : ''}`;

  // Stored URL keeps non-tracking params? No: keep it clean and canonical-safe (sorted, no fragment),
  // with credential values redacted and tracking params removed so no tracker IDs persist.
  const storedUrl = canonicalUrl;

  const domain = u.hostname.toLowerCase().replace(/^www\./, '');
  return { ok: true, value: { url: storedUrl, canonicalUrl, domain, credentialLooking } };
}

/** Domain used for the tier map and the card. */
export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function looksCredentialUrl(raw: string): boolean {
  const r = parseLink(raw);
  return r.ok ? r.value.credentialLooking : false;
}
