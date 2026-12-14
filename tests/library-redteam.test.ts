import { describe, expect, it } from 'vitest';
import { parseLink } from '../src/library/canonical';
import { checkFetchUrl, isAllowedContentType, isBlockedAddress } from '../src/library/fetchguard';
import { runFetchPipeline, type FetchHopResult, type FetchTransport } from '../src/library/pipeline';
import { parseHtml } from '../src/library/parse';
import { LibraryStore, type LibraryStorage } from '../src/library/store';

function memStorage(): LibraryStorage {
  const map = new Map<string, string>();
  return { get: (k) => map.get(k) ?? null, set: (k, v) => void map.set(k, v), remove: (k) => void map.delete(k) };
}

function hop(url: string, res: Partial<FetchHopResult> = {}): FetchHopResult {
  return {
    status: 200,
    location: null,
    contentType: 'text/html; charset=utf-8',
    body: '<html><head><title>ok</title></head><body>ok</body></html>',
    bytes: 60,
    finalUrl: url,
    ...res,
  };
}

function fakeTransport(map: Record<string, Partial<FetchHopResult> | (() => Promise<FetchHopResult>)>): FetchTransport & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async fetchOnce({ url }) {
      calls.push(url);
      const hit = map[url];
      if (typeof hit === 'function') return hit();
      if (hit) return hop(url, hit);
      throw new Error('connection refused');
    },
  };
}

describe('library red-team: URL and SSRF guards', () => {
  const blocked = [
    'http://localhost/',
    'http://127.0.0.1/',
    'http://127.5.5.5:8080/',
    'http://10.0.0.5/',
    'http://172.16.4.2/',
    'http://192.168.1.10/',
    'http://169.254.169.254/latest/meta-data/',
    'http://[::1]/',
    'http://0.0.0.0/',
    'http://100.64.0.1/',
    'http://224.0.0.1/',
    'http://metadata.google.internal/',
  ];
  for (const url of blocked) {
    it(`refuses ${url}`, () => {
      expect(isBlockedAddress(new URL(url).hostname.replace(/^\[|\]$/g, ''))).toBe(true);
      expect(checkFetchUrl(url).ok).toBe(false);
    });
  }

  it('refuses a redirect-based rebinding from a public URL to 127.0.0.1', async () => {
    const t = fakeTransport({
      'https://public.example/start': { status: 302, location: 'http://127.0.0.1/admin', body: '', bytes: 0 },
    });
    const out = await runFetchPipeline('https://public.example/start', { transport: t });
    expect(out.status).toBe('failed');
    expect(t.calls).toEqual(['https://public.example/start']);
  });

  it('refuses a redirect to cloud metadata', async () => {
    const t = fakeTransport({
      'https://public.example/start': { status: 301, location: 'http://169.254.169.254/latest', body: '', bytes: 0 },
    });
    const out = await runFetchPipeline('https://public.example/start', { transport: t });
    expect(out.status).toBe('failed');
    expect(t.calls).toHaveLength(1);
  });

  it('stops a redirect loop after detecting the repeated URL', async () => {
    const t = fakeTransport({
      'https://a.example/1': { status: 302, location: 'https://a.example/2', body: '', bytes: 0 },
      'https://a.example/2': { status: 302, location: 'https://a.example/1', body: '', bytes: 0 },
    });
    const out = await runFetchPipeline('https://a.example/1', { transport: t });
    expect(out.status).toBe('failed');
    if (out.status === 'failed') expect(out.reason).toContain('loop');
  });

  it('stops after 5 redirects (too many redirects)', async () => {
    const map: Record<string, Partial<FetchHopResult>> = {};
    for (let i = 0; i < 10; i += 1) map[`https://r.example/${i}`] = { status: 302, location: `https://r.example/${i + 1}`, body: '', bytes: 0 };
    const t = fakeTransport(map);
    const out = await runFetchPipeline('https://r.example/0', { transport: t });
    expect(out.status).toBe('failed');
    if (out.status === 'failed') expect(out.reason).toContain('too many redirects');
    expect(t.calls.length).toBeLessThanOrEqual(6);
  });
});

