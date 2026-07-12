# ExtendAI Upstream vs V1 Feature Matrix

## Scope

This document compares:

- the **clean upstream OMOS snapshot** at
  `Future/oh-my-opencode-slim-release-v2.1.0`
- the **archived ExtendAI V1** codebase at `Future/extendai-lab-v1`

`Future/oh-my-openagent` is outside this baseline comparison. It is a secondary
reference for individual special-workflow mechanics, not a source whose feature
surface should be merged wholesale.

This is intentionally **not** based on the current repo root, because the root
may contain local exploratory changes that are not part of the original
upstream baseline.

The current root has since deliberately integrated selected V1 primary agents
in commit `d4cdc68`. Their absence from clean OMOS proves V1 provenance; it does
not make them removal candidates.

## Clean Upstream Baseline

### Workflow and Command Features Already Present

Clean upstream already includes these workflow surfaces:

| Feature | Kind | Trigger | What it covers | Key refs |
|---|---|---|---|---|
| `interview` | command + subsystem | `/interview` | structured idea/spec capture, browser UI, resume by path/basename, persisted interview docs | `src/interview/service.ts`, `docs/interview.md` |
| `deepwork` | command + skill | `/deepwork <task>` | heavy multi-phase work, planning, oracle review gates, execution phases, persistent deepwork file | `src/hooks/deepwork/index.ts`, `src/skills/deepwork/SKILL.md`, `docs/skills.md` |
| `reflect` | command + skill | `/reflect`, `--sessions`, `--last N` | workflow reflection, repeated-friction analysis, reusable asset discovery | `src/hooks/reflect/index.ts`, `src/skills/reflect/SKILL.md` |
| `loop` | command | `/loop` | execute/verify loop scaffold, partial persisted history, not a full runtime engine | `src/hooks/loop-command/index.ts`, `src/loop/loop-session.ts` |
| `preset` | command | `/preset` | runtime preset listing/switching, saved preset state | `src/tools/preset-manager.ts`, `docs/preset-switching.md` |
| `@council` | tool + agent | direct use or orchestrator routing | multi-model advice/review lane | `src/tools/council.ts`, `docs/council.md` |
| `worktrees` | skill | orchestrator loads skill | isolated git worktree workflow with safety gates | `src/skills/worktrees/SKILL.md`, `docs/worktrees.md` |
| `codemap` | skill | orchestrator loads skill | repo mapping and codemap state/artifacts | `src/skills/codemap/SKILL.md` |
| `clonedeps` | skill | orchestrator loads skill | dependency source mirroring into `.slim/clonedeps/` | `src/skills/clonedeps/SKILL.md` |
| `simplify` | skill | mostly `oracle` use | readability and maintainability refactoring | `src/skills/simplify/SKILL.md` |
| `release-smoke-test` | skill | explicit release validation request | artifact and install smoke tests | `src/skills/release-smoke-test/SKILL.md` |
| `oh-my-opencode-slim` | skill | config/customization requests | plugin self-configuration and safe tuning | `src/skills/oh-my-opencode-slim/SKILL.md` |

### Workflow Features Explicitly Missing in Clean Upstream

These are **not** present as first-class upstream features:

- generic saved-plan store
- generic plan-resume command
- first-class `/review` command implemented by the plugin
- fully wired loop-engineering runtime
- automatic review engine
- automatic continue engine

Closest upstream equivalents:

- `deepwork` has persistent phase files and review gates
- `interview` has resumable spec artifacts
- background task reuse exists at session level, not at plan level

### Runtime Capabilities Already Present

| Capability | Present upstream | Notes | Key refs |
|---|---|---|---|
| tool registry | yes | includes `webfetch`, AST-grep tools, `cancel_task`, optional `council_session`, optional `acp_run` | `src/index.ts`, `src/tools/*` |
| background task orchestration | yes | strong scheduler-first model with tracked background jobs | `src/hooks/task-session-manager/*`, `src/utils/background-job-board.ts`, `docs/background-orchestration.md` |
| task/session reuse | yes | aliases, reusable completed sessions, recoverable timed-out sessions | `src/utils/background-job-board.ts` |
| cancel background task | yes | `cancel_task` resolves aliases/raw IDs and verifies abort | `src/tools/cancel-task.ts` |
| multiplexer pane mirroring | yes | `tmux`, `zellij`, `herdr` | `src/multiplexer/*` |
| council runtime | yes | multi-model council manager and tool | `src/council/*`, `src/tools/council.ts` |
| ACP bridge | yes | external ACP-backed agents and `acp_run` bridge | `src/tools/acp-run.ts`, `src/agents/index.ts` |
| layered config and runtime preset | yes | user+project JSONC, preset merge, runtime preset persistence | `src/config/*`, `src/tools/preset-manager.ts` |
| MCP registry and per-agent MCP gating | yes | `websearch`, `context7`, `gh_grep` plus permission mapping | `src/mcp/*`, `src/config/agent-mcps.ts` |
| prompt/message runtime hooks | yes | system transform, phase reminder, skill filtering, image hook, chat headers | `src/hooks/*`, `src/index.ts` |
| apply_patch rescue | yes | stale patch recovery before native execution | `src/hooks/apply-patch/*` |
| foreground auto-fallback | yes | rate-limit/error-triggered abort and reprompt on next model | `src/hooks/foreground-fallback/index.ts` |
| auto-review engine | no | only indirect review through `deepwork`, `reflect`, `@oracle`, `@council` | n/a |
| auto-continue engine | no | only limited fallback reprompting and partial loop scaffolding | n/a |
| dedicated plan persistence runtime | no | not in clean upstream baseline | n/a |

