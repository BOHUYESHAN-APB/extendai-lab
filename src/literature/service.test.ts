import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initializeNativeRun, loadNativeRun } from '../opencode-native/service';
import type { LiteratureRecord } from './contracts';
import {
  archiveLiteratureBatch,
  normalizeLiteratureRecord,
  withLiteratureArchiveLock,
} from './service';

let tempDir: string;
let runDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'extendai-literature-archive-'));
  const run = initializeNativeRun(tempDir, {
    objective: 'Review scientific literature about protein structures.',
    runID: 'papers',
    mode: 'build',
  });
  if (!run.ok) throw new Error(run.message);
  runDir = run.path;
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

function record(overrides: Partial<LiteratureRecord> = {}): LiteratureRecord {
  return {
    id: 'paper-alphafold-2021',
    citation: {
      id: 'jumper2021',
      type: 'article-journal',
      title: 'Highly accurate protein structure prediction',
      author: [{ family: 'Jumper', given: 'John' }],
      issued: { 'date-parts': [[2021]] },
      DOI: 'https://doi.org/10.1038/S41586-021-03819-2',
    },
    identifiers: { doi: 'https://doi.org/10.1038/S41586-021-03819-2' },
    sourceType: 'primary-study',
    metadataStatus: 'unverified',
    retrievedFrom: ['semantic_scholar_fastmcp'],
    verifiedBy: [],
    accessedAt: '2026-07-17T00:00:00.000Z',
    ...overrides,
  };
}

