import { type ToolDefinition, tool } from '@opencode-ai/plugin';
import { listPlans } from '../plans';

export function createListPlansTool(workspaceRoot: string): ToolDefinition {
  return tool({
    description:
      'List saved implementation plans from .opencode/extendai-lab/plans/ with progress and path information.',
    args: {},
    async execute() {
      const plans = listPlans(workspaceRoot);
      if (plans.length === 0) {
        return 'No saved plans found in .opencode/extendai-lab/plans/.';
      }

      return [
        '# Saved Plans',
        '',
        ...plans.map((plan) => {
          const next = plan.progress.nextTaskLabel
            ? `\n  Next: ${plan.progress.nextTaskLabel}`
            : '';
          const description = plan.description
            ? `\n  Summary: ${plan.description}`
            : '';
          return `- ${plan.name}\n  Path: ${plan.relativePath}\n  Progress: ${plan.progress.completed}/${plan.progress.total} (${plan.progress.percent}%)${description}${next}`;
        }),
      ].join('\n');
    },
  });
}
