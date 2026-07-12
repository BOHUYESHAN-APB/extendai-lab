import type { DomainPackId } from '../discovery/types';

export interface DomainPackFileSpec {
  path: string;
  role: string;
  reuseMode: 'direct' | 'adapt' | 'reference';
}

export interface DomainPackCatalogEntry {
  id: string;
  packId: DomainPackId;
  title: string;
  description: string;
  categories: string[];
  keywords: string[];
  files: DomainPackFileSpec[];
}

export interface DomainPackCatalogPack {
  packId: DomainPackId;
  description: string;
  entries: DomainPackCatalogEntry[];
}

export interface DomainPackCatalog {
  version: number;
  generatedAt: string;
  packs: DomainPackCatalogPack[];
}

export interface ResolvedDomainPackFile extends DomainPackFileSpec {
  relativePath: string;
  content: string;
}

export interface ResolvedDomainPackEntry
  extends Omit<DomainPackCatalogEntry, 'files'> {
  files: ResolvedDomainPackFile[];
  score: number;
}

export interface DomainPackLoadRequest {
  packId: DomainPackId;
  query?: string;
  categories?: string[];
  maxItems?: number;
}

export interface DomainPackLoadResult {
  packId: DomainPackId;
  packDescription: string;
  query?: string;
  categories: string[];
  selectedEntries: ResolvedDomainPackEntry[];
  loadedEntries: ResolvedDomainPackEntry[];
}
