import { describe, expect, test } from 'bun:test';
import {
  citationAuditSchema,
  createEmptyLiteratureArtifact,
  literatureClaimSchema,
  literatureRecordSchema,
} from './contracts';

describe('literature contracts', () => {
  test('accepts a verified CSL-compatible record with a stable identifier', () => {
    const record = literatureRecordSchema.parse({
      id: 'paper-alphafold-2021',
      citation: {
        id: 'jumper2021',
        type: 'article-journal',
        title: 'Highly accurate protein structure prediction',
        author: [{ family: 'Jumper', given: 'John' }],
        issued: { 'date-parts': [[2021]] },
        DOI: '10.1038/s41586-021-03819-2',
        URL: 'https://doi.org/10.1038/s41586-021-03819-2',
      },
      identifiers: { doi: '10.1038/s41586-021-03819-2' },
      sourceType: 'primary-study',
      metadataStatus: 'verified',
      retrievedFrom: ['semantic_scholar_fastmcp', 'crossref'],
      verifiedBy: ['crossref'],
      accessedAt: '2026-07-17T00:00:00.000Z',
    });

    expect(record.citation.id).toBe('jumper2021');
  });

  test('rejects records without a stable identifier', () => {
    expect(() =>
      literatureRecordSchema.parse({
        id: 'unidentified-paper',
        citation: {
          id: 'unknown',
          type: 'article-journal',
          title: 'Unknown paper',
          author: [{ family: 'Unknown' }],
        },
        identifiers: {},
        sourceType: 'review',
        metadataStatus: 'unverified',
        retrievedFrom: ['websearch'],
        accessedAt: '2026-07-17T00:00:00.000Z',
      }),
    ).toThrow('At least one stable identifier is required.');
  });

  test('rejects verified metadata without a verification source', () => {
    expect(() =>
      literatureRecordSchema.parse({
        id: 'paper-1',
        citation: {
          id: 'paper2026',
          type: 'article-journal',
          title: 'A paper',
          author: [{ family: 'Author' }],
        },
        identifiers: { doi: '10.1000/example' },
        sourceType: 'primary-study',
        metadataStatus: 'verified',
        retrievedFrom: ['paper_search_mcp'],
        accessedAt: '2026-07-17T00:00:00.000Z',
      }),
    ).toThrow('verified metadata requires a verification source.');
  });

  test('accepts source-derived claims linked to evidence and citations', () => {
    const claim = literatureClaimSchema.parse({
      id: 'claim-1',
      text: 'The method improved prediction accuracy.',
      classification: 'source-derived',
      evidenceIds: ['evidence-1'],
      citationRecordIds: ['paper-alphafold-2021'],
      status: 'supported',
    });

    expect(claim.status).toBe('supported');
  });

  test('rejects a source-derived claim without evidence and citations', () => {
    expect(() =>
      literatureClaimSchema.parse({
        id: 'claim-1',
        text: 'The method improved prediction accuracy.',
        classification: 'source-derived',
        evidenceIds: [],
        citationRecordIds: [],
        status: 'supported',
      }),
    ).toThrow('Source-derived claims require at least one evidence record.');
  });

  test('creates a valid empty citation audit', () => {
    const audit = citationAuditSchema.parse(
      JSON.parse(
        createEmptyLiteratureArtifact('literature/citation-audit.json'),
      ),
    );

    expect(audit).toEqual({ schemaVersion: 1, auditedAt: null, findings: [] });
  });
});
