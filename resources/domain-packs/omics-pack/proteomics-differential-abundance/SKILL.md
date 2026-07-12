# Proteomics Differential Abundance

## Use When

- protein intensities must be compared across biological conditions
- label-free missingness or limited replication affects method choice
- protein-level effects will feed pathway or target ranking

## Inputs

- protein intensity matrix and sample metadata
- contaminant, decoy, and peptide or PSM count annotations when available
- declared contrasts, batches, and technical replicates

## Workflow

1. remove contaminants and unreliable identifications before modeling
2. replace structural zeros with missing values and inspect missingness patterns
3. log2-transform and choose normalization from the observed distributions
4. use limma for small protein-level studies with moderate missingness
5. use DEqMS when peptide or PSM depth is available
6. use proDA for substantial abundance-dependent dropout or MSstats for feature-level designs
7. include batch in the model and control FDR across tested proteins
8. report raw effects for ranked enrichment and shrunk effects for prioritization

## Outputs

- preprocessing and missingness report
- differential-abundance table with uncertainty and adjusted p-values
- stable protein shortlist for pathways or target follow-up
- sensitivity notes across reasonable preprocessing choices

## Checks

- avoid quantile normalization when missingness is extensive
- do not remove batch effects before testing; model them as covariates
- use minimum-effect testing instead of post-hoc fold-change filtering
- treat imputation assumptions as part of the scientific conclusion
