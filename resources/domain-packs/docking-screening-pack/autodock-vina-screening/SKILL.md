# AutoDock Vina Screening

## Use When

- a biological target has a structure or usable model
- candidate compounds need a first-pass docking ranking

## Workflow

1. verify target structure quality and binding-region rationale
2. standardize ligand representations and protonation assumptions
3. define docking box and scoring assumptions explicitly
4. rank compounds conservatively and keep parameters with the results
5. combine docking output with biology, assay context, and follow-up filters

## Outputs

- ranked docking table
- parameter record
- shortlist for ADMET or deeper structural work

## Checks

- do not present docking score as experimental truth
- flag weak structures, uncertain pockets, or unstable ligand preparation
