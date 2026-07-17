import type {
  AutomationMode,
  DiscoveryGoalStatus,
  DiscoveryLoadedPackState,
  DiscoveryStage,
  DomainOverlay,
  DomainPackLoadPlanItem,
  ResearchProfileId,
  ScientificReviewDecision,
  ScientificReviewInput,
} from '../discovery/types';

export const NATIVE_PRIMARY_MODES = ['build', 'plan'] as const;

export type NativePrimaryMode = (typeof NATIVE_PRIMARY_MODES)[number];

export const COMMAND_MECHANISMS = [
  'template-only',
  'template-plus-hook',
  'template-plus-state',
] as const;

export type CommandMechanism = (typeof COMMAND_MECHANISMS)[number];

export const DOMAIN_LENSES = [
  'general',
  'literature',
  'bio',
  'chem',
  'omics',
  'graph',
  'physics',
] as const;

export type DomainLens = (typeof DOMAIN_LENSES)[number];

export const TOOLCHAIN_IDS = [
  'core-engineering',
  'literature-review',
  'bioinformatics',
  'chemoinformatics',
  'network-pharmacology',
  'omics-analysis',
  'biophysics',
  'writing-output',
] as const;

export type ToolchainId = (typeof TOOLCHAIN_IDS)[number];

export interface NativeWorkflowRequest {
  objective: string;
  requestedOutputs?: string[];
  domainHints?: string[];
  requiresArtifacts?: boolean;
  userExplicitlyAskedForPlan?: boolean;
  userExplicitlyAskedForBuild?: boolean;
}

export interface ArtifactFileSpec {
  path: string;
  reason: string;
}

export interface RunLayout {
  rootDir: string;
  plansDir: string;
  runsDir: string;
  runDir: string;
  files: ArtifactFileSpec[];
}

export interface ToolchainActivation {
  id: ToolchainId;
  lens: DomainLens;
  reason: string;
}

export interface NativeResearchActivation {
  profiles: ResearchProfileId[];
  recommendedPacks: DomainPackLoadPlanItem[];
  loadedPacks?: NativeLoadedDomainPack[];
}

export type NativeLoadedDomainPack = DiscoveryLoadedPackState;

export interface NativeScientificReview {
  reviewedAt: string;
  input: NativeScientificReviewInput;
  decision: ScientificReviewDecision;
}

export interface NativeScientificReviewInput extends ScientificReviewInput {
  resolvedFollowUps?: string[];
}

export interface NativeDiscoveryState {
  mode: AutomationMode;
  stage: DiscoveryStage;
  goalStatus: DiscoveryGoalStatus;
  overlays: DomainOverlay[];
  pendingExperiments: string[];
  openConflicts: string[];
  lastReviewDecision: 'continue' | 'pause' | null;
  lastReview?: NativeScientificReview;
}

export interface NativeSourcePlan {
  name: string;
  relativePath: string;
}

export interface NativeWorkflowSpec {
  mode: NativePrimaryMode;
  mechanism: CommandMechanism;
  lenses: DomainLens[];
  toolchains: ToolchainActivation[];
  research?: NativeResearchActivation;
  layout: RunLayout;
}

export interface NativeRunState {
  runID: string;
  generation: string;
  objective: string;
  mode: NativePrimaryMode;
  mechanism: CommandMechanism;
  lenses: DomainLens[];
  toolchains: ToolchainActivation[];
  research?: NativeResearchActivation;
  discovery?: NativeDiscoveryState;
  sourcePlan?: NativeSourcePlan;
  runDir: string;
  updatedAt: string;
}

export interface NativeRunSummary {
  runID: string;
  generation: string;
  path: string;
  relativePath: string;
  mode: NativePrimaryMode;
  lenses: DomainLens[];
  updatedAt: string;
}

export type InitNativeRunResult =
  | {
      ok: true;
      runID: string;
      path: string;
      relativePath: string;
      overwritten: boolean;
      state: NativeRunState;
      files: ArtifactFileSpec[];
    }
  | {
      ok: false;
      code: 'invalid-run-id' | 'already-exists' | 'write-failed';
      message: string;
      path?: string;
    };

export type LoadNativeRunResult =
  | {
      ok: true;
      summary: NativeRunSummary;
      state: NativeRunState;
      files: Array<
        ArtifactFileSpec & { relativePath: string; content: string }
      >;
    }
  | {
      ok: false;
      code: 'not-found' | 'read-failed';
      message: string;
    };

export type UpdateNativeRunModeResult =
  | {
      ok: true;
      state: NativeRunState;
    }
  | {
      ok: false;
      code: 'not-found' | 'read-failed' | 'write-failed';
      message: string;
    };

export type RecordNativeRunDomainPackLoadResult =
  | {
      ok: true;
      state: NativeRunState;
      load: NativeLoadedDomainPack;
    }
  | {
      ok: false;
      code: 'not-found' | 'read-failed' | 'not-research-run' | 'write-failed';
      message: string;
    };

export type RecordNativeRunScientificReviewResult =
  | {
      ok: true;
      state: NativeRunState;
      review: NativeScientificReview;
    }
  | {
      ok: false;
      code: 'not-found' | 'read-failed' | 'not-research-run' | 'write-failed';
      message: string;
    };
