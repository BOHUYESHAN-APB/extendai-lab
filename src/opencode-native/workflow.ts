import {
  BIOLOGY_KEYWORDS,
  BIOPHYSICS_KEYWORDS,
  CHEMISTRY_KEYWORDS,
  GRAPH_KEYWORDS,
  LITERATURE_KEYWORDS,
  matchesAnyPattern,
  OMICS_KEYWORDS,
  WRITING_OUTPUT_PATTERN,
} from '../discovery/keywords';
import { resolveResearchProfiles } from '../discovery/profiles';
import { LITERATURE_ARTIFACT_PATHS } from '../literature/contracts';
import type {
  ArtifactFileSpec,
  CommandMechanism,
  DomainLens,
  NativePrimaryMode,
  NativeResearchActivation,
  NativeWorkflowRequest,
  NativeWorkflowSpec,
  RunLayout,
  ToolchainActivation,
  ToolchainId,
} from './types';

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

export function selectNativePrimaryMode(
  request: NativeWorkflowRequest,
): NativePrimaryMode {
  if (request.userExplicitlyAskedForPlan) {
    return 'plan';
  }

  if (request.userExplicitlyAskedForBuild) {
    return 'build';
  }

  if (request.requiresArtifacts) {
    return 'plan';
  }

  const outputText = (request.requestedOutputs ?? []).join(' ');
  if (WRITING_OUTPUT_PATTERN.test(outputText)) {
    return 'plan';
  }

  return 'build';
}

export function detectDomainLenses(
  request: NativeWorkflowRequest,
): DomainLens[] {
  const text = [
    request.objective,
    ...(request.requestedOutputs ?? []),
    ...(request.domainHints ?? []),
  ].join(' ');
  const lenses: DomainLens[] = [];

  if (matchesAnyPattern(text, LITERATURE_KEYWORDS)) {
    lenses.push('literature');
  }

  if (matchesAnyPattern(text, BIOLOGY_KEYWORDS)) {
    lenses.push('bio');
  }

  if (matchesAnyPattern(text, CHEMISTRY_KEYWORDS)) {
    lenses.push('chem');
  }

  if (matchesAnyPattern(text, OMICS_KEYWORDS)) {
    lenses.push('omics');
  }

  if (matchesAnyPattern(text, GRAPH_KEYWORDS)) {
    lenses.push('graph');
  }

  if (matchesAnyPattern(text, BIOPHYSICS_KEYWORDS)) {
    lenses.push('physics');
  }

  if (lenses.length === 0) {
    lenses.push('general');
  }

  return unique(lenses);
}

function hasResearchContext(lenses: DomainLens[]): boolean {
  return lenses.some((lens) => lens !== 'general');
}

export function buildNativeResearchActivation(
  request: NativeWorkflowRequest,
  lenses = detectDomainLenses(request),
): NativeResearchActivation | undefined {
  if (!hasResearchContext(lenses)) {
    return undefined;
  }

  const resolution = resolveResearchProfiles({
    objective: request.objective,
    requestedOutputs: request.requestedOutputs,
    domainHints: request.domainHints,
  });

  return {
    profiles: resolution.profiles,
    recommendedPacks: resolution.recommendedPacks,
    loadedPacks: [],
  };
}

function pushToolchain(
  output: ToolchainActivation[],
  id: ToolchainId,
  lens: DomainLens,
  reason: string,
): void {
  if (output.some((entry) => entry.id === id)) {
    return;
  }

  output.push({ id, lens, reason });
}

