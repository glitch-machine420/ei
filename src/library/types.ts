export type FetchStatus =
  | 'pending'
  | 'fetching'
  | 'indexed'
  | 'failed'
  | 'metadata-only'
  | 'private';

export type Tier = 'Primary' | 'Established' | 'Social' | 'Unrated';

export const TIERS: Tier[] = ['Primary', 'Established', 'Social', 'Unrated'];

export interface LibraryItem {
  id: string;
  /** Sanitised URL (credential-like values redacted, no fragment). */
  url: string;
  canonicalUrl: string;
  /** Fetched title, or null. Never derived from the take. */
  title: string | null;
  domain: string;
  favicon: string | null;
  ownerTake: string;
  folderId: string;
  addedAt: number;
  fetchStatus: FetchStatus;
  excerpt: string;
  tier: Tier;
  parseAttempts: number;
  privateReason?: string;
  error?: string;
  fetchedAt?: number;
  source?: 'share' | 'paste' | 'manual';
  /** True when dedupe merged this add into an existing item. */
  retryScheduled?: boolean;
}

export interface LibraryFolder {
  id: string;
  name: string;
  createdAt: number;
  order: number;
}

export interface LibraryMeta {
  lastFolderId: string;
  tierMap: Record<string, Tier>;
  metadataOnly: boolean;
  schemaVersion: number;
}

export interface LibraryState {
  items: LibraryItem[];
  folders: LibraryFolder[];
  meta: LibraryMeta;
}

export const LIBRARY_SCHEMA_VERSION = 2;
export const GENERAL_FOLDER_ID = 'fold-0001';
