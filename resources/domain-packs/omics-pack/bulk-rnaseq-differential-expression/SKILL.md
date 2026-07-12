# Bulk RNA-Seq Differential Expression

## Use When

- bulk RNA-seq FASTQ files or gene counts need end-to-end analysis
- the goal includes differentially expressed genes and pathway interpretation
- experimental design, batch, or strandedness decisions need review

## Inputs

- sample sheet with biological replicates, conditions, and known covariates
- raw reads or a consistently generated gene-count matrix
- pinned genome and annotation release

## Workflow

1. check replication, confounding, sample identity, and planned contrasts
2. prefer a pinned nf-core/rnaseq release for reproducible read processing
3. inspect FastQC and MultiQC before and after trimming or filtering
4. quantify every sample with the same STAR, Salmon, or featureCounts path
5. verify strandedness and assemble a gene-by-sample count matrix
6. fit the design with batch covariates using DESeq2 or PyDESeq2
7. inspect PCA, sample distances, dispersion, and p-value behavior
8. hand the full ranked statistic to GSEA or a thresholded list to ORA

## Outputs

- QC and sample-exclusion decisions
- normalized visualization data and raw-count model inputs
- differential-expression table with effect sizes and adjusted p-values
- pathway results tied to the tested contrast

## Checks

- use biological rather than technical replication for inference
- do not feed TPM or FPKM values into a count model
- do not mix aligners, references, or annotation releases across samples
- pause when batch and condition are fully confounded
