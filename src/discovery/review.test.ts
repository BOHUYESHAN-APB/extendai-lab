import { describe, expect, test } from 'bun:test';
import { evaluateScientificReview } from './review';

describe('evaluateScientificReview', () => {
  test('continues when evidence and risk are acceptable', () => {
    const result = evaluateScientificReview({
      claimStrength: 'working',
      evidenceCount: 3,
      contradictionCount: 0,
      branchCount: 2,
      computeCost: 'medium',
      riskLevel: 'low',
    });

    expect(result.decision).toBe('continue');
    expect(result.confidenceAdjustment).toBe('raise');
  });

  test('pauses when contradiction, high cost, and weak validation are present', () => {
    const result = evaluateScientificReview({
      claimStrength: 'publication',
      evidenceCount: 1,
      contradictionCount: 1,
      branchCount: 7,
      computeCost: 'high',
      riskLevel: 'high',
      missingValidationNotes: ['Add an external validation dataset.'],
    });

    expect(result.decision).toBe('pause');
    expect(result.reasons).toContain('Evidence conflict detected.');
    expect(result.reasons).toContain('Planned computation is high cost.');
    expect(result.reasons).toContain(
      'Validation gaps remain for a high-strength claim.',
    );
    expect(result.followUps).toContain('Add an external validation dataset.');
  });
});
