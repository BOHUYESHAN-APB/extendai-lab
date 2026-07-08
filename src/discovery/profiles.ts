import {
  type DomainOverlay,
  type DomainPackId,
  type DomainPackLoadPlanItem,
  type ProfileActivation,
  type ResearchProfileId,
  type ResearchProfileResolution,
  type ResearchTopicInput,
} from './types';

interface ProfileRule {
  profile: ResearchProfileId;
  keywords: RegExp[];
}

const PROFILE_RULES: ProfileRule[] = [
  {
    profile: 'paper-profile',
    keywords: [
      /paper/i,
      /literature/i,
      /citation/i,
      /review/i,
      /pubmed/i,
      /doi/i,
      /pdf/i,
      /manuscript/i,
    ],
  },
  {
    profile: 'bio-profile',
    keywords: [
      /gene/i,
      /protein/i,
      /pathway/i,
      /species/i,
      /target/i,
      /disease/i,
      /phenotype/i,
      /biology/i,
    ],
  },
  {
    profile: 'discovery-profile',
    keywords: [
      /dock/i,
      /screen/i,
      /compound/i,
      /ligand/i,
      /admet/i,
      /drug/i,
      /pharmacology/i,
      /primekg/i,
    ],
  },
  {
    profile: 'omics-profile',
    keywords: [
      /omics/i,
      /transcriptom/i,
      /proteom/i,
      /metabolom/i,
      /genom/i,
      /rna-?seq/i,
      /single-cell/i,
      /scrna/i,
    ],
  },
];

const WRITING_OUTPUT_PATTERN =
  /docx|latex|manuscript|report|brief|presentation|ppt/i;

function scoreProfile(inputText: string, rule: ProfileRule): ProfileActivation | null {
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

function uniqueOverlays(overlays: DomainOverlay[] | undefined): DomainOverlay[] {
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

    const existing = activations.find((item) => item.profile === activation.profile);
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
          'literature-pack',
          activation.profile,
          'Biological topics still require paper-grounded evidence.',
          ['retrieval', 'evidence-synthesis'],
          narrowingQuery,
        );
        break;
      case 'discovery-profile':
        pushPack(
          packs,
          'docking-screening-pack',
          activation.profile,
          'Docking, screening, or ADMET workflows are implicated.',
          ['docking', 'screening', 'admet'],
          narrowingQuery,
          'adapt',
        );
        pushPack(
          packs,
          'network-pharmacology-pack',
          activation.profile,
          'Candidate routing may require graph or pathway context.',
          ['knowledge-graph', 'network-pharmacology'],
          narrowingQuery,
        );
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

  if (requestedOutputs.some((output) => WRITING_OUTPUT_PATTERN.test(output))) {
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
