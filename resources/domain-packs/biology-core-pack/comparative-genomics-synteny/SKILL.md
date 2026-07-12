# Comparative Genomics And Synteny Analysis

## Use When

- the biological question spans plant or animal species
- conserved loci, duplications, or genome context matter
- pathway or phenotype interpretation depends on orthology and gene order

## Inputs

- reference and comparison assemblies
- annotation releases and gene IDs
- target pathway, phenotype, or gene family

## Workflow

1. choose biologically relevant reference species and outgroups
2. normalize gene identifiers and annotation versions
3. identify ortholog anchors before claiming syntenic conservation
4. inspect block conservation, rearrangements, and copy-number changes
5. connect conserved regions back to phenotype, pathway, or target biology

## Outputs

- conserved block summary
- candidate ortholog table
- species-specific gains, losses, or rearrangements
- interpretation notes for plant, animal, or cross-species follow-up

## Checks

- keep assembly quality and annotation quality explicit
- do not claim functional conservation from synteny alone
- flag unresolved paralogy before downstream ranking
