/**
 * Evidence gate — spec §4.4, G1–G6, as deterministic code.
 *
 * It answers three questions and nothing else: is this evidence ref well formed,
 * may this record be active at this confidence, and does an answer's claim carry
 * the citation it needs. No model judges another model here.
 */

import type { BrainRecord, Confidence } from './types';

export type EvidenceRefKind = 'file' | 'commit' | 'test' | 'device' | 'utterance';

export interface ParsedRef {
  kind: EvidenceRefKind;
  value: string;
  lineStart?: number;
  lineEnd?: number;
}

export interface GateResult {
  ok: boolean;
  /** Human-readable reasons, one per failed rule. */
  problems: string[];
  /** The refs that parsed, in input order. */
  valid: ParsedRef[];
  /** Refs that did not parse — these never count as evidence. */
  rejected: string[];
}

const SHA = /^[0-9a-f]{7,40}$/;
const SAFE_REL = /^(?!\/)(?!.*\.\.(\/|$))[^\u0000]+$/;

/** Parses one typed evidence ref. Returns null when it is malformed. */
export function parseEvidenceRef(ref: string): ParsedRef | null {
  if (typeof ref !== 'string') return null;
  const raw = ref.trim();
  if (!raw) return null;

  if (raw.startsWith('file:')) {
    const body = raw.slice(5);
    const [path, range] = body.split('#');
    if (!path || !SAFE_REL.test(path)) return null;
    if (!range) return { kind: 'file', value: path };
    const m = /^L(\d+)(?:-L?(\d+))?$/.exec(range);
    if (!m) return null;
    const start = Number(m[1]);
    const end = m[2] ? Number(m[2]) : start;
    if (!Number.isFinite(start) || start < 1 || end < start) return null;
    return { kind: 'file', value: path, lineStart: start, lineEnd: end };
  }
  if (raw.startsWith('commit:')) {
    const sha = raw.slice(7).trim();
    return SHA.test(sha) ? { kind: 'commit', value: sha } : null;
  }
  for (const kind of ['test', 'device', 'utterance'] as const) {
    const prefix = `${kind}:`;
    if (raw.startsWith(prefix)) {
      const value = raw.slice(prefix.length).trim();
      if (!value || /\s/.test(value)) return null;
      return { kind, value };
    }
  }
  return null;
}

/** G1/G2: low confidence may stand alone; medium and high need a resolvable ref. */
export function checkEvidence(refs: string[], confidence: Confidence): GateResult {
  const valid: ParsedRef[] = [];
  const rejected: string[] = [];
  for (const ref of refs ?? []) {
    const parsed = parseEvidenceRef(ref);
    if (parsed) valid.push(parsed);
    else rejected.push(String(ref));
  }
  const problems: string[] = [];
  if (rejected.length) problems.push(`${rejected.length} evidence ref(s) are not resolvable`);
  if (confidence !== 'low' && valid.length === 0) {
    problems.push(`confidence "${confidence}" needs at least one resolvable evidence ref (G2)`);
  }
  return { ok: problems.length === 0, problems, valid, rejected };
}

/** G3: an asserting sentence must cite a record id, and each cited id must be active. */
export interface ClaimCheck {
  text: string;
  citations: string[];
  records: Pick<BrainRecord, 'id' | 'status'>[];
  /** Tool results available in this turn, keyed by evidence id (e.g. 'test:abc'). */
  evidenceIds?: string[];
}

export interface ClaimResult {
  ok: boolean;
  /** Sentences that assert a state without a live citation; shown as UNVERIFIED. */
  unverifiedSentences: string[];
  /** Citations that do not exist or are not active (G4). */
  deadCitations: string[];
}

const ASSERTION =
  /\b(fixed|fixes|done|complete|completed|passes|passing|tests? pass(?:es)?|works|verified|shipped|implements?|resolved)\b/i;
const SENTENCE_SPLIT = /(?<=[.!?])\s+/;

export function checkClaim(claim: ClaimCheck): ClaimResult {
  const byId = new Map(claim.records.map((r) => [r.id, r]));
  const dead = claim.citations.filter((id) => byId.get(id)?.status !== 'active');
  const unverified: string[] = [];

  // A success claim is backed either by a citation to a live record or by a
  // tool result from this turn; with neither, the sentence is UNVERIFIED.
  const hasToolEvidence = (claim.evidenceIds ?? []).length > 0;
  for (const sentence of claim.text.split(SENTENCE_SPLIT)) {
    if (!ASSERTION.test(sentence)) continue;
    const cited = claim.citations.some((id) => sentence.includes(id));
    if (!cited && !hasToolEvidence) unverified.push(sentence.trim());
  }

  // A message that asserts nothing is not a claim, so it passes; a message that
  // asserts something passes only when every assertion is backed.
  const ok = unverified.length === 0 && dead.length === 0;
  return { ok, unverifiedSentences: unverified, deadCitations: dead };
}

/**
 * DoD wiring: memory promotion and a run's Definition of Done both ask this
 * before calling anything proven. A record can be promoted only when its
 * provenance survives the gate; a run's "done" claim needs a machine result.
 */
export interface PromotionRequest {
  confidence: Confidence;
  evidenceRefs: string[];
  hasTraceOrUtterance: boolean;
}

export function mayPromote(req: PromotionRequest): GateResult {
  const gate = checkEvidence(req.evidenceRefs, req.confidence);
  if (!req.hasTraceOrUtterance) {
    gate.problems.push('no trace id and no owner utterance id: nothing records where this came from');
    gate.ok = false;
  }
  return gate;
}
