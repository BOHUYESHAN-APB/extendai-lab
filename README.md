# ExtendAI Lab

ExtendAI Lab is a reduced OpenCode integration and extension runtime.

This repository uses a pruned `oh-my-opencode-slim` (OMOS) runtime skeleton and
selectively integrates capabilities from `Future/extendai-lab-v1`. OMOS provides
the host integration substrate; V1 provides proven ExtendAI agents, workflows,
and domain assets.

## What This Repository Is

This repository is the new mainline for ExtendAI Lab. Its first development
priority is a strict OpenCode host adapter plus an ExtendAI-owned extension
runtime that later business plugins can consume.

Internal extensions are discovered outside OpenCode's own plugin directories,
use an ExtendAI-specific manifest and lifecycle, and do not import OpenCode SDK
types directly. See [Extension Runtime](docs/extension-runtime.md).

The default OpenCode plugin now starts the local extension runtime with a
workspace-scoped SQLite scheduler. It discovers internal extensions, forwards
OpenCode events, materializes interval and cron triggers, and executes queued
work in isolated OpenCode sessions.

The `0.1` release uses an OMOS-derived plugin skeleton without adopting OMOS as
the product identity. The release direction is:

- keep a small OpenCode plugin/runtime surface
- keep OpenCode native `plan`, `build`, `explore`, and `general` as normal
  defaults
- do not register plugin primary agents in the default runtime
- keep only a minimal OMOS specialist surface: `explorer`, `librarian`,
  `oracle`, `designer`, and `fixer`
- keep three core MCPs enabled by default while registering engineering and
  scientific MCPs as opt-in additions

Default runtime surface in `0.1`:

- the plugin contributes no main agents; OpenCode native `build`, `plan`,
  `explore`, and `general` remain the visible main-agent surface
- OMOS specialist subagents for exploration, literature, review, design, and
  fixes
- built-in MCPs: `websearch`, `context7`, `gh_grep`
- opt-in engineering MCPs: `chrome_devtools_mcp`, `browser_puppeteer`,
  `deepwiki_mcp`, `open_websearch_mcp`, `cua_driver`
- opt-in scientific MCPs available in config: `semantic_scholar_fastmcp`,
  `arxiv_mcp`, `paper_search_mcp`
- default plugin tools: `webfetch`, `ast_grep_search`, `ast_grep_replace`,
  `extendai_extensions`, `extendai_run`, `extendai_run_status`,
  `extendai_cancel_run`, and optional `acp_run` when ACP agents are configured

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

This cleanup does not require deleting legacy code immediately. `0.1` focuses on
what the plugin actually registers and exposes by default.

## Development Priority

The current order is:

- isolate OpenCode SDK, hook, event, tool, and configuration contracts behind a
  narrow adapter
- provide independent global and project extension discovery
- provide deterministic activation, event routing, and lifecycle cleanup
- add durable trigger and scheduler infrastructure behind storage interfaces
- use SQLite during local development and PostgreSQL for production
  coordination
- build research and other business plugins on top of that runtime

## Retained Domain Capabilities

The repository retains domain capability for later research and computational
plugins, especially:

- bioinformatics skill packs
- literature retrieval and citation workflows
- academic writing and document outputs
- network pharmacology and knowledge-graph exploration
- molecular docking, virtual screening, and drug-discovery workflows
- automation that turns papers and databases into executable analysis

These capabilities are not the first implementation priority. They remain
migration material while the host adapter and extension runtime are stabilized.

## Documentation Ownership

The public documentation in this repository is now ExtendAI-owned.

We are not preserving the upstream OMOS README/docs set as the active product
documentation. Upstream remains part of the lineage, but the README and `docs/`
tree now describe ExtendAI's own direction, cleanup rules, and domain roadmap.

Start here:

- [Docs Index](docs/README.md)
- [Current Architecture](docs/current-architecture.md)
- [Installation](docs/installation.md)
- [Configuration](docs/configuration.md)
- [Skills](docs/skills.md)
- [Discovery Contract](docs/extendai-discovery-contract.md)
- [Core Cleanup](docs/extendai-core-cleanup.md)

## Current Status

The external identity cleanup is underway and the docs surface has been reset
toward ExtendAI.

The `0.1` release trims the runtime toward native OpenCode primaries plus a
minimal plugin specialist/MCP layer. Larger OMOS and V1 workflow surfaces remain
repository material, not default runtime behavior.

## Lineage

The previous implementation is available at `Future/extendai-lab-v1`. It is the
authoritative migration source for V1 agents, domain packs, and workflow
behavior. Clean OMOS references remain under `Future/oh-my-opencode-slim*`.

`Future/oh-my-openagent` is a secondary reference for specific workflow details,
not a baseline to merge wholesale. Its heavier hook/tool/product surface is
adopted only when a concrete ExtendAI need survives the architecture admission
rules in [Current Architecture](docs/current-architecture.md).

## License

This repository is licensed under GPL-3.0. See [LICENSE](LICENSE).
