import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initializeNativeRun, loadNativeRun } from '../opencode-native/service';
import { savePlan } from '../plans';
import { createLoadDomainPackTool } from './load-domain-pack';
import { createReviewScientificRunTool } from './review-scientific-run';

let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'extendai-domain-pack-tool-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('load_domain_pack tool', () => {
  test('loads a recommended pack from native run metadata', async () => {
    const saved = savePlan({
      workspaceRoot: tempDir,
      name: 'Omics Report',
      content:
        '# Omics Report\n\n- [ ] 1. Analyze RNA-seq disease pathways and produce a DOCX report.\n',
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) {
      return;
    }

    const run = initializeNativeRun(tempDir, {
      objective: 'Omics Report',
      domainHints: [
        'Analyze RNA-seq disease pathways and produce a DOCX report.',
      ],
      runID: 'omics-1',
      mode: 'build',
      sourcePlan: {
        name: saved.name,
        relativePath: saved.relativePath,
      },
    });
    expect(run.ok).toBe(true);
    if (!run.ok) {
      return;
    }

    const tool = createLoadDomainPackTool(tempDir);
    const output = await tool.execute(
      { pack_id: 'omics-pack', run_query: 'omics-1' },
      { sessionID: 'ses-1', agent: 'build' } as never,
    );

    expect(output).toContain('# Domain Pack: omics-pack');
    expect(output).toContain('Run: omics-1');
    expect(output).toContain('Multi-Omics Integration Workflow');
    expect(output).toContain('Persisted to run: omics-1');

    const loaded = loadNativeRun(tempDir, 'omics-1');
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.state.research?.loadedPacks?.[0]?.packId).toBe(
        'omics-pack',
      );
      expect(loaded.state.research?.loadedPacks?.[0]?.entryIds).toContain(
        'multi-omics-integration',
      );
      expect(
        loaded.files.find((file) => file.path === 'state.yaml')?.content,
      ).toContain('pack_id: "omics-pack"');
      expect(
        loaded.files.find((file) => file.path === 'domain-pack-plan.md')
          ?.content,
      ).toContain('Loaded entries:');
    }
  });

  test('rejects specialist agents', async () => {
    const tool = createLoadDomainPackTool(tempDir);

    await expect(
      tool.execute({ pack_id: 'biology-core-pack', query: 'plant synteny' }, {
        sessionID: 'ses-2',
        agent: 'explorer',
      } as never),
    ).rejects.toThrow('reserved for primary scientific lanes');
  });

  test('accepts registered V1 primary aliases and rejects native general', async () => {
    const tool = createLoadDomainPackTool(tempDir);

    for (const agent of [
      'planner',
      'executor',
      'bio-analyst',
      'chem-analyst',
    ]) {
      const output = await tool.execute(
        { pack_id: 'biology-core-pack', query: 'plant synteny' },
        { sessionID: `ses-${agent}`, agent } as never,
      );
      expect(output).toContain('# Domain Pack: biology-core-pack');
    }

    await expect(
      tool.execute({ pack_id: 'biology-core-pack', query: 'plant synteny' }, {
        sessionID: 'ses-general',
        agent: 'general',
      } as never),
    ).rejects.toThrow('reserved for primary scientific lanes');
  });

  test('requires narrowing input when no run metadata is provided', async () => {
    const tool = createLoadDomainPackTool(tempDir);

    const output = await tool.execute({ pack_id: 'biology-core-pack' }, {
      sessionID: 'ses-3',
      agent: 'build',
    } as never);

    expect(output).toContain('Domain pack load failed.');
    expect(output).toContain('provide query, categories, or run_query');
  });

  test('requires an identified primary agent for pack loading', async () => {
    const tool = createLoadDomainPackTool(tempDir);

    await expect(
      tool.execute({ pack_id: 'biology-core-pack', query: 'plant synteny' }, {
        sessionID: 'ses-no-agent',
      } as never),
    ).rejects.toThrow('load_domain_pack requires agent');
  });

  test('persists a scientific pause decision for a research run', async () => {
    const run = initializeNativeRun(tempDir, {
      objective: 'Analyze RNA-seq pathway shifts in disease.',
      runID: 'review-tool',
      mode: 'build',
    });
    expect(run.ok).toBe(true);
    if (!run.ok) {
      return;
    }

    const tool = createReviewScientificRunTool(tempDir);
    const output = await tool.execute(
      {
        run_query: 'review-tool',
        claim_strength: 'decision',
        evidence_count: 1,
        contradiction_count: 1,
        branch_count: 2,
        compute_cost: 'low',
        risk_level: 'low',
      },
      { agent: 'bio-analyst' } as never,
    );

    expect(output).toContain('# Scientific Review');
    expect(output).toContain('Decision: pause');
    expect(output).toContain('Persisted: state.json, state.yaml');

    await expect(
      tool.execute(
        {
          run_query: 'review-tool',
          claim_strength: 'working',
          evidence_count: 3,
          contradiction_count: 0,
          branch_count: 1,
          compute_cost: 'low',
          risk_level: 'low',
        },
        { agent: 'explorer' } as never,
      ),
    ).rejects.toThrow('reserved for primary scientific lanes');

    await expect(
      tool.execute(
        {
          run_query: 'review-tool',
          claim_strength: 'working',
          evidence_count: 3,
          contradiction_count: 0,
          branch_count: 1,
          compute_cost: 'low',
          risk_level: 'low',
        },
        {} as never,
      ),
    ).rejects.toThrow('review_scientific_run requires agent');
  });

  test('accepts a configured primary display alias', async () => {
    const run = initializeNativeRun(tempDir, {
      objective: 'Analyze RNA-seq pathway shifts in disease.',
      runID: 'custom-alias',
      mode: 'build',
    });
    expect(run.ok).toBe(true);
    if (!run.ok) {
      return;
    }

    const tool = createReviewScientificRunTool(
      tempDir,
      new Set(['custom-bio-analyst']),
    );
    const output = await tool.execute(
      {
        run_query: 'custom-alias',
        claim_strength: 'working',
        evidence_count: 3,
        contradiction_count: 0,
        branch_count: 1,
        compute_cost: 'low',
        risk_level: 'low',
      },
      { agent: 'custom-bio-analyst' } as never,
    );

    expect(output).toContain('Decision: continue');
  });
});
