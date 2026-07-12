import {
  BIOLOGY_KEYWORDS,
  BIOPHYSICS_KEYWORDS,
  CHEMISTRY_KEYWORDS,
  GRAPH_KEYWORDS,
  LITERATURE_KEYWORDS,
  OMICS_KEYWORDS,
  WRITING_OUTPUT_PATTERN,
} from './keywords';
import type {
  DomainOverlay,
  DomainPackId,
  DomainPackLoadPlanItem,
  ProfileActivation,
  ResearchProfileId,
  ResearchProfileResolution,
  ResearchTopicInput,
} from './types';

interface ProfileRule {
  profile: ResearchProfileId;
  keywords: RegExp[];
}

const PROFILE_RULES: ProfileRule[] = [
  {
    profile: 'paper-profile',
    keywords: LITERATURE_KEYWORDS,
  },
  {
    profile: 'bio-profile',
    keywords: BIOLOGY_KEYWORDS,
  },
  {
    profile: 'discovery-profile',
    keywords: [
      ...CHEMISTRY_KEYWORDS,
      ...GRAPH_KEYWORDS,
      ...BIOPHYSICS_KEYWORDS,
      /\bdrug\b/i,
      /\bpharmacology\b/i,
    ],
  },
  {
    profile: 'omics-profile',
    keywords: OMICS_KEYWORDS,
  },
];

function scoreProfile(
  inputText: string,
  rule: ProfileRule,
): ProfileActivation | null {
  const reasons: string[] = [];

  for (const keyword of rule.keywords) {
    if (keyword.test(inputText)) {
      reasons.push(`Matched ${keyword}`);
    }
  }

  if (reasons.length === 0) {
    return null;
  }

  return {
    profile: rule.profile,
    score: reasons.length,
    reasons,
  };
}

function uniqueOverlays(
  overlays: DomainOverlay[] | undefined,
): DomainOverlay[] {
  return [...new Set(overlays ?? [])];
}

function pushPack(
  packs: DomainPackLoadPlanItem[],
  packId: DomainPackId,
  sourceProfile: ResearchProfileId,
  reason: string,
  categories: string[],
  narrowingQuery: string,
  reuseMode: 'direct' | 'adapt' | 'reference' = 'reference',
): void {
  if (packs.some((item) => item.packId === packId)) {
    return;
  }

  packs.push({
    packId,
    sourceProfile,
    reason,
    visibility: 'hidden',
    categories,
    narrowingQuery,
    reuseMode,
  });
}

export function resolveResearchProfiles(
  input: ResearchTopicInput,
): ResearchProfileResolution {
  const requestedOutputs = input.requestedOutputs ?? [];
  const objectiveText = [
    input.objective,
    ...(input.domainHints ?? []),
    ...requestedOutputs,
  ].join(' ');

  const activations: ProfileActivation[] = [];
  const explicitProfiles = new Set(input.explicitProfiles ?? []);

  for (const profile of explicitProfiles) {
    activations.push({
      profile,
      score: 100,
      reasons: ['Explicitly requested by caller.'],
    });
  }

  for (const rule of PROFILE_RULES) {
    const activation = scoreProfile(objectiveText, rule);
    if (!activation) {
      continue;
    }

    const existing = activations.find(
      (item) => item.profile === activation.profile,
    );
    if (existing) {
      existing.score += activation.score;
      existing.reasons.push(...activation.reasons);
      continue;
    }

    activations.push(activation);
  }

  if (activations.length === 0) {
    activations.push({
      profile: 'paper-profile',
      score: 1,
      reasons: ['Default profile for ambiguous research topics.'],
    });
  }

  activations.sort((left, right) => right.score - left.score);

  const profiles = activations.map((item) => item.profile);
  const packs: DomainPackLoadPlanItem[] = [];
  const narrowingQuery = input.objective.trim();
  const needsBiophysics = BIOPHYSICS_KEYWORDS.some((pattern) =>
    pattern.test(objectiveText),
  );
  const needsDocking =
    /\b(?:admet|compound|docking|drug discovery|ligand|small molecule|virtual screening)\b/i.test(
      objectiveText,
    );
  const needsGraph =
    GRAPH_KEYWORDS.some((pattern) => pattern.test(objectiveText)) ||
    /\b(?:open targets|pathway enrichment|target network|wgcna)\b/i.test(
      objectiveText,
    );
  const explicitDiscovery = explicitProfiles.has('discovery-profile');

  for (const activation of activations) {
    switch (activation.profile) {
      case 'paper-profile':
        pushPack(
          packs,
          'literature-pack',
          activation.profile,
          'Literature retrieval and citation support are needed.',
          ['retrieval', 'citation', 'writing'],
          narrowingQuery,
        );
        break;
      case 'bio-profile':
        pushPack(
          packs,
          'biology-core-pack',
          activation.profile,
          'Core biological interpretation and comparative context are needed.',
          [
            'pathways',
            'comparative-genomics',
            'plant-biology',
            'animal-biology',
          ],
          narrowingQuery,
          'adapt',
        );
        pushPack(
          packs,
          'literature-pack',
          activation.profile,
          'Biological topics still require paper-grounded evidence.',
          ['retrieval', 'evidence-synthesis'],
          narrowingQuery,
        );
        break;
      case 'discovery-profile':
        if (needsDocking || explicitDiscovery) {
          pushPack(
            packs,
            'docking-screening-pack',
            activation.profile,
            'Docking, screening, or ADMET workflows are implicated.',
            ['docking', 'screening', 'admet'],
            narrowingQuery,
            'adapt',
          );
        }
        if (needsGraph || explicitDiscovery) {
          pushPack(
            packs,
            'network-pharmacology-pack',
            activation.profile,
            'Candidate routing may require graph or pathway context.',
            ['knowledge-graph', 'network-pharmacology'],
            narrowingQuery,
          );
        }
        if (needsBiophysics) {
          pushPack(
            packs,
            'biophysics-pack',
            activation.profile,
            'Structural dynamics or physical mechanism analysis is implicated.',
            ['structural-biology', 'molecular-dynamics', 'energetics'],
            narrowingQuery,
            'adapt',
          );
        }
        break;
      case 'omics-profile':
        pushPack(
          packs,
          'omics-pack',
          activation.profile,
          'Omics analysis or dataset interpretation is needed.',
          ['transcriptomics', 'proteomics', 'metabolomics'],
          narrowingQuery,
          'adapt',
        );
        break;
    }
  }

  if (
    [...requestedOutputs, ...(input.domainHints ?? [])].some((output) =>
      WRITING_OUTPUT_PATTERN.test(output),
    )
  ) {
    pushPack(
      packs,
      'writing-output-pack',
      profiles[0] ?? 'paper-profile',
      'Requested outputs require document or presentation generation.',
      ['docx', 'latex', 'academic-writing'],
      narrowingQuery,
      'direct',
    );
  }

  return {
    profiles,
    activations,
    recommendedPacks: packs,
    overlays: uniqueOverlays(input.overlays),
  };
}
