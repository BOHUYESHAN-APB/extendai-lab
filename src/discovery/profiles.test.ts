import { describe, expect, test } from 'bun:test';
import { resolveResearchProfiles } from './profiles';

describe('resolveResearchProfiles', () => {
  test('activates paper and discovery profiles for literature-backed docking work', () => {
    const result = resolveResearchProfiles({
      objective:
        'Review the literature and run docking for candidate compounds against the target protein.',
      requestedOutputs: ['brief', 'docx'],
    });

    expect(result.profiles).toContain('paper-profile');
    expect(result.profiles).toContain('discovery-profile');
    expect(result.recommendedPacks.map((item) => item.packId)).toContain(
      'literature-pack',
    );
    expect(result.recommendedPacks.map((item) => item.packId)).toContain(
      'docking-screening-pack',
    );
    expect(result.recommendedPacks.map((item) => item.packId)).toContain(
      'writing-output-pack',
    );
  });

  test('activates omics profile for transcriptomics tasks', () => {
    const result = resolveResearchProfiles({
      objective:
        'Analyze RNA-seq transcriptomics data for disease pathway shifts.',
      overlays: ['animal'],
    });

    expect(result.profiles).toContain('omics-profile');
    expect(result.overlays).toEqual(['animal']);
    expect(result.recommendedPacks.map((item) => item.packId)).toContain(
      'omics-pack',
    );
    expect(result.recommendedPacks.map((item) => item.packId)).toContain(
      'biology-core-pack',
    );
  });

  test('activates supporting biology and biophysics packs for dynamics tasks', () => {
    const result = resolveResearchProfiles({
      objective:
        'Study protein dynamics and molecular dynamics changes in an animal disease model.',
    });

    expect(result.profiles).toContain('bio-profile');
    expect(result.profiles).toContain('discovery-profile');
    expect(result.recommendedPacks.map((item) => item.packId)).toContain(
      'biology-core-pack',
    );
    expect(result.recommendedPacks.map((item) => item.packId)).toContain(
      'biophysics-pack',
    );
    expect(result.recommendedPacks.map((item) => item.packId)).not.toContain(
      'docking-screening-pack',
    );
    expect(result.recommendedPacks.map((item) => item.packId)).not.toContain(
      'network-pharmacology-pack',
    );
  });
});
