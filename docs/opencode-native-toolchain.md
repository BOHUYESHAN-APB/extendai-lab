# OpenCode Native Toolchain

## Goal

Use OpenCode native agents as the default command path while preserving the
selected V1 primary lanes already embedded in the current mainline.

The target is:

- OpenCode native `build` as the default execution primary
- OpenCode native `plan` as the default planning primary
- OpenCode native `explore` and `general` kept visible and available
- embedded V1 primary lanes retained as optional hidden entry points
- OMOS internal specialists retained as delegated lanes
- scientific behavior shared between domain-primary agents, toolchains,
  artifacts, and domain packs; biology and chemistry are the first active
  domain profiles

## Command Categories

OpenCode command behavior should be understood in three categories.

### 1. Template Only

The command resolves to a prompt template with no extra durable state changes.

Use this for:

- small convenience commands
- prompt wrappers
- pure instruction presets

### 2. Template Plus Hook Logic

The command still emits prompt text, but plugin-side hooks also mutate command
metadata or immediate runtime behavior.

Use this for:

- command-specific prompt injection
- command-specific routing hints
- temporary compatibility wrappers

### 3. Template Plus Durable State Machine

The command emits prompt text and also mutates durable state before execution
continues.

Use this for:

- plan handoff
- resumable research runs
- artifact-backed execution
- mode transitions that must survive compaction or restart

This is the category that most closely matches the old `start-work` shape.

## Native Primary Strategy

### `plan`

Use `plan` when the task needs:

- dependency-aware decomposition
- artifact directory creation before execution
- a durable plan file
- explicit handoff into execution
- domain-toolchain activation before edits begin

Expected outputs from `plan` stage:

- create or update the canonical plan under
  `.opencode/extendai-lab/plans/`
- save the plan with `save_plan`
- emit `/ol-start-work <plan-name>` as the execution handoff

### `build`

Use `build` when the task needs:

- execution against an accepted plan
- direct file changes
- tool execution
- artifact updates during work
- verification and reconciliation

Expected outputs from `build` stage:

- execute the next wave from the plan
- update artifact state after each meaningful step
- re-enter `plan` only when blocked or when the plan is no longer valid

## Domain Toolchain Strategy

Biology and chemistry have two complementary layers:

- retained V1 primary lanes: `bio-orchestrator` and `chem-orchestrator`
- shared capabilities that can also be used by native `plan` and `build`

The shared capability layer is represented as:

- domain lenses
- hidden domain packs
- durable artifacts
- toolchain activation rules

### Domain Lenses

- `general`
- `literature`
- `bio`
- `chem`
- `omics`
- `graph`
- `physics`

### Toolchain Families

- `core-engineering`
- `literature-review`
- `bioinformatics`
- `chemoinformatics`
- `network-pharmacology`
- `omics-analysis`
- `biophysics`
- `writing-output`

## Durable Layout

All native plan/build handoff work should sit under:

- `.opencode/extendai-lab/`

### Core Paths

- `plans/`
  - canonical durable plan markdown files
- `runs/<run-id>/`
  - per-run state and domain artifacts referencing a canonical plan

### Minimum Run Files

- `handoff.md`
- `state.json`
- `topic-brief.md`
- `loop-summary.md`

### Domain Files When Research Lenses Activate

- `domain-pack-plan.md`
- `evidence-ledger.md`
- `entity-map.yaml`
- `hypothesis-board.md`
- `candidate-rankings.yaml`
- `experiment-queue.yaml`
- `run-log.md`
- `review-notes.md`
- `state.yaml`

### Literature Contract Files When Research Lenses Activate

- `literature/searches.jsonl`
  - provider, query, filters, timestamp, and result count for each search
- `literature/records.jsonl`
  - normalized CSL-compatible records with stable identifiers and verification
    state
- `literature/evidence.jsonl`
  - quoted evidence, location, claim scope, and source-record linkage
- `literature/claims.jsonl`
  - claim classification plus evidence and citation-record linkage
- `literature/citation-audit.json`
  - unresolved citation, metadata, contradiction, and support findings

These files define the runtime contract for literature retrieval and publication
work. They do not replace `Linxira Skills`, which owns the behavioral guidance
for search methodology, manuscript integrity, citation practice, and LaTeX.

The repository-resident `archive_literature` tool is the controlled adapter from
selected MCP results into `searches.jsonl` and `records.jsonl`. It normalizes
stable identifiers and merges cross-provider duplicates, but remains outside the
default `0.1` registration surface.

`state.json` also carries the resolved research profiles, recommended hidden
domain packs, and actual loaded entries so continuation does not depend on
chat-only memory. `state.yaml` and `domain-pack-plan.md` are regenerated from the
same typed state after a run-scoped pack load. Repeated loads retain event
history, and regeneration preserves the current loop stage, goal, experiments,
conflicts, overlays, and review decision.

## Logic Chain

### A. Enter Plan

1. detect whether the request needs planning
2. classify domain lenses
3. select toolchain families
4. write the canonical plan under `.opencode/extendai-lab/plans/`
5. persist it with `save_plan`
6. hand off with `/ol-start-work <plan-name>`

### B. Start Build

1. load the canonical saved plan
2. create `.opencode/extendai-lab/runs/<run-id>/`
3. write `state.json`, `handoff.md`, and domain artifacts
4. load narrowed hidden packs with `load_domain_pack` when recommended
5. persist selected entry IDs when the load uses `run_query`
6. activate domain toolchain context
7. perform the next executable wave
8. call `review_scientific_run` before a strong claim or costly next wave
9. update the canonical plan and run artifacts after meaningful work
10. verify
11. continue, pause, or request a return to `plan`

### D. Scientific Review

1. provide a run ID plus claim strength, evidence, contradiction, branch, cost,
   risk, and validation-gap inputs
2. persist the gate result in `state.json`, `state.yaml`, `review-notes.md`, and
   `handoff.md`
3. continue only when the result is `continue`
4. when the result is `pause`, resolve `review-notes.md` follow-ups and submit a
   new review with those exact resolved follow-ups before another execution wave

Scientific artifact batches are journaled and reconciled on the next run read
if a process interruption occurs during persistence.

### C. Re-enter Plan

Return to `plan` only when:

- dependencies changed
- evidence invalidated the execution path
- the next wave is no longer safe
- the task expanded beyond the current plan

## What To Register In The Current Plugin

The current repository should move toward registering:

- thin command wrappers only where necessary
- durable artifact tools
- domain-pack loading tools
- scientific review persistence tools
- plan/build handoff helpers

It should avoid rebuilding a second always-on primary-agent layer.

This does not require removing the hidden V1 primary lanes already registered.
They remain explicit optional lanes while native agents remain the defaults.

## Immediate Implementation Direction

1. encode native mode selection rules in code
2. encode artifact layout rules in code
3. encode domain-toolchain activation rules in code
4. keep runtime wiring thin until the above are stable
