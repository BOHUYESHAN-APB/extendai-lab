import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initializeNativeRun } from '../opencode-native/service';
import { createArchiveLiteratureTool } from './archive-literature';

let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'extendai-literature-tool-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

function args() {
  return {
    run_query: 'paper-run',
    search_id: 'semantic-scholar-1',
    provider: 'semantic_scholar_fastmcp',
    query: 'protein structure prediction',
    executed_at: '2026-07-17T00:00:00.000Z',
    result_count: 20,
    filters: { year: '2021' },
    records: [
      {
        citation_key: 'jumper2021',
        type: 'article-journal',
        title: 'Highly accurate protein structure prediction',
        authors: [{ family: 'Jumper', given: 'John' }],
        year: 2021,
        doi: 'https://doi.org/10.1038/S41586-021-03819-2',
        url: 'https://doi.org/10.1038/s41586-021-03819-2',
        source_type: 'primary-study' as const,
      },
    ],
  };
}

describe('archive_literature tool', () => {
  test('archives selected MCP results as unverified records by default', async () => {
    const run = initializeNativeRun(tempDir, {
      objective: 'Review scientific literature about protein structures.',
      runID: 'paper-run',
      mode: 'build',
    });
    expect(run.ok).toBe(true);
    if (!run.ok) return;

    const archiveTool = createArchiveLiteratureTool(tempDir);
    const output = await archiveTool.execute(args(), {
      agent: 'build',
    } as never);

    expect(output).toContain('# Literature Archive');
    expect(output).toContain('Records added: 1');
    const stored = JSON.parse(
      readFileSync(join(run.path, 'literature', 'records.jsonl'), 'utf8'),
    );
    expect(stored.metadataStatus).toBe('unverified');
    expect(stored.identifiers.doi).toBe('10.1038/s41586-021-03819-2');
  });

  test('requires a verification source for verified metadata', async () => {
    const run = initializeNativeRun(tempDir, {
      objective: 'Review scientific literature about protein structures.',
      runID: 'paper-run',
      mode: 'build',
    });
    expect(run.ok).toBe(true);

    const input = args();
    const archiveTool = createArchiveLiteratureTool(tempDir);
    const output = await archiveTool.execute(
      {
        ...input,
        records: input.records.map((record) => ({
          ...record,
          metadata_status: 'verified' as const,
        })),
      },
      { agent: 'build' } as never,
    );

    expect(output).toContain('Literature archive failed.');
    expect(output).toContain('requires a verification source');
  });

  test('rejects specialist agents', async () => {
    const archiveTool = createArchiveLiteratureTool(tempDir);

    await expect(
      archiveTool.execute(args(), { agent: 'librarian' } as never),
    ).rejects.toThrow('reserved for primary scientific lanes');
  });

  test('rejects general runs without research activation', async () => {
    initializeNativeRun(tempDir, {
      objective: 'Edit one source file.',
      runID: 'paper-run',
      mode: 'build',
    });
    const archiveTool = createArchiveLiteratureTool(tempDir);
    const output = await archiveTool.execute(args(), {
      agent: 'build',
    } as never);

    expect(output).toContain('has no research activation');
  });
});
