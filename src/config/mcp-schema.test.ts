import { describe, expect, test } from 'bun:test';
import { McpNameSchema, PluginConfigSchema } from './schema';

describe('MCP config schema', () => {
  test('defines the complete first MCP set', () => {
    expect(McpNameSchema.options).toEqual([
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
    ]);
  });

  test('accepts enabled_mcps from the built-in registry', () => {
    const result = PluginConfigSchema.safeParse({
      enabled_mcps: ['chrome_devtools_mcp', 'arxiv_mcp'],
    });

    expect(result.success).toBe(true);
  });

  test('rejects unknown enabled_mcps', () => {
    const result = PluginConfigSchema.safeParse({
      enabled_mcps: ['unknown_mcp'],
    });

    expect(result.success).toBe(false);
  });
});
