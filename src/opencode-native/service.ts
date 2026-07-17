import { randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { z } from 'zod';
import { evaluateScientificReview } from '../discovery/review';
import {
  AUTOMATION_MODES,
  DISCOVERY_GOAL_STATUSES,
  DISCOVERY_STAGES,
  DOMAIN_OVERLAYS,
  DOMAIN_PACK_IDS,
  RESEARCH_PROFILE_IDS,
} from '../discovery/types';
import {
  createEmptyLiteratureArtifact,
  LITERATURE_ARTIFACT_PATHS,
} from '../literature/contracts';
import {
  LITERATURE_ARCHIVE_TRANSACTION_FILE,
  withLiteratureArchiveLock,
  withRecoveredLiteratureArchive,
} from '../literature/service';
import { getPlanRelativePath, resolvePlanPath } from '../plans';
import type {
  ArtifactFileSpec,
  DomainLens,
  InitNativeRunResult,
  LoadNativeRunResult,
  NativeDiscoveryState,
  NativeLoadedDomainPack,
  NativePrimaryMode,
  NativeResearchActivation,
  NativeRunState,
  NativeRunSummary,
  NativeScientificReview,
  NativeScientificReviewInput,
  NativeSourcePlan,
  NativeWorkflowRequest,
  NativeWorkflowSpec,
  RecordNativeRunDomainPackLoadResult,
  RecordNativeRunScientificReviewResult,
  UpdateNativeRunModeResult,
} from './types';
import {
  COMMAND_MECHANISMS,
  DOMAIN_LENSES,
  NATIVE_PRIMARY_MODES,
  TOOLCHAIN_IDS,
} from './types';
import { buildNativeWorkflowSpec, determineCommandMechanism } from './workflow';

const MANAGED_RUN_FILES = new Set([
  'plan.md',
  'handoff.md',
  'state.json',
  'state.yaml',
  'topic-brief.md',
  'loop-summary.md',
  'domain-pack-plan.md',
  'evidence-ledger.md',
  'entity-map.yaml',
  'hypothesis-board.md',
  'candidate-rankings.yaml',
  'experiment-queue.yaml',
  'run-log.md',
  'review-notes.md',
  ...LITERATURE_ARTIFACT_PATHS,
]);
const ARTIFACT_TRANSACTION_FILE = '.native-run-transaction.json';

class NativeRunAlreadyExistsError extends Error {}

const artifactTransactionSchema = z.object({
  version: z.literal(1),
  writes: z
    .array(
      z.object({
        path: z.string().min(1),
        content: z.string(),
      }),
    )
    .min(1),
  deletes: z.array(z.string().min(1)).default([]),
});

const domainPackLoadEventSchema = z
  .object({
    entryIds: z.array(z.string().min(1)),
    query: z.string().optional(),
    categories: z.array(z.string()),
    loadedAt: z.string().min(1),
  })
  .passthrough();

const loadedDomainPackSchema = domainPackLoadEventSchema
  .extend({
    packId: z.enum(DOMAIN_PACK_IDS),
    loads: z.array(domainPackLoadEventSchema).optional(),
  })
  .passthrough();

const scientificReviewInputSchema = z
  .object({
    claimStrength: z.enum([
      'exploratory',
      'working',
      'decision',
      'publication',
    ]),
    evidenceCount: z.number().int().nonnegative(),
    contradictionCount: z.number().int().nonnegative(),
    branchCount: z.number().int().nonnegative(),
    computeCost: z.enum(['low', 'medium', 'high']),
    riskLevel: z.enum(['low', 'medium', 'high']),
    missingValidationNotes: z.array(z.string()).optional(),
    resolvedFollowUps: z.array(z.string()).optional(),
  })
  .passthrough();

const scientificReviewSchema = z
  .object({
    reviewedAt: z.string().min(1),
    input: scientificReviewInputSchema,
    decision: z
      .object({
        decision: z.enum(['continue', 'pause']),
        reasons: z.array(z.string()),
        followUps: z.array(z.string()),
        confidenceAdjustment: z.enum(['raise', 'hold', 'lower']),
      })
      .passthrough(),
  })
  .passthrough();

const nativeRunStateSchema = z
  .object({
    runID: z.string().min(1),
    generation: z.string().min(1).optional(),
    objective: z.string().min(1),
    mode: z.enum(NATIVE_PRIMARY_MODES),
    mechanism: z.enum(COMMAND_MECHANISMS),
    lenses: z.array(z.enum(DOMAIN_LENSES)).min(1),
    toolchains: z.array(
      z
        .object({
          id: z.enum(TOOLCHAIN_IDS),
          lens: z.enum(DOMAIN_LENSES),
          reason: z.string(),
        })
        .passthrough(),
    ),
    research: z
      .object({
        profiles: z.array(z.enum(RESEARCH_PROFILE_IDS)),
        recommendedPacks: z.array(
          z
            .object({
              packId: z.enum(DOMAIN_PACK_IDS),
              sourceProfile: z.enum(RESEARCH_PROFILE_IDS),
              reason: z.string(),
              visibility: z.literal('hidden'),
              categories: z.array(z.string()),
              narrowingQuery: z.string().optional(),
              reuseMode: z.enum(['direct', 'adapt', 'reference']),
            })
            .passthrough(),
        ),
        loadedPacks: z.array(loadedDomainPackSchema).optional(),
      })
      .passthrough()
      .optional(),
    discovery: z
      .object({
        mode: z.enum(AUTOMATION_MODES),
        stage: z.enum(DISCOVERY_STAGES),
        goalStatus: z.enum(DISCOVERY_GOAL_STATUSES),
        overlays: z.array(z.enum(DOMAIN_OVERLAYS)),
        pendingExperiments: z.array(z.string()),
        openConflicts: z.array(z.string()),
        lastReviewDecision: z.enum(['continue', 'pause']).nullable(),
        lastReview: scientificReviewSchema.optional(),
      })
      .passthrough()
      .optional(),
    sourcePlan: z
      .object({
        name: z.string().min(1),
        relativePath: z.string(),
      })
      .optional(),
    runDir: z.string(),
    updatedAt: z.string().min(1),
  })
  .passthrough();

function normalizeRunID(input: string | undefined): string {
  const raw = (input ?? 'active').trim().toLowerCase();
  const normalized = raw.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

  if (!normalized) {
    throw new Error(`Invalid run id: ${input ?? ''}`);
  }

  return normalized;
}

function toRelative(workspaceRoot: string, absolutePath: string): string {
  return relative(workspaceRoot, absolutePath).replace(/\\/g, '/');
}

function resolveRunDir(workspaceRoot: string, runID: string): string {
  return resolve(workspaceRoot, '.opencode', 'extendai-lab', 'runs', runID);
}

function parseNativeRunState(
  workspaceRoot: string,
  content: string,
): NativeRunState {
  const state = nativeRunStateSchema.parse(JSON.parse(content));
  const normalizedState = {
    ...state,
    generation: state.generation ?? `legacy:${state.runID}`,
  };
  if (!state.sourcePlan) {
    return normalizedState;
  }

  return {
    ...normalizedState,
    sourcePlan: {
      name: state.sourcePlan.name,
      relativePath: getPlanRelativePath(workspaceRoot, state.sourcePlan.name),
    },
  };
}

function buildHandoffContent(
  objective: string,
  mode: NativePrimaryMode,
  toolchains: string[],
  research?: NativeResearchActivation,
  sourcePlan?: NativeSourcePlan,
  discovery?: NativeDiscoveryState,
): string {
  const researchLines = research
    ? [
        `Active research profiles: ${research.profiles.join(', ')}`,
        `Recommended packs: ${research.recommendedPacks
          .map((item) => item.packId)
          .join(', ')}`,
      ]
    : [];
  const reviewLines = discovery?.lastReview
    ? [
        `Scientific review: ${discovery.lastReview.decision.decision}`,
        ...(discovery.lastReview.decision.decision === 'pause'
          ? ['Review gate is paused. Resolve review-notes.md before execution.']
          : ['Scientific review permits the next execution wave.']),
      ]
    : [];

  return [
    '# Build Handoff',
    '',
    `Objective: ${objective}`,
    `Current mode: ${mode}`,
    `Active toolchains: ${toolchains.join(', ') || 'core-engineering'}`,
    ...researchLines,
    ...reviewLines,
    ...(sourcePlan
      ? [
          `Source plan: ${sourcePlan.name}`,
          `Source plan path: ${sourcePlan.relativePath}`,
        ]
      : []),
    '',
    'Read these first:',
    ...(sourcePlan ? [`- ${sourcePlan.relativePath}`] : []),
    '- state.json',
    '- topic-brief.md',
    ...(research ? ['- domain-pack-plan.md'] : []),
    ...(discovery?.lastReview ? ['- review-notes.md'] : []),
    '',
    'If the next executable wave is unclear, return to planning instead of improvising.',
  ].join('\n');
}

function buildTopicBrief(
  objective: string,
  mode: NativePrimaryMode,
  lenses: DomainLens[],
  research?: NativeResearchActivation,
  sourcePlan?: NativeSourcePlan,
): string {
  return [
    '# Topic Brief',
    '',
    `Objective: ${objective}`,
    `Mode: ${mode}`,
    `Lenses: ${lenses.join(', ')}`,
    ...(sourcePlan ? [`Source plan: ${sourcePlan.relativePath}`] : []),
    ...(research
      ? [
          `Profiles: ${research.profiles.join(', ')}`,
          `Recommended packs: ${research.recommendedPacks
            .map((item) => item.packId)
            .join(', ')}`,
        ]
      : []),
  ].join('\n');
}

function buildLoopSummary(): string {
  return [
    '# Loop Summary',
    '',
    'Run initialized. No execution summary yet.',
  ].join('\n');
}

function appendScientificReviewNote(
  current: string,
  review: NativeScientificReview,
): string {
  const inputs = review.input;
  return [
    current.trimEnd(),
    '',
    `## ${review.reviewedAt}`,
    '',
    `Decision: ${review.decision.decision}`,
    `Confidence adjustment: ${review.decision.confidenceAdjustment}`,
    `Claim strength: ${inputs.claimStrength}`,
    `Evidence count: ${inputs.evidenceCount}`,
    `Contradiction count: ${inputs.contradictionCount}`,
    `Open branches: ${inputs.branchCount}`,
    `Compute cost: ${inputs.computeCost}`,
    `Risk level: ${inputs.riskLevel}`,
    ...(inputs.resolvedFollowUps && inputs.resolvedFollowUps.length > 0
      ? [
          'Resolved follow-ups:',
          ...inputs.resolvedFollowUps.map((item) => `- ${item}`),
        ]
      : []),
    ...(review.decision.reasons.length > 0
      ? ['', 'Reasons:', ...review.decision.reasons.map((item) => `- ${item}`)]
      : []),
    ...(review.decision.followUps.length > 0
      ? [
          '',
          'Required follow-ups:',
          ...review.decision.followUps.map((item) => `- ${item}`),
        ]
      : []),
  ].join('\n');
}

function buildResearchArtifactContent(file: ArtifactFileSpec): string {
  if (
    LITERATURE_ARTIFACT_PATHS.includes(
      file.path as (typeof LITERATURE_ARTIFACT_PATHS)[number],
    )
  ) {
    return createEmptyLiteratureArtifact(
      file.path as (typeof LITERATURE_ARTIFACT_PATHS)[number],
    );
  }

  const title = file.path.replace(/\.[^./]+$/, '').replace(/[-_]/g, ' ');
  return [`# ${title}`, '', file.reason].join('\n');
}

function buildDomainPackPlan(research: NativeResearchActivation): string {
  const recommendedPackIDs = new Set(
    research.recommendedPacks.map((pack) => pack.packId),
  );
  const additionalLoads = (research.loadedPacks ?? []).filter(
    (pack) => !recommendedPackIDs.has(pack.packId),
  );

  return [
    '# Domain Pack Plan',
    '',
    'These packs are shared capabilities. They complement native and embedded V1 primary lanes; they do not replace domain agents.',
    'Load them explicitly with load_domain_pack when the current run needs them.',
    '',
    `Profiles: ${research.profiles.join(', ')}`,
    '',
    ...research.recommendedPacks.flatMap((pack) => {
      const loaded = research.loadedPacks?.find(
        (item) => item.packId === pack.packId,
      );
      return [
        `## ${pack.packId}`,
        `Source profile: ${pack.sourceProfile}`,
        `Reuse mode: ${pack.reuseMode}`,
        `Categories: ${pack.categories.join(', ')}`,
        `Reason: ${pack.reason}`,
        `Narrowing query: ${pack.narrowingQuery ?? 'none'}`,
        `Loaded entries: ${loaded?.entryIds.join(', ') || 'none'}`,
        ...(loaded
          ? [
              `Load events: ${loaded.loads?.length ?? 1}`,
              `Loaded at: ${loaded.loadedAt}`,
            ]
          : []),
        '',
      ];
    }),
    ...(additionalLoads.length > 0
      ? [
          '## Additional Loaded Packs',
          '',
          ...additionalLoads.flatMap((pack) => [
            `### ${pack.packId}`,
            `Loaded entries: ${pack.entryIds.join(', ') || 'none'}`,
            `Categories: ${pack.categories.join(', ') || 'none'}`,
            `Query: ${pack.query ?? 'none'}`,
            `Load events: ${pack.loads?.length ?? 1}`,
            `Loaded at: ${pack.loadedAt}`,
            '',
          ]),
        ]
      : []),
  ].join('\n');
}

function buildLoadedPacksYaml(loadedPacks: NativeLoadedDomainPack[]): string[] {
  if (loadedPacks.length === 0) {
    return ['loaded_packs: []'];
  }

  return [
    'loaded_packs:',
    ...loadedPacks.flatMap((pack) => [
      `  - pack_id: ${JSON.stringify(pack.packId)}`,
      ...(pack.query ? [`    query: ${JSON.stringify(pack.query)}`] : []),
      ...(pack.categories.length > 0
        ? [
            '    categories:',
            ...pack.categories.map(
              (category) => `      - ${JSON.stringify(category)}`,
            ),
          ]
        : ['    categories: []']),
      ...(pack.entryIds.length > 0
        ? [
            '    entry_ids:',
            ...pack.entryIds.map(
              (entryID) => `      - ${JSON.stringify(entryID)}`,
            ),
          ]
        : ['    entry_ids: []']),
      `    loaded_at: ${JSON.stringify(pack.loadedAt)}`,
      ...(pack.loads && pack.loads.length > 0
        ? [
            '    loads:',
            ...pack.loads.flatMap((load) => [
              `      - loaded_at: ${JSON.stringify(load.loadedAt)}`,
              ...(load.query
                ? [`        query: ${JSON.stringify(load.query)}`]
                : []),
              ...(load.categories.length > 0
                ? [
                    '        categories:',
                    ...load.categories.map(
                      (category) => `          - ${JSON.stringify(category)}`,
                    ),
                  ]
                : ['        categories: []']),
              ...(load.entryIds.length > 0
                ? [
                    '        entry_ids:',
                    ...load.entryIds.map(
                      (entryID) => `          - ${JSON.stringify(entryID)}`,
                    ),
                  ]
                : ['        entry_ids: []']),
            ]),
          ]
        : []),
    ]),
  ];
}

function buildYamlStringList(key: string, values: string[]): string[] {
  return values.length > 0
    ? [`${key}:`, ...values.map((value) => `  - ${JSON.stringify(value)}`)]
    : [`${key}: []`];
}

function createInitialDiscoveryState(): NativeDiscoveryState {
  return {
    mode: 'semi-auto',
    stage: 'frame',
    goalStatus: 'continue',
    overlays: [],
    pendingExperiments: [],
    openConflicts: [],
    lastReviewDecision: null,
  };
}

function buildDiscoveryStateYaml(
  objective: string,
  research: NativeResearchActivation,
  discovery: NativeDiscoveryState | undefined,
  updatedAt: string,
): string {
  const state = discovery ?? createInitialDiscoveryState();

  return [
    `topic: ${JSON.stringify(objective)}`,
    `mode: ${state.mode}`,
    `stage: ${state.stage}`,
    `goal_status: ${state.goalStatus}`,
    ...buildYamlStringList('profiles', research.profiles),
    ...buildYamlStringList('overlays', state.overlays),
    ...buildYamlStringList(
      'recommended_packs',
      research.recommendedPacks.map((pack) => pack.packId),
    ),
    ...buildLoadedPacksYaml(research.loadedPacks ?? []),
    ...buildYamlStringList('pending_experiments', state.pendingExperiments),
    ...buildYamlStringList('open_conflicts', state.openConflicts),
    `last_review_decision: ${state.lastReviewDecision ?? 'null'}`,
    `updated_at: ${JSON.stringify(updatedAt)}`,
  ].join('\n');
}

function buildState(
  runID: string,
  runDir: string,
  request: NativeWorkflowRequest,
  spec: NativeWorkflowSpec,
  sourcePlan?: NativeSourcePlan,
): NativeRunState {
  const updatedAt = new Date().toISOString();
  return {
    runID,
    generation: randomUUID(),
    objective: request.objective,
    mode: spec.mode,
    mechanism: spec.mechanism,
    lenses: spec.lenses,
    toolchains: spec.toolchains,
    research: spec.research,
    discovery: spec.research ? createInitialDiscoveryState() : undefined,
    sourcePlan,
    runDir,
    updatedAt,
  };
}

function writeArtifact(filePath: string, content: string): void {
  mkdirSync(dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(
    tempPath,
    content.endsWith('\n') ? content : `${content}\n`,
    'utf8',
  );
  try {
    renameSync(tempPath, filePath);
  } catch (error) {
    if (existsSync(tempPath)) {
      unlinkSync(tempPath);
    }
    throw error;
  }
}

function resolveRunArtifactPath(runDir: string, path: string): string {
  const absolutePath = resolve(runDir, path);
  const relativePath = relative(runDir, absolutePath);
  if (
    !relativePath ||
    relativePath === '..' ||
    relativePath.startsWith(`..${sep}`) ||
    isAbsolute(relativePath)
  ) {
    throw new Error(`Run artifact escapes run directory: ${path}`);
  }
  return absolutePath;
}

function recoverArtifactTransaction(runDir: string): void {
  const transactionPath = join(runDir, ARTIFACT_TRANSACTION_FILE);
  if (!existsSync(transactionPath)) {
    return;
  }

  const transaction = artifactTransactionSchema.parse(
    JSON.parse(readFileSync(transactionPath, 'utf8')),
  );
  for (const write of transaction.writes) {
    writeArtifact(resolveRunArtifactPath(runDir, write.path), write.content);
  }
  for (const path of transaction.deletes) {
    const filePath = resolveRunArtifactPath(runDir, path);
    if (existsSync(filePath) && statSync(filePath).isFile()) {
      unlinkSync(filePath);
    }
  }
  unlinkSync(transactionPath);
}

function writeArtifactSet(
  writes: Array<{ filePath: string; content: string }>,
  deletes: string[] = [],
): void {
  if (writes.length === 0) {
    return;
  }

  const runDir = dirname(writes[0]?.filePath ?? '');
  const transactionWrites = writes.map((write) => ({
    path: relative(runDir, resolveRunArtifactPath(runDir, write.filePath)),
    content: write.content,
  }));
  const transactionDeletes = deletes.map((filePath) =>
    relative(runDir, resolveRunArtifactPath(runDir, filePath)),
  );
  const transactionPath = join(runDir, ARTIFACT_TRANSACTION_FILE);
  const touchedPaths = [
    ...new Set([...writes.map(({ filePath }) => filePath), ...deletes]),
  ];
  const originals = touchedPaths.map((filePath) => ({
    filePath,
    content: existsSync(filePath) ? readFileSync(filePath, 'utf8') : undefined,
  }));

  writeArtifact(
    transactionPath,
    JSON.stringify(
      { version: 1, writes: transactionWrites, deletes: transactionDeletes },
      null,
      2,
    ),
  );
  try {
    for (const write of writes) {
      writeArtifact(write.filePath, write.content);
    }
    for (const filePath of deletes) {
      if (existsSync(filePath) && statSync(filePath).isFile()) {
        unlinkSync(filePath);
      }
    }
    unlinkSync(transactionPath);
  } catch (error) {
    let rollbackFailed = false;
    for (const original of originals) {
      try {
        if (original.content === undefined) {
          if (
            existsSync(original.filePath) &&
            statSync(original.filePath).isFile()
          ) {
            unlinkSync(original.filePath);
          }
        } else {
          writeArtifact(original.filePath, original.content);
        }
      } catch {
        rollbackFailed = true;
      }
    }
    if (!rollbackFailed && existsSync(transactionPath)) {
      unlinkSync(transactionPath);
    }
    throw error;
  }
}

export function initializeNativeRun(
  workspaceRoot: string,
  input: {
    objective: string;
    requestedOutputs?: string[];
    domainHints?: string[];
    runID?: string;
    overwrite?: boolean;
    mode?: NativePrimaryMode;
    sourcePlan?: NativeSourcePlan;
  },
): InitNativeRunResult {
  let runID: string;
  try {
    runID = normalizeRunID(input.runID);
  } catch (error) {
    return {
      ok: false,
      code: 'invalid-run-id',
      message: error instanceof Error ? error.message : 'Invalid run id',
    };
  }

  const request: NativeWorkflowRequest = {
    objective: input.objective,
    requestedOutputs: input.requestedOutputs,
    domainHints: input.domainHints,
    requiresArtifacts: true,
    userExplicitlyAskedForPlan: input.mode === 'plan',
    userExplicitlyAskedForBuild: input.mode === 'build',
  };
  const spec = buildNativeWorkflowSpec(request, runID);
  const runDir = resolveRunDir(workspaceRoot, runID);
  const existingRun = listNativeRuns(workspaceRoot).find(
    (run) => run.runID === runID,
  );

  if (existingRun && existingRun.path !== runDir) {
    return {
      ok: false,
      code: 'already-exists',
      message: `Native run id already exists: ${runID}`,
      path: existingRun.path,
    };
  }

  const runExists = existsSync(join(runDir, 'state.json'));
  if (runExists && input.overwrite !== true) {
    return {
      ok: false,
      code: 'already-exists',
      message: `Native run already exists: ${toRelative(workspaceRoot, runDir)}`,
      path: runDir,
    };
  }

  try {
    mkdirSync(runDir, { recursive: true });
    const sourcePlan = input.sourcePlan
      ? {
          name: input.sourcePlan.name,
          relativePath: getPlanRelativePath(
            workspaceRoot,
            input.sourcePlan.name,
          ),
        }
      : undefined;
    const state = buildState(runID, runDir, request, spec, sourcePlan);
    const toolchainIDs = state.toolchains.map((item) => item.id);
    let overwritten = false;
    const writeRun = () => {
      const lockedRunExists = existsSync(join(runDir, 'state.json'));
      if (lockedRunExists && input.overwrite !== true) {
        throw new NativeRunAlreadyExistsError(
          `Native run already exists: ${toRelative(workspaceRoot, runDir)}`,
        );
      }
      overwritten = lockedRunExists && input.overwrite === true;

      const literatureTransactionPath = join(
        runDir,
        'literature',
        LITERATURE_ARCHIVE_TRANSACTION_FILE,
      );
      const literatureTransaction = existsSync(literatureTransactionPath)
        ? readFileSync(literatureTransactionPath, 'utf8')
        : undefined;
      if (overwritten && literatureTransaction !== undefined) {
        unlinkSync(literatureTransactionPath);
      }

      const currentPaths = new Set(spec.layout.files.map((file) => file.path));
      const deletes = overwritten
        ? [...MANAGED_RUN_FILES]
            .filter((path) => !currentPaths.has(path))
            .map((path) => join(runDir, path))
        : [];

      const originals = new Map<string, string>();
      for (const path of MANAGED_RUN_FILES) {
        const absolutePath = join(runDir, path);
        if (existsSync(absolutePath) && statSync(absolutePath).isFile()) {
          originals.set(path, readFileSync(absolutePath, 'utf8'));
        }
      }

      const writes: Array<{ filePath: string; content: string }> = [];
      for (const file of spec.layout.files) {
        const absolutePath = join(runDir, file.path);
        let content = buildResearchArtifactContent(file);

        if (file.path === 'handoff.md') {
          content = buildHandoffContent(
            state.objective,
            state.mode,
            toolchainIDs,
            state.research,
            state.sourcePlan,
            state.discovery,
          );
        } else if (file.path === 'state.json') {
          content = JSON.stringify(state, null, 2);
        } else if (file.path === 'topic-brief.md') {
          content = buildTopicBrief(
            state.objective,
            state.mode,
            state.lenses,
            state.research,
            state.sourcePlan,
          );
        } else if (file.path === 'loop-summary.md') {
          content = buildLoopSummary();
        } else if (file.path === 'domain-pack-plan.md' && state.research) {
          content = buildDomainPackPlan(state.research);
        } else if (file.path === 'state.yaml' && state.research) {
          content = buildDiscoveryStateYaml(
            state.objective,
            state.research,
            state.discovery,
            state.updatedAt,
          );
        }

        writes.push({ filePath: absolutePath, content });
      }

      try {
        writeArtifactSet(writes, deletes);
      } catch (error) {
        for (const path of MANAGED_RUN_FILES) {
          const absolutePath = join(runDir, path);
          const original = originals.get(path);
          if (original !== undefined) {
            writeArtifact(absolutePath, original);
          } else if (
            existsSync(absolutePath) &&
            statSync(absolutePath).isFile()
          ) {
            unlinkSync(absolutePath);
          }
        }
        if (literatureTransaction !== undefined) {
          writeArtifact(literatureTransactionPath, literatureTransaction);
        }
        const nativeTransactionPath = join(runDir, ARTIFACT_TRANSACTION_FILE);
        if (existsSync(nativeTransactionPath)) {
          unlinkSync(nativeTransactionPath);
        }
        throw error;
      }
    };

    withLiteratureArchiveLock(runDir, writeRun);

    return {
      ok: true,
      runID,
      path: runDir,
      relativePath: toRelative(workspaceRoot, runDir),
      overwritten,
      state,
      files: spec.layout.files,
    };
  } catch (error) {
    if (error instanceof NativeRunAlreadyExistsError) {
      return {
        ok: false,
        code: 'already-exists',
        message: error.message,
        path: runDir,
      };
    }
    return {
      ok: false,
      code: 'write-failed',
      message:
        error instanceof Error ? error.message : 'Failed to initialize run',
      path: runDir,
    };
  }
}

export function listNativeRuns(workspaceRoot: string): NativeRunSummary[] {
  const runsDir = resolve(workspaceRoot, '.opencode', 'extendai-lab', 'runs');
  if (!existsSync(runsDir)) {
    return [];
  }

  const runs: NativeRunSummary[] = [];
  for (const entry of readdirSync(runsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }

    const runDir = join(runsDir, entry.name);
    const statePath = join(runDir, 'state.json');
    if (!existsSync(statePath)) {
      continue;
    }

    try {
      const state = parseNativeRunState(
        workspaceRoot,
        readFileSync(statePath, 'utf8'),
      );
      runs.push({
        runID: state.runID,
        generation: state.generation,
        path: runDir,
        relativePath: toRelative(workspaceRoot, runDir),
        mode: state.mode,
        lenses: state.lenses,
        updatedAt: state.updatedAt,
      });
    } catch {
      // A damaged run must not prevent healthy runs from loading.
    }
  }

  return runs.sort((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  );
}

function findNativeRun(
  workspaceRoot: string,
  query?: string,
): NativeRunSummary | null {
  const runs = listNativeRuns(workspaceRoot);
  if (runs.length === 0) {
    return null;
  }

  const trimmed = query?.trim();
  if (!trimmed) {
    return runs[0] ?? null;
  }

  return (
    runs.find((run) => run.runID === trimmed) ??
    runs.find((run) => run.relativePath.includes(trimmed)) ??
    null
  );
}

function listRunFiles(runDir: string): string[] {
  return [...MANAGED_RUN_FILES]
    .filter((path) => {
      const filePath = join(runDir, path);
      return existsSync(filePath) && statSync(filePath).isFile();
    })
    .sort();
}

export function loadNativeRun(
  workspaceRoot: string,
  query?: string,
): LoadNativeRunResult {
  const summary = findNativeRun(workspaceRoot, query);
  if (!summary) {
    return {
      ok: false,
      code: 'not-found',
      message: query
        ? `Native run not found: ${query}`
        : 'No native runs found',
    };
  }

  try {
    const readRun = (): LoadNativeRunResult => {
      recoverArtifactTransaction(summary.path);
      const statePath = join(summary.path, 'state.json');
      const state = parseNativeRunState(
        workspaceRoot,
        readFileSync(statePath, 'utf8'),
      );
      const runFiles = listRunFiles(summary.path).map((path) => {
        const absolutePath = join(summary.path, path);
        return {
          path: path.replace(/\\/g, '/'),
          reason:
            path === 'state.json'
              ? 'Machine-readable run state.'
              : 'Run artifact.',
          relativePath: toRelative(workspaceRoot, absolutePath),
          content: readFileSync(absolutePath, 'utf8'),
        };
      });
      const files = state.sourcePlan
        ? [
            {
              path: 'source-plan.md',
              reason: 'Canonical saved plan for this run.',
              relativePath: state.sourcePlan.relativePath,
              content: readFileSync(
                resolvePlanPath(workspaceRoot, state.sourcePlan.name),
                'utf8',
              ),
            },
            ...runFiles,
          ]
        : runFiles;

      const loadedSummary: NativeRunSummary = {
        ...summary,
        runID: state.runID,
        generation: state.generation,
        mode: state.mode,
        lenses: state.lenses,
        updatedAt: state.updatedAt,
      };

      return { ok: true, summary: loadedSummary, state, files };
    };

    return withRecoveredLiteratureArchive(summary.path, readRun);
  } catch (error) {
    return {
      ok: false,
      code: 'read-failed',
      message:
        error instanceof Error ? error.message : 'Failed to load native run',
    };
  }
}

function updateNativeRunModeUnlocked(
  workspaceRoot: string,
  query: string | undefined,
  mode: NativePrimaryMode,
  summaryOverride?: NativeRunSummary,
): UpdateNativeRunModeResult {
  const summary = summaryOverride ?? findNativeRun(workspaceRoot, query);
  if (!summary) {
    return {
      ok: false,
      code: 'not-found',
      message: query
        ? `Native run not found: ${query}`
        : 'No native runs found',
    };
  }

  let state: NativeRunState;
  try {
    state = parseNativeRunState(
      workspaceRoot,
      readFileSync(join(summary.path, 'state.json'), 'utf8'),
    );
  } catch (error) {
    return {
      ok: false,
      code: 'read-failed',
      message:
        error instanceof Error ? error.message : 'Failed to read native run',
    };
  }

  const updatedState = {
    ...state,
    mode,
    mechanism: determineCommandMechanism(mode, true),
    updatedAt: new Date().toISOString(),
  };

  try {
    writeArtifactSet([
      {
        filePath: join(summary.path, 'state.json'),
        content: JSON.stringify(updatedState, null, 2),
      },
      {
        filePath: join(summary.path, 'handoff.md'),
        content: buildHandoffContent(
          updatedState.objective,
          updatedState.mode,
          updatedState.toolchains.map((item) => item.id),
          updatedState.research,
          updatedState.sourcePlan,
          updatedState.discovery,
        ),
      },
      {
        filePath: join(summary.path, 'topic-brief.md'),
        content: buildTopicBrief(
          updatedState.objective,
          updatedState.mode,
          updatedState.lenses,
          updatedState.research,
          updatedState.sourcePlan,
        ),
      },
    ]);
    return { ok: true, state: updatedState };
  } catch (error) {
    return {
      ok: false,
      code: 'write-failed',
      message:
        error instanceof Error ? error.message : 'Failed to update native run',
    };
  }
}

export function updateNativeRunMode(
  workspaceRoot: string,
  query: string | undefined,
  mode: NativePrimaryMode,
): UpdateNativeRunModeResult {
  const summary = findNativeRun(workspaceRoot, query);
  if (!summary) {
    return {
      ok: false,
      code: 'not-found',
      message: query
        ? `Native run not found: ${query}`
        : 'No native runs found',
    };
  }
  try {
    return withLiteratureArchiveLock(summary.path, () => {
      recoverArtifactTransaction(summary.path);
      const current = parseNativeRunState(
        workspaceRoot,
        readFileSync(join(summary.path, 'state.json'), 'utf8'),
      );
      if (current.generation !== summary.generation) {
        return {
          ok: false,
          code: 'write-failed',
          message: 'Native run generation changed before mode update.',
        };
      }
      return updateNativeRunModeUnlocked(workspaceRoot, query, mode, summary);
    });
  } catch (error) {
    return {
      ok: false,
      code: 'write-failed',
      message:
        error instanceof Error ? error.message : 'Failed to lock native run',
    };
  }
}

function recordNativeRunDomainPackLoadUnlocked(
  workspaceRoot: string,
  query: string | undefined,
  input: {
    packId: NativeLoadedDomainPack['packId'];
    entryIds: string[];
    query?: string;
    categories?: string[];
  },
  summaryOverride?: NativeRunSummary,
): RecordNativeRunDomainPackLoadResult {
  const summary = summaryOverride ?? findNativeRun(workspaceRoot, query);
  if (!summary) {
    return {
      ok: false,
      code: 'not-found',
      message: query
        ? `Native run not found: ${query}`
        : 'No native runs found',
    };
  }

  let state: NativeRunState;
  try {
    state = parseNativeRunState(
      workspaceRoot,
      readFileSync(join(summary.path, 'state.json'), 'utf8'),
    );
  } catch (error) {
    return {
      ok: false,
      code: 'read-failed',
      message:
        error instanceof Error ? error.message : 'Failed to read native run',
    };
  }

  if (!state.research) {
    return {
      ok: false,
      code: 'not-research-run',
      message: `Native run has no research activation: ${summary.runID}`,
    };
  }

  const prior = state.research.loadedPacks?.find(
    (item) => item.packId === input.packId,
  );
  const loadEvent = {
    entryIds: [...new Set(input.entryIds)],
    query: input.query,
    categories: [...new Set(input.categories ?? [])].sort(),
    loadedAt: new Date().toISOString(),
  };
  const priorLoads =
    prior?.loads ??
    (prior
      ? [
          {
            entryIds: prior.entryIds,
            query: prior.query,
            categories: prior.categories,
            loadedAt: prior.loadedAt,
          },
        ]
      : []);
  const load: NativeLoadedDomainPack = {
    packId: input.packId,
    entryIds: [...new Set([...(prior?.entryIds ?? []), ...loadEvent.entryIds])],
    query: loadEvent.query ?? prior?.query,
    categories: [
      ...new Set([...(prior?.categories ?? []), ...loadEvent.categories]),
    ].sort(),
    loadedAt: loadEvent.loadedAt,
    loads: [...priorLoads, loadEvent],
  };
  const loadedPacks = [
    ...(state.research.loadedPacks ?? []).filter(
      (item) => item.packId !== input.packId,
    ),
    load,
  ];
  const updatedResearch: NativeResearchActivation = {
    ...state.research,
    loadedPacks,
  };
  const updatedState: NativeRunState = {
    ...state,
    research: updatedResearch,
    updatedAt: load.loadedAt,
  };

  try {
    writeArtifactSet([
      {
        filePath: join(summary.path, 'state.json'),
        content: JSON.stringify(updatedState, null, 2),
      },
      {
        filePath: join(summary.path, 'state.yaml'),
        content: buildDiscoveryStateYaml(
          updatedState.objective,
          updatedResearch,
          updatedState.discovery,
          updatedState.updatedAt,
        ),
      },
      {
        filePath: join(summary.path, 'domain-pack-plan.md'),
        content: buildDomainPackPlan(updatedResearch),
      },
    ]);
    return { ok: true, state: updatedState, load };
  } catch (error) {
    return {
      ok: false,
      code: 'write-failed',
      message:
        error instanceof Error
          ? error.message
          : 'Failed to persist domain pack load',
    };
  }
}

export function recordNativeRunDomainPackLoad(
  workspaceRoot: string,
  query: string | undefined,
  input: {
    packId: NativeLoadedDomainPack['packId'];
    entryIds: string[];
    query?: string;
    categories?: string[];
  },
): RecordNativeRunDomainPackLoadResult {
  const summary = findNativeRun(workspaceRoot, query);
  if (!summary) {
    return {
      ok: false,
      code: 'not-found',
      message: query
        ? `Native run not found: ${query}`
        : 'No native runs found',
    };
  }
  try {
    return withLiteratureArchiveLock(summary.path, () => {
      recoverArtifactTransaction(summary.path);
      const current = parseNativeRunState(
        workspaceRoot,
        readFileSync(join(summary.path, 'state.json'), 'utf8'),
      );
      if (current.generation !== summary.generation) {
        return {
          ok: false,
          code: 'write-failed',
          message: 'Native run generation changed before domain pack update.',
        };
      }
      return recordNativeRunDomainPackLoadUnlocked(
        workspaceRoot,
        query,
        input,
        summary,
      );
    });
  } catch (error) {
    return {
      ok: false,
      code: 'write-failed',
      message:
        error instanceof Error ? error.message : 'Failed to lock native run',
    };
  }
}

function recordNativeRunScientificReviewUnlocked(
  workspaceRoot: string,
  query: string | undefined,
  input: NativeScientificReviewInput,
  summaryOverride?: NativeRunSummary,
): RecordNativeRunScientificReviewResult {
  const summary = summaryOverride ?? findNativeRun(workspaceRoot, query);
  if (!summary) {
    return {
      ok: false,
      code: 'not-found',
      message: query
        ? `Native run not found: ${query}`
        : 'No native runs found',
    };
  }

  let state: NativeRunState;
  try {
    state = parseNativeRunState(
      workspaceRoot,
      readFileSync(join(summary.path, 'state.json'), 'utf8'),
    );
  } catch (error) {
    return {
      ok: false,
      code: 'read-failed',
      message:
        error instanceof Error ? error.message : 'Failed to read native run',
    };
  }

  if (!state.research) {
    return {
      ok: false,
      code: 'not-research-run',
      message: `Native run has no research activation: ${summary.runID}`,
    };
  }

  const priorFollowUps =
    state.discovery?.lastReview?.decision.decision === 'pause'
      ? state.discovery.lastReview.decision.followUps
      : [];
  const resolvedFollowUps = new Set(input.resolvedFollowUps ?? []);
  const unresolvedFollowUps = priorFollowUps.filter(
    (followUp) => !resolvedFollowUps.has(followUp),
  );
  const evaluated = evaluateScientificReview(input);
  const decision =
    unresolvedFollowUps.length === 0
      ? evaluated
      : {
          decision: 'pause' as const,
          reasons: [
            ...evaluated.reasons,
            'Previously required follow-ups remain unresolved.',
          ],
          followUps: [
            ...new Set([...evaluated.followUps, ...unresolvedFollowUps]),
          ],
          confidenceAdjustment: 'lower' as const,
        };
  const review: NativeScientificReview = {
    reviewedAt: new Date().toISOString(),
    input,
    decision,
  };
  const updatedDiscovery: NativeDiscoveryState = {
    ...(state.discovery ?? createInitialDiscoveryState()),
    stage:
      review.decision.decision === 'pause' ? 'scientific-review' : 'execute',
    goalStatus: review.decision.decision,
    lastReviewDecision: review.decision.decision,
    lastReview: review,
  };
  const updatedState: NativeRunState = {
    ...state,
    discovery: updatedDiscovery,
    updatedAt: review.reviewedAt,
  };
  const reviewNotesPath = join(summary.path, 'review-notes.md');
  let currentReviewNotes: string;
  try {
    currentReviewNotes = existsSync(reviewNotesPath)
      ? readFileSync(reviewNotesPath, 'utf8')
      : '# Review Notes\n';
  } catch (error) {
    return {
      ok: false,
      code: 'read-failed',
      message:
        error instanceof Error ? error.message : 'Failed to read review notes',
    };
  }

  try {
    writeArtifactSet([
      {
        filePath: join(summary.path, 'state.json'),
        content: JSON.stringify(updatedState, null, 2),
      },
      {
        filePath: join(summary.path, 'state.yaml'),
        content: buildDiscoveryStateYaml(
          updatedState.objective,
          state.research,
          updatedDiscovery,
          updatedState.updatedAt,
        ),
      },
      {
        filePath: reviewNotesPath,
        content: appendScientificReviewNote(currentReviewNotes, review),
      },
      {
        filePath: join(summary.path, 'handoff.md'),
        content: buildHandoffContent(
          updatedState.objective,
          updatedState.mode,
          updatedState.toolchains.map((item) => item.id),
          updatedState.research,
          updatedState.sourcePlan,
          updatedDiscovery,
        ),
      },
    ]);
    return { ok: true, state: updatedState, review };
  } catch (error) {
    return {
      ok: false,
      code: 'write-failed',
      message:
        error instanceof Error
          ? error.message
          : 'Failed to persist scientific review',
    };
  }
}

export function recordNativeRunScientificReview(
  workspaceRoot: string,
  query: string | undefined,
  input: NativeScientificReviewInput,
): RecordNativeRunScientificReviewResult {
  const summary = findNativeRun(workspaceRoot, query);
  if (!summary) {
    return {
      ok: false,
      code: 'not-found',
      message: query
        ? `Native run not found: ${query}`
        : 'No native runs found',
    };
  }
  try {
    return withLiteratureArchiveLock(summary.path, () => {
      recoverArtifactTransaction(summary.path);
      const current = parseNativeRunState(
        workspaceRoot,
        readFileSync(join(summary.path, 'state.json'), 'utf8'),
      );
      if (current.generation !== summary.generation) {
        return {
          ok: false,
          code: 'write-failed',
          message: 'Native run generation changed before scientific review.',
        };
      }
      return recordNativeRunScientificReviewUnlocked(
        workspaceRoot,
        query,
        input,
        summary,
      );
    });
  } catch (error) {
    return {
      ok: false,
      code: 'write-failed',
      message:
        error instanceof Error ? error.message : 'Failed to lock native run',
    };
  }
}
