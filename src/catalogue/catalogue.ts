import snapshotJson from './snapshot.json';

/**
 * Provider catalogue (V4, D-042): a dated models.dev snapshot (MIT) used as a
 * HINT LAYER only.
 *
 * Status: pending UI (G1 item 5) — no app surface consumes this module yet;
 * it is kept wired to tests only until the provider-preset UI lands. Do not
 * treat its presence as a shipped feature.
 *
 * Two axes are kept strictly separate:
 *
 * - Verification tier (per preset): how much ei trusts the preset's facts.
 *   'fixture' = proven against a real captured response on device;
 *   'docs'    = snapshot metadata only (base URL/env from models.dev);
 *   'unverified' = no metadata at all.
 * - Capability source (per capability): where a capability claim came from.
 *   'api' = live provider response this session; 'registry' = this snapshot;
 *   'user' = owner-edited in the UI; 'unknown' = nobody has claimed it.
 *
 * A capability with source 'unknown' must render as unknown, never as false
 * or true (silent failure is forbidden, REQUIREMENTS #4).
 */

export type VerificationTier = 'fixture' | 'docs' | 'unverified';
export type CapabilitySource = 'api' | 'registry' | 'user' | 'unknown';

export interface CatalogueModel {
  id: string;
  name: string;
  tool_call: boolean;
  reasoning: boolean;
  attachment: boolean;
  context: number | null;
  output: number | null;
  cost_in: number | null;
  cost_out: number | null;
  modalities: unknown;
}

export interface CatalogueProvider {
  id: string;
  name: string;
  api: string | null;
  env: string[];
  npm: string | null;
  doc: string | null;
  models: CatalogueModel[];
}

export interface CatalogueSnapshot {
  source: string;
  licence: string;
  snapshotDate: string;
  providerCount: number;
  providers: CatalogueProvider[];
}

export interface Sourced<T> {
  value: T;
  source: CapabilitySource;
}

const FIXTURE_PROVEN = new Set(['openai', 'anthropic', 'google', 'openrouter']);

export function validateSnapshot(raw: unknown): CatalogueSnapshot {
  const snap = raw as CatalogueSnapshot;
  if (!snap || typeof snap !== 'object') throw new Error('catalogue: not an object');
  if (typeof snap.snapshotDate !== 'string' || !snap.snapshotDate) {
    throw new Error('catalogue: missing snapshotDate');
  }
  if (!Array.isArray(snap.providers)) throw new Error('catalogue: providers missing');
  for (const p of snap.providers) {
    if (!p || typeof p.id !== 'string' || typeof p.name !== 'string') {
      throw new Error('catalogue: malformed provider entry');
    }
    if (!Array.isArray(p.models)) throw new Error(`catalogue: models missing for ${p.id}`);
  }
  return snap;
}

export const CATALOGUE: CatalogueSnapshot = validateSnapshot(snapshotJson);

export const CATALOGUE_ATTRIBUTION =
  'Provider catalogue snapshot from models.dev (MIT licence), dated ' +
  `${CATALOGUE.snapshotDate}. Full notice: src/catalogue/LICENSE-models.dev.txt.`;

export function listCatalogueProviders(): CatalogueProvider[] {
  return CATALOGUE.providers;
}

export function catalogueProvider(id: string): CatalogueProvider | null {
  return CATALOGUE.providers.find((p) => p.id === id) ?? null;
}

/** Verification tier for a preset id (ei's own proof state, not the snapshot's). */
export function verificationTier(providerId: string): VerificationTier {
  if (FIXTURE_PROVEN.has(providerId)) return 'fixture';
  const p = catalogueProvider(providerId);
  if (p && (p.api || p.doc)) return 'docs';
  return 'unverified';
}

export interface ModelCapabilities {
  toolCall: Sourced<boolean>;
  reasoning: Sourced<boolean>;
  attachment: Sourced<boolean>;
  contextTokens: Sourced<number | null>;
}

/**
 * Capabilities for one catalogue model. Snapshot-derived claims are sourced
 * 'registry'; anything absent stays 'unknown' (never coerced to false).
 */
export function modelCapabilities(
  providerId: string,
  modelId: string,
  userOverrides?: Partial<Record<'toolCall' | 'reasoning' | 'attachment', boolean>>,
): ModelCapabilities {
  const model = catalogueProvider(providerId)?.models.find((m) => m.id === modelId);
  const pick = (
    key: 'toolCall' | 'reasoning' | 'attachment',
    fromRegistry: boolean | undefined,
  ): Sourced<boolean> => {
    if (userOverrides && key in userOverrides) {
      return { value: Boolean(userOverrides[key]), source: 'user' };
    }
    if (fromRegistry === undefined) return { value: false, source: 'unknown' };
    return { value: fromRegistry, source: 'registry' };
  };
  return {
    toolCall: pick('toolCall', model?.tool_call),
    reasoning: pick('reasoning', model?.reasoning),
    attachment: pick('attachment', model?.attachment),
    contextTokens: model
      ? { value: model.context, source: 'registry' }
      : { value: null, source: 'unknown' },
  };
}
