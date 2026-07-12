# Multi-Omics Integration Workflow

## Use When

- transcriptomics, proteomics, metabolomics, or other layers must be integrated
- the goal is a biological mechanism, phenotype, or intervention response

## Workflow

1. align sample identities, conditions, and batch structure
2. normalize each omics layer with method-appropriate preprocessing
3. define the integration question before choosing the model
4. identify convergent signals across layers
5. translate integrated signals into pathways, targets, or phenotypes

## Outputs

- harmonized input matrix summary
- cross-layer signal shortlist
- pathway and mechanism candidates

## Checks

- do not merge incompatible cohorts without a justification note
- keep missingness and batch effects visible in the run log
