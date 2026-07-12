import { type ToolDefinition, tool } from '@opencode-ai/plugin';
import { loadNativeRun } from '../opencode-native/service';

const z = tool.schema;

export function createLoadNativeRunTool(workspaceRoot: string): ToolDefinition {
  return tool({
    description: `Load a durable native run from .opencode/extendai-lab/runs/.

Use this before continuing a native plan/build workflow so the model can read the
current handoff, state, and artifact files instead of relying on chat history alone.`,
    args: {
      query: z
        .string()
        .optional()
        .describe(
          'Optional run_id or partial relative path. If omitted, the newest run is loaded.',
        ),
    },
    async execute(args) {
      const result = loadNativeRun(
        workspaceRoot,
        typeof args.query === 'string' ? args.query : undefined,
      );

      if (!result.ok) {
        return ['Native run load failed.', `Reason: ${result.message}`].join(
          '\n',
        );
      }

      return [
        `# Native Run: ${result.summary.runID}`,
        '',
        `Path: ${result.summary.relativePath}`,
        `Mode: ${result.summary.mode}`,
        `Lenses: ${result.summary.lenses.join(', ')}`,
        ...(result.state.research
          ? [
              `Profiles: ${result.state.research.profiles.join(', ')}`,
              `Recommended packs: ${result.state.research.recommendedPacks
                .map((item) => item.packId)
                .join(', ')}`,
            ]
          : []),
        ...(result.state.discovery
          ? [
              `Discovery stage: ${result.state.discovery.stage}`,
              `Goal status: ${result.state.discovery.goalStatus}`,
              `Scientific review: ${result.state.discovery.lastReviewDecision ?? 'none'}`,
            ]
          : []),
        `Updated: ${result.summary.updatedAt}`,
        '',
        ...result.files.flatMap((file) => [
          `## ${file.path}`,
          `Path: ${file.relativePath}`,
          '',
          file.content,
          '',
        ]),
      ].join('\n');
    },
  });
}
