# Untargeted Metabolomics Analysis

## Use When

- LC-MS or GC-MS data must move from raw files to biological pathways
- pooled QC samples are available for drift and reproducibility assessment
- feature annotation confidence must remain explicit

## Inputs

- centroided raw data, acquisition metadata, blanks, and pooled QCs
- sample groups, batches, injection order, and internal standards
- organism and biological pathway context

## Workflow

1. inspect blanks, pooled QCs, acquisition order, and batch structure
2. tune XCMS or MS-DIAL peak detection to the instrument and chromatography
3. align retention times, group features, and perform cautious gap filling
4. filter blank-associated, unstable, and sparsely detected features
5. normalize with QC-aware drift correction or justified sample scaling
6. model differential abundance with batch and repeated measures as needed
7. annotate adducts, isotopes, and MS/MS matches with explicit MSI confidence
8. map only sufficiently identified metabolites into pathway analysis

## Outputs

- processed feature matrix and QC summary
- differential feature table with m/z, retention time, and uncertainty
- metabolite annotations with confidence levels
- pathway results separated by identification confidence

## Checks

- fixed peak or missingness thresholds are not universal quality rules
- exact mass alone does not establish metabolite identity
- simple minimum-value imputation can create artificial separation
- record software, library, and reference-database versions
