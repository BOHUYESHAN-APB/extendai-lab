/// <reference types="bun-types" />

import { describe, expect, test } from 'bun:test';
import { generateLiteConfig, MODEL_MAPPINGS } from './providers';

describe('providers', () => {
  test('MODEL_MAPPINGS includes supported providers', () => {
    const keys = Object.keys(MODEL_MAPPINGS);
    expect(keys.sort()).toEqual([
      'copilot',
      'kimi',
      'openai',
      'opencode-go',
      'zai-plan',
    ]);
  });

  test('generateLiteConfig defaults to openai and includes generated presets', () => {
    const config = generateLiteConfig({
      hasTmux: false,
      installCustomSkills: false,
      backgroundSubagents: 'no',
      reset: false,
    });

    expect(config.$schema).toBe(
      'https://unpkg.com/extendai-lab@latest/extendai-lab.schema.json',
    );
    expect(config.preset).toBe('openai');
    expect((config.presets as any)['opencode-go']).toBeDefined();
    const agents = (config.presets as any).openai;
    expect(agents).toBeDefined();
    expect(agents.orchestrator).toBeUndefined();
    expect(agents.fixer.model).toBe('openai/gpt-5.5');
    expect(agents.fixer.variant).toBe('low');
  });

  test('generateLiteConfig uses correct OpenAI models', () => {
    const config = generateLiteConfig({
      hasTmux: false,
      installCustomSkills: false,
      backgroundSubagents: 'no',
      reset: false,
    });

    const agents = (config.presets as any).openai;
    expect(agents.oracle.model).toBe('openai/gpt-5.5');
    expect(agents.oracle.variant).toBe('high');
    expect(agents.librarian.model).toBe('openai/gpt-5.4-mini');
    expect(agents.librarian.variant).toBe('low');
    expect(agents.explorer.model).toBe('openai/gpt-5.4-mini');
    expect(agents.explorer.variant).toBe('low');
    expect(agents.designer.model).toBe('openai/gpt-5.4-mini');
    expect(agents.designer.variant).toBe('medium');
  });

  test('generateLiteConfig can set opencode-go as active preset', () => {
    const config = generateLiteConfig({
      hasTmux: false,
      installCustomSkills: false,
      preset: 'opencode-go',
      backgroundSubagents: 'no',
      reset: false,
    });

    expect(config.preset).toBe('opencode-go');
    expect((config.presets as any).openai).toBeDefined();
    const agents = (config.presets as any)['opencode-go'];
    expect(agents).toBeDefined();
    expect(agents.orchestrator).toBeUndefined();
    expect(agents.oracle.model).toBe('opencode-go/qwen3.7-max');
    expect(agents.oracle.variant).toBe('max');
    expect(agents.council).toBeUndefined();
    expect(agents.librarian.model).toBe('opencode-go/deepseek-v4-flash');
    expect(agents.explorer.model).toBe('opencode-go/deepseek-v4-flash');
    expect(agents.designer.model).toBe('opencode-go/kimi-k2.7-code');
    expect(agents.fixer.model).toBe('opencode-go/deepseek-v4-flash');
    expect(agents.fixer.variant).toBe('high');
    expect(agents.observer).toBeUndefined();
  });

  test('generateLiteConfig rejects unsupported preset', () => {
    expect(() =>
      generateLiteConfig({
        hasTmux: false,
        installCustomSkills: false,
        preset: 'not-real',
        backgroundSubagents: 'no',
        reset: false,
      }),
    ).toThrow('Unsupported preset "not-real"');
  });

  test('generateLiteConfig rejects non-generated model mappings as active presets', () => {
    expect(() =>
      generateLiteConfig({
        hasTmux: false,
        installCustomSkills: false,
        preset: 'kimi',
        backgroundSubagents: 'no',
        reset: false,
      }),
    ).toThrow('Unsupported preset "kimi"');
  });

  test('generateLiteConfig rejects inherited property names as presets', () => {
    expect(() =>
      generateLiteConfig({
        hasTmux: false,
        installCustomSkills: false,
        preset: 'toString',
        backgroundSubagents: 'no',
        reset: false,
      }),
    ).toThrow('Unsupported preset "toString"');
  });

  test('generateLiteConfig does not write tmux defaults in 0.1', () => {
    const config = generateLiteConfig({
      hasTmux: true,
      installCustomSkills: false,
      backgroundSubagents: 'no',
      reset: false,
    });

    expect(config.tmux).toBeUndefined();
  });

  test('generateLiteConfig does not include companion defaults', () => {
    const configYes = generateLiteConfig({
      hasTmux: false,
      installCustomSkills: false,
      backgroundSubagents: 'no',
      reset: false,
    });
    expect(configYes.companion).toBeUndefined();

    const configOmitted = generateLiteConfig({
      hasTmux: false,
      installCustomSkills: false,
      backgroundSubagents: 'no',
      reset: false,
    });
    expect(configOmitted.companion).toBeUndefined();
  });

  test('generateLiteConfig includes default skills', () => {
    const config = generateLiteConfig({
      hasTmux: false,
      installCustomSkills: false,
      backgroundSubagents: 'no',
      reset: false,
    });

    const agents = (config.presets as any).openai;
    // Oracle should have bundled simplify
    expect(agents.oracle.skills).toContain('simplify');

    // Explorer should get codemap in the minimal 0.1 runtime
    expect(agents.explorer.skills).toContain('codemap');

    // Librarian should get clonedeps in the minimal 0.1 runtime
    expect(agents.librarian.skills).toContain('clonedeps');

    // Designer should have no bundled skills by default
    expect(agents.designer.skills).toEqual([]);

    // Fixer should have no bundled skills by default
    expect(agents.fixer.skills).toEqual([]);
  });

  test('generateLiteConfig includes mcps field', () => {
    const config = generateLiteConfig({
      hasTmux: false,
      installCustomSkills: false,
      backgroundSubagents: 'no',
      reset: false,
    });

    const agents = (config.presets as any).openai;
    expect(agents.oracle.mcps).toBeDefined();
    expect(Array.isArray(agents.oracle.mcps)).toBe(true);
    expect(agents.librarian.mcps).toBeDefined();
    expect(Array.isArray(agents.librarian.mcps)).toBe(true);
  });

  test('generateLiteConfig openai includes correct mcps', () => {
    const config = generateLiteConfig({
      hasTmux: false,
      installCustomSkills: false,
      backgroundSubagents: 'no',
      reset: false,
    });

    const agents = (config.presets as any).openai;
    expect(agents.oracle.mcps).toEqual([]);
    expect(agents.librarian.mcps).toContain('websearch');
    expect(agents.librarian.mcps).toContain('context7');
    expect(agents.librarian.mcps).toContain('gh_grep');
    expect(agents.designer.mcps).toEqual([]);
  });
});
