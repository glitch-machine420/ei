import type { Mode, ProviderReply } from '../types';

export interface ModelInfo {
  id: string;
  label: string;
  contextTokens: number;
}

export interface ProviderCapabilities {
  text: boolean;
  image: boolean;
  /** Speech-to-text through THIS provider's API. On-device models are excluded. */
  stt: boolean;
}

export interface ProviderAdapter {
  readonly id: string;
  readonly label: string;
  validateKey(key: string): Promise<{ ok: boolean; detail: string }>;
  listModels(key: string): Promise<ModelInfo[]>;
  capabilities(key: string): Promise<ProviderCapabilities>;
  respond(req: { task: string; mode: Mode; context?: string }): Promise<ProviderReply>;
}

export type ProviderId = 'mock' | 'openai' | 'anthropic' | 'gemini' | 'openrouter';
