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
bun test src/mcp/index.test.ts src/agents/index.test.ts
bun run build
```

If you are validating broader runtime behavior, inspect the current README and
the docs in this directory instead of relying on old OMOS setup guides.
