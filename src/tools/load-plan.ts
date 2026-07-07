import { type ToolDefinition, tool } from '@opencode-ai/plugin';
import { loadPlan } from '../plans';

const z = tool.schema;

export function createLoadPlanTool(workspaceRoot: string): ToolDefinition {
  return tool({
    description: `Load a saved markdown implementation plan from .opencode/extendai-lab/plans/.

Use this when you need the exact content of a previously saved plan before continuing implementation, review, or execution.
Prefer this over asking the user to paste a plan again when the plan already exists in the workspace.`,
    args: {
      query: z
        .string()
        .optional()
        .describe(
          'Optional plan name or partial name. If omitted, the newest incomplete plan is preferred.',
        ),
    },
    async execute(args) {
      const result = loadPlan(
        workspaceRoot,
        typeof args.query === 'string' ? args.query : undefined,
      );

      if (!result.ok) {
        return [
          'Plan load failed.',
          `Reason: ${result.message}`,
        ].join('\n');
      }

      const { plan } = result;
      return [
        `# Saved Plan: ${plan.name}`,
        '',
        `Path: ${plan.relativePath}`,
        `Progress: ${plan.progress.completed}/${plan.progress.total} (${plan.progress.percent}%)`,
        `Complete: ${plan.progress.isComplete ? 'yes' : 'no'}`,
        plan.progress.nextTaskLabel
          ? `Next task: ${plan.progress.nextTaskLabel}`
          : 'Next task: none detected',
        '',
        plan.content,
      ].join('\n');
    },
  });
}
