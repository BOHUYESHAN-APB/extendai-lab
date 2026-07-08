# ExtendAI Core Cleanup

## Goal

Turn the imported OMOS codebase into a reduced ExtendAI core.

The target is not a full OMOS fork. The target is:

- OpenCode-native `plan` / `build` / `review` first
- a small plugin/runtime surface
- agent roles kept mainly for permission boundaries
- ExtendAI-specific features added back selectively

## Actual Product Core

The most distinctive ExtendAI value is domain capability, not generic workflow
theater.

The true core is:

- large bioinformatics skill packs
- academic literature, citation, and writing automation
- domain-specific research computation tooling
- network pharmacology and knowledge-graph analysis
- molecular docking, virtual screening, and related drug-discovery workflows
- automation that turns papers, databases, and curated resources into runnable
  analysis pipelines

Support features such as plan persistence, memory, and specialist-prompt loading
matter only if they improve those domain workflows.

## Phase 1

Current cleanup slice:

- keep the plugin skeleton and existing agent permission structure
- remove plugin-owned workflow entrypoints that duplicate OpenCode-native usage
- reduce bundled skills to a small support set
- update docs and package metadata to describe the reduced-core direction

Specifically, this phase de-emphasizes:

- `interview`
- `deepwork`
- `reflect`
- `loop`
- larger OMOS workflow skill bundles

## Phase 2

Selective ExtendAI migration targets:

- academic pack loading
- bio pack loading
- literature and citation workflow support
- domain automation paths for docking, screening, and graph-driven workflows

## Phase 2A: Highest-Priority Domain Assets

The strongest currently-known assets from V1 are:

- `resources/bioSkills/` with 617 skills across 88 categories
- `resources/academicSkills/` with CNKI parsing, citation matching, citation
  database, writing, DOCX, LaTeX, and office workflows
- chemoinformatics and drug-discovery skills such as AutoDock Vina virtual
  screening and DiffDock docking
- knowledge-graph skills such as PrimeKG for network pharmacology
- the hidden category loaders in `src/bio-skills/` and `src/template-skills/`

These assets should move ahead of generic support features like extra workflow
commands.

## Phase 2B: Supporting Features

These are useful only insofar as they improve the domain core:

- saved-plan persistence and resume semantics
- user preferences / memory
- `load_agent_instructions`

These should be added on top of the cleaned core instead of restoring the old
OMOS workflow layer wholesale.

## Phase 3

Later candidates:

- checkpoints
- session goal state
- domain-specific tool and pack integrations

## Guardrails

- do not duplicate upstream background-task/session infrastructure
- do not duplicate upstream MCP permission mapping
- do not duplicate upstream fallback and patch-recovery hooks
- prefer extending existing runtime surfaces over adding parallel ones
