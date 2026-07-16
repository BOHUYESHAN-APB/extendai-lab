import type { McpName, WebsearchConfig } from '../config';
import { normalizeLocalMcpCommand } from '../utils/mcp-command-normalizer';
import { context7 } from './context7';
import {
  browser_puppeteer,
  chrome_devtools_mcp,
  cua_driver,
  deepwiki_mcp,
  open_websearch_mcp,
} from './engineering';
import { gh_grep } from './grep-app';
import {
  arxiv_mcp,
  paper_search_mcp,
  semantic_scholar_fastmcp,
} from './scientific';
import type { McpConfig } from './types';
import { createWebsearchConfig, websearch } from './websearch';

export type { LocalMcpConfig, McpConfig, RemoteMcpConfig } from './types';

const allBuiltinMcps: Record<McpName, McpConfig> = {
  websearch,
  context7,
  gh_grep,
  browser_puppeteer,
  chrome_devtools_mcp,
  deepwiki_mcp,
  open_websearch_mcp,
  cua_driver,
  arxiv_mcp,
  paper_search_mcp,
  semantic_scholar_fastmcp,
};

/**
 * Creates MCP configurations, excluding disabled ones.
 * Accepts an optional websearchConfig to override the default Exa provider.
 */
export function createBuiltinMcps(
  disabledMcps: readonly string[] = [],
  enabledMcps: readonly string[] = [],
  websearchConfig?: WebsearchConfig,
): Record<string, McpConfig> {
  const disabledSet = new Set(disabledMcps);
  const enabledSet = new Set(enabledMcps);
  const mcps: Record<string, McpConfig> = {};

  for (const [name, builtin] of Object.entries(allBuiltinMcps)) {
    if (disabledSet.has(name)) {
      continue;
    }

    const enabledConfig = enabledSet.has(name)
      ? { ...builtin, enabled: true }
      : builtin;
    mcps[name] =
      enabledConfig.type === 'local'
        ? {
            ...enabledConfig,
            command: normalizeLocalMcpCommand(enabledConfig.command),
          }
        : enabledConfig;
  }

  // Override websearch with user-configured provider (default: Exa)
  if (!disabledSet.has('websearch')) {
    mcps.websearch = createWebsearchConfig(websearchConfig);
  }

  return mcps;
}

export function mergeMcpConfigs(
  builtinMcps: Record<string, unknown>,
  configuredMcps: Record<string, unknown> | undefined,
): Record<string, unknown> {
  return {
    ...builtinMcps,
    ...configuredMcps,
  };
}
