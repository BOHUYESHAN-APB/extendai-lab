# ExtendAI Current Architecture

## Status

This document is the authoritative architecture contract for the current
repository. Older assessment and rebase documents record earlier options, but
they do not override this file.

## Repository Lineage

The current repository combines four distinct layers. They must not be treated
as interchangeable sources.

| Layer | Source | Current role |
|---|---|---|
| OpenCode host | OpenCode runtime | Provides native `build`, `plan`, `explore`, and `general` agents plus the plugin API |
| OMOS skeleton | `Future/oh-my-opencode-slim*` | Supplies the imported plugin wiring, config, tools, hooks, task sessions, MCPs, and specialist-agent substrate |
| ExtendAI V1 | `Future/extendai-lab-v1` | Supplies proven ExtendAI agents, workflows, domain packs, and migration candidates |
| OMO side-upstream | `Future/oh-my-openagent` | Secondary reference for detailed special-workflow mechanics only |
| Current mainline | repository root | Integrates selected OMOS and V1 capabilities into the new ExtendAI product |

The root is not a clean upstream checkout anymore. It started from an imported
OMOS snapshot, was pruned, and then received selected V1 capabilities.

### OMO Reference Boundary

`Future/oh-my-openagent` may be consulted when a special workflow needs more
implementation detail, including continuation, evidence gates, quality gates,
or loop mechanics.

It is not the next upstream baseline and must not be copied wholesale. The
reference currently contains a broad agent OS, dozens of hooks and tools,
multi-harness adapters, team coordination, telemetry, and an active structural
refactor. Those choices carry runtime, maintenance, product, and community
costs that do not automatically fit ExtendAI.

Before adapting an OMO feature, all of these conditions must be true:

1. a concrete ExtendAI workflow requires it
2. OpenCode native behavior, the OMOS skeleton, and V1 do not already solve it
3. the reusable part can be isolated behind a small optional boundary
4. the change has focused tests and observable acceptance criteria
5. prompt, hook, tool, configuration, and maintenance costs are justified
6. the feature does not become always-on merely because OMO made it always-on

## Agent Model

## 0.1 Runtime Note

This file records the broader architecture direction of the repository, but the
`0.1` release ships a narrower default runtime surface.

For `0.1` specifically:

- plugin primary agents are not registered into the default runtime
- OpenCode native `build`, `plan`, `explore`, and `general` remain the visible
  main-agent surface
- the plugin registers only a minimal OMOS specialist set by default:
  `explorer`, `librarian`, `oracle`, `designer`, `fixer`
- the plugin registers only a minimal default tool surface:
  `webfetch`, `ast_grep_search`, `ast_grep_replace`, plus optional `acp_run`
- durable scientific run tools such as `save_plan`, `load_domain_pack`,
  `load_native_run`, and `review_scientific_run` are repository capabilities,
  not part of the default `0.1` runtime registration

Where this document describes a larger future or retained architecture, treat
those sections as source-of-truth for direction, not as a statement that the
`0.1` runtime exposes every capability by default.

### OpenCode Native Defaults

OpenCode native agents remain the normal visible entry points:

- `build` for direct execution
- `plan` for native planning
- `explore` for native codebase discovery
- `general` for native general-purpose delegated work

The plugin should not force `orchestrator` as the default unless the user
explicitly enables that behavior.

### Embedded V1 Primary Lanes

The repository still contains these V1-derived primary lanes as migration
material and optional capability source:

| Internal name | Display name | Role |
|---|---|---|
| `deep-worker` | `deep-worker` | persistent long-form engineering |
| `prometheus` | `planner` | structured strategic planning |
| `atlas` | `executor` | disciplined plan execution |
| `bio-orchestrator` | `bio-analyst` | biology and bioinformatics primary workflow |
| `chem-orchestrator` | `chem-analyst` | chemistry and chemoinformatics primary workflow |

They were added to the current repository by commit `d4cdc68`. In `0.1` they
are not part of the default registered runtime surface, but they remain
important source material when evaluating future agent recovery.

