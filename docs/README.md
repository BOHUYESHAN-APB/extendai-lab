# ExtendAI Docs

This documentation set belongs to ExtendAI Lab.

It replaces the upstream OMOS documentation as the active public description of
this repository. Upstream lineage still matters, but the README and `docs/`
tree should describe ExtendAI's own product direction, cleanup decisions, and
domain roadmap.

## What This Docs Set Covers

- current repository identity
- local development and installation from this fork
- configuration stance during cleanup
- active bundled skills plus the reduced `0.1` runtime surface
- architecture, cleanup, and migration decisions

## Reading Order

- [Current Architecture](current-architecture.md)
- [Installation](installation.md)
- [Configuration](configuration.md)
- [MCP Servers](mcps.md)
- [Skills](skills.md)
- [Scientific Publication Contract](scientific-publication-contract.md)
- [Release](release.md)
- [ExtendAI Core Cleanup](extendai-core-cleanup.md)
- [ExtendAI Domain Core](extendai-domain-core.md)
- [ExtendAI Discovery Contract](extendai-discovery-contract.md)
- [ExtendAI 2.0 Rebase Plan](extendai-2.0-rebase-plan.md)
- [ExtendAI 2.0 Codebase Assessment](extendai-2.0-codebase-assessment.md)
- [ExtendAI Upstream vs V1 Matrix](extendai-upstream-vs-v1-matrix.md)

## Documentation Rules

- Do not restore upstream OMOS docs as the active product docs.
- Mention the fork lineage explicitly when it matters.
- Describe what ExtendAI kept, what it cut, and why.
- Treat legacy OMOS-era config names and product surfaces as implementation
  residue unless they are deliberately retained.
- Treat V1-derived capability as migration material, not as an automatic part of
  the `0.1` default runtime.
