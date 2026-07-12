import { type ToolDefinition, tool } from '@opencode-ai/plugin';
import { savePlan } from '../plans';

const z = tool.schema;

export function createSavePlanTool(workspaceRoot: string): ToolDefinition {
  return tool({
    description: `Save a markdown implementation plan to .opencode/extendai-lab/plans/ and return the real saved path.

Use this after the user approves a plan or explicitly asks you to persist it.
This is especially useful inside longer multi-phase workflows when the
plan should survive the current session.
Do not claim the plan was saved unless this tool returns success.

The path is fixed inside the current workspace. Do not ask the user where to save it unless they explicitly want a different location.`,
    args: {
      name: z
        .string()
        .describe(
          'Descriptive plan name. It will be normalized to a safe markdown filename.',
        ),
      content: z.string().describe('Full markdown plan content to save.'),
      overwrite: z
        .boolean()
        .optional()
        .describe('Overwrite an existing plan with the same normalized name.'),
    },
    async execute(args) {
      const result = savePlan({
        workspaceRoot,
        name: String(args.name),
        content: String(args.content),
        overwrite: args.overwrite === true,
      });

      if (!result.ok) {
        return [
          'Plan save failed.',
          `Reason: ${result.message}`,
          'Do not tell the user the plan was saved.',
        ].join('\n');
      }

      return [
        'Plan saved successfully.',
        `Plan name: ${result.name}`,
        `Plan saved to: ${result.relativePath}`,
        `Bytes written: ${result.bytes}`,
        `Overwritten: ${result.overwritten ? 'yes' : 'no'}`,
        `Next command: /ol-start-work ${result.name}`,
        'Later you can inspect saved plans with list_plans, reload one with load_plan, and load hidden scientific capability with load_domain_pack during execution.',
      ].join('\n');
    },
  });
}
