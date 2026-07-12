# ExtendAI 2.0 Codebase Assessment

> Historical assessment. The current architecture is defined in
> [Current Architecture](current-architecture.md). Removal and rewrite options
> below describe an earlier decision space; they must not be applied to the
> selected V1 primary agents embedded by commit `d4cdc68` without a new explicit
> decision.

## Purpose

This document evaluates the current repository state after importing the
gitless `oh-my-opencode-slim` snapshot, and compares it against ExtendAI V1,
OpenSpec, and Superpowers to support a final architecture decision.

This is an assessment document, not an implementation plan.

## Executive Summary

The current repository root contains a working OMOS-derived OpenCode plugin,
but its product shape is not aligned with the desired ExtendAI 2.0 direction.

The desired direction is:

- native OpenCode rules and instruction flow
- one main agent in normal use
- `plan`, `execute`, `review` as phases, not separate permanent agents
- domain knowledge loaded from docs, skills, and capability packs
- minimal custom runtime code

Because of that:

- `OMOS` is useful as a donor codebase
- `OMOS` is not the right final architecture template
- `OpenSpec + Superpowers` is closer to the target product philosophy
- ExtendAI V1 still contains valuable content and a few reusable modules

## Code Size Snapshot

Measured code size in this workspace:

| Codebase | Approx code files | Approx code lines |
|---|---:|---:|
| Current root `src/` | 215 TS files | 64,129 |
| `Future/extendai-lab-v1/src` | 953 TS files | 145,472 |
| `Future/OpenSpec` code | 182 files | 35,022 |
| `Future/superpowers` code | 7 files | 1,711 |

Interpretation:

- current root is already much heavier than the desired 2.0 end state
- V1 is far too large to carry forward as a runtime shape
- Superpowers is extremely light because it is mostly workflow and skills
- OpenSpec is moderate because it owns artifact and workflow infrastructure

## Desired 2.0 Shape

The target shape inferred from the current discussion is:

- preserve OpenCode native `AGENTS.md` lookup and `opencode.json`
  `instructions`
- do not build a parallel agent-markdown control system
- keep repository `AGENTS.md` for project-wide rules only
- use docs, skills, and capability packs for domain and workflow guidance
- avoid permanent specialist-agent splits unless there is a real host-level
  need

That means the architecture should look more like:

- OpenCode native runtime
- OpenSpec-style artifacts for planning
- Superpowers-style workflow guidance
- bioSkills-style domain pack organization
- thin ExtendAI glue for plan persistence, pack discovery, and selected hooks

## Current Root Assessment

### Current Root Module Weight

Measured `src/` module sizes:

| Module | Files | Approx lines |
|---|---:|---:|
| `hooks` | 54 | 18,266 |
| `interview` | 18 | 11,378 |
| `tools` | 29 | 7,254 |
| `cli` | 26 | 5,799 |
| `multiplexer` | 12 | 4,807 |
| `config` | 15 | 3,837 |
| `agents` | 16 | 3,646 |
| `utils` | 23 | 3,657 |
| `companion` | 4 | 1,586 |
| `council` | 3 | 1,415 |
| `interview` heavy UI | included above | very large |

The main composition root [src/index.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\index.ts:1) is over 1,100 lines and tightly couples agents, hooks, tools, multiplexer, interview, companion, TUI state, council, and runtime preset logic.

### Classification Matrix

| Module | Classification | Reason |
|---|---|---|
| `src/agents` | Rewrite | Built around many permanent specialists and orchestrator routing |
| `src/cli` | Rewrite | Installer and setup model assume OMOS product shape |
| `src/companion` | Remove or defer | Not required for thin 2.0 runtime |
| `src/config` | Extract selectively | Loader and merge logic are useful; schema is too OMOS-specific |
| `src/council` | Remove or defer | Multi-LLM council conflicts with thin main-agent-first direction |
| `src/hooks` | Rewrite selectively | Some host-gap hooks are reusable; most enforce OMOS orchestration |
| `src/interview` | Remove or defer | Too large and product-specific |
| `src/loop` | Remove or defer | Not core to the new shape |
| `src/mcp` | Keep selectively | Small and decoupled |
| `src/multiplexer` | Remove or defer | Built for delegated child session visualization |
| `src/skills` | Rewrite | Skill delivery fits; current payloads need redefinition |
| `src/tools` | Rewrite selectively | A few tools are reusable, current registry is too orchestration-heavy |
| `src/utils` | Extract selectively | Contains reusable low-level helpers mixed with OMOS runtime state |
| `src/tui.ts` and `src/tui-state.ts` | Remove or defer | Current TUI mostly exists for multi-agent runtime visibility |
| `src/index.ts` | Rewrite from scratch | Wrong composition shape for 2.0 |

