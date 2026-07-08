# ExtendAI Lab

ExtendAI Lab is a heavily pruned OpenCode plugin fork for research automation.

This repository was forked from upstream `oh-my-opencode-slim` (OMOS), then cut
back aggressively. We kept only the pieces that still help ExtendAI and are
removing the product layers that belonged to OMOS rather than to the long-term
ExtendAI core.

## What This Repository Is

This repository is the new mainline for ExtendAI Lab.

The current codebase uses an OMOS-derived plugin skeleton, but it is not trying
to preserve OMOS as a product. The working direction is:

- keep a small OpenCode plugin/runtime surface
- rely on OpenCode native `plan`, `build`, and `review` where possible
- keep agent roles mainly as permission boundaries
- restore ExtendAI domain capability in thin, targeted layers

## What We Kept From Upstream

Only the parts that still pay for themselves:

- plugin bootstrap and registration structure
- useful MCP and tool wiring patterns
- session and background-task support that still matches OpenCode
- selected hooks and runtime utilities that solve real host gaps

## What We Cut Or Are Cutting

We are not carrying upstream OMOS forward as-is.

The cleanup removes or de-emphasizes:

- workflow layers that duplicate native OpenCode behavior
- broad permanent agent and product surfaces that are not part of ExtendAI's
  actual core
- large user-facing documentation inherited from upstream OMOS
- product identity that still reads like OMOS instead of ExtendAI

## ExtendAI's Actual Core

The real product value is domain capability for research and computational
workflows, especially:

- bioinformatics skill packs
- literature retrieval and citation workflows
- academic writing and document outputs
- network pharmacology and knowledge-graph exploration
- molecular docking, virtual screening, and drug-discovery workflows
- automation that turns papers and databases into executable analysis

## Documentation Ownership

The public documentation in this repository is now ExtendAI-owned.

We are not preserving the upstream OMOS README/docs set as the active product
documentation. Upstream remains part of the lineage, but the README and `docs/`
tree now describe ExtendAI's own direction, cleanup rules, and domain roadmap.

Start here:

- [Docs Index](docs/README.md)
- [Installation](docs/installation.md)
- [Configuration](docs/configuration.md)
- [Skills](docs/skills.md)
- [Discovery Contract](docs/extendai-discovery-contract.md)
- [Core Cleanup](docs/extendai-core-cleanup.md)

## Current Status

The external identity cleanup is underway and the docs surface has been reset
toward ExtendAI.

Internal code still contains some legacy OMOS-era names and compatibility
assumptions. Those remaining pieces are being evaluated case by case so we keep
the useful substrate and discard the rest.

## Lineage

Previous work remains available as V1 references:

- `openagent-labforge`
- `openagent-labforge-bio`

These remain migration sources for domain packs and workflow ideas.

## License

This repository is licensed under GPL-3.0. See [LICENSE](LICENSE).
