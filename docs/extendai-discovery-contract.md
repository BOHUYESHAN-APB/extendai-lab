# ExtendAI Discovery Contract

## Purpose

This document defines the first concrete contract for the unified ExtendAI
research and biology discovery engine.

It is intentionally small. The goal is to give later migration work a stable
shape without committing to a large runtime before the domain core is restored.

The engine is biology-first. Chemistry, physics, computation, literature, and
writing are supporting capabilities selected to solve a biological production
goal.

## Scope

This contract defines four things:

1. the minimum durable artifact set
2. the research profile and activation model
3. the hidden domain-pack loading model
4. the scientific review gate

## Discovery Loop

The loop is shared across biology and research use cases.

Stages:

1. `frame`
2. `harvest`
3. `distill`
4. `route`
5. `execute`
6. `scientific-review`
7. `compress-continue`

`loop` is the repeated cycle.

`goal` is a stop contract evaluated across loop iterations. It may return:

- `continue`
- `pause`
- `stop`
- `impossible`

The loop is expected to operate autonomously across multiple iterations when
evidence and execution remain within configured safety, cost, and confidence
limits.

## Minimum Artifact Set

The engine must write durable artifacts that survive context compression,
session reuse, and model handoff.

Required artifacts:

- `topic-brief.md`
- `evidence-ledger.md`
- `entity-map.yaml`
- `hypothesis-board.md`
- `candidate-rankings.yaml`
- `experiment-queue.yaml`
- `run-log.md`
- `review-notes.md`
- `loop-summary.md`
- `state.yaml`

### Artifact Roles

- `topic-brief.md`
  - current question, scope, constraints, desired output
- `evidence-ledger.md`
  - extracted claims, provenance, confidence, contradictions
- `entity-map.yaml`
  - normalized entities such as species, disease, genes, proteins, compounds,
    pathways, targets, assays, datasets
- `hypothesis-board.md`
  - ranked candidate mechanisms, links, or explanations
- `candidate-rankings.yaml`
  - compounds, genes, targets, pathways, papers, or workflows with explicit
    scoring fields
- `experiment-queue.yaml`
  - pending computational steps with cost, prerequisites, and expected value
- `run-log.md`
  - append-only execution notes and key results
- `review-notes.md`
  - scientific review findings, pause reasons, challenge points, confidence
    revisions
- `loop-summary.md`
  - compressed state for the next loop or next model
- `state.yaml`
  - machine-readable loop state, profile state, loaded packs, and goal status

### Minimum `state.yaml` Fields

- `topic`
- `mode`
- `stage`
- `goal_status`
- `profiles`
- `overlays`
- `loaded_packs`
- `pending_experiments`
- `open_conflicts`
- `last_review_decision`
- `updated_at`

## Research Profiles

Profiles determine which tools, MCPs, and hidden packs are activated for the
current topic.

Initial profile set:

- `paper-profile`
- `bio-profile`
- `discovery-profile`
- `omics-profile`

Plant, animal, and cross-species concerns are overlays on these shared profiles,
not separate products. Chemistry and biophysics are supporting routes within the
same biological discovery engine.

### Intent of Each Profile

- `paper-profile`
  - literature retrieval, citation matching, PDF parsing, synthesis, writing
- `bio-profile`
  - biological entities, pathways, species, targets, disease context
- `discovery-profile`
  - docking, screening, ADMET, target ranking, graph-driven prioritization
- `omics-profile`
  - transcriptomics, proteomics, metabolomics, genomics, multi-omics analysis

### Activation Model

Profiles should be activated conservatively.

Allowed activation inputs:

- explicit user hints
- topic text classification
- requested output types
- already-detected entities
- previous loop state

Profile activation should produce:

- active profiles
- activation reasons
- recommended hidden packs
- recommended overlays
- MCP/tool access hints

## Hidden Domain-Pack Loading

Large domain packs must stay out of the normal visible skill list.

They should be loaded on demand into the current session according to the
active research profiles.

Initial pack set:

- `biology-core-pack`
- `literature-pack`
- `network-pharmacology-pack`
- `omics-pack`
- `docking-screening-pack`
- `biophysics-pack`
- `writing-output-pack`

Additional supporting packs may include biophysics or structural simulation,
but they must remain connected to a biological objective and load only on
demand.

### Loader Requirements

- hidden by default
- session-scoped loaded state
- query-driven narrowing
- category-level loading when full-pack loading is too expensive
- explicit provenance for what was loaded and why
- no flooding of the normal bundled skill surface

### Loader Result Contract

For each load action, the system should record:

- `pack_id`
- `reason`
- `source_profile`
- `narrowing_query`
- `categories`
- `visibility = hidden`
- `reuse_mode`
- selected entry IDs
- load timestamp

When `run_query` resolves a durable run, the current implementation writes the
actual load to all of these artifacts:

- `state.json` as typed execution state
- `state.yaml` under `loaded_packs`
- `domain-pack-plan.md` beside the original recommendation

Repeated loads merge entry IDs and categories by pack while retaining a
per-load history of entry IDs, query, categories, and timestamp. The typed
`state.json` loop fields remain authoritative when `state.yaml` is regenerated.

Initial reuse modes:

- `direct`
- `adapt`
- `reference`

## Overlays

Overlays are not separate products. They are domain refinements on the same
engine.

Initial overlay set:

- `animal`
- `plant`
- `cross-species`

Overlays should mainly influence:

- entity normalization
- database preference
- species-specific workflow routing
- terminology hints

## Scientific Review Gate

The loop must pass through a scientific review gate before it claims progress,
commits a ranking, or launches costly work.

### Required Pause Conditions

The gate must pause in at least these cases:

- evidence conflict
- high-cost computation
- high-risk conclusion
- branch explosion
- weak validation for the current claim strength

### Gate Inputs

- claim strength
- evidence count and provenance quality
- contradiction count
- branch count
- estimated compute cost
- conclusion risk level
- missing validation notes

### Gate Outputs

- `continue`
- `pause`
- reasons
- required follow-up actions
- confidence adjustment

### Current Runtime Boundary

`review_scientific_run` is the current durable adapter for this gate. It accepts
a run ID plus structured gate inputs and persists the decision. It does not make
scientific judgments with a separate model, trigger costly tools, or clear a
pause on its own. A later review must explicitly return `continue` and list the
exact follow-up items from the prior paused review that it resolved.

On a pause, continuation prompts direct the active primary lane to
`review-notes.md` and prohibit starting another execution wave until the listed
follow-ups are resolved and reviewed again.

The run writes a small transaction journal before updating state and review
artifacts. A later run read completes an interrupted transaction so readers do
not remain on a partially updated artifact set.

## Small vs Strong Models

Small models should be routed toward:

- retrieval
- extraction
- classification
- entity normalization
- structured artifact updates
- running pre-defined workflows

Strong models should be routed toward:

- hypothesis generation
- ranking and arbitration
- tool-routing decisions
- scientific review
- loop compression and summary judgment

## Execution Implication

The first implementation slice should stay thin:

1. define stable artifact and state types
2. define profile activation and pack recommendation logic
3. define review gate logic
4. only then wire concrete loaders and runtime tools into the plugin bootstrap