## ExtendAI V1 Migration Inventory

### Workflow and State Features in V1

| Feature | What it does | Invasiveness | Suggested treatment | Key refs |
|---|---|---|---|---|
| saved-plan persistence | save/load/list plans with progress parsing | low-medium | adapt | `src/tools/save-plan.ts`, `src/plans/service.ts`, `src/boulder/state.ts` |
| planner overlay / plan mode | switches to planner prompt with write restrictions | high | adapt carefully or skip | `src/hooks/plan-mode/index.ts`, `src/tools/enter-plan-mode.ts` |
| `/ol-start-work` execution handoff | loads plan, resolves ambiguity, writes execution state, resumes work | medium-high | adapt | `src/hooks/start-work/index.ts`, `src/boulder/state.ts` |
| checkpoint persistence | versioned checkpoint store and resume | high | adapt later | `src/checkpoint/persistence.ts`, `src/checkpoint/manager.ts` |
| context pressure + compaction | usage monitoring and checkpoint-first continuation | high | adapt later | `src/hooks/context-pressure.ts`, `src/hooks/compaction/index.ts` |
| user preferences memory | 3-tier memory plus tool + prompt injection | low-medium | adapt | `src/hooks/memory/index.ts`, `src/tools/user-preferences.ts` |
| session goal injection | lightweight goal state and inheritance | low-medium | adapt | `src/hooks/session-goal/index.ts` |
| goal judge gate | independent judge-based stop/continue decision | medium-high | delay | `src/hooks/goal/*` |
| todo auto-continue + auto-review | idle continuation and review orchestration | very high | skip as-is | `src/hooks/todo-continuation/*`, `src/agents/reviewer.ts` |
| loop FSM | full interview -> execute -> review loop state machine | very high | delay or avoid | `src/hooks/loop/*`, `src/tools/task-complete.ts` |
| prompt-mode switching | `light/heavy/turbo` prompt families | medium | adapt only if needed | `src/prompt-mode/*` |
| `load_agent_instructions` | lets main agent read specialist prompts without spawning | low | reuse/adapt | `src/tools/load-agent-instructions.ts` |

### Domain Pack and Resource Systems in V1

| System | Content | Loading model | Suggested treatment | Key refs |
|---|---|---|---|---|
| `bio-skills` + `resources/bioSkills` | 617 bundled bio skills, scripts/examples/guides, generated catalog | hidden on-demand tool loading | migrate as code + data | `src/bio-skills/*`, `resources/bioSkills/catalog.json` |
| `template-skills` | hidden category loader for academic/html packs | hidden on-demand tool loading | migrate as code + category mapping | `src/template-skills/*` |
| `resources/academicSkills` | 9 academic skills and supporting scripts/docs | loaded through template-skills category | migrate as data first | `resources/academicSkills/*` |
| `ThirdParty/html-anything-skills` | 75 HTML template skills | loaded through template category | migrate as data, maybe later | `ThirdParty/html-anything-skills/*` |
| `ThirdParty/html-ppt-skill` | large HTML deck/presentation pack | loaded through `html-deck` category | migrate as data | `ThirdParty/html-ppt-skill/*` |
| `ThirdParty/guizang-ppt-skill` | web-PPT pack with templates/assets | loaded through `html-deck` category | migrate as data | `ThirdParty/guizang-ppt-skill/*` |

### Packaging Risks in V1 Packs

- `resources/bioSkills/catalog.json` bakes absolute paths
- V1 pack loading depends on explicit external-directory permissions
- hidden category registry is hardcoded in code
- large packs are too big for normal installed-skill exposure
- some pack assets assume local tools or environment-specific paths

