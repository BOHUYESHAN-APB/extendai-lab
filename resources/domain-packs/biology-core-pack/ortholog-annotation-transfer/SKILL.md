# Ortholog Inference And Annotation Transfer

## Use When

- gene meaning must be transferred between species
- plant or animal model evidence needs translation to a target organism
- downstream omics or pathway work depends on stable homology mapping

## Workflow

1. define the source and target species clearly
2. resolve one-to-one, one-to-many, and paralog cases separately
3. transfer annotations only with confidence and evidence labels
4. keep protein domains, pathway context, and phenotype support attached
5. record unresolved mappings for manual review

## Outputs

- ortholog map with confidence labels
- transferred annotations with provenance
- unresolved or ambiguous families

## Checks

- avoid collapsing paralogs into one biological claim
- keep species context explicit in every downstream table
