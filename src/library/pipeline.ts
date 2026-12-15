/**
 * Library fetch pipeline (E4a T3) — one hop per native request, no WebView
 * network. Redirects are followed only in this layer (max 5, loop-detected)
 * and every redirected URL is re-checked before the next hop.
 *
 * The transport is injected: the app passes the native `EiLibrary.fetchOnce`
 * bridge; tests pass a fake. This keeps the safety logic testable without any
 * real network.
 */

import {
  checkFetchUrl,
  isAllowedContentType,
  isLoginUrl,
  MAX_BODY_BYTES,
  MAX_REDIRECTS,
} from './fetchguard';
import { parseHtml, parsePlainText } from './parse';

export function isTlsChainUntrusted(msg: string | null | undefined): boolean {
  const s = String(msg ?? '').toLowerCase();
  if (!s) return false;
  return (
    /sslhandshake/.test(s) ||
    /sslpeerunverified/.test(s) ||
    /trust anchor/.test(s) ||
    /certpath/.test(s) ||
    /pkix/.test(s) ||
    /unable to find valid certification/.test(s) ||
    /ssl[^\n]*certificate/.test(s) ||
    /tls[^\n]*certificate/.test(s)
  );
}

export interface FetchHopResult {
  status: number;
  location: string | null;
  contentType: string | null;
  body: string;
  bytes: number;
  finalUrl: string;
  timeout?: boolean;
}

export interface FetchTransport {
  fetchOnce(opts: { url: string; maxBytes: number; timeoutMs: number }): Promise<FetchHopResult>;
}

export type FetchOutcome =
  | {
      status: 'indexed';
      finalUrl: string;
      title: string | null;
      favicon: string | null;
      excerpt: string;
      attempts: number;
    }
  | {
      status: 'private' | 'metadata-only' | 'failed';
      reason: string;
      retryable?: boolean;
      attempts: number;
      finalUrl?: string;
    };

export interface RunFetchOptions {
  transport: FetchTransport;
  maxRedirects?: number;
  maxBytes?: number;
  timeoutMs?: number;
}

function safeResolve(base: string, location: string): string | null {
  try {
    const resolved = new URL(location, base);
    return resolved.toString();
  } catch {
    return null;
  }
}

export async function runFetchPipeline(
  startUrl: string,
  opts: RunFetchOptions,
): Promise<FetchOutcome> {
  const maxRedirects = opts.maxRedirects ?? MAX_REDIRECTS;
  const maxBytes = opts.maxBytes ?? MAX_BODY_BYTES;
  const timeoutMs = opts.timeoutMs ?? 10_000;
  let attempts = 0;

  const first = checkFetchUrl(startUrl);
  if (!first.ok) {
    if (first.credentialLooking) return { status: 'private', reason: first.reason ?? 'credential-looking url', attempts };
    return { status: 'failed', reason: first.reason ?? 'url refused', retryable: false, attempts };
  }

  let current = startUrl;
  const seen = new Set<string>([current]);
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const check = checkFetchUrl(current);
    if (!check.ok) {
      return {
        status: check.credentialLooking ? 'private' : 'failed',
        reason: check.reason ?? 'redirect target refused',
        retryable: false,
        attempts,
        finalUrl: current,
      };
    }
    attempts += 1;
    let res: FetchHopResult;
    try {
      res = await opts.transport.fetchOnce({ url: current, maxBytes, timeoutMs });
    } catch (err) {
      const msg = (err as Error)?.message ?? String(err);
      if (isTlsChainUntrusted(msg)) {
        return { status: 'failed', reason: 'tls-chain-untrusted', retryable: false, attempts, finalUrl: current };
      }
      return { status: 'failed', reason: `network: ${msg}`, retryable: true, attempts, finalUrl: current };
    }

    if (res.timeout) return { status: 'failed', reason: 'timeout', retryable: true, attempts, finalUrl: current };
    if (res.bytes > maxBytes) return { status: 'failed', reason: 'body exceeds 2 MB', retryable: false, attempts, finalUrl: current };

    if (res.status === 301 || res.status === 302 || res.status === 303 || res.status === 307 || res.status === 308) {
      if (hop === maxRedirects) return { status: 'failed', reason: 'too many redirects', retryable: false, attempts, finalUrl: current };
      if (!res.location) return { status: 'failed', reason: 'redirect without location', retryable: false, attempts, finalUrl: current };
      const next = safeResolve(current, res.location);
      if (!next) return { status: 'failed', reason: 'malformed redirect', retryable: false, attempts, finalUrl: current };
      if (isLoginUrl(next)) return { status: 'private', reason: 'login redirect', attempts, finalUrl: next };
      if (seen.has(next)) return { status: 'failed', reason: 'redirect loop', retryable: false, attempts, finalUrl: next };
      seen.add(next);
      current = next;
      continue;
    }

    if (res.status === 401 || res.status === 403) {
      return { status: 'private', reason: `login wall (${res.status})`, attempts, finalUrl: current };
    }
    if (res.status < 200 || res.status >= 300) {
      return {
        status: 'failed',
        reason: `http ${res.status}`,
        retryable: res.status >= 500 || res.status === 429,
        attempts,
        finalUrl: current,
      };
    }
    if (res.bytes > maxBytes || res.body.length > maxBytes) {
      return { status: 'failed', reason: 'body exceeds 2 MB', retryable: false, attempts, finalUrl: current };
    }
    if (!isAllowedContentType(res.contentType)) {
      return { status: 'failed', reason: `content type not allowed: ${res.contentType ?? 'none'}`, retryable: false, attempts, finalUrl: current };
    }
    const baseType = (res.contentType ?? '').split(';')[0].trim().toLowerCase();
    if (baseType === 'text/plain') {
      const page = parsePlainText(res.body);
      return { status: 'indexed', finalUrl: current, title: null, favicon: null, excerpt: page.excerpt, attempts };
    }
    const page = parseHtml(res.body, current);
    return {
      status: 'indexed',
      finalUrl: current,
      title: page.title,
      favicon: page.favicon,
      excerpt: page.excerpt,
      attempts,
    };
  }
  return { status: 'failed', reason: 'too many redirects', retryable: false, attempts, finalUrl: current };
}
