# Third-Party Notices

ExtendAI Lab registers descriptors for external MCP servers. Unless explicitly
stated otherwise, their implementation code is not bundled in this package;
the configured command or remote endpoint loads the external component at
runtime. Each component remains subject to its own license and service terms.

## Core Remote MCPs

| Component | Upstream or service | Terms |
|---|---|---|
| Exa web search | https://exa.ai | Proprietary service terms |
| Tavily web search | https://tavily.com | Proprietary service terms |
| Context7 | https://context7.com | Proprietary service terms |
| grep.app MCP | https://grep.app | Service terms apply |

## Engineering MCPs

| Component | Version | Upstream | License or terms |
|---|---:|---|---|
| MCP Puppeteer server | `2025.5.12` | https://github.com/modelcontextprotocol/servers | MIT package metadata; package is marked unsupported upstream |
| Chrome DevTools MCP | `1.6.0` | https://github.com/ChromeDevTools/chrome-devtools-mcp | Apache-2.0 |
| DeepWiki MCP | remote service | https://deepwiki.com | Proprietary service terms |
| Open WebSearch | `2.1.11` | https://github.com/Aas-ee/open-webSearch | Apache-2.0 |
| CUA Driver | user-installed | https://github.com/trycua/cua | MIT |

## Scientific MCPs

| Component | Version | Upstream | License or terms |
|---|---:|---|---|
| arXiv MCP Server | `0.5.0` | https://github.com/blazickjp/arxiv-mcp-server | Apache-2.0 |
| Paper Search MCP | `0.1.4` | https://github.com/openags/paper-search-mcp | MIT; external data-source terms also apply |
| Semantic Scholar FastMCP | `0.1.2` | https://github.com/zongmin-yu/semantic-scholar-fastmcp-mcp-server | MIT; Semantic Scholar API terms also apply |

## Distribution Boundary

The npm package contains MCP descriptors and command lines, not copies of the
listed MCP server implementations. Runtime package managers such as `npx` and
`uvx` download external software when an optional MCP is enabled. Users are
responsible for reviewing the applicable license, API, privacy, and service
terms before enabling a component.
