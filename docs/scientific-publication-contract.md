# Scientific Publication Contract

## Purpose

ExtendAI Lab provides the durable runtime contract for literature-backed
scientific work. It does not bundle or duplicate skill bodies. `Linxira Skills`
owns procedural guidance for literature search, writing, citation discipline,
and LaTeX; MCPs retrieve external information; this plugin stores and validates
the resulting research state.

## Source Of Truth

Each research run stores these files under `literature/`:

| File | Authority |
| --- | --- |
| `searches.jsonl` | Search provenance: provider, query, filters, time, result count. |
| `records.jsonl` | Canonical CSL-compatible citation records and identifier verification state. |
| `evidence.jsonl` | Evidence excerpts, their source location, and supported scope. |
| `claims.jsonl` | Claims, classification, evidence links, citation links, and support state. |
| `citation-audit.json` | Current unresolved errors and warnings. |

`records.jsonl` is the citation source of truth. BibTeX, CSL styles, LaTeX
references, and formatted bibliographies are derived outputs and must not be
manually treated as authoritative metadata.

## Required Flow

1. Record each search before screening its results.
2. Normalize each retained source into a CSL-compatible record and retain at
   least one stable identifier such as DOI, PMID, PMCID, or arXiv ID.
3. Mark metadata as `verified`, `unverified`, or `retracted`; an unverified
   source must not silently become a finished citation.
4. Store the supporting excerpt and locator before connecting a source-derived
   claim to the record.
5. Classify each claim as source-derived, user-confirmed, analysis-derived,
   interpretation, or proposal.
6. Generate formatted citations only from verified records.
7. Run a citation audit before reporting a manuscript, literature synthesis, or
   reference list as complete.

## Audit Rules

The audit reports rather than conceals:

- missing citations for source-derived claims
- unverified metadata
- bibliography records not cited by any claim
- claims without evidence links
- contradictory evidence

An audit finding blocks a claim of submission readiness until it is resolved or
explicitly retained as a limitation.

## Current Scope

This release establishes schemas, run artifacts, and a repository-resident
`archive_literature` adapter. The adapter accepts explicitly selected MCP
results, records search provenance, normalizes stable identifiers, and merges
duplicate records. It is not registered by the default `0.1` runtime.

The adapter does not intercept arbitrary MCP output, generate BibTeX, compile
LaTeX, or decide whether a paper supports a claim. Those later components must
consume this contract instead of inventing separate state formats.
