import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CancelledError,
  ProviderHttpError,
  RealProvider,
  type StreamRequestSpec,
  type StreamTransport,
} from '../src/agent/providers/real';
import { BudgetExceededError, BudgetGovernor } from '../src/agent/providers/budget';

/**
 * V3 host proof: RealProvider dialects, tool calls, cancel, retry, mid-stream
 * error, large streaming body and budget refusal — all against a local fake
 * SSE server (zero paid calls). Transport here is node fetch; on device the
 * same adapter runs over EiKeys.httpStream (native), proven separately.
 */

function sseBody(lines: unknown[]): string {
  return lines.map((l) => `data: ${typeof l === 'string' ? l : JSON.stringify(l)}\n\n`).join('');
}

const CHAT_OK = sseBody([
  { choices: [{ index: 0, delta: { role: 'assistant' } }] },
  { choices: [{ index: 0, delta: { content: 'Hello ' } }] },
  { choices: [{ index: 0, delta: { content: 'from fake' } }] },
  { choices: [], usage: { prompt_tokens: 11, completion_tokens: 7 } },
  '[DONE]',
]);

let flakyHits = 0;
let chatHits = 0;

function startFake(): Promise<{ server: Server; base: string }> {
  const server = createServer((req, res) => {
    const url = req.url ?? '';
    const sendSse = (body: string) => {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.end(body);
    };
    if (url.startsWith('/chat/completions')) {
      chatHits += 1;
      return sendSse(CHAT_OK);
    }
    if (url.startsWith('/tool/chat/completions')) {
      return sendSse(
        sseBody([
          { choices: [{ index: 0, delta: { tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name: 'library_search', arguments: '{"query":"election"}' } }] } }] },
          { choices: [], usage: { prompt_tokens: 20, completion_tokens: 9 } },
          '[DONE]',
        ]),
      );
    }
    if (url.startsWith('/flaky/chat/completions')) {
      flakyHits += 1;
      if (flakyHits === 1) return void req.socket.destroy();
      return sendSse(CHAT_OK);
    }
    if (url.startsWith('/slow/chat/completions')) {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      let i = 0;
      const tick = () => {
        if (i >= 8) return res.end();
        res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: `c${i} ` } }] })}\n\n`);
        i += 1;
        setTimeout(tick, 120);
      };
      tick();
      return;
    }
    if (url.startsWith('/miderr/chat/completions')) {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: 'partial ' } }] })}\n\n`);
      setTimeout(() => req.socket.destroy(), 50);
      return;
    }
    if (url.startsWith('/big/chat/completions')) {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      for (let i = 0; i < 3000; i++) {
        res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: 'x' } }] })}\n\n`);
      }
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }
    if (url.startsWith('/v1/messages')) {
      return sendSse(
        sseBody([
          { type: 'message_start', message: { usage: { input_tokens: 13 } } },
          { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Anthropic fake' } },
          { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 4 } },
          { type: 'message_stop' },
        ]),
      );
    }
    if (url.includes(':streamGenerateContent')) {
      return sendSse(
        sseBody([
          { candidates: [{ content: { parts: [{ text: 'Gemini fake' }] } }] },
          { candidates: [{ content: { parts: [] } }], usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 6 } },
        ]),
      );
    }
    if (url.startsWith('/responses')) {
      return sendSse(
        sseBody([
          { type: 'response.output_text.delta', delta: 'Responses fake' },
          { type: 'response.completed', response: { usage: { input_tokens: 5, output_tokens: 3 } } },
        ]),
      );
    }
    if (url.startsWith('/unauth/chat/completions')) {
      res.writeHead(401, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ error: { message: 'bad key' } }));
    }
    res.writeHead(404);
    res.end('{}');
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({ server, base: `http://127.0.0.1:${port}` });
    });
  });
}

/** Node SSE transport implementing the adapter's StreamTransport. */
class NodeTransport implements StreamTransport {
  private controllers = new Map<string, AbortController>();

  async stream(
    streamId: string,
    req: StreamRequestSpec & { providerId: string },
    onLine: (line: string) => void,
    onHead?: (status: number) => void,
  ): Promise<{ status: number }> {
    const ctrl = new AbortController();
    this.controllers.set(streamId, ctrl);
    const res = await fetch(req.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...req.headers },
      body: req.body,
      signal: ctrl.signal,
    });
    onHead?.(res.status);
    if (!res.body) return { status: res.status };
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx: number;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (line) onLine(line);
      }
    }
    if (buf.trim()) onLine(buf.trim());
    return { status: res.status };
  }

  async cancel(streamId: string): Promise<void> {
    this.controllers.get(streamId)?.abort();
  }
}

