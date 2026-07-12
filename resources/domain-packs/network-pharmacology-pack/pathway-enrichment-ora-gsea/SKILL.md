# Pathway Enrichment With ORA And GSEA

## Use When

- genes, proteins, metabolites, or screen hits need biological interpretation
- a network-pharmacology claim depends on enriched pathways
- the choice between a hit-list test and a ranked-list test matters

## Inputs

- organism and normalized identifier namespace
- a thresholded hit list for ORA or a complete ranked list for GSEA
- the tested or detectable feature universe for ORA

## Workflow

1. map identifiers and record unmapped or duplicated entities
2. use ORA for a discrete list and GSEA for a full directional ranking
3. choose two to four gene-set libraries that match the biological question
4. use the assay-specific tested universe as the ORA background
5. set seeds and record permutations for ranked enrichment
6. filter with adjusted p-values and inspect overlap or leading-edge genes
7. collapse redundant terms by gene overlap or semantic similarity
8. connect representative pathways back to entities, evidence, and phenotype

## Outputs

- reproducible enrichment table with library versions
- leading-edge or overlap genes for each retained pathway
- redundancy-reduced pathway themes
- pathway-to-target or pathway-to-phenotype interpretation

## Checks

- do not send thresholded lists to GSEA
- Enrichr uses fixed backgrounds; use a custom-domain method when universe matters
- FDR is often library-specific, so avoid indiscriminate library fishing
- pathway significance does not prove causal mechanism
