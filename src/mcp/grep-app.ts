import type { RemoteMcpConfig } from './types';

/**
 * grep.app - ultra-fast code search across GitHub repositories
 * @see https://grep.app
 */
export const gh_grep: RemoteMcpConfig = {
  type: 'remote',
  url: 'https://mcp.grep.app',
  enabled: true,
  oauth: false,
};
