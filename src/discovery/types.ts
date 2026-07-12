export const DISCOVERY_STAGES = [
  'frame',
  'harvest',
  'distill',
  'route',
  'execute',
  'scientific-review',
  'compress-continue',
] as const;

export type DiscoveryStage = (typeof DISCOVERY_STAGES)[number];

export const DISCOVERY_GOAL_STATUSES = [
  'continue',
  'pause',
  'stop',
  'impossible',
] as const;

export type DiscoveryGoalStatus = (typeof DISCOVERY_GOAL_STATUSES)[number];

export const AUTOMATION_MODES = ['semi-auto', 'full-auto'] as const;

export type AutomationMode = (typeof AUTOMATION_MODES)[number];

export const RESEARCH_PROFILE_IDS = [
  'paper-profile',
  'bio-profile',
  'discovery-profile',
  'omics-profile',
] as const;

export type ResearchProfileId = (typeof RESEARCH_PROFILE_IDS)[number];

export const DOMAIN_OVERLAYS = ['animal', 'plant', 'cross-species'] as const;

export type DomainOverlay = (typeof DOMAIN_OVERLAYS)[number];

export const DOMAIN_PACK_IDS = [
  'biology-core-pack',
  'literature-pack',
  'network-pharmacology-pack',
  'omics-pack',
  'docking-screening-pack',
  'biophysics-pack',
  'writing-output-pack',
] as const;

export type DomainPackId = (typeof DOMAIN_PACK_IDS)[number];

export interface DomainPackLoadEvent {
  entryIds: string[];
  query?: string;
  categories: string[];
  loadedAt: string;
}

export interface DiscoveryLoadedPackState extends DomainPackLoadEvent {
  packId: DomainPackId;
  loads?: DomainPackLoadEvent[];
}

export const DISCOVERY_ARTIFACT_NAMES = [
  'topic-brief.md',
  'evidence-ledger.md',
  'entity-map.yaml',
  'hypothesis-board.md',
  'candidate-rankings.yaml',
  'experiment-queue.yaml',
  'run-log.md',
  'review-notes.md',
  'loop-summary.md',
  'state.yaml',
] as const;

export type DiscoveryArtifactName = (typeof DISCOVERY_ARTIFACT_NAMES)[number];

export interface DiscoveryArtifactSpec {
  name: DiscoveryArtifactName;
  role: string;
  requiredStages: DiscoveryStage[];
}

export const DISCOVERY_ARTIFACT_SPECS: DiscoveryArtifactSpec[] = [
  {
    name: 'topic-brief.md',
    role: 'Current scope, constraints, and intended outputs.',
    requiredStages: ['frame', 'compress-continue'],
  },
  {
    name: 'evidence-ledger.md',
    role: 'Claims, provenance, confidence, and contradictions.',
    requiredStages: ['harvest', 'distill', 'scientific-review'],
  },
  {
    name: 'entity-map.yaml',
    role: 'Normalized entities and key biological relationships.',
    requiredStages: ['harvest', 'distill', 'route'],
  },
  {
    name: 'hypothesis-board.md',
    role: 'Candidate mechanisms, explanations, and open questions.',
    requiredStages: ['distill', 'route', 'scientific-review'],
  },
  {
    name: 'candidate-rankings.yaml',
    role: 'Scored candidates such as compounds, targets, or papers.',
    requiredStages: ['route', 'scientific-review'],
  },
  {
    name: 'experiment-queue.yaml',
    role: 'Pending computational steps with prerequisites and cost hints.',
    requiredStages: ['route', 'execute'],
  },
  {
    name: 'run-log.md',
    role: 'Append-only execution trail and concise result notes.',
    requiredStages: ['execute', 'compress-continue'],
  },
  {
    name: 'review-notes.md',
    role: 'Scientific review decisions, objections, and follow-up actions.',
    requiredStages: ['scientific-review'],
  },
  {
    name: 'loop-summary.md',
    role: 'Compressed handoff summary for the next loop or model.',
    requiredStages: ['compress-continue'],
  },
  {
    name: 'state.yaml',
    role: 'Machine-readable loop state and loaded capability state.',
    requiredStages: DISCOVERY_STAGES.slice(),
  },
];

export interface DiscoveryStateFile {
  topic: string;
  mode: AutomationMode;
  stage: DiscoveryStage;
  goalStatus: DiscoveryGoalStatus;
  profiles: ResearchProfileId[];
  overlays: DomainOverlay[];
  loadedPacks: DiscoveryLoadedPackState[];
  pendingExperiments: string[];
  openConflicts: string[];
  lastReviewDecision: 'continue' | 'pause' | null;
  updatedAt: string;
}

export interface ResearchTopicInput {
  objective: string;
  explicitProfiles?: ResearchProfileId[];
  requestedOutputs?: string[];
  domainHints?: string[];
  overlays?: DomainOverlay[];
}

export interface ProfileActivation {
  profile: ResearchProfileId;
  score: number;
  reasons: string[];
}

export interface DomainPackLoadPlanItem {
  packId: DomainPackId;
  sourceProfile: ResearchProfileId;
  reason: string;
  visibility: 'hidden';
  categories: string[];
  narrowingQuery?: string;
  reuseMode: 'direct' | 'adapt' | 'reference';
}

export interface ResearchProfileResolution {
  profiles: ResearchProfileId[];
  activations: ProfileActivation[];
  recommendedPacks: DomainPackLoadPlanItem[];
  overlays: DomainOverlay[];
}

export interface ScientificReviewInput {
  claimStrength: 'exploratory' | 'working' | 'decision' | 'publication';
  evidenceCount: number;
  contradictionCount: number;
  branchCount: number;
  computeCost: 'low' | 'medium' | 'high';
  riskLevel: 'low' | 'medium' | 'high';
  missingValidationNotes?: string[];
}

export interface ScientificReviewDecision {
  decision: 'continue' | 'pause';
  reasons: string[];
  followUps: string[];
  confidenceAdjustment: 'raise' | 'hold' | 'lower';
}

export function createInitialDiscoveryState(
  topic: string,
  mode: AutomationMode,
): DiscoveryStateFile {
  return {
    topic,
    mode,
    stage: 'frame',
    goalStatus: 'continue',
    profiles: [],
    overlays: [],
    loadedPacks: [],
    pendingExperiments: [],
    openConflicts: [],
    lastReviewDecision: null,
    updatedAt: new Date().toISOString(),
  };
}