### Best Reusable Parts From Current Root

These are the strongest donor candidates:

1. [src/config/loader.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\config\loader.ts:1)
2. [src/cli/config-io.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\cli\config-io.ts:1)
3. [src/mcp/index.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\mcp\index.ts:1)
4. [src/mcp/websearch.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\mcp\websearch.ts:1)
5. [src/utils/session.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\utils\session.ts:1)
6. [src/utils/task.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\utils\task.ts:1)
7. [src/hooks/apply-patch/index.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\hooks\apply-patch\index.ts:1)
8. [src/hooks/image-hook.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\hooks\image-hook.ts:1)
9. [src/tools/ast-grep/tools.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\tools\ast-grep\tools.ts:1)
10. [src/tools/smartfetch/tool.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\tools\smartfetch\tool.ts:1)

### Best Discard Candidates From Current Root

These are the strongest removal or deep-defer candidates:

1. [src/council/council-manager.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\council\council-manager.ts:1)
2. [src/tools/council.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\tools\council.ts:1)
3. [src/companion/manager.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\companion\manager.ts:1)
4. [src/interview/ui.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\interview\ui.ts:1)
5. [src/interview/dashboard.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\interview\dashboard.ts:1)
6. [src/multiplexer/session-manager.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\multiplexer\session-manager.ts:1)
7. [src/hooks/task-session-manager/index.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\hooks\task-session-manager\index.ts:1)
8. [src/tools/cancel-task.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\tools\cancel-task.ts:1)
9. [src/hooks/loop-command/index.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\hooks\loop-command\index.ts:1)
10. [src/tui.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\src\tui.ts:1)

### Risk Notes

- Do not remove all task/session helpers blindly; keep the low-level parsing and
  session utilities if any background execution remains.
- Do not throw away every hook; some hooks are solving actual host gaps rather
  than OMOS-specific behavior.
- The skill delivery model remains aligned with the new direction even if the
  current skill contents do not.

## ExtendAI V1 Assessment

### What V1 Still Gets Right

V1 contained the right core instincts even though the implementation became too
large:

- main-agent-first execution
- read instructions rather than always spawning child sessions
- keep workflow constraints in tool descriptions where possible
- persist plans as artifacts
- use domain packs as on-demand resources

### High-Value Ideas From V1

1. Main-agent-first execution
2. `plan` as an artifact, not just chat output
3. Explicit plan-to-execution handoff
4. On-demand domain skill loading by category
5. Tool-description-first workflow policy
6. Human-editable memory scopes
7. Context-pressure-aware checkpointing as an idea
8. Light-by-default instruction budget
9. Reuse policies for resource packs such as direct/adapt/reference
10. Strong separation between core runtime and optional domain packs

### Concrete Reusable Candidates From V1

These are the strongest salvage candidates:

1. [Future/extendai-lab-v1/src/document-output/service.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\document-output\service.ts:18)
2. [Future/extendai-lab-v1/src/document-output/paths.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\document-output\paths.ts:42)
3. [Future/extendai-lab-v1/src/plans/service.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\plans\service.ts:13)
4. [Future/extendai-lab-v1/src/tools/save-plan.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\tools\save-plan.ts:6)
5. [Future/extendai-lab-v1/src/hooks/start-work/index.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\hooks\start-work\index.ts:47)
6. [Future/extendai-lab-v1/src/bio-skills/loader.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\bio-skills\loader.ts:23)
7. [Future/extendai-lab-v1/src/bio-skills/session-manager.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\bio-skills\session-manager.ts:31)
8. [Future/extendai-lab-v1/src/template-skills/catalog.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\template-skills\catalog.ts:24)
9. [Future/extendai-lab-v1/src/template-skills/loader.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\template-skills\loader.ts:16)
10. [Future/extendai-lab-v1/src/checkpoint/persistence.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\checkpoint\persistence.ts:237)