describe('literature archive service', () => {
  test('archives a search and normalizes stable identifiers', () => {
    const result = archiveLiteratureBatch(runDir, {
      search: {
        id: 'search-1',
        provider: 'semantic_scholar_fastmcp',
        query: 'protein structure prediction',
        executedAt: '2026-07-17T00:00:00.000Z',
        resultCount: 20,
        filters: { year: '2021' },
      },
      records: [record()],
    });

    expect(result).toEqual({
      ok: true,
      searchAdded: true,
      recordsAdded: 1,
      recordsMerged: 0,
      recordsUnchanged: 0,
      totalRecords: 1,
    });
    const stored = JSON.parse(
      readFileSync(join(runDir, 'literature', 'records.jsonl'), 'utf8'),
    );
    expect(stored.identifiers.doi).toBe('10.1038/s41586-021-03819-2');
    expect(stored.citation.DOI).toBe('10.1038/s41586-021-03819-2');
  });

  test('merges duplicate records across retrieval and verification sources', () => {
    const search = {
      id: 'search-1',
      provider: 'semantic_scholar_fastmcp',
      query: 'protein structure prediction',
      executedAt: '2026-07-17T00:00:00.000Z',
      resultCount: 1,
      filters: {},
    };
    expect(
      archiveLiteratureBatch(runDir, { search, records: [record()] }).ok,
    ).toBe(true);

    const result = archiveLiteratureBatch(runDir, {
      search: { ...search, id: 'search-2', provider: 'crossref' },
      records: [
        record({
          id: 'crossref-result-1',
          identifiers: { doi: '10.1038/s41586-021-03819-2' },
          metadataStatus: 'verified',
          retrievedFrom: ['crossref'],
          verifiedBy: ['crossref'],
          accessedAt: '2026-07-17T01:00:00.000Z',
        }),
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.recordsMerged).toBe(1);
    expect(result.totalRecords).toBe(1);
    const stored = JSON.parse(
      readFileSync(join(runDir, 'literature', 'records.jsonl'), 'utf8'),
    );
    expect(stored.metadataStatus).toBe('verified');
    expect(stored.retrievedFrom).toEqual([
      'semantic_scholar_fastmcp',
      'crossref',
    ]);
    expect(stored.verifiedBy).toEqual(['crossref']);
    expect(stored.citation.id).toBe('jumper2021');
  });

  test('retains newly discovered stable identifiers during merge', () => {
    const search = {
      id: 'search-identifiers-1',
      provider: 'paper_search_mcp',
      query: 'protein structure prediction',
      executedAt: '2026-07-17T00:00:00.000Z',
      resultCount: 1,
      filters: {},
    };
    expect(
      archiveLiteratureBatch(runDir, { search, records: [record()] }).ok,
    ).toBe(true);

    const result = archiveLiteratureBatch(runDir, {
      search: { ...search, id: 'search-identifiers-2' },
      records: [
        record({
          identifiers: {
            doi: '10.1038/s41586-021-03819-2',
            pmid: '34265844',
          },
          retrievedFrom: ['pubmed'],
        }),
      ],
    });

    expect(result.ok).toBe(true);
    const stored = JSON.parse(
      readFileSync(join(runDir, 'literature', 'records.jsonl'), 'utf8'),
    );
    expect(stored.identifiers.pmid).toBe('34265844');
    expect(stored.citation.DOI).toBe('10.1038/s41586-021-03819-2');
  });

  test('normalizes PMID, PMCID, and arXiv URLs and versions', () => {
    const normalized = normalizeLiteratureRecord(
      record({
        identifiers: {
          pmid: 'https://pubmed.ncbi.nlm.nih.gov/34265844/?format=pubmed',
          pmcid: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8371605/',
          arXiv: 'https://arxiv.org/pdf/2103.14030v2.pdf',
        },
        citation: { ...record().citation, DOI: undefined },
      }),
    );

    expect(normalized.identifiers).toEqual({
      doi: undefined,
      pmid: '34265844',
      pmcid: 'PMC8371605',
      arXiv: '2103.14030',
    });
  });

  test('promotes a canonical citation DOI into stable identifiers', () => {
    const normalized = normalizeLiteratureRecord(
      record({
        identifiers: {},
        citation: {
          ...record().citation,
          DOI: 'https://doi.org/10.1038/S41586-021-03819-2',
        },
      }),
    );

    expect(normalized.identifiers.doi).toBe('10.1038/s41586-021-03819-2');
    expect(normalized.citation.DOI).toBe('10.1038/s41586-021-03819-2');
  });

  test('rejects a malformed citation DOI even with another identifier', () => {
    expect(() =>
      normalizeLiteratureRecord(
        record({
          identifiers: { pmid: '34265844' },
          citation: { ...record().citation, DOI: 'not-a-doi' },
        }),
      ),
    ).toThrow();
  });

  test('rejects malformed canonical identifiers', () => {
    const result = archiveLiteratureBatch(runDir, {
      search: {
        id: 'search-invalid',
        provider: 'paper_search_mcp',
        query: 'invalid identifier',
        executedAt: '2026-07-17T00:00:00.000Z',
        resultCount: 1,
        filters: {},
      },
      records: [
        record({
          identifiers: { pmid: 'not-a-pmid' },
          citation: { ...record().citation, DOI: undefined },
        }),
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe('invalid-input');
  });

  test('merges harmless title punctuation and subtitle differences', () => {
    const search = {
      id: 'search-title-1',
      provider: 'paper_search_mcp',
      query: 'protein structure prediction',
      executedAt: '2026-07-17T00:00:00.000Z',
      resultCount: 1,
      filters: {},
    };
    expect(
      archiveLiteratureBatch(runDir, { search, records: [record()] }).ok,
    ).toBe(true);

    const result = archiveLiteratureBatch(runDir, {
      search: { ...search, id: 'search-title-2' },
      records: [
        record({
          id: 'provider-record',
          citation: {
            ...record().citation,
            id: 'provider2021',
            title:
              '<b>Highly accurate protein-structure prediction</b>: AlphaFold',
          },
          retrievedFrom: ['crossref'],
        }),
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.recordsMerged).toBe(1);
  });

  test('rejects conflicting titles for the same stable identifier', () => {
    const search = {
      id: 'search-1',
      provider: 'paper_search_mcp',
      query: 'protein structure prediction',
      executedAt: '2026-07-17T00:00:00.000Z',
      resultCount: 1,
      filters: {},
    };
    expect(
      archiveLiteratureBatch(runDir, { search, records: [record()] }).ok,
    ).toBe(true);

    const result = archiveLiteratureBatch(runDir, {
      search: { ...search, id: 'search-2' },
      records: [
        record({
          id: 'conflict',
          citation: {
            ...record().citation,
            id: 'different2021',
            title: 'A different publication',
          },
        }),
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe('conflict');
    expect(result.message).toContain('conflicting titles');
  });

  test('rejects high-overlap titles that change scientific meaning', () => {
    const search = {
      id: 'search-overlap-1',
      provider: 'paper_search_mcp',
      query: 'protein structure prediction',
      executedAt: '2026-07-17T00:00:00.000Z',
      resultCount: 1,
      filters: {},
    };
    expect(
      archiveLiteratureBatch(runDir, { search, records: [record()] }).ok,
    ).toBe(true);

    const result = archiveLiteratureBatch(runDir, {
      search: { ...search, id: 'search-overlap-2' },
      records: [
        record({
          id: 'changed-meaning',
          citation: {
            ...record().citation,
            title: 'Highly inaccurate protein structure prediction',
          },
        }),
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe('conflict');
  });

  test('rejects archival after the native run generation changes', () => {
    const result = archiveLiteratureBatch(
      runDir,
      {
        search: {
          id: 'search-stale-run',
          provider: 'paper_search_mcp',
          query: 'protein structure prediction',
          executedAt: '2026-07-17T00:00:00.000Z',
          resultCount: 1,
          filters: {},
        },
        records: [record()],
      },
      { expectedRunGeneration: 'stale-generation' },
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe('conflict');
    expect(result.message).toContain('generation changed');
    expect(
      readFileSync(join(runDir, 'literature', 'records.jsonl'), 'utf8').trim(),
    ).toBe('');
  });

  test('is idempotent for an identical search and record', () => {
    const input = {
      search: {
        id: 'search-1',
        provider: 'paper_search_mcp',
        query: 'protein structure prediction',
        executedAt: '2026-07-17T00:00:00.000Z',
        resultCount: 1,
        filters: {},
      },
      records: [record()],
    };
    expect(archiveLiteratureBatch(runDir, input).ok).toBe(true);

    const repeated = archiveLiteratureBatch(runDir, input);
    expect(repeated).toEqual({
      ok: true,
      searchAdded: false,
      recordsAdded: 0,
      recordsMerged: 0,
      recordsUnchanged: 1,
      totalRecords: 1,
    });
  });

  test('treats reordered search filters as an idempotent retry', () => {
    const base = {
      id: 'search-filters',
      provider: 'paper_search_mcp',
      query: 'protein structure prediction',
      executedAt: '2026-07-17T00:00:00.000Z',
      resultCount: 1,
    };
    expect(
      archiveLiteratureBatch(runDir, {
        search: { ...base, filters: { year: '2021', type: 'article' } },
        records: [],
      }).ok,
    ).toBe(true);

    const repeated = archiveLiteratureBatch(runDir, {
      search: { ...base, filters: { type: 'article', year: '2021' } },
      records: [],
    });
    expect(repeated.ok).toBe(true);
    if (!repeated.ok) return;
    expect(repeated.searchAdded).toBe(false);
  });

  test('refuses a second writer while the archive lock is held', () => {
    const result = withLiteratureArchiveLock(runDir, () =>
      archiveLiteratureBatch(runDir, {
        search: {
          id: 'search-locked',
          provider: 'paper_search_mcp',
          query: 'protein structure prediction',
          executedAt: '2026-07-17T00:00:00.000Z',
          resultCount: 0,
          filters: {},
        },
        records: [],
      }),
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe('busy');
  });

  test('reclaims a stale lock directory', () => {
    const literatureDir = join(runDir, 'literature');
    const lockPath = join(literatureDir, '.archive.lock');
    mkdirSync(lockPath);
    const staleTime = new Date(Date.now() - 2 * 60 * 60 * 1_000);
    utimesSync(lockPath, staleTime, staleTime);

    const result = archiveLiteratureBatch(runDir, {
      search: {
        id: 'search-after-dead-owner',
        provider: 'paper_search_mcp',
        query: 'protein structure prediction',
        executedAt: '2026-07-17T00:00:00.000Z',
        resultCount: 0,
        filters: {},
      },
      records: [],
    });

    expect(result.ok).toBe(true);
    expect(existsSync(lockPath)).toBe(false);
  });

  test('recovers an interrupted archive transaction when loading a run', () => {
    const literatureDir = join(runDir, 'literature');
    const transactionPath = join(literatureDir, '.archive-transaction.json');
    const storedRecord = record({
      identifiers: { doi: '10.1038/s41586-021-03819-2' },
      citation: {
        ...record().citation,
        DOI: '10.1038/s41586-021-03819-2',
      },
    });
    writeFileSync(
      transactionPath,
      JSON.stringify({
        version: 1,
        writes: [
          {
            path: 'searches.jsonl',
            content: '',
          },
          {
            path: 'records.jsonl',
            content: `${JSON.stringify(storedRecord)}\n`,
          },
        ],
      }),
      'utf8',
    );

    const loaded = loadNativeRun(tempDir, 'papers');
    expect(loaded.ok).toBe(true);
    expect(existsSync(transactionPath)).toBe(false);
    expect(
      readFileSync(join(literatureDir, 'records.jsonl'), 'utf8'),
    ).toContain('paper-alphafold-2021');
  });
});
