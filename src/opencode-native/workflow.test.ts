import { describe, expect, test } from 'bun:test';
import {
  activateToolchains,
  buildNativeResearchActivation,
  buildNativeWorkflowSpec,
  buildRunLayout,
  detectDomainLenses,
  determineCommandMechanism,
  selectNativePrimaryMode,
} from './workflow';

describe('opencode-native workflow', () => {
  test('prefers plan when durable artifacts are required', () => {
    expect(
      selectNativePrimaryMode({
        objective: 'Prepare a biology research workflow.',
        requiresArtifacts: true,
      }),
    ).toBe('plan');
  });

  test('falls back to build for direct execution requests', () => {
    expect(
      selectNativePrimaryMode({
        objective: 'Edit one source file and run tests.',
      }),
    ).toBe('build');
  });

  test('detects biology, chemistry, and literature lenses', () => {
    expect(
      detectDomainLenses({
        objective:
          'Review the literature and run docking for compounds against the target protein.',
      }),
    ).toEqual(['literature', 'bio', 'chem']);
  });

  test('avoids false positives for generic review and screen work', () => {
    expect(
      detectDomainLenses({
        objective: 'Review the settings screen and edit a frontend file.',
      }),
    ).toEqual(['general']);
  });

  test('recognizes common domain shorthand', () => {
    expect(
      detectDomainLenses({
        objective: 'Run a bio transcriptomics workflow.',
      }),
    ).toEqual(['bio', 'omics']);
  });

  test('detects biophysics as a supporting scientific route', () => {
    expect(
      detectDomainLenses({
        objective: 'Analyze protein dynamics with molecular dynamics.',
      }),
    ).toEqual(['bio', 'chem', 'physics']);
  });

  test('activates matching toolchains for detected lenses', () => {
    const toolchains = activateToolchains(['literature', 'bio', 'chem'], {
      objective:
        'Review the literature and run docking for compounds against the target protein.',
      requestedOutputs: ['brief', 'docx'],
    });

    expect(toolchains.map((item) => item.id)).toEqual([
      'core-engineering',
      'literature-review',
      'bioinformatics',
      'chemoinformatics',
      'writing-output',
    ]);
  });

  test('activates biophysics toolchain when needed', () => {
    expect(
      activateToolchains(['bio', 'physics'], {
        objective: 'Analyze protein dynamics with molecular dynamics.',
      }).map((item) => item.id),
    ).toContain('biophysics');
  });

  test('uses stateful command mechanism for native plan path', () => {
    expect(determineCommandMechanism('plan')).toBe('template-plus-state');
    expect(determineCommandMechanism('build')).toBe('template-plus-hook');
    expect(determineCommandMechanism('build', true)).toBe(
      'template-plus-state',
    );
  });

  test('builds durable artifact layout under .opencode/extendai-lab', () => {
    const layout = buildRunLayout(
      {
        objective: 'Analyze RNA-seq pathway shifts for a disease dataset.',
      },
      'run-1',
    );

    expect(layout.rootDir).toBe('.opencode/extendai-lab');
    expect(layout.runDir).toBe('.opencode/extendai-lab/runs/run-1');
    expect(layout.files.some((file) => file.path === 'plan.md')).toBe(false);
    expect(
      layout.files.some((file) => file.path === 'candidate-rankings.yaml'),
    ).toBe(true);
    expect(
      layout.files.some((file) => file.path === 'domain-pack-plan.md'),
    ).toBe(true);
    expect(
      layout.files.some((file) => file.path === 'hypothesis-board.md'),
    ).toBe(true);
    expect(layout.files.some((file) => file.path === 'run-log.md')).toBe(true);
    expect(layout.files.some((file) => file.path === 'state.yaml')).toBe(true);
  });

  test('uses saved plan content as a domain classification hint', () => {
    const request = {
      objective: 'analysis-plan',
      domainHints: [
        'Analyze RNA-seq disease pathways and produce a DOCX report.',
      ],
    };

    expect(detectDomainLenses(request)).toEqual(['bio', 'omics']);
    expect(
      activateToolchains(detectDomainLenses(request), request).map(
        (item) => item.id,
      ),
    ).toContain('writing-output');
    expect(
      buildNativeResearchActivation(request)?.recommendedPacks.map(
        (item) => item.packId,
      ),
    ).toContain('writing-output-pack');
  });

  test('builds research profiles and domain pack activation', () => {
    const research = buildNativeResearchActivation({
      objective:
        'Review papers and rank compounds for docking and PrimeKG graph analysis.',
      requestedOutputs: ['report'],
    });

    expect(research?.profiles).toContain('paper-profile');
    expect(research?.profiles).toContain('discovery-profile');
    expect(research?.recommendedPacks.map((item) => item.packId)).toContain(
      'docking-screening-pack',
    );
    expect(research?.recommendedPacks.map((item) => item.packId)).toContain(
      'writing-output-pack',
    );
  });

  test('builds a full native workflow spec', () => {
    const spec = buildNativeWorkflowSpec(
      {
        objective:
          'Review papers and rank compounds for docking and PrimeKG graph analysis.',
        requestedOutputs: ['report'],
        requiresArtifacts: true,
      },
      'run-2',
    );

    expect(spec.mode).toBe('plan');
    expect(spec.mechanism).toBe('template-plus-state');
    expect(spec.lenses).toEqual(['literature', 'chem', 'graph']);
    expect(spec.toolchains.map((item) => item.id)).toContain('writing-output');
    expect(spec.research?.profiles).toContain('discovery-profile');
  });
});
