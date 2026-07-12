# OpenCode 2.0 Migration Notes

## Scope

This note separates three different reference lines that must not be mixed.

1. Upstream OMOS
   - `Future/oh-my-opencode-slim`
   - `Future/oh-my-opencode-slim-release-v2.1.0`
2. ExtendAI V1
   - `Future/extendai-lab-v1`
3. Current repository
   - cleaned ExtendAI fork based on OMOS

`Future/` is local reference material only. It is excluded from git tracking.

## Clarified Findings

### Upstream OMOS Is Not The Loop Source

Upstream OMOS does not contain the full loop system that existed in ExtendAI V1.

What upstream OMOS clearly contains is a command-and-hook layer around:

- `deepwork`
- `reflect`
- `interview`
- `preset`

Those are mostly prompt injection or prompt plus light runtime mechanism.

Relevant files:

- `Future/oh-my-opencode-slim/src/index.ts`
- `Future/oh-my-opencode-slim/src/hooks/deepwork/index.ts`
- `Future/oh-my-opencode-slim/src/hooks/reflect/index.ts`

### ExtendAI V1 Is The Real Loop Source

The richer loop system comes from V1, not from upstream OMOS.

V1 includes:

- `ol-start-work`
- `ol-ralph-loop`
- `ol-loop-start`
- loop phase and iteration state
- checkpoint-aware loop restoration
- return-agent routing and continuation logic

Relevant files:

- `Future/extendai-lab-v1/src/index.ts`
- `Future/extendai-lab-v1/src/checkpoint/manager.ts`
- `Future/extendai-lab-v1/src/hooks/todo-continuation/index.ts`

### Current Repository Still Has Only A Small Loop Skeleton

The current repo still has `src/loop/loop-session.ts`, which preserves a small
piece of loop session and history scaffolding.

It does not currently have the full V1 loop workflow.

## OpenCode 2.0 Architecture Findings

### 1. Command System

OpenCode 2.0 has a real command registry, not only ad hoc prompt wrappers.

Core command state lives in:

- `Future/opencode-dev/packages/core/src/command.ts`

Important properties:

- commands are mutable draft records
- plugins can `update(name, command => ...)`
- command entries carry template, description, model, variant, and subtask flags

Built-in command registration is implemented through plugin transforms, for
example:

- `Future/opencode-dev/packages/core/src/plugin/command.ts`

This means command behavior should be thought of as a first-class config and
plugin surface, not only as prompt text.

### 2. Plugin Command Registration Surface

Plugin V2 promise context exposes command hooks directly:

- `Future/opencode-dev/packages/plugin/src/v2/promise/context.ts`
- `Future/opencode-dev/packages/plugin/src/v2/promise/command.ts`

The plugin surface is built around transforms and reloadable registries, which
is closer to a mutable host registry than to a fixed markdown-command layer.

### 3. Session And State Machine Core

OpenCode 2.0 already has a durable session engine:

- `SessionV2.prompt(...)`
- `delivery`
- `resume: false`
- `SessionExecution.wake(sessionID)`
- active execution and explicit interruption

Relevant files:

- `Future/opencode-dev/packages/core/src/session.ts`
- `Future/opencode-dev/packages/core/src/session/execution.ts`
- `Future/opencode-dev/packages/core/src/session/execution/local.ts`

This is the key native substrate for anything that looks like:

- prompt admission without immediate execution
- queueing
- continuation
- resumable work
- stateful command flows

### 4. Native Default Agents

OpenCode 2.0 already defines the native agent layer in one place:

- `Future/opencode-dev/packages/opencode/src/agent/agent.ts`

Native defaults include:

- `build`
- `plan`
- `general`
- `explore`

Important implications:

- `build` is the default primary agent
- `plan` is a true primary mode with stricter edit permissions
- `general` is a multi-step execution subagent
- `explore` is a search and codebase discovery subagent

This confirms that OpenCode already supplies the default primary path. It does
not imply that selected V1 primary lanes must be removed; those lanes can remain
hidden, explicit alternatives for specialized workflows.

### 5. SDK Surface

The JavaScript SDK already exposes the V2 server and client surface:

- `Future/opencode-dev/packages/sdk/js/src/v2/index.ts`
- `Future/opencode-dev/packages/sdk/js/src/v2/client.ts`

Notable facts:

- the SDK is generated and versioned with V2 clients
- it already supports directory and experimental workspace routing headers
- it is not a thin alias of the old plugin code; it is part of the V2 control
  plane

## Primary Responsibility Mapping

The current mainline combines native defaults, an OMOS-derived coordination
lane, and selected V1 primary lanes. Responsibility mapping should prevent
accidental duplication without assuming that one layer deletes another.

### Native `build` Default Responsibilities

- direct execution
- code change application
- verification loop for a bounded task
- ordinary tool orchestration

### Native `plan` Default Responsibilities

- dependency-aware work breakdown
- explicit phase planning
- durable plan artifact production
- enter/exit plan semantics

Canonical plans remain under `.opencode/extendai-lab/plans/`. The durable run
directory references that plan when `/ol-start-work` begins execution.

### Likely To Stay As Internal ExtendAI Specialization

- `deep-worker`
- `prometheus`
- `atlas`
- `bio-orchestrator`
- `chem-orchestrator`
- `oracle`
- `librarian`
- `designer`
- `fixer`
- `observer`
- `council`
- `councillor`

The first five are hidden V1-derived primary lanes. The remaining entries are
specialist or council lanes. None should be described as a replacement for the
OpenCode defaults.

### Shared Domain Capability

Biology and chemistry packs should be usable by:

- native `plan` and `build`
- `bio-orchestrator` and `chem-orchestrator`
- OMOS coordination and specialist lanes when appropriate

Domain packs complement agent lanes; they do not replace them.

## Current Direction

For the current repository, the working direction is:

1. keep OMOS internal specialists where they add real value
2. keep OpenCode native `build` and `plan` as the default front door
3. retain the embedded V1 primary lanes as hidden, explicit alternatives
4. keep `explore` and `general` visible and available as native defaults
5. share durable artifacts and domain packs across compatible primary lanes
6. do not reintroduce a V1 loop system until OpenCode 2.0 session and command
   mechanisms are fully understood

## Next Reading Targets

To continue this migration safely, inspect next:

- `Future/opencode-dev/packages/opencode/src/agent/agent.ts`
- `Future/opencode-dev/packages/core/src/session.ts`
- `Future/opencode-dev/packages/core/src/session/runner/*`
- `Future/opencode-dev/packages/core/src/plugin/command.ts`
- `Future/opencode-dev/packages/plugin/src/v2/promise/*`
- `Future/extendai-lab-v1/src/index.ts`
- `Future/extendai-lab-v1/src/hooks/todo-continuation/index.ts`
- `Future/extendai-lab-v1/src/checkpoint/manager.ts`

For a narrowly scoped special workflow, OMO may also be inspected under
`Future/oh-my-openagent`, especially its continuation, evidence, and quality
gate components. It is a secondary implementation reference only; do not infer
that its full agent, hook, tool, team, telemetry, or multi-harness surface should
be added to ExtendAI.
