/**
 * Brain store — append-only event log, derived record view.
 *
 * Invariants (docs/ei/BRAIN_SPEC.md §2): the log is never rewritten; a record is
 * never edited, only superseded or retracted; an active record always has
 * provenance; everything is redacted before it is stored; nothing is stored
 * without consent; a corrupt store fails open to an empty brain.
 */

import { redact } from '../agent/traces';
import { mayPromote } from './gate';
import type {
  BrainEvent,
  BrainLoadState,
  BrainRecord,
  BrainStats,
  Confidence,
  CreatedBy,
  Provenance,
  RecordKind,
} from './types';

export const BRAIN_STORAGE_KEY = 'ei.brain.v1';
export const BRAIN_SCHEMA_VERSION = 1;

export type ConsentState = 'granted' | 'denied' | 'unset';

export interface BrainStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

/** localStorage in the app, memory in a node test run (same contract). */
export function defaultBrainStorage(): BrainStorage {
  const mem = new Map<string, string>();
  return {
    get(key) {
      if (typeof localStorage !== 'undefined') return localStorage.getItem(key);
      return mem.get(key) ?? null;
    },
    set(key, value) {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
      else mem.set(key, value);
    },
    remove(key) {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      else mem.delete(key);
    },
  };
}

export interface ProposeInput {
  kind: RecordKind;
  title: string;
  text: string;
  workspace?: string;
  scope?: string;
  confidence?: Confidence;
  provenance?: Partial<Provenance>;
  createdBy?: CreatedBy;
  supersedes?: string | null;
  tags?: string[];
  principle?: boolean;
  symptoms?: string[];
  rootCause?: string;
  fix?: string;
  regressionTest?: string;
  source?: string;
}

export interface BrainStoreOptions {
  storage?: BrainStorage;
  now?: () => Date;
  consent?: () => ConsentState;
  /** Ids of evidence that exist in this workspace (used by confirm). */
  evidenceExists?: (ref: string) => boolean;
}

export type WriteResult<T> = { ok: true; value: T } | { ok: false; reason: string };

const KIND_PREFIX: Record<RecordKind, string> = {
  decision: 'dec',
  failure: 'fail',
  constraint: 'con',
};

function blankRecord(id: string, input: ProposeInput, ts: string): BrainRecord {
  return {
    id,
    kind: input.kind,
    title: input.title,
    text: input.text,
    workspace: input.workspace ?? 'global',
    scope: input.scope ?? 'project',
    status: 'proposed',
    confidence: input.confidence ?? 'low',
    provenance: {
      traceIds: [...(input.provenance?.traceIds ?? [])],
      evidenceRefs: [...(input.provenance?.evidenceRefs ?? [])],
      sourceUtteranceId: input.provenance?.sourceUtteranceId ?? null,
    },
    createdBy: input.createdBy ?? 'agent',
    supersedes: input.supersedes ?? null,
    tags: [...(input.tags ?? [])],
    principle: input.principle ?? false,
    createdAt: ts,
    updatedAt: ts,
    unverified: (input.confidence ?? 'low') === 'low',
  };
}

export class BrainStore {
  private events: BrainEvent[] = [];
  private log: BrainLoadState = {
    corruptReason: null,
    droppedEvents: 0,
    migratedFrom: null,
    schemaVersion: BRAIN_SCHEMA_VERSION,
  };
  private readonly storage: BrainStorage;
  private readonly now: () => Date;
  private readonly consent: () => ConsentState;
  private readonly evidenceExists?: (ref: string) => boolean;
  private deleteListeners: ((id: string) => void)[] = [];
  private readonly listeners = new Set<() => void>();

  /**
   * G3: synchronous change notification, fired once per persisted write
   * (every append ends in persist()). Subscriber errors are isolated.
   * (supersede() appends twice — propose + supersede events — so it
   * notifies twice; that is per-write, by design.)
   */
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify(): void {
    for (const fn of [...this.listeners]) {
      try {
        fn();
      } catch {
        /* isolate subscriber errors from the store */
      }
    }
  }

  constructor(opts: BrainStoreOptions = {}) {
    this.storage = opts.storage ?? defaultBrainStorage();
    this.now = opts.now ?? (() => new Date());
    this.consent = opts.consent ?? (() => 'granted');
    this.evidenceExists = opts.evidenceExists;
    this.load();
  }

  // ---------------------------------------------------------------- loading

