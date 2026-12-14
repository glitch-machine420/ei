import { registerPlugin } from '@capacitor/core';
import type { FetchHopResult } from './pipeline';

export interface EiLibraryPluginApi {
  /** One native HTTP GET hop. Never follows redirects; checks the target natively. */
  fetchOnce(options: { url: string; maxBytes?: number; timeoutMs?: number }): Promise<FetchHopResult>;
  /** Enqueues a WorkManager retry (charging, unmetered, battery >20%, 3 attempts). */
  scheduleFetch(options: { url: string; itemId: string }): Promise<{ scheduled: boolean }>;
  /** Drains app-private worker results (parsed by the JS pipeline). */
  drainResults(): Promise<{
    results: {
      itemId: string;
      status: number;
      contentType: string | null;
      body: string;
      bytes: number;
      finalUrl: string | null;
      error: string | null;
    }[];
  }>;
}

export interface EiSharePluginApi {
  peekPending(): Promise<{ text: string | null }>;
  consumePending(): Promise<{ text: string | null }>;
  returnToSource(): Promise<void>;
  addListener(event: 'share', cb: (data: { text: string }) => void): Promise<{ remove: () => Promise<void> }>;
}

export const EiLibrary = registerPlugin<EiLibraryPluginApi>('EiLibrary');
export const EiShare = registerPlugin<EiSharePluginApi>('EiShare');
