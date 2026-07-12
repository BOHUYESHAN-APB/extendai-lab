import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  recordNativeRunScientificReview,
  updateNativeRunMode,
} from '../../opencode-native/service';
import { savePlan } from '../../plans';
import { createStartWorkCommandHook } from './index';

let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'extendai-start-work-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

function saveTestPlan(name: string, content: string): void {
  const result = savePlan({ workspaceRoot: tempDir, name, content });
  if (!result.ok) {
    throw new Error(result.message);
  }
}

describe('start-work command hook', () => {
  test('registers saved-plan execution and continuation commands', () => {
    const hook = createStartWorkCommandHook(tempDir);
    const config: Record<string, unknown> = {};

    hook.registerCommand(config);

    const commands = config.command as Record<string, { agent?: string }>;
    expect(commands['ol-start-work']).toBeDefined();
    expect(commands['ol-start-work']?.agent).toBe('build');
    expect(commands['ol-continue-work']).toBeDefined();
    expect(commands['ol-continue-work']?.agent).toBe('build');
  });

  test('prints usage when start-work has no saved plan name', async () => {
    const hook = createStartWorkCommandHook(tempDir);
    const output = { parts: [] as Array<{ type: string; text?: string }> };

    await hook.handleCommandExecuteBefore(
      { command: 'ol-start-work', sessionID: 's1', arguments: '   ' },
      output,
    );

    expect(output.parts[0]?.text).toContain('Usage: `/ol-start-work');
  });

  test('bridges a saved plan into a build run', async () => {
    saveTestPlan(
      'bio-plan',
      '# Bio plan\n\n- [ ] 1. Review papers and rank compounds for docking.\n',
    );
    const hook = createStartWorkCommandHook(tempDir);
    const output = { parts: [] as Array<{ type: string; text?: string }> };

    await hook.handleCommandExecuteBefore(
      {
        command: 'ol-start-work',
        sessionID: 's1',
        arguments: 'bio-plan --run bio-1',
      },
      output,
    );

    const text = output.parts[0]?.text ?? '';
    expect(text).toContain('You are entering native build workflow.');
    expect(text).toContain('Run ID: bio-1');
    expect(text).toContain('Objective: Bio plan');
    expect(text).toContain('## source-plan.md');
    expect(text).toContain('.opencode/extendai-lab/plans/bio-plan.md');
    expect(text).toContain('## state.json');
    expect(text).toContain('Recommended packs:');
    expect(text).toContain('## domain-pack-plan.md');
  });

  test('loads an existing run for build continuation', async () => {
    saveTestPlan(
      'omics-plan',
      '# Omics plan\n\n- [ ] 1. Analyze RNA-seq pathway shifts.\n',
    );
    const hook = createStartWorkCommandHook(tempDir);
    const initOutput = { parts: [] as Array<{ type: string; text?: string }> };
    await hook.handleCommandExecuteBefore(
      {
        command: 'ol-start-work',
        sessionID: 's1',
        arguments: 'omics-plan --run omics-1',
      },
      initOutput,
    );
    const reset = updateNativeRunMode(tempDir, 'omics-1', 'plan');
    expect(reset.ok).toBe(true);

    const output = { parts: [] as Array<{ type: string; text?: string }> };
    await hook.handleCommandExecuteBefore(
      {
        command: 'ol-continue-work',
        sessionID: 's1',
        arguments: 'omics-1',
      },
      output,
    );

    const text = output.parts[0]?.text ?? '';
    expect(text).toContain('You are entering native build workflow.');
    expect(text).toContain('compatible embedded V1 primary lanes');
    expect(text).toContain('Run ID: omics-1');
    expect(text).toContain('Mode: build');
    expect(text).toContain('## handoff.md');
  });

  test('rejects start-work when the saved plan does not exist', async () => {
    const hook = createStartWorkCommandHook(tempDir);
    const output = { parts: [] as Array<{ type: string; text?: string }> };

    await hook.handleCommandExecuteBefore(
      {
        command: 'ol-start-work',
        sessionID: 's1',
        arguments: 'missing-plan',
      },
      output,
    );

    expect(output.parts[0]?.text).toContain(
      'Native start-work plan load failed.',
    );
  });

  test('does not resume execution while a scientific review is paused', async () => {
    saveTestPlan(
      'paused-plan',
      '# Paused plan\n\n- [ ] 1. Analyze RNA-seq pathway shifts.\n',
    );
    const hook = createStartWorkCommandHook(tempDir);
    const initialized = { parts: [] as Array<{ type: string; text?: string }> };
    await hook.handleCommandExecuteBefore(
      {
        command: 'ol-start-work',
        sessionID: 's1',
        arguments: 'paused-plan --run paused-1',
      },
      initialized,
    );
    const reviewed = recordNativeRunScientificReview(tempDir, 'paused-1', {
      claimStrength: 'decision',
      evidenceCount: 1,
      contradictionCount: 1,
      branchCount: 2,
      computeCost: 'low',
      riskLevel: 'low',
    });
    expect(reviewed.ok).toBe(true);

    const output = { parts: [] as Array<{ type: string; text?: string }> };
    await hook.handleCommandExecuteBefore(
      {
        command: 'ol-continue-work',
        sessionID: 's1',
        arguments: 'paused-1',
      },
      output,
    );

    const text = output.parts[0]?.text ?? '';
    expect(text).toContain('Scientific review is paused.');
    expect(text).toContain('Do not begin another execution wave.');
  });
});
