/**
 * Brain v1 record shapes — see docs/ei/BRAIN_SPEC.md and FOUNDER_MVP_v2 §4/§7.
 *
 * A record is never edited. What changes is its status, and that change is a new
 * event appended to the log (see store.ts). The shapes here are the view that
 * the log derives, so anything that reads memory never has to understand events.
 */

export type RecordKind = 'decision' | 'failure' | 'constraint';
export type RecordStatus = 'proposed' | 'active' | 'superseded' | 'retracted';
export type Confidence = 'low' | 'medium' | 'high';
export type CreatedBy = 'owner' | 'agent';

export interface Provenance {
  /** Trace event ids that recorded the conversation or tool result behind it. */
  traceIds: string[];
  /** Typed evidence refs: file:path#Lx-Ly | commit:sha | test:id | device:id | utterance:id. */
  evidenceRefs: string[];
  sourceUtteranceId?: string | null;
}

export interface BrainRecord {
  id: string;
  kind: RecordKind;
  title: string;
  text: string;
  /** Workspace root uri, or 'global' when the record is not tied to one. */
  workspace: string;
  /** 'global' | 'project' | 'file:<path>' | 'module:<name>'. */
  scope: string;
  status: RecordStatus;
  confidence: Confidence;
  provenance: Provenance;
  createdBy: CreatedBy;
  supersedes: string | null;
  tags: string[];
  /** Decisions only: a principle feeds Project DNA. */
  principle: boolean;
  createdAt: string;
  updatedAt: string;
  /** Failure records (spec §4.2). */
  symptoms?: string[];
  rootCause?: string;
  fix?: string;
  regressionTest?: string;
  recurrenceCount?: number;
  lastSeen?: string;
  /** Constraint records: 'owner_statement' | a decision id. */
  source?: string;
  /** Set when a record was stored at low confidence for lack of evidence. */
  unverified?: boolean;
}

export type BrainEventType = 'propose' | 'confirm' | 'supersede' | 'retract' | 'delete';

export interface BrainEventBase {
  seq: number;
  ts: string;
  type: BrainEventType;
}

export interface ProposeEvent extends BrainEventBase {
  type: 'propose';
  record: BrainRecord;
}

export interface ConfirmEvent extends BrainEventBase {
  type: 'confirm';
  id: string;
  actor: CreatedBy;
  /** Provenance the owner added while confirming. */
  evidenceRefs?: string[];
  confidence?: Confidence;
}

export interface SupersedeEvent extends BrainEventBase {
  type: 'supersede';
  id: string;
  by: string;
}

export interface RetractEvent extends BrainEventBase {
  type: 'retract';
  id: string;
  reason?: string;
}

export interface DeleteEvent extends BrainEventBase {
  type: 'delete';
  id: string;
}

export type BrainEvent = ProposeEvent | ConfirmEvent | SupersedeEvent | RetractEvent | DeleteEvent;

export interface BrainStats {
  total: number;
  byKind: Record<string, number>;
  byStatus: Record<string, number>;
  proposed: number;
  active: number;
  deleted: number;
  logLength: number;
}

export interface BrainLoadState {
  /** Why the store is not fully trusted, or null when it loaded cleanly. */
  corruptReason: string | null;
  /** Events that could not be parsed and were skipped (kept as raw lines). */
  droppedEvents: number;
  migratedFrom: number | null;
  schemaVersion: number;
}
