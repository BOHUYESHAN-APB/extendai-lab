import { describe, expect, test } from 'bun:test';
import { createBuiltinMcps, mergeMcpConfigs } from './index';

const EXPECTED_MCP_NAMES = [
  'websearch',
  'context7',
  'gh_grep',
  'browser_puppeteer',
  'chrome_devtools_mcp',
  'deepwiki_mcp',
  'open_websearch_mcp',
  'cua_driver',
  'arxiv_mcp',
  'paper_search_mcp',
  'semantic_scholar_fastmcp',
] as const;

const DEFAULT_ENABLED_MCP_NAMES = ['websearch', 'context7', 'gh_grep'];

describe('createBuiltinMcps', () => {
  test('registers the complete first MCP set', () => {
    expect(Object.keys(createBuiltinMcps())).toEqual(EXPECTED_MCP_NAMES);
  });

  test('enables only the three core MCPs by default', () => {
    const mcps = createBuiltinMcps();
    const enabledNames = Object.entries(mcps)
      .filter(([, config]) => config.enabled !== false)
      .map(([name]) => name);

    expect(enabledNames).toEqual(DEFAULT_ENABLED_MCP_NAMES);
  });

  test('enables optional MCPs explicitly', () => {
    const mcps = createBuiltinMcps(
      [],
      ['chrome_devtools_mcp', 'semantic_scholar_fastmcp'],
    );

    expect(mcps.chrome_devtools_mcp?.enabled).toBe(true);
    expect(mcps.semantic_scholar_fastmcp?.enabled).toBe(true);
    expect(mcps.browser_puppeteer?.enabled).toBe(false);
  });

  test('gives disabled_mcps precedence over enabled_mcps', () => {
    const mcps = createBuiltinMcps(
      ['chrome_devtools_mcp'],
      ['chrome_devtools_mcp'],
    );

    expect(mcps.chrome_devtools_mcp).toBeUndefined();
  });

  test('excludes all selected MCPs', () => {
    const mcps = createBuiltinMcps(EXPECTED_MCP_NAMES);

    expect(Object.keys(mcps)).toEqual([]);
  });

  test('ignores unknown names in disabled_mcps', () => {
    const mcps = createBuiltinMcps(['unknown_mcp']);

    expect(Object.keys(mcps)).toEqual(EXPECTED_MCP_NAMES);
  });

  test('uses the configured websearch provider', () => {
    const originalKey = process.env.TAVILY_API_KEY;
    process.env.TAVILY_API_KEY = 'test-key';

    try {
      const mcps = createBuiltinMcps([], [], { provider: 'tavily' });

      expect(
        mcps.websearch && 'url' in mcps.websearch && mcps.websearch.url,
      ).toBe('https://mcp.tavily.com/mcp/');
    } finally {
      if (originalKey === undefined) {
        delete process.env.TAVILY_API_KEY;
      } else {
        process.env.TAVILY_API_KEY = originalKey;
      }
    }
  });

  test('defers missing Tavily credentials until the MCP is used', () => {
    const originalKey = process.env.TAVILY_API_KEY;
    delete process.env.TAVILY_API_KEY;

    try {
      const mcps = createBuiltinMcps([], [], { provider: 'tavily' });

      expect(
        mcps.websearch && 'headers' in mcps.websearch && mcps.websearch.headers,
      ).toBeUndefined();
    } finally {
      if (originalKey !== undefined) {
        process.env.TAVILY_API_KEY = originalKey;
      }
    }
  });
});

describe('mergeMcpConfigs', () => {
  test('preserves user configuration for a built-in MCP name', () => {
    const merged = mergeMcpConfigs(
      {
        chrome_devtools_mcp: {
          type: 'local',
          command: ['npx', '-y', 'chrome-devtools-mcp@1.6.0'],
          enabled: false,
        },
      },
      {
        chrome_devtools_mcp: {
          type: 'remote',
          url: 'https://example.com/mcp',
          enabled: true,
        },
      },
    );

    expect(merged.chrome_devtools_mcp).toEqual({
      type: 'remote',
      url: 'https://example.com/mcp',
      enabled: true,
    });
  });
});
