export type Mode = 'ask' | 'debug' | 'build';

export interface PlanStep {
  id: string;
  text: string;
}

export interface Plan {
  title: string;
  rationale: string;
  steps: PlanStep[];
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  text: string;
}

export interface Hunk {
  /** 1-based first line in the original file that this hunk replaces. */
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: string[]; // unified-style: ' ' context, '-' removed, '+' added
}

export interface FileDiff {
  path: string;
  before: string;
  after: string;
  hunks: Hunk[];
  created: boolean;
}

export type WriteStatus = 'proposed' | 'approved' | 'rejected';

export interface ProposedWrite {
  id: string;
  diff: FileDiff;
  status: WriteStatus;
  decidedAt?: string;
}

export type CheckStatus = 'pending' | 'pass' | 'fail' | 'unverified';

export interface DodItem {
  id: string;
  label: string;
  status: CheckStatus;
  detail?: string;
  evidenceId?: string;
}

export type RunPhase =
  | 'idle'
  | 'awaiting_plan'
  | 'running'
  | 'awaiting_write'
  | 'done'
  | 'rejected'
  | 'blocked'
  | 'error';

export interface RunState {
  id: string;
  task: string;
  mode: Mode;
  phase: RunPhase;
  plan?: Plan;
  /** The plan's own decision state, independent of any write decision. */
  planStatus: 'none' | 'approved' | 'rejected';
  /** Provider writes held between plan approval and the write gate. */
  planWrites?: { path: string; content: string }[];
  messages: ChatMessage[];
  writes: ProposedWrite[];
  dod: DodItem[];
  /** Human-readable status. Never claims more than the state proves. */
  statusLine: string;
  error?: string;
  /** Tool results for this turn, always marked untrusted when from the Library. */
  toolResults?: { tool: string; untrusted: boolean; text: string; itemIds?: string[] }[];
  /** Library item ids returned by library_search in this turn (for citations). */
  retrievedIds?: string[];
}

export interface EvidenceEvent {
  id: string;
  type: 'diff-approved' | 'diff-rejected' | 'check-pass' | 'check-fail' | 'plan-approved' | 'plan-rejected';
  at: string;
  detail?: string;
}

export interface ProviderToolCall {
  name: string;
  args: Record<string, unknown>;
}

export interface ProviderReply {
  message: string;
  plan?: Plan;
  writes?: { path: string; content: string }[];
  toolCalls?: ProviderToolCall[];
}
