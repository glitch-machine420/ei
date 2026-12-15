import { EI_DEBUG } from '../../core/debug';
import { validateProvider } from './validate';
import { EiKeys, nativeErrorCode } from './keys';
import type { ProviderKind } from './registry';

/**
 * Twin-build harness for the provider settings pipeline.
 *
 * It exposes the *real* validation function and the real native HTTP call, so a
 * device proof exercises the same code the UI runs. It cannot read a stored key:
 * the bridge has no method that returns one. Listed in docs/ei/RELEASE_GATES.md.
 */
export interface ProviderDebugApi {
  validate(o: {
    kind: ProviderKind;
    baseUrl: string;
    keyRef: string;
    timeoutMs?: number;
  }): Promise<{
    state: string;
    statusClass: string;
    providerErrorType: string;
    httpStatus: number | null;
    message: string;
    models: string[];
    modelsWithLabels: { id: string; label?: string }[];
  }>;
  saveKey(o: { providerId: string; key: string }): Promise<{ saved: boolean; last4: string }>;
  keyInfo(o: { providerId: string }): Promise<{ saved: boolean; last4: string }>;
  deleteKey(o: { providerId: string }): Promise<{ deleted: boolean }>;
  httpGet(o: Parameters<typeof EiKeys.httpGet>[0]): ReturnType<typeof EiKeys.httpGet>;
  errorCode(e: unknown): string;
  /** V3 device proof: one real completion through RealProvider (twin only). */
  runChat(o: {
    kind: ProviderKind;
    baseUrl: string;
    keyRef: string;
    model: string;
    task: string;
    dialect?: 'openai-chat' | 'openai-responses' | 'anthropic-messages' | 'gemini';
    timeoutMs?: number;
  }): Promise<unknown>;
}

export function installProviderDebugHook(): void {
  if (!EI_DEBUG || typeof window === 'undefined') return;
  const api: ProviderDebugApi = {
    async validate(o) {
      const out = await validateProvider(
        { kind: o.kind, baseUrl: o.baseUrl, keyRef: o.keyRef },
        EiKeys.httpGet,
        o.timeoutMs ?? 15000,
      );
      return {
        state: out.report.state,
        statusClass: out.report.statusClass,
        providerErrorType: out.report.providerErrorType,
        httpStatus: out.report.httpStatus,
        message: out.report.message,
        models: out.models.map((m) => m.id),
        modelsWithLabels: out.models,
      };
    },
    saveKey: (o) => EiKeys.saveKey(o),
    keyInfo: (o) => EiKeys.keyInfo(o),
    deleteKey: (o) => EiKeys.deleteKey(o),
    httpGet: (o) => EiKeys.httpGet(o),
    errorCode: (e) => nativeErrorCode(e),
    async runChat(o) {
      const { RealProvider } = await import('./real');
      const provider = new RealProvider({
        kind: o.kind,
        baseUrl: o.baseUrl,
        keyRef: o.keyRef,
        model: o.model,
        dialect: o.dialect,
        timeoutMs: o.timeoutMs ?? 30000,
      });
      try {
        const reply = await provider.respond({ task: o.task, mode: 'ask' });
        return { ok: true, reply, usage: provider.lastUsage };
      } catch (e) {
        const anyE = e as { state?: string; code?: string; message?: string };
        return {
          ok: false,
          state: anyE.state ?? null,
          code: anyE.code ?? nativeErrorCode(e),
          message: anyE.message ?? String(e),
        };
      }
    },
  };
  (window as unknown as Record<string, unknown>).__eiProviders = api;
}
