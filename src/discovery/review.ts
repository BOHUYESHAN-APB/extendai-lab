import type { ScientificReviewDecision, ScientificReviewInput } from './types';

export function evaluateScientificReview(
  input: ScientificReviewInput,
): ScientificReviewDecision {
  const reasons: string[] = [];
  const followUps: string[] = [];

  if (input.contradictionCount > 0) {
    reasons.push('Evidence conflict detected.');
    followUps.push('Resolve contradictory claims before advancing the loop.');
  }

  if (input.computeCost === 'high') {
    reasons.push('Planned computation is high cost.');
    followUps.push('Require user confirmation or stronger ranking confidence.');
  }

  if (input.riskLevel === 'high') {
    reasons.push('Current conclusion is high risk.');
    followUps.push('Narrow the claim or add stronger supporting evidence.');
  }

  if (input.branchCount > 5) {
    reasons.push('Too many viable branches remain open.');
    followUps.push('Prune candidates before further execution.');
  }

  const validationNotes = input.missingValidationNotes ?? [];
  const needsStrongValidation =
    input.claimStrength === 'decision' || input.claimStrength === 'publication';

  if (needsStrongValidation && input.evidenceCount < 2) {
    reasons.push('Claim strength exceeds current evidence depth.');
    followUps.push('Collect more independent evidence before escalation.');
  }

  if (needsStrongValidation && validationNotes.length > 0) {
    reasons.push('Validation gaps remain for a high-strength claim.');
    followUps.push(...validationNotes);
  }

  if (reasons.length === 0) {
    return {
      decision: 'continue',
      reasons: [],
      followUps: [],
      confidenceAdjustment: 'raise',
    };
  }

  return {
    decision: 'pause',
    reasons,
    followUps,
    confidenceAdjustment: 'lower',
  };
}