`hidden` means they do not need to crowd the normal agent picker. It does not
mean they should be deleted, disabled, or treated as implementation residue.

### OMOS Coordination And Specialists

The retained OMOS-derived layer has two different roles:

- `orchestrator` is an optional hidden primary coordination lane.
- `explorer`, `librarian`, `oracle`, `designer`, `fixer`, `observer`, and
  optional `council` functionality are specialist lanes.

Primary lanes and specialist subagents must not be described as if they have
the same invocation model. A primary lane is selected as the active agent. A
subagent is delegated work through the task/session system.

## Science-First Scientific Production Model

ExtendAI is not a general-purpose collection of unrelated science tools. Its
primary product objective is autonomous scientific production across the natural
sciences. Life sciences and bioinformatics are the first validated domain
profile, not the product boundary.

The first production profile centers on biological questions:

- organism, tissue, cell, phenotype, disease, pathway, target, or mechanism
- plant biology and agricultural biology
- animal biology, comparative biology, and disease models
- genomics, transcriptomics, proteomics, metabolomics, and multi-omics
- biological interpretation of compounds, drugs, interventions, and assays

Supporting disciplines serve the active scientific objective:

- chemistry supports molecular representation, compound reasoning, docking,
  virtual screening, ADMET, medicinal chemistry, and drug discovery
- physics supports structural modeling, molecular dynamics, energetics,
  biophysics, imaging, transport, and other mechanistic analysis
- computation and statistics support pipelines, integration, ranking,
  reproducibility, and scalable execution
- literature and knowledge graphs support evidence, provenance, mechanism
  discovery, and network pharmacology

Chemistry and physics may have dedicated lanes and packs. Future materials,
earth and environmental science, and photonics profiles follow the same shared
research, evidence, and reproducibility substrate rather than becoming isolated
products.

### Autonomous Production Loop

The intended autonomous loop is:

1. frame the scientific objective and stop conditions
2. collect literature, database, and dataset evidence
3. normalize domain entities and measurements
4. generate and rank hypotheses, candidates, mechanisms, pathways, or analyses
5. route work into domain, computation, graph, chemistry, physics, or writing
   toolchains
6. execute reproducible computational work
7. review scientific validity, contradictions, cost, and risk
8. update durable artifacts and continue until the goal is met or a pause gate
   requires human input

Autonomy does not mean ignoring scientific safety. High-cost computation,
conflicting evidence, unsupported high-strength claims, path explosion, and
high-risk conclusions must pause or narrow the loop.

## Native Modes And V1 Lanes Coexist

Native `build` and `plan` define the default command path. They do not replace
the embedded V1 primary lanes.

The intended relationship is:

- native `plan` is the default planning entry
- `prometheus` remains an optional V1 planning lane
- native `build` is the default execution entry
- `atlas` remains an optional plan-execution lane
- `deep-worker` remains available for persistent engineering work
- `bio-orchestrator` and `chem-orchestrator` remain domain-primary lanes
- `orchestrator` remains available when OMOS-style coordination is useful

No primary lane should be removed only because another lane has overlapping
capabilities. Removal requires a separate compatibility decision, evidence that
the lane is redundant in real use, and explicit approval.

## Domain Packs Are A Shared Capability Layer

Domain packs complement agents. They do not replace agents.

Examples:

- `bio-orchestrator` can use bioinformatics, literature, omics, and graph packs.
- `chem-orchestrator` can use chemistry, docking, screening, and ADMET packs.
- biology-first runs can use `biology-core-pack` for plant, animal,
  comparative, and pathway-centered interpretation.
- biology runs that need structural dynamics can use `biophysics-pack` as a
  supporting physical-analysis layer.
- native `build` or `plan` can use the same packs when the user stays on the
  native path.
- `orchestrator` can route work while preserving the same durable artifacts and
  pack recommendations.

Research profiles, domain lenses, toolchains, and pack recommendations are
capability-selection metadata. They must not silently change agent ownership or
delete an existing primary lane.

Pack loading has two complementary state layers:

- session state holds resolved instructions for the active OpenCode session
- durable run state records loaded pack IDs, entry IDs, narrowing queries,
  categories, and timestamps when `run_query` is used

