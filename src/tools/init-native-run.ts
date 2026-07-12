import { type ToolDefinition, tool } from '@opencode-ai/plugin';
import { initializeNativeRun } from '../opencode-native/service';
import { extractPlanObjective, loadPlan } from '../plans';

const z = tool.schema;

export function createInitNativeRunTool(workspaceRoot: string): ToolDefinition {
  return tool({
    description: `Initialize a durable execution run from a saved plan under .opencode/extendai-lab/plans/.

Use this after native plan, prometheus, or another compatible primary lane has
saved the canonical plan with save_plan. The run references that saved plan and
creates execution state, handoff, and domain artifacts without creating a
second independent plan.`,
    args: {
      plan_query: z
        .string()
        .optional()
        .describe(
          'Saved plan name or partial name. If omitted, the newest incomplete plan is preferred.',
        ),
      run_id: z
        .string()
        .optional()
        .describe('Optional stable run identifier. Defaults to the plan name.'),
      overwrite: z
        .boolean()
        .optional()
        .describe('Reinitialize the existing run for this saved plan.'),
    },
    async execute(args) {
      const loadedPlan = loadPlan(
        workspaceRoot,
        typeof args.plan_query === 'string' ? args.plan_query : undefined,
      );
      if (!loadedPlan.ok) {
        return [
          'Native run initialization failed.',
          `Reason: ${loadedPlan.message}`,
          'Save a plan first with save_plan.',
        ].join('\n');
      }

      const plan = loadedPlan.plan;
      const result = initializeNativeRun(workspaceRoot, {
        objective: extractPlanObjective(plan.content, plan.name),
        domainHints: [plan.content],
        runID: typeof args.run_id === 'string' ? args.run_id : plan.name,
        mode: 'build',
        overwrite: args.overwrite === true,
        sourcePlan: {
          name: plan.name,
          relativePath: plan.relativePath,
        },
      });

      if (!result.ok) {
        return [
          'Native run initialization failed.',
          `Reason: ${result.message}`,
        ].join('\n');
      }

      return [
        `# Native Run: ${result.runID}`,
        '',
        `Path: ${result.relativePath}`,
        `Mode: ${result.state.mode}`,
        `Mechanism: ${result.state.mechanism}`,
        `Lenses: ${result.state.lenses.join(', ')}`,
        `Toolchains: ${result.state.toolchains.map((item) => item.id).join(', ')}`,
        ...(result.state.research
          ? [
              `Profiles: ${result.state.research.profiles.join(', ')}`,
              `Recommended packs: ${result.state.research.recommendedPacks
                .map((item) => item.packId)
                .join(', ')}`,
            ]
          : []),
        `Overwritten: ${result.overwritten ? 'yes' : 'no'}`,
        '',
        'Files:',
        ...result.files.map((file) => `- ${file.path}: ${file.reason}`),
      ].join('\n');
    },
  });
}
