/**
 * Trace recorder — record-only in E1. No trace is written before consent, no
 * secret may appear in a record, and closed-provider output is never marked
 * trainable. Redaction runs before the record exists, not before display.
 */

export type TraceType =
  | 'provider.request'
  | 'provider.response'
  | 'tool.call'
  | 'tool.result'
  | 'write.gate'
  | 'approval'
  | 'rollback'
  | 'consent.change'
  | 'context.shadow'
  | 'evolution.promote';

export interface TraceRecord {
  id: string;
  ts: string;
  type: TraceType;
  actor: 'agent' | 'user' | 'system';
  payload: Record<string, unknown>;
  redacted: string[];
  result: 'ok' | 'blocked' | 'redacted' | 'error';
  latencyMs?: number;
  trainable: false;
}

export type Consent = 'granted' | 'denied' | 'unset';

const SECRET_KEY = /^(api[_-]?key|authorization|bearer|token|secret|password)$/i;
const SECRET_VALUE = /sk-[A-Za-z0-9-]{8,}|Bearer\s+[A-Za-z0-9._-]{12,}/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export function redactString(input: string): string {
  return input.replace(SECRET_VALUE, '[REDACTED]').replace(EMAIL, '[EMAIL]');
}

/** Deep redaction. Returns the cleaned value plus the names that were touched. */
export function redact(value: unknown, path = ''): { value: unknown; redacted: string[] } {
  const redacted: string[] = [];
  const walk = (v: unknown, key: string): unknown => {
    if (v === null || v === undefined) return v;
    if (typeof v === 'string') {
      if (SECRET_KEY.test(key)) {
        redacted.push(path || key);
        return '[REDACTED]';
      }
      return redactString(v);
    }
    if (Array.isArray(v)) return v.map((item) => walk(item, key));
    if (typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
        if (SECRET_KEY.test(k)) {
          out[k] = '[REDACTED]';
          redacted.push(path ? `${path}.${k}` : k);
        } else {
          out[k] = walk(val, k);
        }
      }
      return out;
    }
    return v;
  };
  return { value: walk(value, path), redacted };
}

export interface TraceSink {
  push(record: TraceRecord): void;
  all(): TraceRecord[];
}

export class MemoryTraceSink implements TraceSink {
  private records: TraceRecord[] = [];
  push(r: TraceRecord) {
    this.records.push(r);
  }
  all() {
    return [...this.records];
  }
}

export class TraceRecorder {
  private seq = 0;
  constructor(
    public consent: Consent,
    private readonly sink: TraceSink = new MemoryTraceSink(),
  ) {}

  get enabled(): boolean {
    return this.consent === 'granted';
  }

  record(
    type: TraceType,
    actor: TraceRecord['actor'],
    payload: Record<string, unknown>,
    result: TraceRecord['result'] = 'ok',
    latencyMs?: number,
  ): TraceRecord | null {
    if (!this.enabled) return null;
    const { value, redacted } = redact(payload);
    const record: TraceRecord = {
      id: `tr-${String(++this.seq).padStart(5, '0')}`,
      ts: new Date().toISOString(),
      type,
      actor,
      payload: value as Record<string, unknown>,
      redacted,
      result: redacted.length ? 'redacted' : result,
      latencyMs,
      trainable: false,
    };
    this.sink.push(record);
    return record;
  }

  all(): TraceRecord[] {
    return this.sink.all();
  }

  withdraw(): void {
    this.consent = 'denied';
    this.sink.all().forEach((r) => void r); // sink clearing is the host's job
  }
}
