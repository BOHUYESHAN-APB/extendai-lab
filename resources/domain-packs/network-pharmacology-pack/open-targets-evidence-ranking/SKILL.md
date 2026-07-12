# Open Targets Evidence Ranking

## Use When

- disease-target associations need genetics, omics, drug, and safety context
- GWAS loci or credible sets must be connected to candidate genes
- target tractability and existing clinical evidence affect prioritization

## Inputs

- disease ontology identifiers, Ensembl target identifiers, or variant identifiers
- biological mechanism and tissue or cell context
- evidence-source weights and exclusion criteria

## Workflow

1. normalize disease, target, variant, and study identifiers
2. collect association evidence by source rather than using one aggregate score alone
3. inspect credible-set confidence and Locus-to-Gene evidence for genetic claims
4. add expression, pathway, animal-model, and literature support
5. review tractability by modality, known drugs, clinical stage, and safety signals
6. compare API counts with returned rows and resolve incomplete pagination
7. rank targets with explicit evidence, tractability, safety, and novelty fields
8. preserve contradictory or missing evidence in the candidate record

## Outputs

- disease-target evidence matrix with provenance
- genetically supported target shortlist
- tractability, safety, and known-drug summary
- transparent ranking with missing-data flags

## Checks

- aggregate association scores do not replace source-level evidence review
- proximity to a GWAS variant does not establish the causal gene
- check current Open Targets data terms and use fair API access patterns
- distinguish absent evidence from evidence of absence
