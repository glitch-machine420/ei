import type { Mode, ProviderReply, ProviderToolCall } from '../types';
import type { ModelInfo, ProviderAdapter, ProviderCapabilities } from './provider';
import { EiKeys, nativeErrorCode, type StreamEvent } from './keys';
import { modelsRequest, redact } from './registry';
import { validateProvider, type HttpClient } from './validate';
import { BudgetExceededError, isBudgetError, type BudgetGovernor } from './budget';
import type { ProviderKind } from './registry';

/**
 * Real provider adapter (V3). One ProviderAdapter implementation driven by a
 * dialect (OpenAI chat/SSE, OpenAI Responses/SSE, Anthropic Messages/SSE,
 * Gemini streaming/SSE) over the native transport, so keys never enter JS
 * and cleartext rules are enforced natively. Tests inject a fake transport;
 * the device proof uses the local fake server over `adb reverse` (twin).
 *
 * Reply contract (shared with MockProvider): the model is asked to answer in
 * prose plus an optional fenced ```json block carrying {plan, writes}. Tool
 * calls (library_search only, enforced by the run loop) come through the
 * APIs' native tool mechanisms, never from prose.
 */

export type Dialect = 'openai-chat' | 'openai-responses' | 'anthropic-messages' | 'gemini';

export function dialectForKind(kind: ProviderKind): Dialect {
  switch (kind) {
    case 'anthropic':
      return 'anthropic-messages';
    case 'gemini':
      return 'gemini';
    default:
      return 'openai-chat';
  }
}

export interface StreamRequestSpec {
  url: string;
  body: string;
  keyHeaderName: string;
  keyHeaderPrefix: string;
  headers: Record<string, string>;
  timeoutMs: number;
}

export interface StreamTransport {
  /** Streams lines; resolves with HTTP status. Rejects with coded errors. */
  stream(
    streamId: string,
    req: StreamRequestSpec & { providerId: string },
    onLine: (line: string) => void,
  ): Promise<{ status: number }>;
  cancel(streamId: string): Promise<void>;
}

export class ProviderHttpError extends Error {
  readonly code = 'network';
  constructor(
    readonly state: string,
    readonly httpStatus: number | null,
    message: string,
  ) {
    super(message);
    this.name = 'ProviderHttpError';
  }
}

export class CancelledError extends Error {
  readonly code = 'cancelled';
  constructor() {
    super('cancelled');
    this.name = 'CancelledError';
  }
}

let streamSeq = 0;

export class NativeStreamTransport implements StreamTransport {
  private listenerReady: Promise<unknown> | null = null;

  private ensureListener(): Promise<unknown> {
    if (!this.listenerReady) {
      this.listenerReady = EiKeys.addListener('httpStreamEvent', () => undefined).catch(() => null);
    }
    return this.listenerReady;
  }

  async stream(
    streamId: string,
    req: StreamRequestSpec & { providerId: string },
    onLine: (line: string) => void,
    onHead?: (status: number) => void,
  ): Promise<{ status: number }> {
    await this.ensureListener();
    return new Promise((resolve, reject) => {
      let settled = false;
      const handler = (e: StreamEvent) => {
        if (e.streamId !== streamId || settled) return;
        if (e.type === 'head') {
          onHead?.(e.status ?? 0);
        } else if (e.type === 'line') {
          onLine(e.line ?? '');
        } else if (e.type === 'done') {
          settled = true;
          cleanup();
          resolve({ status: e.status ?? 200 });
        } else if (e.type === 'error') {
          settled = true;
          cleanup();
          const err = new Error(e.message ?? 'stream error') as Error & { code?: string };
          err.code = e.code ?? 'network';
          reject(err);
        }
      };
      const handle = EiKeys.addListener('httpStreamEvent', handler);
      const cleanup = () => {
        void handle.then((h) => {
          const rm = (h as { remove?: () => void } | null)?.remove;
          if (typeof rm === 'function') rm.call(h);
        }).catch(() => undefined);
      };
      EiKeys.httpStream({ ...req, streamId }).catch((e) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(e instanceof Error ? e : new Error(String(e)));
      });
    });
  }

  async cancel(streamId: string): Promise<void> {
    try {
      await EiKeys.httpStreamCancel({ streamId });
    } catch {
      /* already gone */
    }
  }
}

