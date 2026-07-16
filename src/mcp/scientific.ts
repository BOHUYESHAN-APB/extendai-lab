import type { LocalMcpConfig } from './types';

const LOCAL_MCP_STARTUP_TIMEOUT_MS = 120_000;

export const arxiv_mcp: LocalMcpConfig = {
  type: 'local',
  command: ['uvx', 'arxiv-mcp-server==0.5.0'],
  enabled: false,
  timeout: LOCAL_MCP_STARTUP_TIMEOUT_MS,
};

export const paper_search_mcp: LocalMcpConfig = {
  type: 'local',
  command: [
    'uvx',
    '--native-tls',
    '--from',
    'paper-search-mcp==0.1.4',
    'python',
    '-m',
    'paper_search_mcp.server',
  ],
  enabled: false,
  timeout: LOCAL_MCP_STARTUP_TIMEOUT_MS,
};

export const semantic_scholar_fastmcp: LocalMcpConfig = {
  type: 'local',
  command: [
    'uvx',
    '--native-tls',
    '--from',
    'semantic-scholar-fastmcp==0.1.2',
    'semantic-scholar-fastmcp',
  ],
  enabled: false,
  environment: {
    SEMANTIC_SCHOLAR_ENABLE_HTTP_BRIDGE: '0',
    UV_NO_PROGRESS: '1',
  },
  timeout: LOCAL_MCP_STARTUP_TIMEOUT_MS,
};
