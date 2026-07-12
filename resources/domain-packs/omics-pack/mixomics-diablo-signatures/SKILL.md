# mixOmics DIABLO Signatures

## Use When

- matched omics layers need a supervised cross-layer signature
- sPLS, DIABLO, or MINT is appropriate for discrimination or study integration
- feature selection and prediction stability are central outputs

## Inputs

- sample-aligned matrices with one row per shared biological sample
- phenotype labels and study or batch identifiers
- an independent validation plan or nested resampling design

## Workflow

1. intersect sample identities and document losses across omics blocks
2. preprocess each block without using held-out phenotype information
3. use sPLS for two-block association and DIABLO for supervised multi-block signatures
4. define the block design from biology rather than maximizing all correlations
5. tune components and keepX values inside repeated or nested cross-validation
6. evaluate balanced error, class-specific performance, and study effects
7. measure feature-selection stability across resamples
8. interpret stable cross-layer features through pathways and prior evidence

## Outputs

- tuned model and resampling design
- per-block selected features and cross-layer relationships
- performance estimates with uncertainty
- stable signature subset for external validation

## Checks

- keep all phenotype-driven selection inside the training folds
- do not report training separation as predictive validation
- small cohorts require conservative models and explicit instability notes
- use MINT when study structure is part of the integration question