const LIBRARY_TOOL_OPENAI = {
  type: 'function',
  function: {
    name: 'library_search',
    description:
      'Search the owner library (saved pages) read-only by keywords. Returns excerpts with citations. Use when the task may be answered from saved sources.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string' }, topK: { type: 'number' } },
      required: ['query'],
    },
  },
};

const SYSTEM_PROMPT = [
  'You are ei, a careful on-device agent. Answer the user task.',
  'Keep the prose reply short and specific.',
  'If (and only if) you propose work that changes files, append ONE fenced ```json block:',
  '{"plan":{"title":"...","rationale":"...","steps":[{"id":"s1","text":"..."}]},"writes":[{"path":"relative/path.txt","content":"..."}]}',
  'Paths must be relative and inside the workspace. Never claim a write happened; writes stay proposed until approved.',
  'Use the library_search tool when saved sources may help; never invent sources.',
].join('\n');

export interface RealProviderOptions {
  kind: ProviderKind;
  baseUrl: string;
  keyRef: string;
  model: string;
  dialect?: Dialect;
  transport?: StreamTransport;
  budget?: BudgetGovernor;
  timeoutMs?: number;
  retries?: number;
  sleep?: (ms: number) => Promise<void>;
  httpClient?: HttpClient;
}

interface Accum {
  text: string;
  toolCalls: Map<number, { id: string; name: string; args: string }>;
  usage: { input: number; output: number } | null;
  errorText: string;
}

export class RealProvider implements ProviderAdapter {
  readonly id: string;
  readonly label: string;
  lastUsage: { input: number; output: number; estimated: boolean } | null = null;
  private readonly dialect: Dialect;
  private readonly transport: StreamTransport;
  private activeStreamId: string | null = null;
  private cancelled = false;

  constructor(private readonly opts: RealProviderOptions) {
    this.id = opts.kind;
    this.label = `real (${opts.kind})`;
    this.dialect = opts.dialect ?? dialectForKind(opts.kind);
    this.transport = opts.transport ?? new NativeStreamTransport();
  }

  async cancelActive(): Promise<void> {
    this.cancelled = true;
    if (this.activeStreamId) await this.transport.cancel(this.activeStreamId);
  }

  async validateKey(_key: string): Promise<{ ok: boolean; detail: string }> {
    const out = await validateProvider(
      { kind: this.opts.kind, baseUrl: this.opts.baseUrl, keyRef: this.opts.keyRef },
      this.opts.httpClient ?? defaultHttpClient,
    );
    return { ok: out.report.state === 'valid', detail: out.report.message };
  }

  async listModels(_key: string): Promise<ModelInfo[]> {
    const out = await validateProvider(
      { kind: this.opts.kind, baseUrl: this.opts.baseUrl, keyRef: this.opts.keyRef },
      this.opts.httpClient ?? defaultHttpClient,
    );
    return out.models.map((m) => ({ id: m.id, label: m.label ?? m.id, contextTokens: 0 }));
  }

  async capabilities(): Promise<ProviderCapabilities> {
    return { text: true, image: false, stt: false };
  }