  private load(): void {
    const raw = this.storage.get(BRAIN_STORAGE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as { version?: number; events?: BrainEvent[] };
      const version = typeof parsed.version === 'number' ? parsed.version : 0;
      if (version > BRAIN_SCHEMA_VERSION) {
        this.log.corruptReason = `store schema v${version} is newer than this build (v${BRAIN_SCHEMA_VERSION}); memory left empty`;
        return;
      }
      const events = Array.isArray(parsed.events) ? parsed.events : [];
      // Drop anything that is not a well-formed event rather than trusting it.
      const clean: BrainEvent[] = [];
      let dropped = 0;
      for (const e of events) {
        if (e && typeof e === 'object' && typeof e.seq === 'number' && typeof e.type === 'string') {
          clean.push(e);
        } else {
          dropped += 1;
        }
      }
      this.events = clean.sort((a, b) => a.seq - b.seq);
      this.log.droppedEvents = dropped;
      if (dropped) this.log.corruptReason = `${dropped} unreadable event(s) skipped`;
      if (version < BRAIN_SCHEMA_VERSION) {
        this.log.migratedFrom = version;
        this.persist();
      }
    } catch (err) {
      this.events = [];
      this.log.corruptReason = `store unreadable: ${(err as Error).message}`;
    }
  }

  private persist(): void {
    this.storage.set(
      BRAIN_STORAGE_KEY,
      JSON.stringify({ version: BRAIN_SCHEMA_VERSION, events: this.events }),
    );
    this.notify();
  }

  private nextSeq(): number {
    return this.events.reduce((max, e) => Math.max(max, e.seq), 0) + 1;
  }

  private ts(): string {
    return this.now().toISOString();
  }

  private append(event: Omit<BrainEvent, 'seq' | 'ts'>): BrainEvent {
    const full = { ...event, seq: this.nextSeq(), ts: this.ts() } as BrainEvent;
    this.events.push(full);
    this.persist();
    return full;
  }

  // ----------------------------------------------------------------- writes

  private redactInput(input: ProposeInput): ProposeInput {
    const clean = redact(input) as { value: ProposeInput };
    return clean.value;
  }

  /** Agent or owner proposes a record. It is not active until confirmed. */
  propose(input: ProposeInput): WriteResult<BrainRecord> {
    if (this.consent() !== 'granted') {
      return { ok: false, reason: 'memory consent is not granted; nothing was recorded' };
    }
    if (!input.title?.trim() || !input.text?.trim()) {
      return { ok: false, reason: 'a record needs a title and a text' };
    }
    const clean = this.redactInput(input);
    const seqs = this.events
      .filter((e): e is Extract<BrainEvent, { type: 'propose' }> => e.type === 'propose')
      .map((e) => Number(e.record.id.split('-')[1]) || 0);
    const id = `${KIND_PREFIX[clean.kind]}-${String((seqs.length ? Math.max(...seqs) : 0) + 1).padStart(4, '0')}`;
    const record = blankRecord(id, clean, this.ts());
    this.append({ type: 'propose', record } as Omit<BrainEvent, 'seq' | 'ts'>);
    return { ok: true, value: record };
  }

  /**
   * Owner confirms a proposal (gate G1/G2). Low confidence may stand without
   * evidence but stays flagged unverified; medium/high need one resolvable ref.
   */
  confirm(
    id: string,
    opts: { actor?: CreatedBy; confidence?: Confidence; evidenceRefs?: string[] } = {},
  ): WriteResult<BrainRecord> {
    const record = this.get(id);
    if (!record) return { ok: false, reason: `no record ${id}` };
    if (record.status !== 'proposed') {
      return { ok: false, reason: `record ${id} is ${record.status}; only a proposal can be confirmed` };
    }
    const evidenceRefs = [...record.provenance.evidenceRefs, ...(opts.evidenceRefs ?? [])];
    const confidence = opts.confidence ?? record.confidence;
    const promotion = mayPromote({
      confidence,
      evidenceRefs,
      hasTraceOrUtterance:
        record.provenance.traceIds.length > 0 || Boolean(record.provenance.sourceUtteranceId),
    });
    if (!promotion.ok) return { ok: false, reason: promotion.problems.join('; ') };
    if (this.evidenceExists) {
      const missing = evidenceRefs.filter((r) => !this.evidenceExists!(r));
      if (missing.length) return { ok: false, reason: `evidence does not resolve: ${missing.join(', ')}` };
    }
    this.append({
      type: 'confirm',
      id,
      actor: opts.actor ?? 'owner',
      evidenceRefs,
      confidence,
    } as Omit<BrainEvent, 'seq' | 'ts'>);
    return { ok: true, value: this.get(id)! };
  }

