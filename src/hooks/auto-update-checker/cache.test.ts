import { describe, expect, mock, spyOn, test } from 'bun:test';
import * as fs from 'node:fs';

// Mock logger to avoid noise
mock.module('../../utils/logger', () => ({
  log: mock(() => {}),
}));

mock.module('../../cli/config-manager', () => ({
  stripJsonComments: (s: string) => s,
  getOpenCodeConfigPaths: () => [
    '/mock/config/opencode.json',
    '/mock/config/opencode.jsonc',
  ],
}));

// Cache buster for dynamic imports
let importCounter = 0;

function normalizePath(p: string): string {
  return p.replaceAll('\\', '/');
}

describe('auto-update-checker/cache', () => {
  describe('resolveInstallContext', () => {
    test('detects OpenCode packages install root from runtime package path', async () => {
      const existsSpy = spyOn(fs, 'existsSync').mockImplementation(
        (p: string) =>
          normalizePath(p) ===
          '/home/user/.cache/opencode/packages/extendai-lab@latest/package.json',
      );
      const { resolveInstallContext } = await import(
        `./cache?test=${importCounter++}`
      );

      const context = resolveInstallContext(
        '/home/user/.cache/opencode/packages/extendai-lab@latest/node_modules/extendai-lab/package.json',
      );

      expect(
        context && {
          installDir: normalizePath(context.installDir),
          packageJsonPath: normalizePath(context.packageJsonPath),
        },
      ).toEqual({
        installDir: '/home/user/.cache/opencode/packages/extendai-lab@latest',
        packageJsonPath:
          '/home/user/.cache/opencode/packages/extendai-lab@latest/package.json',
      });

      existsSpy.mockRestore();
    });

    test('does not fall back to legacy cache when runtime path is active but wrapper root is invalid', async () => {
      const existsSpy = spyOn(fs, 'existsSync').mockImplementation(() => false);
      const { resolveInstallContext } = await import(
        `./cache?test=${importCounter++}`
      );

      const context = resolveInstallContext(
        '/home/user/.cache/opencode/packages/extendai-lab@latest/node_modules/extendai-lab/package.json',
      );

      expect(context).toBeNull();

      existsSpy.mockRestore();
    });
  });

  describe('preparePackageUpdate', () => {
    test('returns null when no install context is available', async () => {
      const existsSpy = spyOn(fs, 'existsSync').mockReturnValue(false);
      const { preparePackageUpdate } = await import(
        `./cache?test=${importCounter++}`
      );

      const result = preparePackageUpdate('1.0.1');
      expect(result).toBeNull();

      existsSpy.mockRestore();
    });

    test('updates packages wrapper dependency and removes installed package', async () => {
      const existsSpy = spyOn(fs, 'existsSync').mockImplementation(
        (p: string) =>
          normalizePath(p) ===
            '/home/user/.cache/opencode/packages/extendai-lab@latest/package.json' ||
          normalizePath(p) ===
            '/home/user/.cache/opencode/packages/extendai-lab@latest/node_modules/extendai-lab',
      );
      const readSpy = spyOn(fs, 'readFileSync').mockImplementation(
        (p: string) => {
          if (
            normalizePath(p) ===
            '/home/user/.cache/opencode/packages/extendai-lab@latest/package.json'
          ) {
            return JSON.stringify({
              dependencies: {
                'extendai-lab': '0.9.1',
              },
            });
          }
          return '';
        },
      );
      const writtenData: string[] = [];
      const writeSpy = spyOn(fs, 'writeFileSync').mockImplementation(
        (_path: string, data: string) => {
          writtenData.push(data);
        },
      );
      const rmSyncSpy = spyOn(fs, 'rmSync').mockReturnValue(undefined);
      const { preparePackageUpdate } = await import(
        `./cache?test=${importCounter++}`
      );

      const result = preparePackageUpdate(
        '0.9.11',
        'extendai-lab',
        '/home/user/.cache/opencode/packages/extendai-lab@latest/node_modules/extendai-lab/package.json',
      );

      expect(normalizePath(result ?? '')).toBe(
        '/home/user/.cache/opencode/packages/extendai-lab@latest',
      );
      expect(normalizePath(String(rmSyncSpy.mock.calls[0]?.[0]))).toBe(
        '/home/user/.cache/opencode/packages/extendai-lab@latest/node_modules/extendai-lab',
      );
      expect(rmSyncSpy.mock.calls[0]?.[1]).toEqual({
        recursive: true,
        force: true,
      });
      expect(writtenData.length).toBeGreaterThan(0);
      expect(JSON.parse(writtenData[0])).toEqual({
        dependencies: {
          'extendai-lab': '0.9.11',
        },
      });

      existsSpy.mockRestore();
      readSpy.mockRestore();
      writeSpy.mockRestore();
      rmSyncSpy.mockRestore();
    });

    test('keeps working when dependency is already on target version', async () => {
      const existsSpy = spyOn(fs, 'existsSync').mockImplementation(
        (p: string) =>
          normalizePath(p).endsWith('/opencode/package.json') ||
          normalizePath(p).endsWith('/opencode/node_modules/extendai-lab'),
      );
      const readSpy = spyOn(fs, 'readFileSync').mockReturnValue(
        JSON.stringify({
          dependencies: {
            'extendai-lab': '1.0.1',
          },
        }),
      );
      const writeSpy = spyOn(fs, 'writeFileSync').mockImplementation(() => {});
      const rmSyncSpy = spyOn(fs, 'rmSync').mockReturnValue(undefined);
      const { preparePackageUpdate } = await import(
        `./cache?test=${importCounter++}`
      );

      const result = preparePackageUpdate('1.0.1', 'extendai-lab', null);

      expect(normalizePath(result ?? '').endsWith('/opencode')).toBe(true);
      expect(writeSpy).not.toHaveBeenCalled();
      expect(rmSyncSpy).toHaveBeenCalled();

      existsSpy.mockRestore();
      readSpy.mockRestore();
      writeSpy.mockRestore();
      rmSyncSpy.mockRestore();
    });
  });
});
