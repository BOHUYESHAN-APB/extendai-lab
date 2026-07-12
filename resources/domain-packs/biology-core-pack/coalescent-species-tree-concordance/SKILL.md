# Coalescent Species Trees And Concordance

## Use When

- multi-locus plant or animal datasets produce conflicting gene trees
- rapid radiation or incomplete lineage sorting is plausible
- concatenated and locus-wise phylogenies disagree

## Inputs

- per-locus alignments or gene trees with sample-to-species mapping
- a concatenated alignment for comparison and concordance analysis
- expected hybridization, introgression, or duplication history

## Workflow

1. infer and quality-filter per-locus gene trees with consistent settings
2. estimate gene and site concordance factors for important branches
3. use ASTRAL for single-copy loci or wASTRAL for noisy gene trees
4. use ASTRAL-Pro when multi-copy gene families cannot be excluded
5. compare coalescent and concatenated topologies without hiding discordance
6. inspect minor-quartet asymmetry to separate ILS from introgression signals
7. route short-locus datasets toward CASTER or SVDQuartets when appropriate

## Outputs

- species tree with local support and branch lengths in coalescent units
- branch-level gCF and sCF summary
- discordant nodes and likely causes
- follow-up tests for introgression or gene-tree estimation error

## Checks

- low gCF can reflect estimation error as well as biological discordance
- a pure species tree is insufficient when reticulation is strongly supported
- keep individual-to-species mappings and paralog handling explicit
- do not treat concatenation bootstrap as evidence that loci agree
