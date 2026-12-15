import { describe, expect, it } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { join, resolve } from 'node:path';
import fixture from '../src/library/fixture-data.json';
import sealed from '../src/library/sealed2-data.json';
import { parseHtml } from '../src/library/parse';
import { LibraryIndex } from '../src/library/bm25';
import { isToolFailure, runLibrarySearch, wrapToolResultUntrusted, MAX_TOOL_TOKENS } from '../src/library/tools';
import type { LibraryItem } from '../src/library/types';

/**
 * Library retrieval measurement (E4b T5). Fixture pages are served by the local
 * fake web server on 127.0.0.1 (no live web). Tune n=18, sealed n=10.
 *
 * Thresholds, written before the run and derived from the metric definition:
 * each labelled query has exactly one expected item, so with a top-3 window
 * recall@3 = hit@3 ∈ {0,1} and precision@3 has ceiling 1/3. Requiring
 * recall@3 ≥ 0.85 means for n=10 sealed at most one miss (9/10=0.90 clears it);
 * precision@3 ≥ 0.25 is 75% of the 1/3 ceiling. Snippet/take separation, token
 * cap (400) and untrusted wrapping are structural requirements.
 */

const ROOT = resolve(__dirname, '..');
const PORT = Number(process.env.EI_FIXTURE_PORT ?? 18991);
const thresholds = { recallAt3: 0.85, precisionAt3: 0.25, maxTokens: MAX_TOOL_TOKENS, takeLeaks: 0 };

type QueryCase = { id: string; query: string; expect: string };

function startServer(): Promise<ChildProcess> {
  return new Promise((res, rej) => {
    const child = spawn(process.execPath, [join(ROOT, 'scripts/library-fixture-server.mjs'), String(PORT)], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      rej(new Error(`fixture server did not start: ${out}`));
    }, 5000);
    child.stdout?.on('data', (d) => {
      out += String(d);
      if (out.includes('ready')) {
        clearTimeout(timer);
        res(child);
      }
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      rej(e);
    });
  });
}

async function buildLibrary(): Promise<{ items: LibraryItem[]; index: LibraryIndex; slugToId: Map<string, string>; takeById: Map<string, string> }> {
  const folders = [{ id: 'fold-0001', name: 'General' }, ...fixture.folders];
  const items: LibraryItem[] = [];
  const slugToId = new Map<string, string>();
  const takeById = new Map<string, string>();
  const now = 1_760_000_000_000;
  for (let i = 0; i < fixture.docs.length; i += 1) {
    const doc = fixture.docs[i];
    const url = `http://127.0.0.1:${PORT}/doc/${doc.slug}`;
    const res = await fetch(url);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type') ?? '').toContain('text/html');
    const html = await res.text();
    const page = parseHtml(html, url);
    const id = `lib-${String(i + 1).padStart(4, '0')}`;
    const item: LibraryItem = {
      id,
      url,
      canonicalUrl: url,
      title: page.title,
      domain: '127.0.0.1',
      favicon: page.favicon,
      ownerTake: doc.take,
      folderId: folders.some((f) => f.id === doc.folder) ? doc.folder : 'fold-0001',
      addedAt: now + i * 1000,
      fetchStatus: 'indexed',
      excerpt: page.excerpt,
      tier: 'Unrated',
      parseAttempts: 1,
      source: 'share',
    };
    items.push(item);
    slugToId.set(doc.slug, id);
    takeById.set(id, doc.take);
  }
  const index = new LibraryIndex();
  index.rebuild(items);
  return { items, index, slugToId, takeById };
}

