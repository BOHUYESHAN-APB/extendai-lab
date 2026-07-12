# Adaptive Evolution And Positive Selection

## Use When

- a plant or animal gene family may have experienced adaptive evolution
- the question concerns selected genes, lineages, or codon sites
- orthologs and a defensible species tree are already available

## Inputs

- coding sequences from preferably eight or more informative taxa
- a codon-aware alignment and matching phylogeny
- predeclared foreground branches or biological contrasts

## Workflow

1. verify orthology, reading frames, internal stops, and alignment quality
2. use PRANK or MACSE for codon-aware alignment and inspect uncertain sites
3. screen recombination with GARD and partition or exclude affected sequences
4. use BUSTED for a gene-level screen and aBSREL for lineage hypotheses
5. use MEME for episodic sites or FEL/FUBAR for pervasive selection
6. use nested PAML models only with explicit null and alternative hypotheses
7. correct across genes or exploratory branches with FDR control
8. map supported sites or branches back to structure, phenotype, or ecology

## Outputs

- tested hypotheses and method-to-question map
- significant genes, branches, or sites with adjusted evidence
- alignment, recombination, and tree quality notes
- biological interpretation with alternative explanations

## Checks

- do not interpret dN/dS above one without excluding alignment artifacts
- flag GC-biased gene conversion, synonymous selection, and dS saturation
- distinguish relaxed constraint from positive selection
- require method agreement or independent biological support for strong claims
