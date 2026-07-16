# Configuration

## Configuration Stance

ExtendAI Lab is intentionally moving away from a large OMOS-style product
configuration surface.

The preferred direction is:

- OpenCode-native rules and instructions first
- a smaller plugin/runtime surface
- fewer permanent workflow toggles
- opt-in engineering and scientific MCPs added selectively

## What Is Stable Enough To Rely On

- repository `AGENTS.md` for project-wide rules
- OpenCode's own config and plugin loading model
- a reduced bundled skill surface
- a minimal OMOS specialist-agent surface
- a three-MCP default plus opt-in engineering and scientific MCPs

## What Is Not A Long-Term Public Contract

Do not treat OMOS-era breadth as the target configuration model.

Examples of unstable or cleanup-phase surfaces include:

- broad workflow command layers
- unselected upstream product personas that are not part of the current
  architecture contract
- legacy config naming residue still present in parts of the implementation
- inherited preset and companion behavior that no longer describes the intended
  ExtendAI surface

## Current Configuration Priorities

When making changes, prioritize these axes:

- agent permission boundaries
- essential MCP and tool registration
- minimal bundled skills
- a small agent registration surface

### 0.1 Default Surface

The default registered runtime in `0.1` is intentionally small:

- no plugin primary agents
- minimal specialist agents only
- built-in MCPs: `websearch`, `context7`, `gh_grep`
- optional engineering and scientific MCPs registered but disabled by default
- default tools: `webfetch`, `ast_grep_search`, `ast_grep_replace`, plus
  optional `acp_run`
- no default registration of the repository's scientific run tools

### MCP Enablement

Use `enabled_mcps` to start optional built-in MCPs:

```jsonc
{
  "enabled_mcps": [
    "chrome_devtools_mcp",
    "deepwiki_mcp",
    "arxiv_mcp"
  ]
}
```

Use `disabled_mcps` to remove a built-in MCP completely. Disablement takes
precedence when a name appears in both lists. See [MCP Servers](mcps.md) for the
complete 11-server registry and local runtime requirements.

## Practical Rule

If a configuration knob exists only because OMOS exposed it, and it does not
improve the ExtendAI domain core, it should be treated as removable.

This rule still does not apply automatically to V1-derived scientific MCPs or
other genuinely differentiated capability layers. Determine source and current
ownership before proposing removal.