const noSleep = async () => undefined;

let server: Server;
let base: string;

beforeAll(async () => {
  const started = await startFake();
  server = started.server;
  base = started.base;
});

afterAll(async () => {
  await new Promise<void>((r) => server.close(() => r()));
});

function real(kind: 'openai' | 'anthropic' | 'gemini' | 'custom', path: string, extra?: Partial<ConstructorParameters<typeof RealProvider>[0]>) {
  return new RealProvider({
    kind,
    baseUrl: `${base}${path}`,
    keyRef: 'test-ref',
    model: 'fake-1',
    transport: new NodeTransport(),
    sleep: noSleep,
    timeoutMs: 15000,
    ...extra,
  });
}

describe('V3 RealProvider against local fake server', () => {
  it('openai-chat streams text and accounts usage', async () => {
    const p = real('openai', '');
    const reply = await p.respond({ task: 'hi', mode: 'ask' });
    expect(reply.message).toBe('Hello from fake');
    expect(p.lastUsage).toEqual({ input: 11, output: 7, estimated: false });
  });

  it('openai tool call accumulates arguments', async () => {
    const p = real('custom', '/tool');
    const reply = await p.respond({ task: 'search', mode: 'build' });
    expect(reply.toolCalls).toEqual([
      { id: 'call_1', name: 'library_search', args: { query: 'election' } },
    ]);
  });

  it('anthropic dialect streams text with usage', async () => {
    const p = real('anthropic', '');
    const reply = await p.respond({ task: 'hi', mode: 'ask' });
    expect(reply.message).toBe('Anthropic fake');
    expect(p.lastUsage).toEqual({ input: 13, output: 4, estimated: false });
  });

  it('gemini dialect streams parts with usage', async () => {
    const p = real('gemini', '');
    const reply = await p.respond({ task: 'hi', mode: 'ask' });
    expect(reply.message).toBe('Gemini fake');
    expect(p.lastUsage).toEqual({ input: 9, output: 6, estimated: false });
  });

  it('openai-responses dialect streams deltas', async () => {
    const p = real('openai', '', { dialect: 'openai-responses' });
    const reply = await p.respond({ task: 'hi', mode: 'ask' });
    expect(reply.message).toBe('Responses fake');
  });

  it('retries a destroyed first connection, then succeeds', async () => {
    const p = real('custom', '/flaky');
    const reply = await p.respond({ task: 'hi', mode: 'ask' });
    expect(reply.message).toBe('Hello from fake');
    expect(flakyHits).toBeGreaterThanOrEqual(2);
  });

  it('cancel aborts a slow stream honestly', async () => {
    const p = real('custom', '/slow');
    const pending = p.respond({ task: 'hi', mode: 'ask' });
    await new Promise((r) => setTimeout(r, 200));
    await p.cancelActive();
    await expect(pending).rejects.toBeInstanceOf(CancelledError);
  });

  it('mid-stream destroy surfaces a network error without retrying partial content', async () => {
    const p = real('custom', '/miderr');
    await expect(p.respond({ task: 'hi', mode: 'ask' })).rejects.toMatchObject({
      name: 'ProviderHttpError',
    });
  });

  it('large streaming body completes', async () => {
    const p = real('custom', '/big');
    const reply = await p.respond({ task: 'hi', mode: 'ask' });
    expect(reply.message.length).toBe(3000);
  });

  it('401 maps to bad-key with no retry', async () => {
    const p = real('custom', '/unauth');
    await expect(p.respond({ task: 'hi', mode: 'ask' })).rejects.toMatchObject({
      state: 'bad-key',
      httpStatus: 401,
    });
  });

  it('budget governor refuses before any send when the day cap is reached', async () => {
    const before = chatHits;
    const governor = new BudgetGovernor({
      getState: async () => ({ dayTokens: 100, dayCap: 100, taskCap: 0 }),
      addTokens: async () => undefined,
    });
    const p = real('custom', '', { budget: governor });
    await expect(p.respond({ task: 'hi', mode: 'ask' })).rejects.toBeInstanceOf(BudgetExceededError);
    expect(chatHits).toBe(before);
  });

  it('budget records usage after a successful reply', async () => {
    let added = 0;
    const governor = new BudgetGovernor({
      getState: async () => ({ dayTokens: 0, dayCap: 1000, taskCap: 500 }),
      addTokens: async (n) => {
        added += n;
      },
    });
    const p = real('custom', '', { budget: governor });
    await p.respond({ task: 'hi', mode: 'ask' });
    expect(added).toBe(18);
    expect(governor.spentThisTask).toBe(18);
  });
});