export function activateToolchains(
  lenses: DomainLens[],
  request: NativeWorkflowRequest,
): ToolchainActivation[] {
  const toolchains: ToolchainActivation[] = [];

  pushToolchain(
    toolchains,
    'core-engineering',
    'general',
    'Core engineering workflow should always be available.',
  );

  for (const lens of lenses) {
    switch (lens) {
      case 'literature':
        pushToolchain(
          toolchains,
          'literature-review',
          lens,
          'Literature retrieval and evidence synthesis are required.',
        );
        break;
      case 'bio':
        pushToolchain(
          toolchains,
          'bioinformatics',
          lens,
          'Biological reasoning and bioinformatics context are required.',
        );
        break;
      case 'chem':
        pushToolchain(
          toolchains,
          'chemoinformatics',
          lens,
          'Chemistry-heavy reasoning or screening work is required.',
        );
        break;
      case 'omics':
        pushToolchain(
          toolchains,
          'omics-analysis',
          lens,
          'Omics data and pipeline support are required.',
        );
        break;
      case 'graph':
        pushToolchain(
          toolchains,
          'network-pharmacology',
          lens,
          'Graph and network-pharmacology context are required.',
        );
        break;
      case 'physics':
        pushToolchain(
          toolchains,
          'biophysics',
          lens,
          'Structural dynamics or biophysical mechanism analysis is required.',
        );
        break;
      case 'general':
        break;
    }
  }

  const outputs = [
    ...(request.requestedOutputs ?? []),
    ...(request.domainHints ?? []),
  ];
  if (outputs.some((item) => WRITING_OUTPUT_PATTERN.test(item))) {
    pushToolchain(
      toolchains,
      'writing-output',
      lenses[0] ?? 'general',
      'Requested outputs require document or report generation.',
    );
  }

  return toolchains;
}

export function determineCommandMechanism(
  mode: NativePrimaryMode,
  requiresArtifacts = false,
): CommandMechanism {
  return mode === 'plan' || requiresArtifacts
    ? 'template-plus-state'
    : 'template-plus-hook';
}

function buildRunFiles(lenses: DomainLens[]): ArtifactFileSpec[] {
  const files: ArtifactFileSpec[] = [
    {
      path: 'handoff.md',
      reason: 'Prompt-level handoff from planning into execution.',
    },
    {
      path: 'state.json',
      reason: 'Machine-readable execution and activation state.',
    },
    {
      path: 'topic-brief.md',
      reason: 'Current scope, topic, and requested output summary.',
    },
    {
      path: 'loop-summary.md',
      reason: 'Compressed continuation summary for later work.',
    },
  ];

  if (hasResearchContext(lenses)) {
    files.push({
      path: 'domain-pack-plan.md',
      reason: 'Recommended research profiles and hidden domain packs.',
    });
    files.push(
      {
        path: 'evidence-ledger.md',
        reason: 'Evidence and provenance tracking for research work.',
      },
      {
        path: 'entity-map.yaml',
        reason: 'Normalized biological or chemical entities.',
      },
      {
        path: 'candidate-rankings.yaml',
        reason: 'Ranked candidates and evaluation state.',
      },
      {
        path: 'experiment-queue.yaml',
        reason: 'Queued computational or analysis steps.',
      },
      {
        path: 'review-notes.md',
        reason: 'Scientific review or validation notes.',
      },
      {
        path: 'hypothesis-board.md',
        reason: 'Candidate mechanisms, explanations, and open questions.',
      },
      {
        path: 'run-log.md',
        reason: 'Append-only execution trail and concise result notes.',
      },
      {
        path: 'state.yaml',
        reason: 'Machine-readable discovery loop and loaded pack state.',
      },
      ...LITERATURE_ARTIFACT_PATHS.map((path) => ({
        path,
        reason:
          path === 'literature/citation-audit.json'
            ? 'Machine-readable citation and claim audit findings.'
            : 'Append-only literature provenance records.',
      })),
    );
  }

  return files;
}

export function buildRunLayout(
  request: NativeWorkflowRequest,
  runID = 'active',
): RunLayout {
  const lenses = detectDomainLenses(request);
  const rootDir = '.opencode/extendai-lab';
  const plansDir = `${rootDir}/plans`;
  const runsDir = `${rootDir}/runs`;
  const runDir = `${runsDir}/${runID}`;

  return {
    rootDir,
    plansDir,
    runsDir,
    runDir,
    files: buildRunFiles(lenses),
  };
}

export function buildNativeWorkflowSpec(
  request: NativeWorkflowRequest,
  runID = 'active',
): NativeWorkflowSpec {
  const mode = selectNativePrimaryMode(request);
  const lenses = detectDomainLenses(request);

  return {
    mode,
    mechanism: determineCommandMechanism(mode, request.requiresArtifacts),
    lenses,
    toolchains: activateToolchains(lenses, request),
    research: buildNativeResearchActivation(request, lenses),
    layout: buildRunLayout(request, runID),
  };
}