  /** Replacing a record means proposing a new one that names the old id. */
  supersede(oldId: string, input: ProposeInput): WriteResult<BrainRecord> {
    const old = this.get(oldId);
    if (!old) return { ok: false, reason: `no record ${oldId}` };
    const made = this.propose({ ...input, supersedes: oldId, kind: input.kind ?? old.kind });
    if (!made.ok) return made;
    this.append({ type: 'supersede', id: oldId, by: made.value.id } as Omit<BrainEvent, 'seq' | 'ts'>);
    return { ok: true, value: this.get(made.value.id)! };
  }

  retract(id: string, reason?: string): WriteResult<BrainRecord> {
    const record = this.get(id);
    if (!record) return { ok: false, reason: `no record ${id}` };
    if (record.status === 'retracted') return { ok: true, value: record };
    this.append({ type: 'retract', id, reason } as Omit<BrainEvent, 'seq' | 'ts'>);
    return { ok: true, value: this.get(id)! };
  }

  /** Forget: the record leaves the store, the graph and DNA via listeners. */
  remove(id: string): WriteResult<null> {
    if (!this.get(id)) return { ok: false, reason: `no record ${id}` };
    this.append({ type: 'delete', id } as Omit<BrainEvent, 'seq' | 'ts'>);
    for (const fn of this.deleteListeners) fn(id);
    return { ok: true, value: null };
  }

  onDelete(fn: (id: string) => void): () => void {
    this.deleteListeners.push(fn);
    return () => {
      this.deleteListeners = this.deleteListeners.filter((f) => f !== fn);
    };
  }

  // ----------------------------------------------------------------- reads

  /** Current view: one record per propose event, with its latest state applied. */
  records(opts: { includeHistory?: boolean } = {}): BrainRecord[] {
    const byId = new Map<string, BrainRecord>();
    const order: string[] = [];
    const deleted = new Set<string>();

    for (const event of this.events) {
      if (event.type === 'propose') {
        byId.set(event.record.id, { ...event.record, provenance: { ...event.record.provenance } });
        order.push(event.record.id);
        continue;
      }
      const target = byId.get(event.id);
      if (!target) continue;
      if (event.type === 'confirm') {
        target.status = 'active';
        target.confidence = event.confidence ?? target.confidence;
        target.unverified = target.confidence === 'low' && target.provenance.evidenceRefs.length === 0;
        if (event.evidenceRefs?.length) {
          const merged = new Set([...target.provenance.evidenceRefs, ...event.evidenceRefs]);
          target.provenance.evidenceRefs = [...merged];
        }
        target.updatedAt = event.ts;
      } else if (event.type === 'supersede') {
        target.status = 'superseded';
        target.updatedAt = event.ts;
      } else if (event.type === 'retract') {
        target.status = 'retracted';
        target.updatedAt = event.ts;
      } else if (event.type === 'delete') {
        deleted.add(event.id);
      }
    }
    return order
      .filter((id) => !deleted.has(id))
      .map((id) => byId.get(id)!)
      .filter((r) => opts.includeHistory || r.status !== 'superseded');
  }

  get(id: string): BrainRecord | undefined {
    return this.records({ includeHistory: true }).find((r) => r.id === id);
  }

  active(): BrainRecord[] {
    return this.records().filter((r) => r.status === 'active');
  }

  stats(): BrainStats {
    const all = this.records({ includeHistory: true });
    const byKind: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    for (const r of all) {
      byKind[r.kind] = (byKind[r.kind] ?? 0) + 1;
      byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    }
    return {
      total: all.length,
      byKind,
      byStatus,
      proposed: byStatus.proposed ?? 0,
      active: byStatus.active ?? 0,
      deleted: this.events.filter((e) => e.type === 'delete').length,
      logLength: this.events.length,
    };
  }

  loadState(): BrainLoadState {
    return { ...this.log };
  }

  /** Raw log, for snapshots and tests. Never mutated by callers. */
  exportEvents(): BrainEvent[] {
    return this.events.map((e) => JSON.parse(JSON.stringify(e)) as BrainEvent);
  }

  /** Replace the log (import path). The caller is responsible for chain checks. */
  replaceEvents(events: BrainEvent[]): void {
    this.events = [...events].sort((a, b) => a.seq - b.seq);
    this.persist();
  }
}

export function openBrain(opts: BrainStoreOptions = {}): BrainStore {
  return new BrainStore(opts);
}
