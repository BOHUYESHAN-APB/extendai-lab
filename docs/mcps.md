# MCP Servers

ExtendAI Lab registers a curated first set of 11 MCP servers. Registration
means the server is supported by the plugin; it does not mean every local
process starts by default.

## Default MCPs

These three remote MCPs are enabled by default:

| MCP | Purpose |
|---|---|
| `websearch` | Web search through Exa or Tavily |
| `context7` | Current library and framework documentation |
| `gh_grep` | GitHub code search through grep.app |

## Optional Engineering MCPs

| MCP | Purpose | Runtime |
|---|---|---|
| `chrome_devtools_mcp` | Chrome inspection, debugging, performance, and network analysis | `npx` |
| `browser_puppeteer` | Legacy browser automation compatibility | `npx` |
| `deepwiki_mcp` | Repository architecture and code knowledge | remote |
| `open_websearch_mcp` | Multi-engine web search fallback | `npx` |
| `cua_driver` | Desktop mouse, keyboard, and screen automation | installed `cua-driver` command |

## Optional Scientific MCPs

| MCP | Purpose | Runtime |
|---|---|---|
| `arxiv_mcp` | arXiv search and paper analysis | `uvx` |
| `paper_search_mcp` | Multi-source academic paper search | `uvx` |
| `semantic_scholar_fastmcp` | Papers, authors, citations, and recommendations | `uvx` |

## Enabling Optional MCPs

Add built-in names to `enabled_mcps` in `extendai-lab.jsonc`:

```jsonc
{
  "enabled_mcps": [
    "chrome_devtools_mcp",
    "deepwiki_mcp",
    "semantic_scholar_fastmcp"
  ]
}
```

`disabled_mcps` takes precedence when the same name appears in both lists.

```jsonc
{
  "enabled_mcps": ["chrome_devtools_mcp"],
  "disabled_mcps": ["chrome_devtools_mcp"]
}
```

In this example, `chrome_devtools_mcp` is not registered.

User-defined MCP configuration in `opencode.json` takes precedence over the
plugin descriptor when both use the same name. Restart OpenCode after changing
MCP or plugin configuration.

OpenCode native agents can use enabled MCPs through OpenCode's normal MCP
permissions. Bundled specialist agents also need the MCP in their agent
allowlist. For example:

```jsonc
{
  "enabled_mcps": ["deepwiki_mcp"],
  "agents": {
    "librarian": {
      "mcps": ["websearch", "context7", "gh_grep", "deepwiki_mcp"]
    }
  }
}
```

## Local Requirements

- `browser_puppeteer`, `chrome_devtools_mcp`, and `open_websearch_mcp` require
  Node.js with `npx` available.
- The upstream Puppeteer MCP package is no longer maintained. Keep
  `browser_puppeteer` for compatibility and prefer `chrome_devtools_mcp` for
  new engineering workflows.
- Scientific MCPs require `uvx`.
- `cua_driver` requires a separate CUA Driver installation.
- Windows wraps npm-family commands with `cmd /c`; `uv` and `uvx` run directly.

See `THIRD_PARTY_NOTICES.md` for upstream projects, versions, and licenses.
