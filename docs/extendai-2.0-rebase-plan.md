# ExtendAI 2.0 Rebase Plan

> Historical planning document. The current architecture is defined in
> [Current Architecture](current-architecture.md). This document predates commit
> `d4cdc68`, which deliberately embedded selected V1 primary agents. Its earlier
> preference for replacing permanent agent lanes is not a current removal plan.

## Purpose

This document records how to rebase ExtendAI Lab onto a clean
`oh-my-opencode-slim` snapshot without importing upstream git history, and
defines the first implementation steps for ExtendAI 2.0.

## Correct Import Method

When a local upstream snapshot has already been cloned and stripped of `.git`,
the correct release flow into the target repository is:

1. Keep the target repository's `.git` directory.
2. Archive the previous local codebase into `Future/`.
3. Copy the gitless upstream snapshot into the target repository root.
4. Exclude `.git` from the source snapshot.
5. Preserve target repository identity files that are intentionally different:
   - `README.md`
   - `LICENSE`
   - other project-owned metadata files as needed
6. Verify with:
   - root directory listing
   - `git status --short --branch`
   - manifest checks such as `package.json`

This keeps:

- the target repository path unchanged
- the target repository history unchanged
- the imported code as normal working tree content ready for commits

## What Happened Here

The current workspace now has:

- current repo identity from `extendai-lab`
- runtime code tree imported from `oh-my-opencode-slim v2.1.0`
- archived V1 code under `Future/extendai-lab-v1`
- archived clean upstream release snapshot under
  `Future/oh-my-opencode-slim-release-v2.1.0`

This is the right shape for a rebase. The remaining work is not more file
movement. The remaining work is product and architecture convergence.

## Current Baseline

### OMOS Base Now In Root

Current root is a relatively clean orchestration runtime with:

- specialist agent factories
- config loading and schema generation
- hooks and task session management
- council orchestration
- multiplexer integration
- bundled install-time skills

### Archived ExtendAI V1

Archived V1 contains a much larger product surface, including:

- extra orchestrators and specialist agents
- dynamic prompt assembly layers
- plan and loop workflows
- checkpoint and memory systems
- context pressure management
- command system and prompt modes
- bioinformatics and academic domain packs
- server-side extras and compatibility layers

## Architectural Reading

### What OMOS Is Good At

Use OMOS as a reference source for reusable plugin pieces, not as the final
product shape:

- plugin wiring examples
- hooks and tool patterns
- MCP integration patterns
- task orchestration utilities
- multiplexer lifecycle handling

### What ExtendAI V1 Is Good At

Preserve V1 ideas that still matter:

- main-agent-first execution
- fewer child sessions when instruction loading is enough
- tool descriptions as stable policy surface
- persistent workflow state where it actually helps
- domain packs as optional overlays, not core runtime obligations

### What Should Not Be Carried Forward As-Is

Do not re-import V1 wholesale:

- large fixed agent roster
- repeated prompt reinjection
- heavy dynamic prompt stitching for every request
- runtime features whose only job is compensating for weak models

## 2.0 Direction

ExtendAI 2.0 should be:

- OpenCode-native first
- thin in runtime customization
- heavy on reusable docs, skills, and tool descriptions
- domain-extensible without turning domains into permanent agents
- compatible with stronger models that can plan and execute in one session

### Native Rules Model

Do not create a parallel agent-markdown system.

OpenCode already has a built-in rules discovery path:

- local `AGENTS.md` / `CLAUDE.md` lookup from current directory upward
- global `~/.config/opencode/AGENTS.md`
- `opencode.json` `instructions` for additional files

ExtendAI 2.0 must preserve that behavior and build around it instead of
replacing it.

That means:

- keep repository `AGENTS.md` for project-wide rules only
- do not create custom per-agent markdown files as a control plane
- do not interfere with OpenCode's native rules precedence
- use `opencode.json` `instructions` for shared workflow and domain guidance
- use skills for executable capability bundles

### Preferred Runtime Shape

The preferred shape is not many permanent agents. It is:

- one main execution agent in normal use
- optional review or vision paths only when actually needed
- phases instead of agent switching:
  - `plan`
  - `execute`
  - `review`
- capability packs instead of agent personas:
  - engineering
  - bio
  - chemistry
  - academic

Specialized behavior should mostly live in reusable resources:

- workflow docs
- skills
- tool descriptions
- pack manifests and references

## Mapping: Keep, Adapt, Defer

### Keep Soon

- V1 main-agent-first policy
- V1 tool-description-first policy
- OpenCode native rules and instructions model
- OpenCode native plan/build style workflows where they already fit

### Adapt Soon

- replace permanent agent splits with phase-driven guidance
- convert prompt-heavy behaviors into docs, instructions, or skills
- migrate only the best workflow persistence primitives from V1
- salvage small OMOS utilities without inheriting its product shape

### Defer

- large bio and academic pack migration
- legacy command surface recreation
- full checkpoint/memory stack recreation
- broad compatibility layers and duplicate feature handling

## Immediate Implementation Order

1. Rewrite project identity in the imported root:
   - `package.json`
   - schema naming
   - README and docs references
   - repository metadata
   - license field
2. Define the native OpenCode-first resource model:
   - repo `AGENTS.md` scope
   - `opencode.json` `instructions`
   - skill layout
   - workflow docs
3. Remove the assumption that plan, domain, and review must each be separate
   agents.
4. Design a capability-pack mechanism for prompt/tool/resource discovery.
5. Migrate one V1 capability slice at a time, starting with the smallest
   high-value pieces.

## Comparison Lens For External Projects

Use the following comparison lens when evaluating OMOS, OMO, Superpowers,
OpenSpec, and ExtendAI:

- runtime substrate
- prompt and policy delivery model
- agent count and specialization strategy
- persistence model
- workflow rigidity vs on-demand capability loading
- domain pack extensibility

For ExtendAI 2.0, the target position is:

- closer to OpenSpec and Superpowers in product philosophy
- closer to native OpenCode in runtime shape
- willing to borrow selected utilities from OMOS
- distinct from V1 by reducing permanent agent proliferation and prompt churn
