import { describe, expect, test } from 'bun:test';
import { getDomainPackResourceRoot, loadDomainPackCatalog } from './catalog';
import { DomainPackSessionManager } from './session-manager';

describe('domain pack session manager', () => {
  test('loads narrowed biology entries for the current session', () => {
    const manager = new DomainPackSessionManager(
      loadDomainPackCatalog(),
      getDomainPackResourceRoot(),
    );

    const result = manager.loadPack('ses-1', {
      packId: 'biology-core-pack',
      query: 'plant synteny ortholog',
      categories: ['plant-biology'],
      maxItems: 2,
    });

    expect(result.selectedEntries).toHaveLength(2);
    expect(result.selectedEntries[0]?.id).toBe('comparative-genomics-synteny');
    expect(result.selectedEntries[0]?.files[0]?.content).toContain('Use When');
    expect(result.loadedEntries).toHaveLength(2);
  });

  test('merges repeated loads and isolates sessions', () => {
    const manager = new DomainPackSessionManager(
      loadDomainPackCatalog(),
      getDomainPackResourceRoot(),
    );

    manager.loadPack('ses-a', {
      packId: 'omics-pack',
      query: 'mofa latent factor',
      maxItems: 1,
    });
    const second = manager.loadPack('ses-a', {
      packId: 'omics-pack',
      query: 'multi-omics integration',
      maxItems: 1,
    });
    const other = manager.loadPack('ses-b', {
      packId: 'omics-pack',
      query: 'mofa latent factor',
      maxItems: 1,
    });

    expect(second.loadedEntries.map((entry) => entry.id)).toEqual([
      'mofa-factor-analysis',
      'multi-omics-integration',
    ]);
    expect(other.loadedEntries).toHaveLength(1);
  });

  test('routes second-batch biology and omics queries precisely', () => {
    const manager = new DomainPackSessionManager(
      loadDomainPackCatalog(),
      getDomainPackResourceRoot(),
    );

    const evolution = manager.loadPack('ses-evolution', {
      packId: 'biology-core-pack',
      query: 'HyPhy positive selection branch site recombination',
      maxItems: 1,
    });
    const transcriptomics = manager.loadPack('ses-rnaseq', {
      packId: 'omics-pack',
      query: 'bulk RNA-seq FASTQ DESeq2 gene counts',
      maxItems: 1,
    });

    expect(evolution.selectedEntries[0]?.id).toBe(
      'adaptive-evolution-positive-selection',
    );
    expect(transcriptomics.selectedEntries[0]?.id).toBe(
      'bulk-rnaseq-differential-expression',
    );
  });

  test('routes target evidence and co-expression queries separately', () => {
    const manager = new DomainPackSessionManager(
      loadDomainPackCatalog(),
      getDomainPackResourceRoot(),
    );

    const targetEvidence = manager.loadPack('ses-targets', {
      packId: 'network-pharmacology-pack',
      query: 'Open Targets L2G credible set tractability safety',
      maxItems: 1,
    });
    const coexpression = manager.loadPack('ses-wgcna', {
      packId: 'network-pharmacology-pack',
      query: 'WGCNA module trait hub gene network',
      maxItems: 1,
    });

    expect(targetEvidence.selectedEntries[0]?.id).toBe(
      'open-targets-evidence-ranking',
    );
    expect(coexpression.selectedEntries[0]?.id).toBe(
      'wgcna-coexpression-target-network',
    );
  });

  test('does not load entries from stop words or unrelated broad categories', () => {
    const manager = new DomainPackSessionManager(
      loadDomainPackCatalog(),
      getDomainPackResourceRoot(),
    );

    const generic = manager.loadPack('ses-generic', {
      packId: 'biology-core-pack',
      query: 'Analyze biological data for a report',
    });
    const unrelated = manager.loadPack('ses-unrelated', {
      packId: 'biology-core-pack',
      query: 'RNA-seq disease pathway shifts',
      categories: ['comparative-genomics', 'plant-biology', 'animal-biology'],
    });

    expect(generic.selectedEntries).toEqual([]);
    expect(unrelated.selectedEntries).toEqual([]);
  });

  test('clears session state on demand', () => {
    const manager = new DomainPackSessionManager(
      loadDomainPackCatalog(),
      getDomainPackResourceRoot(),
    );

    manager.loadPack('ses-clear', {
      packId: 'network-pharmacology-pack',
      query: 'string pathway target network',
    });
    expect(manager.getLoaded('ses-clear')).toBeDefined();

    manager.clearSession('ses-clear');
    expect(manager.getLoaded('ses-clear')).toBeUndefined();
  });
});
