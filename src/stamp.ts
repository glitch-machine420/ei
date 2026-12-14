/** Build provenance shown in the UI. Injected by Vite from git at build time. */
export interface EiBuildStamp {
  version: string;
  head: string;
  fullHead: string;
  dirty: boolean;
  builtAt: string;
  appId: string;
}

export const stamp: EiBuildStamp = __EI_STAMP__;

export function stampLine(): string {
  const s = stamp;
  return `${s.version} · ${s.head}${s.dirty ? '+dirty' : ''} · ${s.builtAt.slice(0, 16).replace('T', ' ')}Z · ${s.appId}`;
}

export function stampShort(): string {
  const s = stamp;
  return `${s.head}${s.dirty ? '+dirty' : ''}`;
}
