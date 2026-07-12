export const LITERATURE_KEYWORDS = [
  /paper/i,
  /literature/i,
  /citation/i,
  /pubmed/i,
  /doi/i,
  /\bpdf\b/i,
  /manuscript/i,
  /literature review/i,
  /systematic review/i,
];

export const BIOLOGY_KEYWORDS = [
  /\b(?:bio|biology|biological|bioinformatics)\b/i,
  /\b(?:gene|protein|pathway|species|disease|phenotype)\b/i,
  /\b(?:drug target|target protein|therapeutic target)\b/i,
];

export const CHEMISTRY_KEYWORDS = [
  /\b(?:chem|chemistry|chemical|chemoinformatics)\b/i,
  /\b(?:compound|ligand|smiles|admet|molecule|molecular)\b/i,
  /\bdock(?:ing)?\b/i,
  /\bscreening\b/i,
];

export const OMICS_KEYWORDS = [
  /\b(?:omics|rna-?seq|single-cell|scrna)\b/i,
  /\b(?:transcriptom|proteom|metabolom|genom)\w*\b/i,
];

export const GRAPH_KEYWORDS = [
  /network pharmacology/i,
  /primekg/i,
  /knowledge graph/i,
  /biological network/i,
  /disease network/i,
];

export const BIOPHYSICS_KEYWORDS = [
  /\bbiophysics\b/i,
  /molecular dynamics/i,
  /free energy/i,
  /force field/i,
  /structural simulation/i,
  /protein dynamics/i,
  /membrane transport/i,
];

export const WRITING_OUTPUT_PATTERN =
  /\b(?:docx|latex|manuscript|report|brief|presentation|ppt)\b/i;

export function matchesAnyPattern(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}
