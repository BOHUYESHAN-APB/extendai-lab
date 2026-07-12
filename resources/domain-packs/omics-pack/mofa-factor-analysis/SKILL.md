# MOFA Factor Analysis

## Use When

- latent factors across omics layers need interpretation
- the task is to connect hidden structure back to a biological mechanism

## Workflow

1. confirm that the cohort and feature selection support factor modeling
2. fit factors with clear layer and covariate bookkeeping
3. rank factors by biological relevance, not only variance explained
4. inspect feature loadings and pathway enrichment per factor
5. connect factors to phenotype, treatment, species, or time

## Outputs

- factor ranking
- top-loading features by layer
- biological interpretation notes per factor

## Checks

- do not treat a statistical factor as a mechanism without validation
- flag when factor interpretation is unstable across preprocessing choices
