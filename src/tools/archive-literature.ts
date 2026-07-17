import { type ToolDefinition, tool } from '@opencode-ai/plugin';
import {
  archiveLiteratureBatch,
  type LiteratureRecord,
  normalizeLiteratureRecord,
} from '../literature';
import { loadNativeRun } from '../opencode-native/service';
import { SCIENTIFIC_RUN_ALLOWED_AGENTS } from './load-domain-pack';

const z = tool.schema;

export function createArchiveLiteratureTool(
  workspaceRoot: string,
  allowedAgents: ReadonlySet<string> = SCIENTIFIC_RUN_ALLOWED_AGENTS,
): ToolDefinition {
  return tool({
    description: `Archive selected literature MCP results into a durable research run.

Call this after a literature search, before using retrieved papers as citations.
It records search provenance, normalizes stable identifiers, merges duplicate
records across providers, and keeps retrieved metadata unverified unless an
authoritative verification source is named. It does not search the web, infer
missing bibliographic fields, or decide whether a paper supports a claim.`,
    args: {
      run_query: z.string().min(1).describe('Native research run id or query.'),
      search_id: z
        .string()
        .min(1)
        .describe('Stable id for idempotent retry of this search event.'),
      provider: z
        .string()
        .min(1)
        .describe('Exact MCP or API provider used for this search.'),
      query: z
        .string()
        .min(1)
        .describe('Exact search query sent to the provider.'),
      executed_at: z
        .string()
        .datetime()
        .describe('ISO timestamp for the search execution.'),
      result_count: z
        .number()
        .int()
        .min(0)
        .describe('Total results reported before screening.'),
      filters: z
        .record(z.string(), z.string())
        .optional()
        .describe('Provider filters as string key-value pairs.'),
      records: z.array(
        z.object({
          record_id: z
            .string()
            .min(1)
            .optional()
            .describe(
              'Optional local id. Derived from identifiers if omitted.',
            ),
          citation_key: z
            .string()
            .min(1)
            .describe('Stable citation key for derived bibliography output.'),
          type: z
            .string()
            .min(1)
            .describe('CSL item type, such as article-journal.'),
          title: z.string().min(1),
          authors: z.array(
            z.object({
              family: z.string().min(1),
              given: z.string().min(1).optional(),
            }),
          ),
          year: z.number().int().min(1).optional(),
          doi: z.string().min(1).optional(),
          pmid: z.string().min(1).optional(),
          pmcid: z.string().min(1).optional(),
          arxiv: z.string().min(1).optional(),
          url: z.string().url().optional(),
          source_type: z.enum([
            'primary-study',
            'review',
            'preprint',
            'dataset',
            'software',
          ]),
          metadata_status: z
            .enum(['verified', 'unverified', 'retracted'])
            .optional(),
          verification_sources: z.array(z.string().min(1)).optional(),
        }),
      ),
    },
    async execute(args, toolContext) {
      if (
        !toolContext ||
        typeof toolContext !== 'object' ||
        !('agent' in toolContext) ||
        typeof toolContext.agent !== 'string'
      ) {
        throw new Error('archive_literature requires agent');
      }
      if (!allowedAgents.has(toolContext.agent)) {
        throw new Error(
          `archive_literature is reserved for primary scientific lanes, not ${toolContext.agent}`,
        );
      }

      const run = loadNativeRun(workspaceRoot, args.run_query);
      if (!run.ok) {
        return ['Literature archive failed.', `Reason: ${run.message}`].join(
          '\n',
        );
      }
      if (!run.state.research) {
        return [
          'Literature archive failed.',
          `Reason: native run has no research activation: ${run.summary.runID}`,
        ].join('\n');
      }

      const provider = args.provider.trim();
      let records: LiteratureRecord[];
      try {
        records = args.records.map((record) => {
          const identifiers = {
            doi: record.doi,
            pmid: record.pmid,
            pmcid: record.pmcid,
            arXiv: record.arxiv,
          };
          const identifier =
            record.doi ?? record.pmid ?? record.pmcid ?? record.arxiv;
          return normalizeLiteratureRecord({
            id:
              record.record_id ??
              `${provider}:${identifier ?? record.citation_key}`,
            citation: {
              id: record.citation_key,
              type: record.type,
              title: record.title,
              author: record.authors,
              issued: record.year
                ? { 'date-parts': [[record.year]] }
                : undefined,
              DOI: record.doi,
              URL: record.url,
            },
            identifiers,
            sourceType: record.source_type,
            metadataStatus: record.metadata_status ?? 'unverified',
            retrievedFrom: [provider],
            verifiedBy: record.verification_sources ?? [],
            accessedAt: args.executed_at,
          });
        });
      } catch (error) {
        return [
          'Literature archive failed.',
          `Reason: ${error instanceof Error ? error.message : 'Invalid literature record'}`,
        ].join('\n');
      }

      const result = archiveLiteratureBatch(
        run.summary.path,
        {
          search: {
            id: args.search_id,
            provider,
            query: args.query.trim(),
            executedAt: args.executed_at,
            resultCount: args.result_count,
            filters: args.filters ?? {},
          },
          records,
        },
        { expectedRunGeneration: run.state.generation },
      );
      if (!result.ok) {
        return ['Literature archive failed.', `Reason: ${result.message}`].join(
          '\n',
        );
      }

      return [
        '# Literature Archive',
        '',
        `Run: ${run.summary.runID}`,
        `Search: ${args.search_id}`,
        `Provider: ${provider}`,
        `Search added: ${result.searchAdded ? 'yes' : 'no'}`,
        `Records added: ${result.recordsAdded}`,
        `Records merged: ${result.recordsMerged}`,
        `Records unchanged: ${result.recordsUnchanged}`,
        `Total canonical records: ${result.totalRecords}`,
        '',
        'Persisted: literature/searches.jsonl, literature/records.jsonl',
      ].join('\n');
    },
  });
}
