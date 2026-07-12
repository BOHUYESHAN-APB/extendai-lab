import { type ToolDefinition, tool } from '@opencode-ai/plugin';
import { DOMAIN_PACK_IDS } from '../discovery/types';
import { getDomainPackSessionManager } from '../domain-packs';
import {
  loadNativeRun,
  recordNativeRunDomainPackLoad,
} from '../opencode-native/service';

const z = tool.schema;

export const SCIENTIFIC_RUN_ALLOWED_AGENTS = new Set([
  'build',
  'plan',
  'orchestrator',
  'deep-worker',
  'prometheus',
  'planner',
  'atlas',
  'executor',
  'bio-orchestrator',
  'bio-analyst',
  'chem-orchestrator',
  'chem-analyst',
]);

export function createLoadDomainPackTool(
  workspaceRoot: string,
  allowedAgents: ReadonlySet<string> = SCIENTIFIC_RUN_ALLOWED_AGENTS,
): ToolDefinition {
  const sessionManager = getDomainPackSessionManager();

  return tool({
    description: `Load a hidden biology-first domain pack into the current session.

Use this for autonomous scientific production work after profiles or durable run
artifacts recommend a pack. Domain packs are hidden, session-scoped capability
bundles. They complement native and V1 primary lanes without replacing them.

Prefer passing run_query so the tool can reuse the current run's recommended
pack reason, categories, and narrowing query.`,
    args: {
      pack_id: z.enum(DOMAIN_PACK_IDS),
      query: z
        .string()
        .optional()
        .describe('Optional narrowing query for the pack content to load.'),
      categories: z
        .array(z.string())
        .optional()
        .describe(
          'Optional category hints such as multi-omics or plant-biology.',
        ),
      run_query: z
        .string()
        .optional()
        .describe(
          'Optional native run id or query to reuse recommended pack metadata.',
        ),
      max_items: z
        .number()
        .int()
        .min(1)
        .max(12)
        .optional()
        .describe('Maximum number of catalog entries to load for this call.'),
    },
    async execute(args, toolContext) {
      if (
        !toolContext ||
        typeof toolContext !== 'object' ||
        !('sessionID' in toolContext) ||
        typeof toolContext.sessionID !== 'string'
      ) {
        throw new Error('load_domain_pack requires sessionID');
      }

      if (!('agent' in toolContext) || typeof toolContext.agent !== 'string') {
        throw new Error('load_domain_pack requires agent');
      }
      if (!allowedAgents.has(toolContext.agent)) {
        throw new Error(
          `load_domain_pack is reserved for primary scientific lanes, not ${toolContext.agent}`,
        );
      }

      const packID = args.pack_id;
      let query =
        typeof args.query === 'string' ? args.query.trim() : undefined;
      let categories = Array.isArray(args.categories)
        ? args.categories.map((item) => String(item))
        : undefined;
      let provenance: string[] = [];
      let runID: string | undefined;

      if (typeof args.run_query === 'string' && args.run_query.trim()) {
        const loadedRun = loadNativeRun(workspaceRoot, args.run_query.trim());
        if (!loadedRun.ok) {
          return [
            'Domain pack load failed.',
            `Reason: ${loadedRun.message}`,
          ].join('\n');
        }

        runID = loadedRun.summary.runID;

        const recommendation = loadedRun.state.research?.recommendedPacks.find(
          (item) => item.packId === packID,
        );
        if (recommendation) {
          query ||= recommendation.narrowingQuery || loadedRun.state.objective;
          categories ??= recommendation.categories;
          provenance = [
            `Run: ${loadedRun.summary.runID}`,
            `Reason: ${recommendation.reason}`,
            `Source profile: ${recommendation.sourceProfile}`,
          ];
        }
      }

      if (!query && (!categories || categories.length === 0)) {
        return [
          'Domain pack load failed.',
          'Reason: provide query, categories, or run_query so the hidden pack can be narrowed safely.',
        ].join('\n');
      }

      const result = sessionManager.loadPack(toolContext.sessionID, {
        packId: packID,
        query,
        categories,
        maxItems:
          typeof args.max_items === 'number' ? args.max_items : undefined,
      });

      if (result.selectedEntries.length === 0) {
        return [
          `# Domain Pack: ${packID}`,
          '',
          'No matching entries were found for the requested narrowing query.',
        ].join('\n');
      }

      const persistence = runID
        ? recordNativeRunDomainPackLoad(workspaceRoot, runID, {
            packId: packID,
            entryIds: result.selectedEntries.map((entry) => entry.id),
            query,
            categories: result.categories,
          })
        : undefined;
      const persistenceLines = persistence
        ? persistence.ok
          ? [`Persisted to run: ${runID}`]
          : [`Persistence warning: ${persistence.message}`]
        : [];

      return [
        `# Domain Pack: ${result.packId}`,
        '',
        `Description: ${result.packDescription}`,
        `Session: ${toolContext.sessionID}`,
        ...(query ? [`Query: ${query}`] : []),
        ...(result.categories.length > 0
          ? [`Categories: ${result.categories.join(', ')}`]
          : []),
        ...provenance,
        `Loaded now: ${result.selectedEntries.length}`,
        `Loaded in session total: ${result.loadedEntries.length}`,
        ...persistenceLines,
        '',
        ...result.selectedEntries.flatMap((entry) => [
          `## ${entry.title}`,
          `Entry ID: ${entry.id}`,
          `Score: ${entry.score}`,
          `Categories: ${entry.categories.join(', ')}`,
          `Description: ${entry.description}`,
          '',
          ...entry.files.flatMap((file) => [
            `### ${file.relativePath}`,
            `Role: ${file.role}`,
            `Reuse mode: ${file.reuseMode}`,
            '',
            file.content,
            '',
          ]),
        ]),
      ].join('\n');
    },
  });
}