## Consolidated Migration Matrix

## Core Priority Correction

The most important ExtendAI migration goal is not generic workflow polish.

The most important goal is preserving and restoring the domain layer:

- bioinformatics skills and tooling
- literature and citation workflows
- academic writing and output pipelines
- network pharmacology and knowledge-graph exploration
- molecular docking, virtual screening, and drug-discovery automation

Workflow helpers such as saved plans, prompt loading, and memory should be
treated as support features for that domain core.

### Workflow and State

| Capability | Clean upstream already has it? | V1 has it? | Overlap level | Recommendation |
|---|---|---|---|---|
| heavy multi-phase workflow | yes, via `deepwork` | yes | high | extend existing `deepwork`; do not create parallel heavy-work command |
| structured spec/interview workflow | yes, via `interview` | yes | medium | prefer upstream `interview`; migrate only missing V1 behaviors if needed |
| saved-plan persistence | no | yes | none | good migration candidate |
| plan resume / execution handoff | no generic upstream support | yes | low | adapt V1 `start-work` concepts into existing upstream workflows, not as a duplicate planner stack |
| planner overlay / dedicated planner mode | no | yes | none | optional, but high-risk; do not migrate early |
| auto-review | no first-class engine | yes | low | do not port as-is; maybe use `@oracle` / `@council` patterns first |
| auto-continue | no first-class engine | yes | low | do not port as-is early |
| loop execution runtime | partial upstream `/loop` only | yes, full FSM | medium | avoid early duplication; decide whether to deepen upstream `/loop` or skip |
| session goal state | no | yes | none | reasonable medium-priority migration candidate |
| memory / preferences | no dedicated system | yes | none | good migration candidate |
| checkpoint persistence | no | yes | none | later-phase candidate |
| prompt-mode switching | no | yes | none | only migrate if prompt family complexity is actually needed |
| read specialist instructions without spawning | not present | yes | none | strong low-cost migration candidate |

### Runtime and Orchestration

| Capability | Clean upstream already has it? | V1 has it? | Overlap level | Recommendation |
|---|---|---|---|---|
| background task orchestration | yes | yes | very high | reuse upstream only |
| task/session reuse | yes | yes | very high | reuse upstream only |
| cancellation path | yes | yes | high | reuse upstream only |
| multiplexer pane/session handling | yes | yes | very high | reuse upstream only |
| MCP registry and per-agent MCP gating | yes | yes | high | reuse upstream only |
| foreground fallback | yes | partial analogs | medium | reuse upstream only |
| council runtime | yes | yes | high | reuse upstream only if retained |
| ACP bridge | yes | no comparable system | none | keep available as upstream capability |
| TUI snapshot / observability | yes | partial | medium | optional; no need to duplicate |

### Domain Packs and Resources

| Capability | Clean upstream already has it? | V1 has it? | Overlap level | Recommendation |
|---|---|---|---|---|
| small bundled skills | yes | yes | medium | reuse upstream installer/permission model |
| hidden on-demand pack loading | no | yes | none | good migration candidate |
| bioinformatics pack | no | yes | none | migrate as a hidden pack system, not as normal visible skills |
| academic tools pack | no | yes | none | strong early migration candidate |
| HTML template packs | no | yes | none | optional later migration |

## Do Not Duplicate

These surfaces already exist upstream and should be extended, not recreated:

- background job board and task/session reuse
- task cancellation path
- multiplexer lifecycle management
- MCP permission translation
- runtime preset/config layering
- foreground fallback model retry path
- apply_patch rescue logic
- existing workflow entrypoints like `deepwork`, `reflect`, `interview`, and `loop`

## Strong Early Migration Candidates

If the team wants the highest-value additions first, the strongest candidates are:

1. academic pack loading
2. bio pack loading infrastructure, with catalog/path cleanup first
3. literature and citation workflow restoration
4. network pharmacology and graph-driven workflow restoration
5. molecular docking / virtual screening / drug-discovery workflow restoration
6. saved-plan persistence, but only as a support layer for those domain workflows
7. user preferences memory
8. `load_agent_instructions`, if it proves useful as a support feature

## Important Clarification

If the current repo root shows `save_plan`, `load_plan`, or `list_plans`, that is
not evidence that the clean upstream release already had those features. Those
must be evaluated against the clean snapshot under
`Future/oh-my-opencode-slim-release-v2.1.0`, not against the current working
tree.

The same rule applies to agents: `deep-worker`, `prometheus`, `atlas`,
`bio-orchestrator`, and `chem-orchestrator` are V1-derived capabilities embedded
in the current mainline, not clean OMOS features.