### V1 Areas To Avoid Carrying Forward

These are strong anti-candidates:

1. [Future/extendai-lab-v1/src/index.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\index.ts:903)
2. [Future/extendai-lab-v1/src/agents](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\agents)
3. [Future/extendai-lab-v1/src/agents/prompts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\agents\prompts)
4. [Future/extendai-lab-v1/src/prompt-mode](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\prompt-mode)
5. [Future/extendai-lab-v1/src/hooks/plan-mode](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\hooks\plan-mode)
6. [Future/extendai-lab-v1/src/hooks/todo-continuation](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\hooks\todo-continuation)
7. [Future/extendai-lab-v1/src/hooks/loop](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\hooks\loop)
8. [Future/extendai-lab-v1/src/hooks/goal](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\hooks\goal)
9. [Future/extendai-lab-v1/src/commands](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\commands)
10. [Future/extendai-lab-v1/src/multiplexer](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\multiplexer)

## External Reference Assessment

### OpenSpec

Strong match for:

- proposal/spec/design/tasks artifact flow
- agreeing before building
- lightweight but structured planning

Weak match for:

- domain-pack loading
- runtime plugin glue
- host-level OpenCode integration details

### Superpowers

Strong match for:

- skills-first methodology
- workflow guidance without a heavy runtime
- reusable practices like planning, review, debugging, and TDD

Weak match for:

- project-specific persistence
- domain resource catalogs
- plugin runtime implementation details

### OMOS

Strong match for:

- OpenCode plugin implementation patterns
- config loading
- selected tools/hooks/MCP integration

Weak match for:

- target product philosophy
- minimal permanent-agent design
- native-first, docs-and-skills-led operation

## Skeleton Options

### Option A: Continue From Current Root And Trim Hard

Description:

- keep the current repo root
- replace `src/index.ts`
- delete or defer most OMOS product subsystems
- keep only selected donor modules

Pros:

- fastest path to a working thin plugin
- preserves build system, package wiring, and known-good OpenCode plugin entry
- lets the team reuse small proven utilities

Cons:

- high risk of dead config and leftover OMOS assumptions
- requires disciplined deletion to avoid ending with a half-OMOS hybrid

Best for:

- fastest execution with careful pruning

### Option B: Create A Fresh Thin Plugin Inside The Same Repo

Description:

- leave imported OMOS code as reference temporarily
- create a new minimal runtime tree
- copy only selected donor files in

Pros:

- clearest separation between donor code and new architecture
- lowest conceptual contamination

Cons:

- slower than trimming current root
- more file movement and build re-wiring

Best for:

- maximum architectural cleanliness

### Option C: Hybrid Minimal Core First, Then Gradual Extraction

Description:

- keep current repo root
- immediately define a new minimal core surface
- migrate selected modules behind that boundary
- delete old surfaces once replaced

Pros:

- balanced speed and cleanliness
- easier incremental testing

Cons:

- requires strong discipline around boundary definition
- risk of a long transition period

Best for:

- practical controlled convergence

## Preliminary Assessment

If speed matters most, Option A or C are the best fit.

If cleanliness matters most, Option B is the best fit.

Given the current repository already has the OMOS code imported and verified,
the most pragmatic path is likely:

- use current root as donor scaffold
- define the 2.0 minimal core explicitly
- rewrite the composition root
- delete most OMOS product layers early

That means:

- architecture philosophy from OpenCode native flow plus OpenSpec and
  Superpowers
- implementation acceleration from selected OMOS and V1 donor modules

## What Should Exist In The Final 2.0 Core

A likely minimal code core should contain only:

- thin plugin entry
- thin config loader
- selected hooks that solve real host gaps
- plan persistence and plan discovery
- capability pack discovery/loading
- optional small tool surface for pack and plan access
- static skill assets

Everything else should justify its existence against that baseline.

## Decision Signals

Before implementation starts, the final decision should answer:

1. Are we trimming current root, or creating a fresh thin plugin tree?
2. Is plan persistence in scope for phase 1?
3. Are bio and academic packs phase 1 or phase 2?
4. Do we keep any custom hooks beyond host-gap fixes?
5. Do we keep any custom tools beyond plan and pack loading?

Until those are answered, the safest interpretation is:

- donor code is available
- final architecture is still open
- the next implementation step should be deliberate, not additive
