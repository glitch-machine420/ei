import { describe, expect, it } from 'vitest';
import {
  CATALOGUE,
  catalogueProvider,
  listCatalogueProviders,
  modelCapabilities,
  validateSnapshot,
  verificationTier,
} from '../src/catalogue/catalogue';

/** V4: bundled models.dev snapshot (MIT, dated 2026-12-15) as a hint layer. */

describe('catalogue snapshot', () => {
  it('loads a dated snapshot of hundreds of providers', () => {
    expect(CATALOGUE.snapshotDate).toBe('2026-12-15');
    expect(CATALOGUE.providerCount).toBeGreaterThan(300);
    expect(listCatalogueProviders()).toHaveLength(CATALOGUE.providerCount);
  });

  it('carries real base URLs and env var names for known providers', () => {
    const or = catalogueProvider('openrouter');
    expect(or?.api).toBe('https://openrouter.ai/api/v1');
    expect(or?.env).toContain('OPENROUTER_API_KEY');
    const oa = catalogueProvider('openai');
    expect(oa?.env).toContain('OPENAI_API_KEY');
    expect(catalogueProvider('nope')).toBeNull();
  });

  it('rejects malformed snapshots instead of trusting them', () => {
    expect(() => validateSnapshot(null)).toThrow(/not an object/);
    expect(() => validateSnapshot({ snapshotDate: '2026-01-01' })).toThrow(/providers missing/);
    expect(() =>
      validateSnapshot({ snapshotDate: '2026-01-01', providers: [{ id: 3 }] }),
    ).toThrow(/malformed/);
  });
});

describe('verification tiers and capability sources stay separate (D-042)', () => {
  it('fixture-proven presets are tier fixture; snapshot-only are docs', () => {
    expect(verificationTier('openai')).toBe('fixture');
    expect(verificationTier('openrouter')).toBe('fixture');
    expect(verificationTier('anthropic')).toBe('fixture');
    expect(verificationTier('google')).toBe('fixture');
    expect(verificationTier('groq')).toBe('docs');
    expect(verificationTier('definitely-not-real')).toBe('unverified');
  });

  it('snapshot capabilities are sourced registry, absent ones unknown', () => {
    const caps = modelCapabilities('openrouter', 'openai/gpt-4o-mini');
    // Present in snapshot -> registry-sourced (value may be true or false).
    expect(caps.toolCall.source).toBe('registry');
    expect(caps.contextTokens.source).toBe('registry');
    const missing = modelCapabilities('openrouter', 'no/such-model');
    expect(missing.toolCall.source).toBe('unknown');
    expect(missing.contextTokens).toEqual({ value: null, source: 'unknown' });
  });

  it('user overrides win and are sourced user', () => {
    const caps = modelCapabilities('openai', 'gpt-4o', { toolCall: true });
    expect(caps.toolCall).toEqual({ value: true, source: 'user' });
  });
});