  private buildRequest(task: string): StreamRequestSpec {
    const { kind, baseUrl, model } = this.opts;
    const spec = modelsRequest(kind, baseUrl);
    const base = spec.url.replace(/\/models$/, '').replace(/\/v1beta\/models$/, '').replace(/\/v1\/models$/, '');
    const root =
      this.dialect === 'anthropic-messages'
        ? base.replace(/\/v1$/, '')
        : this.dialect === 'gemini'
          ? base.replace(/\/v1beta$/, '')
          : base;
    const timeoutMs = this.opts.timeoutMs ?? 60000;
    const common = {
      keyHeaderName: spec.keyHeader.name,
      keyHeaderPrefix: spec.keyHeader.prefix,
      headers: { ...spec.headers },
      timeoutMs,
    };
    switch (this.dialect) {
      case 'anthropic-messages':
        return {
          ...common,
          url: `${root}/v1/messages`,
          body: JSON.stringify({
            model,
            max_tokens: 4096,
            stream: true,
            system: SYSTEM_PROMPT,
            messages: [{ role: 'user', content: task }],
            tools: [
              {
                name: 'library_search',
                description: LIBRARY_TOOL_OPENAI.function.description,
                input_schema: LIBRARY_TOOL_OPENAI.function.parameters,
              },
            ],
          }),
        };
      case 'gemini':
        return {
          ...common,
          url: `${root}/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ role: 'user', parts: [{ text: task }] }],
            tools: [
              {
                functionDeclarations: [
                  {
                    name: 'library_search',
                    description: LIBRARY_TOOL_OPENAI.function.description,
                    parameters: LIBRARY_TOOL_OPENAI.function.parameters,
                  },
                ],
              },
            ],
          }),
        };
      case 'openai-responses':
        return {
          ...common,
          url: `${root}/responses`,
          body: JSON.stringify({
            model,
            instructions: SYSTEM_PROMPT,
            input: task,
            stream: true,
            tools: [
              {
                type: 'function',
                name: 'library_search',
                description: LIBRARY_TOOL_OPENAI.function.description,
                parameters: LIBRARY_TOOL_OPENAI.function.parameters,
              },
            ],
          }),
        };
      default:
        return {
          ...common,
          url: `${root}/chat/completions`,
          body: JSON.stringify({
            model,
            stream: true,
            stream_options: { include_usage: true },
            messages: [
              { role: 'system', content: SYSTEM_PROMPT },
              { role: 'user', content: task },
            ],
            tools: [LIBRARY_TOOL_OPENAI],
          }),
        };
    }
  }

  private parseLine(acc: Accum, raw: string): void {
    const line = raw.trim();
    if (!line.startsWith('data:')) return;
    const data = line.slice(5).trim();
    if (data === '[DONE]') return;
    let obj: Record<string, unknown>;
    try {
      obj = JSON.parse(data) as Record<string, unknown>;
    } catch {
      return;
    }
    const appendText = (t: string) => {
      acc.text += t;
    };
    const addTool = (idx: number, id: string, name: string, argsDelta: string) => {
      const cur = acc.toolCalls.get(idx) ?? { id, name, args: '' };
      if (id) cur.id = id;
      if (name) cur.name = name;
      cur.args += argsDelta;
      acc.toolCalls.set(idx, cur);
    };
    switch (this.dialect) {
      case 'openai-chat': {
        const choices = obj.choices as Array<Record<string, unknown>> | undefined;
        const delta = (choices?.[0]?.delta ?? {}) as Record<string, unknown>;
        if (typeof delta.content === 'string') appendText(delta.content);
        const tcs = delta.tool_calls as Array<Record<string, unknown>> | undefined;
        if (Array.isArray(tcs)) {
          for (const tc of tcs) {
            const fn = (tc.function ?? {}) as Record<string, unknown>;
            addTool(
              typeof tc.index === 'number' ? tc.index : acc.toolCalls.size,
              typeof tc.id === 'string' ? tc.id : '',
              typeof fn.name === 'string' ? fn.name : '',
              typeof fn.arguments === 'string' ? fn.arguments : '',
            );
          }
        }
        const usage = obj.usage as Record<string, unknown> | undefined;
        if (usage) {
          acc.usage = {
            input: typeof usage.prompt_tokens === 'number' ? usage.prompt_tokens : 0,
            output: typeof usage.completion_tokens === 'number' ? usage.completion_tokens : 0,
          };
        }
        break;
      }
      case 'openai-responses': {
        const type = typeof obj.type === 'string' ? obj.type : '';
        if (type === 'response.output_text.delta' && typeof obj.delta === 'string') {
          appendText(obj.delta);
        } else if (type === 'response.function_call_arguments.delta' && typeof obj.delta === 'string') {
          const idx = typeof obj.output_index === 'number' ? obj.output_index : 0;
          addTool(idx, '', '', obj.delta);
        } else if (type === 'response.output_item.added') {
          const item = (obj.item ?? {}) as Record<string, unknown>;
          if (item.type === 'function_call') {
            const idx = typeof obj.output_index === 'number' ? obj.output_index : 0;
            addTool(
              idx,
              typeof item.call_id === 'string' ? item.call_id : '',
              typeof item.name === 'string' ? item.name : '',
              typeof item.arguments === 'string' ? item.arguments : '',
            );
          }
        } else if (type === 'response.completed') {
          const usage = (obj.response as Record<string, unknown> | undefined)?.usage as
            | Record<string, unknown>
            | undefined;
          if (usage) {
            acc.usage = {
              input: typeof usage.input_tokens === 'number' ? usage.input_tokens : 0,
              output: typeof usage.output_tokens === 'number' ? usage.output_tokens : 0,
            };
          }
        }
        break;
      }
      case 'anthropic-messages': {
        const type = typeof obj.type === 'string' ? obj.type : '';
        const delta = (obj.delta ?? {}) as Record<string, unknown>;
        if (type === 'content_block_start' && delta.type === 'tool_use') {
          const idx = typeof obj.index === 'number' ? obj.index : acc.toolCalls.size;
          addTool(idx, typeof delta.id === 'string' ? delta.id : '', typeof delta.name === 'string' ? delta.name : '', '');
        } else if (type === 'content_block_delta') {
          if (delta.type === 'text_delta' && typeof delta.text === 'string') appendText(delta.text);
          if (delta.type === 'input_json_delta' && typeof delta.partial_json === 'string') {
            const idx = typeof obj.index === 'number' ? obj.index : 0;
            addTool(idx, '', '', delta.partial_json);
          }
        } else if (type === 'message_start') {
          const usage = ((obj.message as Record<string, unknown> | undefined)?.usage ?? {}) as Record<string, unknown>;
          acc.usage = {
            input: typeof usage.input_tokens === 'number' ? usage.input_tokens : 0,
            output: acc.usage?.output ?? 0,
          };
        } else if (type === 'message_delta') {
          const usage = (delta.usage ?? obj.usage ?? {}) as Record<string, unknown>;
          if (typeof usage.output_tokens === 'number') {
            acc.usage = { input: acc.usage?.input ?? 0, output: usage.output_tokens };
          }
        }
        break;
      }
      case 'gemini': {
        const candidates = obj.candidates as Array<Record<string, unknown>> | undefined;
        const parts = ((candidates?.[0]?.content as Record<string, unknown> | undefined)?.parts ?? []) as Array<
          Record<string, unknown>
        >;
        for (const part of parts) {
          if (typeof part.text === 'string') appendText(part.text);
          const fn = part.functionCall as Record<string, unknown> | undefined;
          if (fn && typeof fn.name === 'string') {
            const idx = acc.toolCalls.size;
            acc.toolCalls.set(idx, {
              id: `gemini-${idx}`,
              name: fn.name,
              args: JSON.stringify(fn.args ?? {}),
            });
          }
        }
        const usage = obj.usageMetadata as Record<string, unknown> | undefined;
        if (usage) {
          acc.usage = {
            input: typeof usage.promptTokenCount === 'number' ? usage.promptTokenCount : 0,
            output: typeof usage.candidatesTokenCount === 'number' ? usage.candidatesTokenCount : 0,
          };
        }
        break;
      }
    }
  }

  async respond(req: { task: string; mode: Mode; context?: string }): Promise<ProviderReply> {
    const budget = this.opts.budget;
    budget?.beginTask();
    try {
      await budget?.assertWithinBudget();
    } catch (e) {
      if (isBudgetError(e)) throw e;
      throw e;
    }
    const spec = this.buildRequest(req.context ? `${req.task}\n\n${req.context}` : req.task);
    const retries = this.opts.retries ?? 2;
    const sleep = this.opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
    let lastErr: unknown = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      if (this.cancelled) throw new CancelledError();
      this.cancelled = false;
      const streamId = `real-${++streamSeq}`;
      this.activeStreamId = streamId;
      const acc: Accum = { text: '', toolCalls: new Map(), usage: null, errorText: '' };
      let receivedBytes = 0;
      try {
        const headHolder: { status: number } = { status: 0 };
        const onLine = (line: string) => {
          receivedBytes += line.length;
          if (headHolder.status >= 200 && headHolder.status < 300) this.parseLine(acc, line);
          else acc.errorText += `${line}\n`;
        };
        const onHead = (status: number) => {
          headHolder.status = status;
        };
        const timeoutMs = spec.timeoutMs;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeoutPromise = new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            // Abort the native stream so a hung socket cannot linger.
            void this.transport.cancel(streamId);
            reject(Object.assign(new Error('timeout'), { code: 'timeout' }));
          }, timeoutMs);
        });
        const result = await Promise.race([
          (this.transport.stream as (
            id: string,
            r: StreamRequestSpec & { providerId: string },
            l: (line: string) => void,
            h?: (s: number) => void,
          ) => Promise<{ status: number }>).call(this.transport, streamId, { ...spec, providerId: this.opts.keyRef }, onLine, onHead),
          timeoutPromise,
        ]).finally(() => {
          if (timer) clearTimeout(timer);
        });
        const status = result.status || headHolder.status;
        if (status >= 400) {
          const state = status === 401 || status === 403 ? 'bad-key' : status === 429 ? 'rate-limited' : 'provider-error';
          throw new ProviderHttpError(state, status, redact(`provider HTTP ${status}`));
        }
        if (this.cancelled) throw new CancelledError();

        const usage = acc.usage ?? {
          input: Math.ceil((spec.body.length + acc.text.length) / 4),
          output: Math.ceil(acc.text.length / 4),
          estimated: true,
        };
        const estimated = !acc.usage;
        this.lastUsage = { input: usage.input, output: usage.output, estimated };
        if (budget) await budget.record(usage.input + usage.output);
        return parseReply(acc);
      } catch (e) {
        lastErr = e;
        if (this.cancelled) throw new CancelledError();
        if (e instanceof ProviderHttpError || e instanceof BudgetExceededError) throw e;
        const code = nativeErrorCode(e);
        const retryable =
          code === 'network' || code === 'timeout' || code === 'tls';
        const canRetry = retryable && attempt < retries && receivedBytes === 0;
        if (!canRetry) {
          const state = code === 'BUDGET' ? 'refused' : code === 'ENOKEY' ? 'refused' : 'network';
          throw new ProviderHttpError(state, null, redact(`provider request failed (${code})`));
        }
        await sleep(Math.min(2000, 400 * 2 ** attempt));
      } finally {
        this.activeStreamId = null;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('provider request failed');
  }
}

function parseReply(acc: Accum): ProviderReply {
  let text = acc.text.trim();
  let plan: ProviderReply['plan'];
  let writes: ProviderReply['writes'];
  const fence = /```json\s*([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  let lastJson: string | null = null;
  while ((match = fence.exec(text)) !== null) lastJson = match[1];
  if (lastJson) {
    try {
      const parsed = JSON.parse(lastJson) as { plan?: ProviderReply['plan']; writes?: ProviderReply['writes'] };
      if (parsed.plan && typeof parsed.plan.title === 'string') plan = parsed.plan;
      if (Array.isArray(parsed.writes)) {
        writes = parsed.writes.filter(
          (w): w is { path: string; content: string } =>
            typeof w?.path === 'string' && typeof w?.content === 'string',
        );
      }
      text = text.replace(/```json\s*[\s\S]*?```/g, '').trim();
    } catch {
      /* tolerant: prose-only reply */
    }
  }
  const toolCalls: ProviderToolCall[] = [...acc.toolCalls.values()].map((t) => {
    let args: Record<string, unknown> = {};
    try {
      args = JSON.parse(t.args || '{}') as Record<string, unknown>;
    } catch {
      args = {};
    }
    return { id: t.id || `tool-${t.name}`, name: t.name, args };
  });
  return {
    message: text || '（empty reply）',
    ...(plan ? { plan } : {}),
    ...(writes?.length ? { writes } : {}),
    ...(toolCalls.length ? { toolCalls } : {}),
  };
}

const defaultHttpClient: HttpClient = async (o) => EiKeys.httpGet(o);
