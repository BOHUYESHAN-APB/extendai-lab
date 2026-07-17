import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { lockSync } from 'proper-lockfile';
import { z } from 'zod';
import {
  type LiteratureRecord,
  type LiteratureSearch,
  literatureRecordSchema,
  literatureSearchSchema,
} from './contracts';

export const LITERATURE_ARCHIVE_TRANSACTION_FILE = '.archive-transaction.json';
const LOCK_STALE_MS = 60 * 60 * 1_000;
const LOCK_WAIT_MS = 2_000;

const archiveInputSchema = z.object({
  search: literatureSearchSchema,
  records: z.array(z.unknown()),
});

const transactionSchema = z.object({
  version: z.literal(1),
  writes: z.array(
    z.object({
      path: z.enum(['searches.jsonl', 'records.jsonl']),
      content: z.string(),
    }),
  ),
});

export type ArchiveLiteratureResult =
  | {
      ok: true;
      searchAdded: boolean;
      recordsAdded: number;
      recordsMerged: number;
      recordsUnchanged: number;
      totalRecords: number;
    }
  | {
      ok: false;
      code:
        | 'invalid-input'
        | 'read-failed'
        | 'conflict'
        | 'busy'
        | 'write-failed';
      message: string;
    };

export interface ArchiveLiteratureOptions {
  expectedRunGeneration?: string;
}

class ArchiveBusyError extends Error {}

function extractUrlPath(value: string, hostname: RegExp): string | undefined {
  try {
    const url = new URL(value);
    if (!hostname.test(url.hostname)) return undefined;
    return decodeURIComponent(url.pathname).replace(/^\/+|\/+$/g, '');
  } catch {
    return undefined;
  }
}

function normalizeDoi(value: string): string {
  const fromUrl = extractUrlPath(value.trim(), /^(?:dx\.)?doi\.org$/i);
  return (fromUrl ?? value)
    .trim()
    .replace(/^doi:\s*/i, '')
    .toLowerCase();
}

function normalizePmid(value: string): string {
  const fromUrl = extractUrlPath(
    value.trim(),
    /^pubmed\.ncbi\.nlm\.nih\.gov$/i,
  );
  return (fromUrl ?? value)
    .trim()
    .replace(/^pmid:\s*/i, '')
    .replace(/[?#].*$/, '');
}

function normalizePmcid(value: string): string {
  const fromUrl = extractUrlPath(
    value.trim(),
    /^(?:www\.)?pmc\.ncbi\.nlm\.nih\.gov$/i,
  );
  const normalized = (
    fromUrl?.match(/(?:^|\/)articles\/(PMC\d+)/i)?.[1] ??
    fromUrl?.match(/(?:^|\/)(PMC\d+)(?:\/|$)/i)?.[1] ??
    value
  )
    .trim()
    .replace(/^pmcid:\s*/i, '')
    .toUpperCase();
  return normalized.startsWith('PMC') ? normalized : `PMC${normalized}`;
}

function normalizeArXiv(value: string): string {
  const fromUrl = extractUrlPath(value.trim(), /^arxiv\.org$/i)?.replace(
    /^(?:abs|pdf)\//i,
    '',
  );
  return (fromUrl ?? value)
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/^arxiv:\s*/i, '')
    .replace(/v\d+$/i, '')
    .toLowerCase();
}

export function normalizeLiteratureRecord(
  input: LiteratureRecord,
): LiteratureRecord {
  const identifiers = {
    doi: input.identifiers.doi
      ? normalizeDoi(input.identifiers.doi)
      : undefined,
    pmid: input.identifiers.pmid
      ? normalizePmid(input.identifiers.pmid)
      : undefined,
    pmcid: input.identifiers.pmcid
      ? normalizePmcid(input.identifiers.pmcid)
      : undefined,
    arXiv: input.identifiers.arXiv
      ? normalizeArXiv(input.identifiers.arXiv)
      : undefined,
  };
  const citationDoi = input.citation.DOI
    ? normalizeDoi(input.citation.DOI)
    : undefined;
  if (identifiers.doi && citationDoi && identifiers.doi !== citationDoi) {
    throw new Error(`Citation DOI conflicts with identifier DOI: ${input.id}`);
  }

  return literatureRecordSchema.parse({
    ...input,
    citation: {
      ...input.citation,
      DOI: identifiers.doi ?? citationDoi,
    },
    identifiers: {
      ...identifiers,
      doi: identifiers.doi ?? citationDoi,
    },
    retrievedFrom: [...new Set(input.retrievedFrom.map((item) => item.trim()))],
    verifiedBy: [...new Set(input.verifiedBy.map((item) => item.trim()))],
  });
}

function stableKeys(record: LiteratureRecord): string[] {
  return Object.entries(record.identifiers)
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([kind, value]) => `${kind}:${value}`);
}

function normalizeTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:amp|lt|gt|quot|apos|#\d+);/gi, ' ')
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function titlesEquivalent(left: string, right: string): boolean {
  const normalizedLeft = normalizeTitle(left);
  const normalizedRight = normalizeTitle(right);
  if (normalizedLeft === normalizedRight) return true;
  const leftBeforeSubtitle = normalizeTitle(left.split(':', 1)[0] ?? left);
  const rightBeforeSubtitle = normalizeTitle(right.split(':', 1)[0] ?? right);
  return (
    Math.min(normalizedLeft.length, normalizedRight.length) >= 20 &&
    (normalizedLeft === rightBeforeSubtitle ||
      normalizedRight === leftBeforeSubtitle)
  );
}

function recordsOverlap(
  left: LiteratureRecord,
  right: LiteratureRecord,
): boolean {
  const leftKeys = new Set(stableKeys(left));
  return stableKeys(right).some((key) => leftKeys.has(key));
}

function metadataRank(status: LiteratureRecord['metadataStatus']): number {
  if (status === 'retracted') return 2;
  if (status === 'verified') return 1;
  return 0;
}

function mergeRecord(
  current: LiteratureRecord,
  incoming: LiteratureRecord,
): LiteratureRecord {
  const currentAuthor = current.citation.author[0]?.family.trim().toLowerCase();
  const incomingAuthor = incoming.citation.author[0]?.family
    .trim()
    .toLowerCase();
  const currentYear = current.citation.issued?.['date-parts'][0]?.[0];
  const incomingYear = incoming.citation.issued?.['date-parts'][0]?.[0];
  if (
    !titlesEquivalent(current.citation.title, incoming.citation.title) ||
    currentAuthor !== incomingAuthor ||
    (currentYear !== undefined &&
      incomingYear !== undefined &&
      currentYear !== incomingYear)
  ) {
    throw new Error(
      `Stable identifiers map to conflicting titles: ${current.id} and ${incoming.id}`,
    );
  }

  for (const key of Object.keys(current.identifiers) as Array<
    keyof LiteratureRecord['identifiers']
  >) {
    const currentValue = current.identifiers[key];
    const incomingValue = incoming.identifiers[key];
    if (currentValue && incomingValue && currentValue !== incomingValue) {
      throw new Error(
        `Conflicting ${key} values for literature record ${current.id}`,
      );
    }
  }

  const preferIncoming =
    metadataRank(incoming.metadataStatus) >
    metadataRank(current.metadataStatus);
  const identifiers = Object.fromEntries(
    [
      ...Object.entries(incoming.identifiers),
      ...Object.entries(current.identifiers),
    ].filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
  const citation = preferIncoming
    ? { ...incoming.citation, id: current.citation.id }
    : current.citation;

  return literatureRecordSchema.parse({
    ...current,
    citation: { ...citation, DOI: identifiers.doi },
    identifiers,
    metadataStatus: preferIncoming
      ? incoming.metadataStatus
      : current.metadataStatus,
    retrievedFrom: [
      ...new Set([...current.retrievedFrom, ...incoming.retrievedFrom]),
    ],
    verifiedBy: [...new Set([...current.verifiedBy, ...incoming.verifiedBy])],
    accessedAt:
      incoming.accessedAt > current.accessedAt
        ? incoming.accessedAt
        : current.accessedAt,
  });
}

function parseJsonLines<T>(content: string, schema: z.ZodType<T>): T[] {
  return content
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => schema.parse(JSON.parse(line)));
}

