// Redaction (INV-09 / G24). Mirrors the existing app patterns so the Think Tank
// extends rather than duplicates: app/public/matey-context.js SECRET_PATTERNS and
// app/public/matey-agent-telemetry.js redactSecrets. No secret-patterned string
// may reach the store, a report, or a log.

export const SECRET_PATTERNS = [
  /sk-[A-Za-z0-9_-]{16,}/g,
  /AKIA[0-9A-Z]{16}/g,
  /AIza[0-9A-Za-z_-]{20,}/g,
  /gh[pousr]_[A-Za-z0-9]{20,}/g,
  /xox[baprs]-[A-Za-z0-9-]{10,}/g,
  /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g,
  /Bearer\s+[A-Za-z0-9._-]{8,}/gi,
  /(?:api[_-]?key|access[_-]?key|auth[_-]?token|token|password|passwd|pwd|secret)\s*[:=]\s*\S+/gi,
];

export function looksSecret(text) {
  const s = String(text == null ? '' : text);
  for (const re of SECRET_PATTERNS) {
    re.lastIndex = 0;
    if (re.test(s)) return true;
  }
  return false;
}

// Replaces each full match with a placeholder so neither the key name nor the
// value survives (keeps looksSecret() false on the redacted output).
export function redactSecrets(value) {
  let s = String(value == null ? '' : value);
  for (const re of SECRET_PATTERNS) {
    s = s.replace(re, '[REDACTED]');
  }
  return s;
}

export function redactDeep(value, depth = 0) {
  if (depth > 8) return '[REDACTED:depth]';
  if (value == null) return value;
  if (typeof value === 'string') return redactSecrets(value);
  if (Array.isArray(value)) return value.map((v) => redactDeep(v, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value)) out[k] = redactDeep(value[k], depth + 1);
    return out;
  }
  return value;
}