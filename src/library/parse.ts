/**
 * Safe HTML/plain-text parser for fetched library pages (E4a T3).
 *
 * Never executes or renders HTML: script/style/svg/iframe/object/embed/template
 * blocks and comments are dropped before entities are decoded, tags are
 * stripped, and only plain text survives. Titles/descriptions are plain text,
 * capped, with control characters removed. Favicons must be http(s).
 */

export const EXCERPT_MAX_CHARS = 8000; // ~2k tokens at 4 chars/token
export const TITLE_MAX_CHARS = 300;

export interface ParsedPage {
  title: string | null;
  description: string;
  favicon: string | null;
  excerpt: string;
  ogTitle: string | null;
  siteName: string | null;
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'",
  ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
};

export function decodeEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const cp = parseInt(h, 16);
      return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#(\d+);/g, (_, d) => {
      const cp = parseInt(d, 10);
      return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&([a-z0-9#]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

/** Removes executable/embedded blocks, including comments and head metadata. */
export function stripDangerousBlocks(html: string): string {
  let out = html;
  out = out.replace(/<!--[\s\S]*?(?:-->|$)/g, ' ');
  // Paired dangerous elements; loop to handle nesting tricks.
  const paired = /<\s*(script|style|svg|iframe|object|template|noscript|canvas)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
  for (let i = 0; i < 4; i += 1) out = out.replace(paired, ' ');
  // Void/self-closing dangerous or metadata tags (quote-aware so '>' in attrs is safe).
  out = out.replace(/<\s*\/?\s*(link|meta|base|embed|param|source|track)\b(?:"[^"]*"|'[^']*'|[^>"'])*>/gi, ' ');
  // Unterminated script/style-like opening tags swallow the rest.
  out = out.replace(/<\s*(script|style|svg|iframe|object|template|noscript|canvas)\b[\s\S]*$/gi, ' ');
  // Any remaining dangerous close/open tags.
  out = out.replace(/<\s*\/?\s*(script|style|svg|iframe|object|embed|template|noscript|canvas)\b[^>]*>/gi, ' ');
  return out;
}

function plainText(html: string): string {
  const body = (html ?? '').replace(/<\s*head\b[\s\S]*?<\s*\/\s*head\s*>/gi, ' ').replace(/<\s*title\b[\s\S]*?<\s*\/\s*title\s*>/gi, ' ');
  const stripped = stripDangerousBlocks(body);
  const noTags = stripped.replace(/<[^>]*>/g, ' ');
  return decodeEntities(noTags).replace(/\s+/g, ' ').trim();
}

export function sanitizeText(input: string, max = TITLE_MAX_CHARS): string {
  // Remove any tag-like markup, control chars, and stray angle brackets.
  return String(input ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Quote-aware tag finder: a '>' inside an attribute value does not end the tag. */
function tags(html: string, name: string): string[] {
  const re = new RegExp(`<${name}\\b(?:"[^"]*"|'[^']*'|[^>"'])*>`, 'gi');
  return (html ?? '').match(re) ?? [];
}

function attr(tag: string, name: string): string | null {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tag.match(re);
  if (!m) return null;
  return decodeEntities(m[1] ?? m[2] ?? m[3] ?? '');
}

function metaContent(html: string, prop: string): string | null {
  for (const tag of tags(html, 'meta')) {
    const key = (attr(tag, 'property') ?? attr(tag, 'name') ?? '').toLowerCase();
    if (key !== prop.toLowerCase()) continue;
    const raw = attr(tag, 'content') ?? '';
    const clean = sanitizeText(raw);
    if (clean) return clean;
  }
  return null;
}

function titleTag(html: string): string | null {
  const m = (html ?? '').match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  if (!m) return null;
  const clean = sanitizeText(decodeEntities(m[1]));
  return clean || null;
}

function resolveFavicon(html: string, baseUrl: string): string | null {
  for (const tag of tags(html, 'link')) {
    const rel = (attr(tag, 'rel') ?? '').toLowerCase();
    if (!rel.split(/\s+/).some((r) => r.includes('icon'))) continue;
    const raw = attr(tag, 'href') ?? '';
    if (!raw || /^\s*(?:javascript|data|file|content):/i.test(raw)) continue;
    try {
      const resolved = new URL(raw, baseUrl);
      if (resolved.protocol === 'http:' || resolved.protocol === 'https:') return resolved.toString();
    } catch {
      /* ignore bad href */
    }
  }
  return null;
}

export function parseHtml(html: string, baseUrl: string): ParsedPage {
  const safeHtml = html ?? '';
  const ogTitle = metaContent(safeHtml, 'og:title');
  const siteName = metaContent(safeHtml, 'og:site_name');
  const description = metaContent(safeHtml, 'og:description') ?? metaContent(safeHtml, 'description') ?? '';
  const title = ogTitle ?? titleTag(safeHtml);
  const favicon = resolveFavicon(safeHtml, baseUrl);
  const text = plainText(safeHtml);
  const excerpt = sanitizeText(text, EXCERPT_MAX_CHARS);
  return { title, description, favicon, excerpt, ogTitle, siteName };
}

export function parsePlainText(text: string): ParsedPage {
  const clean = sanitizeText(text ?? '', EXCERPT_MAX_CHARS);
  // A plain-text page never supplies a title: title falls back to the domain.
  return { title: null, description: '', favicon: null, excerpt: clean, ogTitle: null, siteName: null };
}
