import { z } from 'zod';

export const LITERATURE_ARTIFACT_PATHS = [
  'literature/searches.jsonl',
  'literature/records.jsonl',
  'literature/evidence.jsonl',
  'literature/claims.jsonl',
  'literature/citation-audit.json',
] as const;

export type LiteratureArtifactPath = (typeof LITERATURE_ARTIFACT_PATHS)[number];

const identifierSchema = z.object({
  doi: z
    .string()
    .regex(/^10\.\d{4,9}\/\S+$/i, 'Invalid canonical DOI.')
    .optional(),
  pmid: z.string().regex(/^\d+$/, 'Invalid canonical PMID.').optional(),
  pmcid: z
    .string()
    .regex(/^PMC\d+$/, 'Invalid canonical PMCID.')
    .optional(),
  arXiv: z
    .string()
    .regex(
      /^(?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[a-z]{2})?\/\d{7})$/i,
      'Invalid canonical arXiv identifier.',
    )
    .optional(),
});

const cslAuthorSchema = z.object({
  family: z.string().min(1),
  given: z.string().min(1).optional(),
});

const cslDateSchema = z.object({
  'date-parts': z.array(z.array(z.number().int()).min(1)).min(1),
});

export const literatureSearchSchema = z.object({
  id: z.string().min(1),
  provider: z.string().min(1),
  query: z.string().min(1),
  executedAt: z.string().datetime(),
  resultCount: z.number().int().nonnegative(),
  filters: z.record(z.string(), z.string()).default({}),
});

export type LiteratureSearch = z.infer<typeof literatureSearchSchema>;

export const literatureRecordSchema = z
  .object({
    id: z.string().min(1),
    citation: z.object({
      id: z.string().min(1),
      type: z.string().min(1),
      title: z.string().min(1),
      author: z.array(cslAuthorSchema).min(1),
      issued: cslDateSchema.optional(),
      DOI: z
        .string()
        .regex(/^10\.\d{4,9}\/\S+$/i, 'Invalid canonical citation DOI.')
        .optional(),
      URL: z.string().url().optional(),
    }),
    identifiers: identifierSchema.refine(
      (identifiers) => Object.values(identifiers).some(Boolean),
      'At least one stable identifier is required.',
    ),
    sourceType: z.enum([
      'primary-study',
      'review',
      'preprint',
      'dataset',
      'software',
    ]),
    metadataStatus: z.enum(['verified', 'unverified', 'retracted']),
    retrievedFrom: z.array(z.string().min(1)).min(1),
    verifiedBy: z.array(z.string().min(1)).default([]),
    accessedAt: z.string().datetime(),
  })
  .superRefine((record, context) => {
    if (
      record.metadataStatus !== 'unverified' &&
      record.verifiedBy.length === 0
    ) {
      context.addIssue({
        code: 'custom',
        message: `${record.metadataStatus} metadata requires a verification source.`,
        path: ['verifiedBy'],
      });
    }
  });

export type LiteratureRecord = z.infer<typeof literatureRecordSchema>;

export const literatureEvidenceSchema = z.object({
  id: z.string().min(1),
  recordId: z.string().min(1),
  excerpt: z.string().min(1),
  locator: z.string().min(1),
  supports: z.string().min(1),
  capturedAt: z.string().datetime(),
});

export type LiteratureEvidence = z.infer<typeof literatureEvidenceSchema>;

export const literatureClaimSchema = z
  .object({
    id: z.string().min(1),
    text: z.string().min(1),
    classification: z.enum([
      'source-derived',
      'user-confirmed',
      'analysis-derived',
      'interpretation',
      'proposal',
    ]),
    evidenceIds: z.array(z.string().min(1)),
    citationRecordIds: z.array(z.string().min(1)),
    status: z.enum(['supported', 'incomplete', 'contradicted']),
  })
  .superRefine((claim, context) => {
    if (claim.classification !== 'source-derived') {
      return;
    }

    if (claim.evidenceIds.length === 0) {
      context.addIssue({
        code: 'custom',
        message: 'Source-derived claims require at least one evidence record.',
        path: ['evidenceIds'],
      });
    }
    if (claim.citationRecordIds.length === 0) {
      context.addIssue({
        code: 'custom',
        message: 'Source-derived claims require at least one citation record.',
        path: ['citationRecordIds'],
      });
    }
  });

export type LiteratureClaim = z.infer<typeof literatureClaimSchema>;

export const citationAuditSchema = z.object({
  schemaVersion: z.literal(1),
  auditedAt: z.string().datetime().nullable(),
  findings: z.array(
    z.object({
      severity: z.enum(['error', 'warning']),
      code: z.enum([
        'missing-citation',
        'unverified-metadata',
        'orphaned-reference',
        'unsupported-claim',
        'contradictory-evidence',
      ]),
      message: z.string().min(1),
      claimId: z.string().min(1).optional(),
      recordId: z.string().min(1).optional(),
    }),
  ),
});

export type CitationAudit = z.infer<typeof citationAuditSchema>;

export function createEmptyLiteratureArtifact(
  path: LiteratureArtifactPath,
): string {
  if (path === 'literature/citation-audit.json') {
    return `${JSON.stringify(
      { schemaVersion: 1, auditedAt: null, findings: [] },
      null,
      2,
    )}\n`;
  }

  return '';
}
