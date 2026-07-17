import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { savePlan } from '../plans';
import {
  initializeNativeRun,
  listNativeRuns,
  loadNativeRun,
  recordNativeRunDomainPackLoad,
  recordNativeRunScientificReview,
  updateNativeRunMode,
} from './service';

let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'extendai-native-run-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

function createSavedPlan(name: string, content: string) {
  const saved = savePlan({
    workspaceRoot: tempDir,
    name,
    content,
  });
  if (!saved.ok) {
    throw new Error(saved.message);
  }
  return saved;
}

describe('opencode-native service', () => {
  test('initializes a native run with durable artifacts', () => {
    const sourcePlan = createSavedPlan(
      'docking-review',
      '# Docking review\n\n- [ ] 1. Review papers and rank compounds for docking.\n',
    );
    const result = initializeNativeRun(tempDir, {
      objective: 'Docking review',
      requestedOutputs: ['report'],
      domainHints: [
        'Review papers and rank compounds for docking against a target protein.',
      ],
      runID: 'run-1',
      mode: 'build',
      sourcePlan: {
        name: sourcePlan.name,
        relativePath: sourcePlan.relativePath,
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.relativePath).toBe('.opencode/extendai-lab/runs/run-1');
    expect(result.files.some((file) => file.path === 'plan.md')).toBe(false);
    expect(
      result.files.some((file) => file.path === 'domain-pack-plan.md'),
    ).toBe(true);
    expect(result.state.mode).toBe('build');
    expect(result.state.mechanism).toBe('template-plus-state');
    expect(result.state.objective).toBe('Docking review');
    expect(result.state.sourcePlan?.relativePath).toBe(sourcePlan.relativePath);
    expect(result.state.toolchains.map((item) => item.id)).toContain(
      'writing-output',
    );
    expect(result.state.research?.profiles).toContain('paper-profile');
    expect(result.state.research?.recommendedPacks).toBeDefined();
    expect(
      result.files.some((file) => file.path === 'literature/records.jsonl'),
    ).toBe(true);

    const loaded = loadNativeRun(tempDir, 'run-1');
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(
        loaded.files.find((file) => file.path === 'domain-pack-plan.md')
          ?.content,
      ).toContain('docking-screening-pack');
      expect(
        loaded.files.find((file) => file.path === 'domain-pack-plan.md')
          ?.content,
      ).toContain('they do not replace domain agents');
      expect(
        loaded.files.find((file) => file.path === 'source-plan.md')?.content,
      ).toContain('Review papers and rank compounds');
      expect(
        loaded.files.some((file) => file.path === 'hypothesis-board.md'),
      ).toBe(true);
      expect(loaded.files.some((file) => file.path === 'run-log.md')).toBe(
        true,
      );
      expect(loaded.files.some((file) => file.path === 'state.yaml')).toBe(
        true,
      );
      expect(
        JSON.parse(
          loaded.files.find(
            (file) => file.path === 'literature/citation-audit.json',
          )?.content ?? '{}',
        ),
      ).toEqual({ schemaVersion: 1, auditedAt: null, findings: [] });
    }
  });

  test('loads the latest native run by default', () => {
    initializeNativeRun(tempDir, {
      objective: 'Analyze RNA-seq pathway shifts.',
      runID: 'first',
    });
    initializeNativeRun(tempDir, {
      objective: 'Review docking candidates.',
      runID: 'second',
      overwrite: true,
    });

    const loaded = loadNativeRun(tempDir);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) {
      return;
    }

    expect(loaded.summary.runID).toBe('second');
    expect(loaded.files.some((file) => file.path === 'state.json')).toBe(true);
  });

  test('lists native runs with mode and lenses', () => {
    initializeNativeRun(tempDir, {
      objective: 'Analyze RNA-seq pathway shifts.',
      runID: 'omics-1',
    });

    const runs = listNativeRuns(tempDir);
    expect(runs).toHaveLength(1);
    expect(runs[0]?.runID).toBe('omics-1');
    expect(runs[0]?.lenses).toContain('omics');
  });

  test('does not attach research packs to general coding runs', () => {
    const result = initializeNativeRun(tempDir, {
      objective: 'Edit one source file and run tests.',
      runID: 'code-1',
      mode: 'build',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.state.research).toBeUndefined();
    expect(
      result.files.some((file) => file.path === 'domain-pack-plan.md'),
    ).toBe(false);
  });

  test('persists mode transitions before continuation', () => {
    initializeNativeRun(tempDir, {
      objective: 'mode-test',
      runID: 'mode-test',
      mode: 'plan',
    });

    const updated = updateNativeRunMode(tempDir, 'mode-test', 'build');
    expect(updated.ok).toBe(true);

    const loaded = loadNativeRun(tempDir, 'mode-test');
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.state.mode).toBe('build');
      expect(loaded.state.mechanism).toBe('template-plus-state');
      expect(loaded.summary.mode).toBe('build');
      expect(
        loaded.files.find((file) => file.path === 'handoff.md')?.content,
      ).toContain('Current mode: build');
      expect(
        loaded.files.find((file) => file.path === 'topic-brief.md')?.content,
      ).toContain('Mode: build');
    }
  });

  test('merges loaded domain pack entries across durable artifacts', () => {
    const initialized = initializeNativeRun(tempDir, {
      objective: 'Analyze RNA-seq pathways and target networks.',
      runID: 'pack-state',
      mode: 'build',
    });
    expect(initialized.ok).toBe(true);
    if (!initialized.ok || !initialized.state.discovery) {
      return;
    }
    writeFileSync(
      join(initialized.path, 'state.json'),
      JSON.stringify(
        {
          ...initialized.state,
          discovery: {
            ...initialized.state.discovery,
            stage: 'execute',
            goalStatus: 'pause',
            overlays: ['animal'],
            pendingExperiments: ['validate-count-matrix'],
            openConflicts: ['batch-confounding'],
            lastReviewDecision: 'pause',
          },
        },
        null,
        2,
      ),
      'utf8',
    );

    const first = recordNativeRunDomainPackLoad(tempDir, 'pack-state', {
      packId: 'omics-pack',
      entryIds: ['bulk-rnaseq-differential-expression'],
      query: 'bulk RNA-seq',
      categories: ['transcriptomics'],
    });
    const second = recordNativeRunDomainPackLoad(tempDir, 'pack-state', {
      packId: 'omics-pack',
      entryIds: [
        'bulk-rnaseq-differential-expression',
        'multi-omics-integration',
      ],
      query: 'RNA-seq multi-omics',
      categories: ['multi-omics'],
    });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    const loaded = loadNativeRun(tempDir, 'pack-state');
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      const pack = loaded.state.research?.loadedPacks?.[0];
      expect(pack?.entryIds).toEqual([
        'bulk-rnaseq-differential-expression',
        'multi-omics-integration',
      ]);
      expect(pack?.categories).toEqual(['multi-omics', 'transcriptomics']);
      expect(pack?.loads).toHaveLength(2);
      expect(pack?.loads?.[0]?.query).toBe('bulk RNA-seq');
      expect(pack?.loads?.[1]?.query).toBe('RNA-seq multi-omics');
      expect(loaded.state.discovery?.stage).toBe('execute');
      expect(loaded.state.discovery?.pendingExperiments).toEqual([
        'validate-count-matrix',
      ]);
      expect(
        loaded.files.find((file) => file.path === 'state.yaml')?.content,
      ).toContain('"multi-omics-integration"');
      expect(
        loaded.files.find((file) => file.path === 'state.yaml')?.content,
      ).toContain('stage: execute');
      expect(
        loaded.files.find((file) => file.path === 'state.yaml')?.content,
      ).toContain('"batch-confounding"');
      expect(
        loaded.files.find((file) => file.path === 'domain-pack-plan.md')
          ?.content,
      ).toContain(
        'Loaded entries: bulk-rnaseq-differential-expression, multi-omics-integration',
      );
    }
  });

  test('persists scientific review decisions and preserves the pause gate', () => {
    const initialized = initializeNativeRun(tempDir, {
      objective: 'Analyze RNA-seq pathway shifts in an animal disease model.',
      runID: 'review-state',
      mode: 'build',
    });
    expect(initialized.ok).toBe(true);
    if (!initialized.ok) {
      return;
    }
    writeFileSync(
      join(initialized.path, 'state.json'),
      JSON.stringify(
        {
          ...initialized.state,
          futureStateField: { retained: true },
          research: {
            ...initialized.state.research,
            futureResearchField: 'retained',
          },
          discovery: {
            ...initialized.state.discovery,
            futureDiscoveryField: 'retained',
          },
        },
        null,
        2,
      ),
      'utf8',
    );

    const paused = recordNativeRunScientificReview(tempDir, 'review-state', {
      claimStrength: 'publication',
      evidenceCount: 1,
      contradictionCount: 1,
      branchCount: 7,
      computeCost: 'high',
      riskLevel: 'high',
      missingValidationNotes: ['Validate the result in an independent cohort.'],
    });
    expect(paused.ok).toBe(true);
    if (!paused.ok) {
      return;
    }
    expect(paused.review.decision.decision).toBe('pause');

    let loaded = loadNativeRun(tempDir, 'review-state');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) {
      return;
    }
    expect(loaded.state.discovery?.stage).toBe('scientific-review');
    expect(loaded.state.discovery?.goalStatus).toBe('pause');
    expect(loaded.state.discovery?.lastReview?.decision.reasons).toContain(
      'Evidence conflict detected.',
    );
    expect(
      loaded.files.find((file) => file.path === 'review-notes.md')?.content,
    ).toContain('Validate the result in an independent cohort.');
    expect(
      loaded.files.find((file) => file.path === 'handoff.md')?.content,
    ).toContain('Review gate is paused.');
    expect(
      readFileSync(join(initialized.path, 'state.json'), 'utf8'),
    ).toContain('futureStateField');
    expect(
      readFileSync(join(initialized.path, 'state.json'), 'utf8'),
    ).toContain('futureDiscoveryField');
    expect(
      readFileSync(join(initialized.path, 'state.json'), 'utf8'),
    ).toContain('futureResearchField');

    const unresolved = recordNativeRunScientificReview(
      tempDir,
      'review-state',
      {
        claimStrength: 'working',
        evidenceCount: 3,
        contradictionCount: 0,
        branchCount: 2,
        computeCost: 'low',
        riskLevel: 'low',
      },
    );
    expect(unresolved.ok).toBe(true);
    if (!unresolved.ok) {
      return;
    }
    expect(unresolved.review.decision.decision).toBe('pause');
    expect(unresolved.review.decision.reasons).toContain(
      'Previously required follow-ups remain unresolved.',
    );

    const continued = recordNativeRunScientificReview(tempDir, 'review-state', {
      claimStrength: 'working',
      evidenceCount: 3,
      contradictionCount: 0,
      branchCount: 2,
      computeCost: 'low',
      riskLevel: 'low',
      resolvedFollowUps: paused.review.decision.followUps,
    });
    expect(continued.ok).toBe(true);

    loaded = loadNativeRun(tempDir, 'review-state');
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.state.discovery?.stage).toBe('execute');
      expect(loaded.state.discovery?.goalStatus).toBe('continue');
      expect(loaded.state.discovery?.lastReviewDecision).toBe('continue');
      expect(
        loaded.files.find((file) => file.path === 'review-notes.md')?.content,
      ).toContain('Decision: continue');
      expect(
        loaded.files.find((file) => file.path === 'state.yaml')?.content,
      ).toContain('stage: execute');
    }
  });

  test('recovers an interrupted artifact transaction before loading a run', () => {
    const initialized = initializeNativeRun(tempDir, {
      objective: 'Analyze RNA-seq pathway shifts.',
      runID: 'transaction-recovery',
      mode: 'build',
    });
    expect(initialized.ok).toBe(true);
    if (!initialized.ok) {
      return;
    }

    const recoveredState = {
      ...initialized.state,
      futureStateField: { retained: true },
      updatedAt: '2026-07-10T12:00:00.000Z',
    };
    const transactionPath = join(
      initialized.path,
      '.native-run-transaction.json',
    );
    writeFileSync(
      transactionPath,
      JSON.stringify({
        version: 1,
        writes: [
          {
            path: 'state.json',
            content: JSON.stringify(recoveredState, null, 2),
          },
          {
            path: 'review-notes.md',
            content: '# Review Notes\n\nRecovered transaction.\n',
          },
        ],
      }),
      'utf8',
    );

    const loaded = loadNativeRun(tempDir, 'transaction-recovery');
    expect(loaded.ok).toBe(true);
    expect(existsSync(transactionPath)).toBe(false);
    expect(
      readFileSync(join(initialized.path, 'state.json'), 'utf8'),
    ).toContain('futureStateField');
    if (loaded.ok) {
      expect(
        loaded.files.find((file) => file.path === 'review-notes.md')?.content,
      ).toContain('Recovered transaction.');
    }
  });

  test('does not partially update state when an artifact preflight fails', () => {
    const initialized = initializeNativeRun(tempDir, {
      objective: 'Analyze RNA-seq pathways.',
      runID: 'pack-write-failure',
      mode: 'build',
    });
    expect(initialized.ok).toBe(true);
    if (!initialized.ok) {
      return;
    }

    const statePath = join(initialized.path, 'state.json');
    const stateBefore = readFileSync(statePath, 'utf8');
    const planPath = join(initialized.path, 'domain-pack-plan.md');
    rmSync(planPath);
    mkdirSync(planPath);

    const result = recordNativeRunDomainPackLoad(
      tempDir,
      'pack-write-failure',
      {
        packId: 'omics-pack',
        entryIds: ['bulk-rnaseq-differential-expression'],
        query: 'bulk RNA-seq',
      },
    );

    expect(result.ok).toBe(false);
    expect(readFileSync(statePath, 'utf8')).toBe(stateBefore);
  });

  test('ignores corrupt run state instead of crashing all run operations', () => {
    const corruptDir = join(
      tempDir,
      '.opencode',
      'extendai-lab',
      'runs',
      'broken-run',
    );
    mkdirSync(corruptDir, { recursive: true });
    writeFileSync(join(corruptDir, 'state.json'), '{broken', 'utf8');
    const invalidShapeDir = join(
      tempDir,
      '.opencode',
      'extendai-lab',
      'runs',
      'invalid-shape',
    );
    mkdirSync(invalidShapeDir, { recursive: true });
    writeFileSync(join(invalidShapeDir, 'state.json'), '{}', 'utf8');

    expect(listNativeRuns(tempDir)).toEqual([]);
    expect(loadNativeRun(tempDir, 'broken')).toEqual({
      ok: false,
      code: 'not-found',
      message: 'Native run not found: broken',
    });

    const initialized = initializeNativeRun(tempDir, {
      objective: 'healthy-run',
      runID: 'healthy-run',
      mode: 'build',
    });
    expect(initialized.ok).toBe(true);
  });

  test('derives the canonical source plan path from the saved plan name', () => {
    const sourcePlan = createSavedPlan(
      'safe-plan',
      '# Safe objective\n\n- [ ] 1. Execute safely.\n',
    );
    const initialized = initializeNativeRun(tempDir, {
      objective: 'Safe objective',
      runID: 'safe-run',
      mode: 'build',
      sourcePlan: {
        name: sourcePlan.name,
        relativePath: sourcePlan.relativePath,
      },
    });
    expect(initialized.ok).toBe(true);
    if (!initialized.ok) {
      return;
    }

    writeFileSync(join(tempDir, 'secret.txt'), 'not the plan', 'utf8');
    writeFileSync(
      join(initialized.path, 'state.json'),
      JSON.stringify(
        {
          ...initialized.state,
          sourcePlan: {
            name: 'safe-plan',
            relativePath: 'secret.txt',
          },
        },
        null,
        2,
      ),
      'utf8',
    );

    const loaded = loadNativeRun(tempDir, 'safe-run');
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      const source = loaded.files.find(
        (file) => file.path === 'source-plan.md',
      );
      expect(source?.relativePath).toBe(
        '.opencode/extendai-lab/plans/safe-plan.md',
      );
      expect(source?.content).toContain('Safe objective');
      expect(source?.content).not.toContain('not the plan');
    }
  });

  test('removes obsolete managed research artifacts on overwrite', () => {
    const initial = initializeNativeRun(tempDir, {
      objective: 'stable-run',
      domainHints: ['RNA-seq disease pathway analysis'],
      runID: 'stable-run',
      mode: 'build',
    });
    expect(initial.ok).toBe(true);
    if (!initial.ok) {
      return;
    }
    expect(existsSync(join(initial.path, 'domain-pack-plan.md'))).toBe(true);
    expect(
      existsSync(join(initial.path, 'literature', 'citation-audit.json')),
    ).toBe(true);
    writeFileSync(
      join(initial.path, 'literature', '.archive-transaction.json'),
      JSON.stringify({
        version: 1,
        writes: [
          { path: 'searches.jsonl', content: '' },
          {
            path: 'records.jsonl',
            content: `${JSON.stringify({ stale: true })}\n`,
          },
        ],
      }),
      'utf8',
    );

    const overwritten = initializeNativeRun(tempDir, {
      objective: 'stable-run',
      runID: 'stable-run',
      mode: 'build',
      overwrite: true,
    });
    expect(overwritten.ok).toBe(true);
    if (!overwritten.ok) {
      return;
    }
    expect(existsSync(join(overwritten.path, 'domain-pack-plan.md'))).toBe(
      false,
    );
    expect(existsSync(join(overwritten.path, 'state.yaml'))).toBe(false);
    expect(
      existsSync(join(overwritten.path, 'literature', 'citation-audit.json')),
    ).toBe(false);
    expect(
      existsSync(
        join(overwritten.path, 'literature', '.archive-transaction.json'),
      ),
    ).toBe(false);
  });

  test('discards stale literature transactions on research overwrite', () => {
    const initial = initializeNativeRun(tempDir, {
      objective: 'Review RNA-seq literature.',
      runID: 'research-overwrite',
      mode: 'build',
    });
    expect(initial.ok).toBe(true);
    if (!initial.ok) return;

    writeFileSync(
      join(initial.path, 'literature', '.archive-transaction.json'),
      JSON.stringify({
        version: 1,
        writes: [
          { path: 'searches.jsonl', content: '' },
          {
            path: 'records.jsonl',
            content: `${JSON.stringify({ stale: true })}\n`,
          },
        ],
      }),
      'utf8',
    );

    const overwritten = initializeNativeRun(tempDir, {
      objective: 'Review updated RNA-seq literature.',
      runID: 'research-overwrite',
      mode: 'build',
      overwrite: true,
    });
    expect(overwritten.ok).toBe(true);
    if (!overwritten.ok) return;

    const loaded = loadNativeRun(tempDir, 'research-overwrite');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(
      loaded.files
        .find((file) => file.path === 'literature/records.jsonl')
        ?.content.trim(),
    ).toBe('');
  });

  test('loads only managed run artifacts from nested directories', () => {
    const initialized = initializeNativeRun(tempDir, {
      objective: 'Review RNA-seq literature.',
      runID: 'managed-files',
      mode: 'build',
    });
    expect(initialized.ok).toBe(true);
    if (!initialized.ok) return;

    mkdirSync(join(initialized.path, 'outputs'));
    writeFileSync(
      join(initialized.path, 'outputs', 'private.bin'),
      Buffer.from([0, 1, 2, 3]),
    );

    const loaded = loadNativeRun(tempDir, 'managed-files');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(
      loaded.files.some((file) => file.path === 'outputs/private.bin'),
    ).toBe(false);
    expect(
      loaded.files.some(
        (file) => file.path === 'literature/citation-audit.json',
      ),
    ).toBe(true);
  });

  test('assigns a stable legacy generation when loading older state', () => {
    const initialized = initializeNativeRun(tempDir, {
      objective: 'Review RNA-seq literature.',
      runID: 'legacy-generation',
      mode: 'build',
    });
    expect(initialized.ok).toBe(true);
    if (!initialized.ok) return;

    const statePath = join(initialized.path, 'state.json');
    const state = JSON.parse(readFileSync(statePath, 'utf8'));
    delete state.generation;
    writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');

    const first = loadNativeRun(tempDir, 'legacy-generation');
    const second = loadNativeRun(tempDir, 'legacy-generation');
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(first.state.generation).toBe('legacy:legacy-generation');
    expect(second.state.generation).toBe(first.state.generation);
  });

  test('rejects duplicate run ids without overwrite', () => {
    initializeNativeRun(tempDir, {
      objective: 'Analyze pathway shifts.',
      runID: 'dup-run',
    });

    const duplicate = initializeNativeRun(tempDir, {
      objective: 'Analyze pathway shifts.',
      runID: 'dup-run',
    });

    expect(duplicate.ok).toBe(false);
    if (duplicate.ok) {
      return;
    }

    expect(duplicate.code).toBe('already-exists');
  });

  test('reinitializes a reused run id only with explicit overwrite', () => {
    initializeNativeRun(tempDir, {
      objective: 'Analyze pathway shifts.',
      runID: 'stable-run',
    });

    const duplicate = initializeNativeRun(tempDir, {
      objective: 'Rank docking candidates.',
      runID: 'stable-run',
      overwrite: true,
    });

    expect(duplicate.ok).toBe(true);
    if (!duplicate.ok) {
      return;
    }

    expect(duplicate.overwritten).toBe(true);
    expect(duplicate.state.objective).toBe('Rank docking candidates.');
  });
});