function serializeJsonLines(values: unknown[]): string {
  return values.length === 0
    ? ''
    : `${values.map((value) => JSON.stringify(value)).join('\n')}\n`;
}

function writeAtomic(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporaryPath = `${path}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(temporaryPath, content, 'utf8');
  try {
    renameSync(temporaryPath, path);
  } catch (error) {
    if (existsSync(temporaryPath)) unlinkSync(temporaryPath);
    throw error;
  }
}

function wait(milliseconds: number): void {
  Atomics.wait(
    new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT)),
    0,
    0,
    milliseconds,
  );
}

function acquireArchiveLock(literatureDir: string): () => void {
  mkdirSync(literatureDir, { recursive: true });
  const deadline = Date.now() + LOCK_WAIT_MS;
  while (Date.now() <= deadline) {
    try {
      return lockSync(literatureDir, {
        lockfilePath: join(literatureDir, '.archive.lock'),
        realpath: false,
        stale: LOCK_STALE_MS,
        update: 30 * 60 * 1_000,
      });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ELOCKED') throw error;
      wait(20);
    }
  }
  throw new ArchiveBusyError(
    'Literature archive is busy; retry the operation.',
  );
}

export function withLiteratureArchiveLock<T>(
  runDir: string,
  operation: () => T,
): T {
  const release = acquireArchiveLock(join(runDir, 'literature'));
  try {
    return operation();
  } finally {
    release();
  }
}

function recoverTransaction(literatureDir: string): void {
  const transactionPath = join(
    literatureDir,
    LITERATURE_ARCHIVE_TRANSACTION_FILE,
  );
  if (!existsSync(transactionPath)) return;

  const transaction = transactionSchema.parse(
    JSON.parse(readFileSync(transactionPath, 'utf8')),
  );
  for (const write of transaction.writes) {
    writeAtomic(join(literatureDir, write.path), write.content);
  }
  unlinkSync(transactionPath);
}

export function recoverLiteratureArchive(runDir: string): void {
  withLiteratureArchiveLock(runDir, () => {
    recoverTransaction(join(runDir, 'literature'));
  });
}

export function withRecoveredLiteratureArchive<T>(
  runDir: string,
  operation: () => T,
): T {
  return withLiteratureArchiveLock(runDir, () => {
    recoverTransaction(join(runDir, 'literature'));
    return operation();
  });
}

function writeArchive(
  literatureDir: string,
  writes: Array<{ path: 'searches.jsonl' | 'records.jsonl'; content: string }>,
): void {
  const transactionPath = join(
    literatureDir,
    LITERATURE_ARCHIVE_TRANSACTION_FILE,
  );
  writeAtomic(
    transactionPath,
    `${JSON.stringify({ version: 1, writes }, null, 2)}\n`,
  );
  for (const write of writes) {
    writeAtomic(join(literatureDir, write.path), write.content);
  }
  unlinkSync(transactionPath);
}

function normalizeSearch(search: LiteratureSearch): LiteratureSearch {
  return literatureSearchSchema.parse({
    ...search,
    provider: search.provider.trim(),
    query: search.query.trim(),
    filters: Object.fromEntries(
      Object.entries(search.filters).sort(([left], [right]) =>
        left.localeCompare(right),
      ),
    ),
  });
}

function archiveLiteratureBatchUnlocked(
  runDir: string,
  input: { search: LiteratureSearch; records: LiteratureRecord[] },
  options: ArchiveLiteratureOptions,
): ArchiveLiteratureResult {
  let parsed: { search: LiteratureSearch; records: LiteratureRecord[] };
  try {
    const validated = archiveInputSchema.parse(input);
    parsed = {
      ...validated,
      search: normalizeSearch(validated.search),
      records: validated.records.map((record) =>
        normalizeLiteratureRecord(record as LiteratureRecord),
      ),
    };
  } catch (error) {
    return {
      ok: false,
      code: 'invalid-input',
      message: error instanceof Error ? error.message : 'Invalid archive input',
    };
  }

  const literatureDir = join(runDir, 'literature');
  const searchesPath = join(literatureDir, 'searches.jsonl');
  const recordsPath = join(literatureDir, 'records.jsonl');
  let searches: LiteratureSearch[];
  let records: LiteratureRecord[];
  try {
    recoverTransaction(literatureDir);
    if (options.expectedRunGeneration !== undefined) {
      const state = JSON.parse(
        readFileSync(join(runDir, 'state.json'), 'utf8'),
      ) as { runID?: unknown; generation?: unknown };
      const currentGeneration =
        typeof state.generation === 'string'
          ? state.generation
          : `legacy:${String(state.runID ?? '')}`;
      if (currentGeneration !== options.expectedRunGeneration) {
        return {
          ok: false,
          code: 'conflict',
          message: 'Native run generation changed before literature archival.',
        };
      }
    }
    searches = parseJsonLines(
      readFileSync(searchesPath, 'utf8'),
      literatureSearchSchema,
    ).map(normalizeSearch);
    records = parseJsonLines(
      readFileSync(recordsPath, 'utf8'),
      literatureRecordSchema,
    ).map(normalizeLiteratureRecord);
  } catch (error) {
    return {
      ok: false,
      code: 'read-failed',
      message:
        error instanceof Error ? error.message : 'Failed to read archive',
    };
  }

  const existingSearch = searches.find((item) => item.id === parsed.search.id);
  if (
    existingSearch &&
    JSON.stringify(existingSearch) !== JSON.stringify(parsed.search)
  ) {
    return {
      ok: false,
      code: 'conflict',
      message: `Literature search id already exists with different data: ${parsed.search.id}`,
    };
  }

  const searchAdded = !existingSearch;
  if (searchAdded) searches.push(parsed.search);

  let recordsAdded = 0;
  let recordsMerged = 0;
  let recordsUnchanged = 0;
  try {
    for (const incoming of parsed.records) {
      const matches = records.filter(
        (record) =>
          record.id === incoming.id || recordsOverlap(record, incoming),
      );
      if (matches.length > 1) {
        throw new Error(
          `Incoming record bridges multiple canonical records: ${incoming.id}`,
        );
      }

      const current = matches[0];
      if (!current) {
        if (
          records.some((record) => record.citation.id === incoming.citation.id)
        ) {
          throw new Error(
            `Citation key already exists: ${incoming.citation.id}`,
          );
        }
        records.push(incoming);
        recordsAdded += 1;
        continue;
      }

      const merged = mergeRecord(current, incoming);
      if (JSON.stringify(current) === JSON.stringify(merged)) {
        recordsUnchanged += 1;
        continue;
      }
      records[records.indexOf(current)] = merged;
      recordsMerged += 1;
    }
  } catch (error) {
    return {
      ok: false,
      code: 'conflict',
      message: error instanceof Error ? error.message : 'Record conflict',
    };
  }

  try {
    writeArchive(literatureDir, [
      { path: 'searches.jsonl', content: serializeJsonLines(searches) },
      { path: 'records.jsonl', content: serializeJsonLines(records) },
    ]);
  } catch (error) {
    return {
      ok: false,
      code: 'write-failed',
      message:
        error instanceof Error ? error.message : 'Failed to write archive',
    };
  }

  return {
    ok: true,
    searchAdded,
    recordsAdded,
    recordsMerged,
    recordsUnchanged,
    totalRecords: records.length,
  };
}

export function archiveLiteratureBatch(
  runDir: string,
  input: { search: LiteratureSearch; records: LiteratureRecord[] },
  options: ArchiveLiteratureOptions = {},
): ArchiveLiteratureResult {
  try {
    return withLiteratureArchiveLock(runDir, () =>
      archiveLiteratureBatchUnlocked(runDir, input, options),
    );
  } catch (error) {
    return {
      ok: false,
      code: error instanceof ArchiveBusyError ? 'busy' : 'write-failed',
      message:
        error instanceof Error ? error.message : 'Failed to lock archive',
    };
  }
}
