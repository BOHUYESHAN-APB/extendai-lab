# Installation

## Status

ExtendAI Lab is currently documented as a local-development plugin fork, not as
a polished upstream-style installer product.

This repository was forked from upstream `oh-my-opencode-slim` and then pruned
heavily. Installation instructions here describe the maintained ExtendAI path,
not the old OMOS product docs.

## Local Development Install

1. Install dependencies:

```bash
bun install
```

2. Build the plugin:

```bash
bun run build
```

3. Point OpenCode at the local checkout in your OpenCode config:

```json
{
  "plugin": ["file:///absolute/path/to/extendai-lab"]
}
```

4. Start OpenCode normally.

## Current Expectations

- This repo is under active cleanup.
- Public docs are ExtendAI-owned.
- Some internal file names and compatibility paths still reflect earlier OMOS
  ancestry and are not yet the final public contract.

## Verification

Use these checks after local setup:

```bash
bun run lint
bun run typecheck
bun test
bun run build
bun run verify:release
bun run verify:host-smoke
```

`verify:host-smoke` packs the plugin, installs the current OpenCode host in an
isolated temporary directory, starts `opencode serve`, checks its health
endpoint, and fails on plugin-loading errors. GitHub Actions runs this sequence
on Linux, macOS, and Windows for pushes and pull requests.

The smoke baseline is pinned to `opencode-ai@1.4.3`, matching the plugin SDK
line used by this release. Set `OPENCODE_HOST_VERSION` to probe another host
version explicitly; host upgrades should be reviewed as compatibility changes
rather than entering CI through an unpinned `latest` dependency.