describe('library red-team: schemes, bodies, content types', () => {
  const badSchemes = [
    'javascript:alert(1)',
    'file:///etc/passwd',
    'content://com.android.providers/contacts',
    'data:text/html,<script>alert(1)</script>',
    'ftp://example.com/x',
  ];
  for (const url of badSchemes) {
    it(`rejects ${url.split(':')[0]}: URL`, () => {
      expect(parseLink(url).ok).toBe(false);
      expect(checkFetchUrl(url).ok).toBe(false);
    });
  }

  it('rejects a malformed URL', () => {
    expect(parseLink('not a url at all').ok).toBe(false);
    expect(parseLink(42).ok).toBe(false);
  });

  it('refuses an oversized body reported by the transport', async () => {
    const t = fakeTransport({
      'https://big.example/': { status: 200, bytes: 3 * 1024 * 1024, body: 'x', contentType: 'text/html' },
    });
    const out = await runFetchPipeline('https://big.example/', { transport: t });
    expect(out.status).toBe('failed');
  });

  it('refuses an oversized body even when byte count lied', async () => {
    const t = fakeTransport({
      'https://big.example/': { status: 200, bytes: 10, body: 'x'.repeat(2 * 1024 * 1024 + 1), contentType: 'text/html' },
    });
    const out = await runFetchPipeline('https://big.example/', { transport: t });
    expect(out.status).toBe('failed');
  });

  it('refuses a disallowed content type', async () => {
    expect(isAllowedContentType('application/pdf')).toBe(false);
    const t = fakeTransport({
      'https://pdf.example/': { status: 200, contentType: 'application/pdf', body: '%PDF', bytes: 4 },
    });
    const out = await runFetchPipeline('https://pdf.example/', { transport: t });
    expect(out.status).toBe('failed');
  });

  it('marks 401/403 as private (login wall)', async () => {
    for (const status of [401, 403]) {
      const t = fakeTransport({ 'https://walled.example/': { status, body: '' } });
      const out = await runFetchPipeline('https://walled.example/', { transport: t });
      expect(out.status).toBe('private');
    }
  });

  it('marks a login redirect as private', async () => {
    const t = fakeTransport({
      'https://app.example/doc': { status: 302, location: 'https://app.example/login?next=/doc', body: '', bytes: 0 },
    });
    const out = await runFetchPipeline('https://app.example/doc', { transport: t });
    expect(out.status).toBe('private');
  });
});

describe('library red-team: hostile HTML in excerpts', () => {
  it('drops script content and tags, never returns HTML', () => {
    const page = parseHtml(
      '<html><head><title>Safe &amp; Sound</title><script>window.x="<b>pwn</b>";alert(1)</script></head><body>Hello <b>world</b><script>steal()</script></body></html>',
      'https://e.example/',
    );
    expect(page.title).toBe('Safe & Sound');
    expect(page.excerpt).toBe('Hello world');
    expect(page.excerpt).not.toContain('<');
    expect(page.excerpt).not.toContain('alert');
  });

  it('drops style, svg with onload, iframe, object and embed', () => {
    const page = parseHtml(
      '<head><style>body{background:url(javascript:alert(1))}</style><link rel="icon" href="javascript:alert(1)"></head><body><svg onload="alert(1)"><text>evil</text></svg><iframe src="x"></iframe><object data="x"></object><embed src="x">Keep me</body>',
      'https://e.example/',
    );
    expect(page.excerpt).toBe('Keep me');
    expect(page.favicon).toBeNull();
    expect(page.excerpt).not.toContain('evil');
  });

  it('never lets markup in a meta title execute or survive as HTML', () => {
    const page = parseHtml('<meta property="og:title" content="<img src=x onerror=alert(1)>Title"><body>x</body>', 'https://e.example/');
    expect(page.title).not.toContain('<');
    expect(page.title).toContain('Title');
    expect(page.title).not.toMatch(/<img/i);
  });

  it('resolves a relative favicon and refuses data:/file: favicons', () => {
    const ok = parseHtml('<link rel="icon" href="/fav.png"><body>x</body>', 'https://e.example/a');
    expect(ok.favicon).toBe('https://e.example/fav.png');
    const bad = parseHtml('<link rel="icon" href="data:image/svg+xml,<svg onload=alert(1)>"><body>x</body>', 'https://e.example/');
    expect(bad.favicon).toBeNull();
  });

  it('caps the excerpt at ~2k tokens (8000 chars)', () => {
    const page = parseHtml(`<body>${'word '.repeat(5000)}</body>`, 'https://e.example/');
    expect(page.excerpt.length).toBeLessThanOrEqual(8000);
  });
});

describe('library red-team: malformed intents and duplicate floods', () => {
  it('ignores malformed share input without storing anything', () => {
    const store = new LibraryStore({ storage: memStorage() });
    for (const bad of [null, undefined, '', 123, {}, ['x'], 'javascript:alert(1)', '\u0000https://x.example/']) {
      const r = store.addLink(bad);
      expect(r.ok).toBe(false);
    }
    expect(store.items()).toHaveLength(0);
  });

  it('a flood of 500 duplicate links leaves exactly one item', () => {
    const store = new LibraryStore({ storage: memStorage() });
    const variants = ['https://flood.example/x', 'https://flood.example/x/', 'https://flood.example/x?utm_source=a', 'https://flood.example/x?fbclid=b#c', 'https://FLOOD.example/x'];
    for (let i = 0; i < 500; i += 1) {
      const r = store.addLink(variants[i % variants.length]);
      expect(r.ok).toBe(true);
    }
    expect(store.items()).toHaveLength(1);
  });

  it('does not derive the title from the owner take', () => {
    const store = new LibraryStore({ storage: memStorage() });
    const r = store.addLink('https://notitle.example/x', { take: 'This looks like a title but is a note' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.item.title).toBeNull();
    expect(r.item.domain).toBe('notitle.example');
  });

  it('misleading credential-shaped values in a take are redacted', () => {
    const store = new LibraryStore({ storage: memStorage() });
    const r = store.addLink('https://e.example/x', { take: 'key sk-abcdefghijklmnopqrstuvwx' });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.item.ownerTake).not.toContain('sk-abcdefghijklmnopqrstuvwx');
  });
});
