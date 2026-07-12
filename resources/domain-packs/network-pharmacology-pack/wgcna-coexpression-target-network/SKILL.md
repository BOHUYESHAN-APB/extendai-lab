# WGCNA Co-Expression Target Networks

## Use When

- bulk expression data may contain phenotype-associated gene modules
- hub genes are needed as network-derived target hypotheses
- module outputs will feed pathway or network pharmacology analysis

## Inputs

- normalized expression matrix with matched sample metadata
- preferably at least 20 samples, with 15 as a cautious lower bound
- phenotype, batch, and covariate definitions

## Workflow

1. validate sample IDs, remove low-information genes, and inspect outlier samples
2. decide whether signed or unsigned relationships match the biological question
3. choose soft power from topology fit and retained connectivity, not one cutoff alone
4. detect modules and record minimum size and merge thresholds
5. correlate module eigengenes with traits and adjust across module-trait tests
6. rank genes by module membership, trait association, and intramodular connectivity
7. test module enrichment and compare hubs with external evidence
8. export selected modules for Cytoscape or downstream graph analysis

## Outputs

- module assignments and eigengenes
- adjusted module-trait association table
- hub-gene ranking with supporting metrics
- pathway and external-evidence annotations

## Checks

- networks below the sample floor are exploratory and unstable
- correlation modules do not establish regulatory or causal relationships
- control batch and major covariates before interpreting trait associations
- treat hub genes as hypotheses until validated independently