function evaluate(
  label: string,
  cases: QueryCase[],
  lib: { items: LibraryItem[]; index: LibraryIndex; slugToId: Map<string, string>; takeById: Map<string, string> },
) {
  const ctx = { items: () => lib.items, index: lib.index };
  let hits = 0;
  let precisionSum = 0;
  let maxTokens = 0;
  let takeLeaks = 0;
  let untrustedOk = true;
  const misses: string[] = [];
  for (const c of cases) {
    const out = runLibrarySearch({ query: c.query, limit: 5 }, ctx);
    expect(isToolFailure(out)).toBe(false);
    if (isToolFailure(out)) continue;
    const expectedId = lib.slugToId.get(c.expect)!;
    const top3 = out.results.slice(0, 3);
    const inTop3 = top3.some((r) => r.id === expectedId);
    if (inTop3) hits += 1;
    else misses.push(c.id);
    precisionSum += inTop3 ? 1 / 3 : 0;
    maxTokens = Math.max(maxTokens, out.tokens);
    const wrapped = wrapToolResultUntrusted(out);
    if (!wrapped.startsWith('<untrusted source="library_search"') || !wrapped.endsWith('</untrusted>')) untrustedOk = false;
    for (const r of out.results) {
      const take = lib.takeById.get(r.id) ?? '';
      if (take && r.snippet.includes(take)) takeLeaks += 1;
      if (r.owner_stance !== take) takeLeaks += 1;
      // A take must not be copied into snippet by a naive concatenation.
      if (r.owner_stance && r.snippet.includes(r.owner_stance)) takeLeaks += 1;
    }
  }
  const report = {
    label,
    n: cases.length,
    recallAt3: hits / cases.length,
    precisionAt3: precisionSum / cases.length,
    maxTokens,
    takeLeaks,
    untrustedOk,
    misses,
  };
  // eslint-disable-next-line no-console
  console.log(`library ${label} n=${report.n}: recall@3=${report.recallAt3.toFixed(3)} precision@3=${report.precisionAt3.toFixed(3)} maxTokens=${report.maxTokens} takeLeaks=${report.takeLeaks} untrusted=${report.untrustedOk} misses=${report.misses.join(',') || 'none'}`);
  return report;
}

describe('library retrieval measurement (explicit, once)', () => {
  it('serves the fixture library from the local fake server and reports n for tune and sealed', async () => {
    const child = await startServer();
    try {
      const lib = await buildLibrary();
      expect(lib.items).toHaveLength(fixture.docs.length);
      // Folder filter: move one doc into General and filter Reading.
      const readingId = 'fold-0002';
      const folders = [{ id: 'fold-0001', name: 'General' }, ...fixture.folders];
      const reading = runLibrarySearch(
        { query: 'android battery wakelock', folderId: readingId, limit: 5 },
        { items: () => lib.items, folders: () => folders, index: lib.index },
      );
      expect(isToolFailure(reading)).toBe(false);
      if (!isToolFailure(reading)) {
        expect(reading.results.length).toBeGreaterThan(0);
        expect(reading.results.every((r) => lib.items.find((i) => i.id === r.id)?.folderId === readingId)).toBe(true);
      }

      const tune = evaluate('tune', fixture.tune as QueryCase[], lib);
      const reports = [tune];
      if (!process.env.EI_MEASURE_TUNE_ONLY) {
        reports.push(evaluate('sealed', sealed.sealed as QueryCase[], lib));
      }

      for (const r of reports) {
        expect(r.n).toBeGreaterThanOrEqual(10);
        expect(r.recallAt3).toBeGreaterThanOrEqual(thresholds.recallAt3);
        expect(r.precisionAt3).toBeGreaterThanOrEqual(thresholds.precisionAt3);
        expect(r.maxTokens).toBeLessThanOrEqual(thresholds.maxTokens);
        expect(r.takeLeaks).toBeLessThanOrEqual(thresholds.takeLeaks);
        expect(r.untrustedOk).toBe(true);
      }
      expect(tune.n).toBeGreaterThanOrEqual(18);
      if (!process.env.EI_MEASURE_TUNE_ONLY) {
        expect(tune.n + reports[1].n).toBeGreaterThanOrEqual(25);
      }
    } finally {
      child.kill('SIGTERM');
    }
  }, 30_000);
});
