import type { DomainPackId } from '../discovery/types';
import {
  getDomainPack,
  getDomainPackResourceRoot,
  loadDomainPackCatalog,
  resolveDomainPackEntry,
} from './catalog';
import type {
  DomainPackCatalog,
  DomainPackCatalogEntry,
  DomainPackLoadRequest,
  DomainPackLoadResult,
  ResolvedDomainPackEntry,
} from './types';

const DEFAULT_MAX_ITEMS = 4;
const MAX_ITEMS = 12;
const MAX_SESSIONS = 200;
const QUERY_STOP_WORDS = new Set([
  'analysis',
  'analyze',
  'and',
  'biological',
  'biology',
  'data',
  'for',
  'from',
  'have',
  'into',
  'need',
  'of',
  'report',
  'run',
  'should',
  'study',
  'that',
  'the',
  'this',
  'through',
  'use',
  'using',
  'with',
  'workflow',
]);

function clampMaxItems(value: number | undefined): number {
  const input = value ?? DEFAULT_MAX_ITEMS;
  return Math.max(1, Math.min(input, MAX_ITEMS));
}

function normalizeTerms(value: string | undefined): string[] {
  return (value ?? '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 2 && !QUERY_STOP_WORDS.has(term));
}

function normalizeCategories(categories: string[] | undefined): string[] {
  return [
    ...new Set((categories ?? []).map((item) => item.trim().toLowerCase())),
  ]
    .filter(Boolean)
    .sort();
}

function scoreEntry(
  entry: DomainPackCatalogEntry,
  query: string | undefined,
  categories: string[],
): number {
  const normalizedQuery = (query ?? '').trim().toLowerCase();
  const terms = normalizeTerms(query);
  const haystack = [
    entry.title,
    entry.description,
    ...entry.categories,
    ...entry.keywords,
  ]
    .join(' ')
    .toLowerCase();

  let score = 0;
  if (normalizedQuery && entry.title.toLowerCase().includes(normalizedQuery)) {
    score += 40;
  }
  if (
    normalizedQuery &&
    entry.description.toLowerCase().includes(normalizedQuery)
  ) {
    score += 20;
  }
  for (const term of terms) {
    if (
      entry.keywords.some((keyword) => keyword.toLowerCase().includes(term))
    ) {
      score += 10;
    }
    if (
      entry.categories.some((category) => category.toLowerCase().includes(term))
    ) {
      score += 8;
    }
    if (haystack.includes(term)) {
      score += 3;
    }
  }

  const hasQueryEvidence = score > 0;
  if (
    categories.length > 0 &&
    (!normalizedQuery || hasQueryEvidence) &&
    categories.some((category) =>
      entry.categories.some((item) => item.toLowerCase() === category),
    )
  ) {
    score += 30;
  }

  if (!normalizedQuery && categories.length === 0) {
    score += 1;
  }

  return score;
}

function mergeEntries(
  existing: ResolvedDomainPackEntry[],
  additions: ResolvedDomainPackEntry[],
): ResolvedDomainPackEntry[] {
  const byID = new Map(existing.map((entry) => [entry.id, entry]));
  for (const entry of additions) {
    byID.set(entry.id, entry);
  }
  return [...byID.values()];
}

export class DomainPackSessionManager {
  private readonly sessions = new Map<
    string,
    Map<DomainPackId, DomainPackLoadResult>
  >();

  constructor(
    private readonly catalog: DomainPackCatalog,
    private readonly resourceRoot = getDomainPackResourceRoot(),
  ) {}

  loadPack(
    sessionID: string,
    request: DomainPackLoadRequest,
  ): DomainPackLoadResult {
    const pack = getDomainPack(this.catalog, request.packId);
    const maxItems = clampMaxItems(request.maxItems);
    const categories = normalizeCategories(request.categories);

    const ranked = pack.entries
      .map((entry) => ({
        entry,
        score: scoreEntry(entry, request.query, categories),
      }))
      .filter(({ score }) => score > 0)
      .sort((left, right) => {
        if (right.score !== left.score) {
          return right.score - left.score;
        }
        return left.entry.title.localeCompare(right.entry.title);
      })
      .slice(0, maxItems);

    const selectedEntries = ranked.map(({ entry, score }) =>
      resolveDomainPackEntry(this.resourceRoot, entry, score),
    );
    const sessionPacks = this.sessions.get(sessionID) ?? new Map();
    const prior = sessionPacks.get(request.packId);
    const result: DomainPackLoadResult = {
      packId: request.packId,
      packDescription: pack.description,
      query: request.query,
      categories,
      selectedEntries,
      loadedEntries: mergeEntries(prior?.loadedEntries ?? [], selectedEntries),
    };

    sessionPacks.set(request.packId, result);
    this.sessions.delete(sessionID);
    this.sessions.set(sessionID, sessionPacks);
    while (this.sessions.size > MAX_SESSIONS) {
      const first = this.sessions.keys().next().value;
      if (!first) {
        break;
      }
      this.sessions.delete(first);
    }

    return result;
  }

  getLoaded(
    sessionID: string,
    packId?: DomainPackId,
  ):
    | DomainPackLoadResult
    | Map<DomainPackId, DomainPackLoadResult>
    | undefined {
    const packs = this.sessions.get(sessionID);
    if (!packs) {
      return undefined;
    }
    return packId ? packs.get(packId) : packs;
  }

  clearSession(sessionID: string): void {
    this.sessions.delete(sessionID);
  }
}

let globalSessionManager: DomainPackSessionManager | undefined;

export function getDomainPackSessionManager(): DomainPackSessionManager {
  globalSessionManager ??= new DomainPackSessionManager(
    loadDomainPackCatalog(),
  );
  return globalSessionManager;
}
