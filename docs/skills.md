# Skills

ExtendAI Lab keeps the visible bundled skill surface intentionally small.

This is part of the broader pruning work after forking from upstream
`oh-my-opencode-slim`. We are not carrying forward the full OMOS workflow skill
surface as the default user experience.

## Visible Bundled Skills

| Skill | Description | Assigned to by default |
|---|---|---|
| `simplify` | Behavior-preserving code simplification | `oracle` |
| `codemap` | Repository codemap generation | `orchestrator` |
| `clonedeps` | Local dependency source cloning | `orchestrator` |

## Hidden Domain Packs

The long-term ExtendAI capability model is not a large visible skill catalog.

The important domain capability should load through hidden, query-driven packs,
such as:

- literature and citation support
- network pharmacology and graph workflows
- omics workflows
- docking and screening workflows
- writing and output workflows

Those packs should load by topic, profile, and session need rather than sitting
in the default visible skill list.

## Rule Of Thumb

Keep a skill visible only if it is a durable cross-domain support capability.

If a capability is large, domain-heavy, or only relevant for certain research
paths, it belongs in a hidden pack or a narrow tool flow instead of the default
bundle.
