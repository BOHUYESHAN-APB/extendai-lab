# Skills

ExtendAI Lab keeps the visible bundled skill surface intentionally small.

This is part of the broader pruning work after forking from upstream
`oh-my-opencode-slim`. We are not carrying forward the full OMOS workflow skill
surface as the default user experience.

## Visible Bundled Skills

| Skill | Description | Assigned to by default |
|---|---|---|
| `simplify` | Behavior-preserving code simplification | `oracle` |
| `codemap` | Repository codemap generation | not auto-assigned in `0.1` |
| `clonedeps` | Local dependency source cloning | not auto-assigned in `0.1` |

## 0.1 Scope

The `0.1` release does not expose the hidden domain-pack runtime as part of the
default plugin surface.

The practical default is smaller:

- visible bundled skills stay minimal
- OpenCode native main agents remain in charge
- OMOS specialist subagents may use the visible bundled skills
- external capability is restored first through opt-in engineering and
  scientific MCPs rather than a new workflow layer

That means the default runtime does not automatically attach optional MCPs to
any specialist agent. Enabling them is an explicit configuration choice.

## Rule Of Thumb

Keep a skill visible only if it is a durable cross-domain support capability.

If a capability is large, domain-heavy, or only relevant for certain research
paths, it belongs in a hidden pack or a narrow tool flow instead of the default
bundle.