The durable record must be synchronized across `state.json`, `state.yaml`, and
`domain-pack-plan.md`. Typed `state.json` is the source for loop fields and pack
load history; the other artifacts are regenerated without resetting the current
stage, goal, experiments, conflicts, or review decision. Capability use does not
transfer ownership to another agent.

Multi-artifact updates are journaled under the run directory. On the next run
read, an interrupted transaction completes from that journal before artifacts
are exposed. This provides recovery after process interruption while retaining
`state.json` as the typed authority.

## Durable Run Model

This model exists in the repository, but it is not part of the default `0.1`
registered tool surface.

The `.opencode/extendai-lab/runs/` model is shared infrastructure for all
compatible primary lanes.

Canonical plans live under `.opencode/extendai-lab/plans/`. A run references a
saved plan; it does not create a second independent plan file.

The broader intended command path is:

- native `plan`, `prometheus`, or another compatible lane writes the canonical
  plan with `save_plan`
- `/ol-start-work <plan-name>` loads that saved plan, initializes run artifacts,
  and enters native `build`
- `/ol-continue-work` loads artifacts and enters native `build` by default.

During a scientific run, `load_domain_pack` may use the run ID as `run_query` to
reuse recommendations and persist the actual loaded entries.

`review_scientific_run` evaluates the existing scientific review gate for a
durable research run. It writes the structured review input and decision to
`state.json`, regenerates `state.yaml`, appends `review-notes.md`, and updates
`handoff.md`. A `pause` decision does not run further work automatically;
`/ol-continue-work` instead presents the review blockers until a later review
permits continuation. That later review must list the exact outstanding
follow-ups it resolved; a clean set of new metrics alone cannot clear a prior
pause.

Again, these tools and commands are not registered into the default `0.1`
runtime even though the repository contains their implementation.

This default routing is not an exclusivity rule. The artifacts should remain
usable by V1-derived primary lanes as explicit lane handoff support is added.

## Migration Rules

When evaluating a capability:

1. Check clean OMOS to determine whether the runtime substrate already exists.
2. Check V1 to determine whether ExtendAI already implemented the product
   behavior or domain capability.
3. Reuse the OMOS substrate when it solves the host integration problem.
4. Adapt the V1 capability when it carries ExtendAI-specific value.
5. Add new code only for the integration boundary or a genuinely missing
   capability.
6. Consult OMO only for narrow implementation details after the first five
   checks establish a real gap.

## Skills And Publication Boundaries

`Linxira Skills` is the canonical cross-runtime home for procedural scientific
guidance: literature search methods, citation discipline, manuscript integrity,
LaTeX conventions, and domain methods. ExtendAI Lab must not copy or bundle
those skill bodies.

ExtendAI Lab owns runtime integration and durable data contracts. A research run
records literature searches, normalized paper records, extracted evidence,
claim-to-evidence links, and citation audit findings under its run directory.
MCPs retrieve external data; they do not certify metadata or decide whether a
source supports a claim. Formatting outputs such as BibTeX are derived from
verified normalized records rather than treated as the source of truth.

Do not infer upstream provenance from the current root. The current root already
contains post-import ExtendAI changes.

## Development Order

The current development order is:

1. keep native defaults and embedded V1 primary lanes correctly classified
2. maintain durable run and handoff artifacts that all lanes can consume
3. restore V1 hidden domain-pack loading infrastructure
4. migrate the highest-value literature, bioinformatics, chemistry, omics, and
   graph assets
5. add explicit primary-lane handoff only where the OpenCode host supports it
   reliably
6. evaluate heavier V1 checkpoint, continuation, and loop behavior later

OMO continuation or loop components may inform step 6, but they do not change
the admission criteria or become a migration target by default.

## Deletion Policy

Do not remove an OMOS or V1 capability because of an architectural slogan.

Before removal:

1. identify its actual source and current consumers
2. verify whether it is already part of the current mainline contract
3. prove the replacement covers configuration, permissions, workflows, and
   persisted state
4. obtain explicit approval for the destructive change
