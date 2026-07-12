import { type ToolDefinition, tool } from '@opencode-ai/plugin';
import { recordNativeRunScientificReview } from '../opencode-native/service';
import { SCIENTIFIC_RUN_ALLOWED_AGENTS } from './load-domain-pack';

const z = tool.schema;

export function createReviewScientificRunTool(
  workspaceRoot: string,
  allowedAgents: ReadonlySet<string> = SCIENTIFIC_RUN_ALLOWED_AGENTS,
): ToolDefinition {
  return tool({
    description: `Evaluate and persist the scientific review gate for a durable research run.

Use this after a meaningful evidence, ranking, or execution wave and before
claiming progress or launching expensive work. A pause decision does not execute
further work: it records the blockers in review-notes.md and makes continuation
prompt the active agent to resolve them first.`,
    args: {
      run_query: z
        .string()
        .min(1)
        .describe('Required native run id or relative-path query.'),
      claim_strength: z.enum([
        'exploratory',
        'working',
        'decision',
        'publication',
      ]),
      evidence_count: z.number().int().min(0),
      contradiction_count: z.number().int().min(0),
      branch_count: z.number().int().min(0),
      compute_cost: z.enum(['low', 'medium', 'high']),
      risk_level: z.enum(['low', 'medium', 'high']),
      missing_validation_notes: z
        .array(z.string())
        .optional()
        .describe('Concrete validation gaps required before a stronger claim.'),
      resolved_follow_ups: z
        .array(z.string())
        .optional()
        .describe(
          'Exact follow-up items from the previous paused review that are now resolved.',
        ),
    },
    async execute(args, toolContext) {
      if (
        !toolContext ||
        typeof toolContext !== 'object' ||
        !('agent' in toolContext) ||
        typeof toolContext.agent !== 'string'
      ) {
        throw new Error('review_scientific_run requires agent');
      }
      if (!allowedAgents.has(toolContext.agent)) {
        throw new Error(
          `review_scientific_run is reserved for primary scientific lanes, not ${toolContext.agent}`,
        );
      }

      const result = recordNativeRunScientificReview(
        workspaceRoot,
        args.run_query,
        {
          claimStrength: args.claim_strength,
          evidenceCount: args.evidence_count,
          contradictionCount: args.contradiction_count,
          branchCount: args.branch_count,
          computeCost: args.compute_cost,
          riskLevel: args.risk_level,
          missingValidationNotes: args.missing_validation_notes,
          resolvedFollowUps: args.resolved_follow_ups,
        },
      );
      if (!result.ok) {
        return ['Scientific review failed.', `Reason: ${result.message}`].join(
          '\n',
        );
      }

      const decision = result.review.decision;
      return [
        '# Scientific Review',
        '',
        `Run: ${result.state.runID}`,
        `Decision: ${decision.decision}`,
        `Confidence adjustment: ${decision.confidenceAdjustment}`,
        ...(decision.reasons.length > 0
          ? ['', 'Reasons:', ...decision.reasons.map((item) => `- ${item}`)]
          : []),
        ...(decision.followUps.length > 0
          ? [
              '',
              'Required follow-ups:',
              ...decision.followUps.map((item) => `- ${item}`),
            ]
          : []),
        '',
        'Persisted: state.json, state.yaml, review-notes.md, handoff.md',
      ].join('\n');
    },
  });
}
