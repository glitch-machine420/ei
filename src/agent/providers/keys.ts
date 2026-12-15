import { registerPlugin } from '@capacitor/core';
import { EI_DEBUG } from '../../core/debug';

/**
 * Bridge to the native key store and native provider HTTP.
 *
 * A key goes in and never comes back: the only readable trace is `saved` plus the
 * last four characters. Model-list requests are made natively so the plaintext
 * key never has to be handed back to JavaScript, and so provider CORS rules are
 * irrelevant.
 */
export interface HttpGetOptions {
  providerId: string;
  url: string;
  keyHeaderName: string;
  keyHeaderPrefix: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export interface HttpGetResult {
  status: number;
  body: string;
  ms: number;
  truncated?: boolean;
}

export interface HttpRequestOptions extends HttpGetOptions {
  method?: string;
  body?: string;
}

export interface StreamEvent {
  streamId: string;
  type: 'head' | 'line' | 'done' | 'error';
  status?: number;
  line?: string;
  code?: string;
  message?: string;
}

export interface BudgetState {
  dayTokens: number;
  dayCap: number;
  taskCap: number;
}

export interface EiKeysPluginApi {
  saveKey(o: { providerId: string; key: string }): Promise<{ saved: boolean; last4: string }>;
  keyInfo(o: { providerId: string }): Promise<{ saved: boolean; last4: string }>;
  deleteKey(o: { providerId: string }): Promise<{ deleted: boolean }>;
  httpGet(o: HttpGetOptions): Promise<HttpGetResult>;
  httpRequest(o: HttpRequestOptions): Promise<HttpGetResult>;
  httpStream(
    o: HttpRequestOptions & { streamId: string },
  ): Promise<{ started: boolean; streamId: string }>;
  httpStreamCancel(o: { streamId: string }): Promise<{ cancelled: boolean }>;
  budgetGet(): Promise<BudgetState>;
  budgetSetCaps(o: { dayCap?: number; taskCap?: number }): Promise<{ saved: boolean }>;
  budgetAddTokens(o: { tokens: number }): Promise<{ dayTokens: number }>;
  addListener(eventName: 'httpStreamEvent', cb: (e: StreamEvent) => void): Promise<unknown>;
}

export const EiKeys = registerPlugin<EiKeysPluginApi>('EiKeys');

if (EI_DEBUG && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__eiKeys = EiKeys;
}

/** Reads a native rejection code without ever printing the request. */
export function nativeErrorCode(e: unknown): string {
  const anyE = e as { code?: string; message?: string };
  const code = typeof anyE?.code === 'string' ? anyE.code : '';
  const message = typeof anyE?.message === 'string' ? anyE.message : String(e ?? '');
  for (const key of ['timeout', 'tls', 'network', 'ENOKEY', 'EKEYSTORE', 'EBADARG', 'BUDGET']) {
    if (code === key || message.toLowerCase().includes(key.toLowerCase())) return key;
  }
  return 'network';
}
