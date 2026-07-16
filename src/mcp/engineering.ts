import type { McpConfig } from './types';

const LOCAL_MCP_STARTUP_TIMEOUT_MS = 120_000;

export const browser_puppeteer: McpConfig = {
  type: 'local',
  command: ['npx', '-y', '@modelcontextprotocol/server-puppeteer@2025.5.12'],
  enabled: false,
  timeout: LOCAL_MCP_STARTUP_TIMEOUT_MS,
};

export const chrome_devtools_mcp: McpConfig = {
  type: 'local',
  command: ['npx', '-y', 'chrome-devtools-mcp@1.6.0'],
  enabled: false,
  timeout: LOCAL_MCP_STARTUP_TIMEOUT_MS,
};

export const deepwiki_mcp: McpConfig = {
  type: 'remote',
  url: 'https://mcp.deepwiki.com/mcp',
  enabled: false,
  oauth: false,
};

export const open_websearch_mcp: McpConfig = {
  type: 'local',
  command: ['npx', '-y', 'open-websearch@2.1.11'],
  enabled: false,
  environment: {
    MODE: 'stdio',
    DEFAULT_SEARCH_ENGINE: 'duckduckgo',
    ALLOWED_SEARCH_ENGINES: 'duckduckgo,bing,exa,brave,baidu,csdn,juejin',
    SEARCH_MODE: 'request',
  },
  timeout: LOCAL_MCP_STARTUP_TIMEOUT_MS,
};

export const cua_driver: McpConfig = {
  type: 'local',
  command: ['cua-driver', 'mcp'],
  enabled: false,
  timeout: LOCAL_MCP_STARTUP_TIMEOUT_MS,
};
