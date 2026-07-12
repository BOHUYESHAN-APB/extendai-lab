import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  extractPlanObjective,
  findPlanFile,
  getPlanProgress,
  listPlans,
  loadPlan,
  savePlan,
} from './service';

let tempDir: string;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'extendai-plan-service-'));
});

afterEach(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('plans/service', () => {
  test('extracts the plan title as the execution objective', () => {
    expect(
      extractPlanObjective(
        '# Analyze disease pathways\n\n## TODOs\n- [ ] 1. Run analysis\n',
        'fallback-name',
      ),
    ).toBe('Analyze disease pathways');
  });

  test('saves and loads a plan', () => {
    const saved = savePlan({
      workspaceRoot: tempDir,
      name: 'Feature Plan',
      content: '# Feature Plan\n\n- [ ] Ship it\n',
    });

    expect(saved.ok).toBe(true);
    if (!saved.ok) {
      return;
    }

    const loaded = loadPlan(tempDir, 'feature-plan');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) {
      return;
    }

    expect(loaded.plan.name).toBe('feature-plan');
    expect(loaded.plan.relativePath).toBe(
      '.opencode/extendai-lab/plans/feature-plan.md',
    );
    expect(loaded.plan.content).toContain('- [ ] Ship it');
  });

  test('lists plans with progress metadata', () => {
    savePlan({
      workspaceRoot: tempDir,
      name: 'Alpha',
      content: '# Alpha\n\n- [x] Done\n- [ ] Next\n',
    });

    const plans = listPlans(tempDir);
    expect(plans).toHaveLength(1);
    expect(plans[0]?.progress.completed).toBe(1);
    expect(plans[0]?.progress.total).toBe(2);
    expect(plans[0]?.progress.nextTaskLabel).toBe('Next');
  });

  test('finds incomplete plan by default', () => {
    savePlan({
      workspaceRoot: tempDir,
      name: 'Complete Plan',
      content: '# Complete\n\n- [x] Done\n',
    });
    savePlan({
      workspaceRoot: tempDir,
      name: 'Open Plan',
      content: '# Open\n\n- [ ] Start\n',
    });

    const plan = findPlanFile(tempDir);
    expect(plan?.name).toBe('open-plan');
  });

  test('parses structured plan progress', () => {
    const progress = getPlanProgress(`# Plan

## TODOs
- [x] 1. One
- [ ] 2. Two

## Notes
- [ ] this should not count

## Final Verification Wave
- [ ] F1. Verify
`);

    expect(progress.total).toBe(3);
    expect(progress.completed).toBe(1);
    expect(progress.nextTaskLabel).toBe('2. Two');
  });
});
