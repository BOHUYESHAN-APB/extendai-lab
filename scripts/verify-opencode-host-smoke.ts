import { spawn, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const distEntry = path.join(repoRoot, 'dist', 'index.js');
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const opencodeHostVersion = process.env.OPENCODE_HOST_VERSION ?? '1.4.3';

function fail(message: string): never {
  throw new Error(message);
}

function run(
  command: string,
  args: string[],
  options: { cwd?: string; env?: Record<string, string> } = {},
) {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? repoRoot,
    env: {
      ...process.env,
      ...options.env,
    },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  if (result.status !== 0) {
    const detail = [result.error?.message, result.stdout, result.stderr]
      .filter(Boolean)
      .join('\n');
    fail(
      `Command failed: ${command} ${args.join(' ')}${detail ? `\n${detail}` : ''}`,
    );
  }

  return result.stdout.trim();
}

function parsePackJson(output: string) {
  const start = output.indexOf('[');
  const end = output.lastIndexOf(']');

  if (start === -1 || end === -1 || end < start) {
    fail(`Could not locate npm pack JSON output:\n${output}`);
  }

  return JSON.parse(output.slice(start, end + 1)) as Array<{
    filename?: string;
  }>;
}

function packArtifact() {
  const output = run(npmCommand, ['pack', '--json', '--ignore-scripts']);
  const parsed = parsePackJson(output);
  const tarball = parsed[0]?.filename;
  if (!tarball) fail(`npm pack did not return a tarball filename:\n${output}`);
  return path.join(repoRoot, tarball);
}

async function getFreePort() {
  const server = createServer();
  return await new Promise<number>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close();
        reject(new Error('Failed to allocate free port'));
        return;
      }
      const { port } = address;
      server.close((error) => {
        if (error) reject(error);
        else resolve(port);
      });
    });
  });
}

async function waitForHealth(url: string, timeoutMs: number) {
  const deadline = Date.now() + timeoutMs;
  let lastError = 'health check did not succeed';

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(2_000),
      });
      if (response.ok) return;
      lastError = `health check returned ${response.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  fail(`OpenCode server did not become healthy: ${lastError}`);
}

function formatCapturedLogs(stdout: string, stderr: string): string {
  const combined = [stdout.trim(), stderr.trim()].filter(Boolean).join('\n');
  if (!combined) return 'No stdout/stderr captured.';

  const lines = combined.split(/\r?\n/);
  return lines.slice(-200).join('\n');
}

function readPluginLogs(logDir: string): string {
  if (!existsSync(logDir)) return 'No plugin log directory was created.';
  const logs = readdirSync(logDir)
    .filter((name) => name.endsWith('.log'))
    .flatMap((name) => readFileSync(path.join(logDir, name), 'utf8'))
    .join('\n')
    .trim();
  return logs || 'Plugin log files were empty.';
}

function hasExited(child: ReturnType<typeof spawn>): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

async function waitForExit(
  child: ReturnType<typeof spawn>,
  timeoutMs: number,
): Promise<boolean> {
  if (hasExited(child)) return true;

  return await new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => {
      child.off('exit', onExit);
      resolve(false);
    }, timeoutMs);
    const onExit = () => {
      clearTimeout(timer);
      child.off('exit', onExit);
      resolve(true);
    };
    child.once('exit', onExit);
    if (hasExited(child)) onExit();
  });
}

async function stopProcess(child: ReturnType<typeof spawn>) {
  if (hasExited(child)) return;

  if (process.platform === 'win32' && child.pid) {
    const result = spawnSync(
      'taskkill',
      ['/pid', String(child.pid), '/t', '/f'],
      {
        stdio: 'ignore',
      },
    );
    const exited = await waitForExit(child, 10_000);
    if (result.status !== 0 && !exited) {
      fail(`taskkill failed for OpenCode process ${child.pid}`);
    }
    if (!exited) {
      fail(`OpenCode process ${child.pid} did not exit after taskkill`);
    }
    return;
  }

  child.kill('SIGTERM');
  const exited = await waitForExit(child, 5000);

  if (!exited && !hasExited(child)) {
    child.kill('SIGKILL');
    if (!(await waitForExit(child, 5000))) {
      fail(`OpenCode process ${child.pid ?? 'unknown'} did not exit`);
    }
  }
}

function resolveInstalledOpenCodeBin(hostDir: string): string {
  const packageDir = path.join(hostDir, 'node_modules', 'opencode-ai');
  const packageJson = JSON.parse(
    readFileSync(path.join(packageDir, 'package.json'), 'utf8'),
  ) as { bin?: string | Record<string, string> };
  const relativeBin =
    typeof packageJson.bin === 'string'
      ? packageJson.bin
      : packageJson.bin?.opencode;
  if (!relativeBin) {
    fail('Installed opencode-ai package does not expose an opencode binary');
  }

  const executable = path.join(packageDir, relativeBin);
  if (!existsSync(executable)) {
    fail(`Expected installed OpenCode binary at ${executable}`);
  }
  return executable;
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) {
    fail(`${url} returned ${response.status}`);
  }
  return await response.json();
}

function assertPluginSurface(config: unknown): void {
  const resolvedConfig = config as {
    agent?: Record<string, unknown>;
  };
  if (!resolvedConfig.agent || !('librarian' in resolvedConfig.agent)) {
    fail('OpenCode config is missing the plugin librarian specialist');
  }
}

async function cleanupTempRoot(tempRoot: string): Promise<void> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      rmSync(tempRoot, { recursive: true, force: true });
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  throw lastError;
}

function assertNoPluginLoadErrors(logs: string) {
  const badPatterns = [
    /failed to load plugin/i,
    /cannot find module/i,
    /error=.*failed to load plugin/i,
  ];

  const match = badPatterns.find((pattern) => pattern.test(logs));
  if (!match) return;

  const relevantLines = logs
    .split(/\r?\n/)
    .filter((line) =>
      /plugin|failed to load|cannot find module|error=/i.test(line),
    )
    .slice(-20)
    .join('\n');

  fail(
    `OpenCode logs contain plugin load errors:${relevantLines ? `\n${relevantLines}` : ''}`,
  );
}

function omitOpencodeEnv(env: NodeJS.ProcessEnv) {
  return Object.fromEntries(
    Object.entries(env).filter(([key]) => !key.startsWith('OPENCODE_')),
  );
}

async function verifyHostSmoke(tarballPath: string) {
  const tempRoot = mkdtempSync(path.join(tmpdir(), 'omos-opencode-smoke-'));
  const homeDir = path.join(tempRoot, 'home');
  const configRoot = path.join(tempRoot, 'config');
  const configDir = path.join(configRoot, 'opencode');
  const cacheDir = path.join(tempRoot, 'cache');
  const dataDir = path.join(tempRoot, 'data');
  const appDataDir = path.join(homeDir, 'AppData', 'Roaming');
  const localAppDataDir = path.join(homeDir, 'AppData', 'Local');
  const pluginLogDir = path.join(tempRoot, 'plugin-logs');
  const hostDir = path.join(tempRoot, 'host');
  const pluginInstallDir = path.join(tempRoot, 'plugin-install');
  const workspaceDir = path.join(tempRoot, 'workspace');
  const projectConfigDir = path.join(workspaceDir, '.opencode');
  const tarballTarget = path.join(tempRoot, path.basename(tarballPath));
  const port = await getFreePort();
  const healthTimeoutMs = process.platform === 'darwin' ? 60_000 : 30_000;

  try {
    console.log('Packing plugin tarball into isolated test root...');
    copyFileSync(tarballPath, tarballTarget);

    for (const dir of [
      homeDir,
      configRoot,
      configDir,
      cacheDir,
      dataDir,
      appDataDir,
      localAppDataDir,
      pluginLogDir,
      hostDir,
      pluginInstallDir,
      workspaceDir,
      projectConfigDir,
    ]) {
      mkdirSync(dir, { recursive: true });
    }
    mkdirSync(path.join(workspaceDir, '.git'), { recursive: true });

    writeFileSync(
      path.join(hostDir, 'package.json'),
      JSON.stringify(
        { name: 'verify-opencode-host-smoke', private: true },
        null,
        2,
      ),
    );

    console.log(
      `Installing opencode-ai@${opencodeHostVersion} into isolated test root...`,
    );
    run(process.execPath, [`add`, `opencode-ai@${opencodeHostVersion}`], {
      cwd: hostDir,
    });
    const opencodeBin = resolveInstalledOpenCodeBin(hostDir);

    writeFileSync(
      path.join(pluginInstallDir, 'package.json'),
      JSON.stringify(
        {
          type: 'module',
          dependencies: {
            'extendai-lab': `file:${tarballTarget}`,
          },
        },
        null,
        2,
      ),
    );
    run(process.execPath, ['install'], { cwd: pluginInstallDir });

    for (const dependencyDir of [configDir, projectConfigDir]) {
      writeFileSync(
        path.join(dependencyDir, 'package.json'),
        JSON.stringify({
          private: true,
          dependencies: {
            '@opencode-ai/plugin': opencodeHostVersion,
          },
        }),
      );
      run(process.execPath, ['install'], { cwd: dependencyDir });
    }

    writeFileSync(
      path.join(configDir, 'extendai-lab.json'),
      JSON.stringify({
        disabled_mcps: [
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
        ],
      }),
    );
    const pluginEntry = path.join(
      pluginInstallDir,
      'node_modules',
      'extendai-lab',
      'dist',
      'index.js',
    );
    if (!existsSync(pluginEntry)) {
      fail(`Expected installed plugin entry at ${pluginEntry}`);
    }
    const projectPluginDir = path.join(projectConfigDir, 'plugins');
    mkdirSync(projectPluginDir, { recursive: true });
    writeFileSync(
      path.join(projectPluginDir, 'extendai-lab.js'),
      `export { default } from ${JSON.stringify(pathToFileURL(pluginEntry).href)};\n`,
    );

    const config = JSON.stringify({
      $schema: 'https://opencode.ai/config.json',
      autoupdate: false,
      share: 'disabled',
      snapshot: false,
    });

    const env = {
      HOME: homeDir,
      USERPROFILE: homeDir,
      APPDATA: appDataDir,
      LOCALAPPDATA: localAppDataDir,
      XDG_CONFIG_HOME: configRoot,
      XDG_CACHE_HOME: cacheDir,
      XDG_DATA_HOME: dataDir,
      OPENCODE_TEST_HOME: homeDir,
      OPENCODE_CONFIG_DIR: configDir,
      OPENCODE_CONFIG_CONTENT: config,
      OPENCODE_LOG_DIR: pluginLogDir,
      OPENCODE_DISABLE_AUTOUPDATE: 'true',
      OPENCODE_DISABLE_MODELS_FETCH: 'true',
      OPENCODE_DISABLE_DEFAULT_PLUGINS: 'true',
    };

    console.log('Starting opencode serve with packaged plugin...');
    const opencodeIsScript = readFileSync(opencodeBin)
      .subarray(0, 2)
      .equals(Buffer.from('#!'));
    const opencodeCommand = opencodeIsScript ? process.execPath : opencodeBin;
    const serveArgs = [
      'serve',
      '--print-logs',
      '--log-level',
      'DEBUG',
      '--hostname',
      '127.0.0.1',
      '--port',
      String(port),
    ];
    const child = spawn(
      opencodeCommand,
      opencodeIsScript ? [opencodeBin, ...serveArgs] : serveArgs,
      {
        cwd: workspaceDir,
        env: {
          ...omitOpencodeEnv(process.env),
          ...env,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );

    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr?.on('data', (chunk) => {
      stderr += String(chunk);
    });

    const exitPromise = new Promise<never>((_, reject) => {
      child.once('error', reject);
      child.once('exit', (code, signal) => {
        reject(
          new Error(
            `opencode serve exited before smoke test completed (code=${code}, signal=${signal})\n${stdout}\n${stderr}`,
          ),
        );
      });
    });

    try {
      await Promise.race([
        waitForHealth(
          `http://127.0.0.1:${port}/global/health`,
          healthTimeoutMs,
        ),
        exitPromise,
      ]);

      await new Promise((resolve) => setTimeout(resolve, 1500));
      assertNoPluginLoadErrors(`${stdout}\n${stderr}`);
      const directoryQuery = new URLSearchParams({
        directory: workspaceDir,
      });
      assertPluginSurface(
        await fetchJson(`http://127.0.0.1:${port}/config?${directoryQuery}`),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      fail(
        `${message}\nCaptured OpenCode logs:\n${formatCapturedLogs(stdout, stderr)}\nCaptured plugin logs:\n${readPluginLogs(pluginLogDir)}`,
      );
    } finally {
      await stopProcess(child);
    }
  } finally {
    await cleanupTempRoot(tempRoot);
  }
}

function cleanupTarball(tarballPath: string) {
  rmSync(tarballPath, { force: true });
}

async function main() {
  if (!existsSync(distEntry)) {
    fail(
      'dist/index.js is missing. Run `bun run build` before verify:host-smoke.',
    );
  }

  const tarballPath = packArtifact();
  try {
    await verifyHostSmoke(tarballPath);
  } finally {
    cleanupTarball(tarballPath);
  }

  console.log('OpenCode host smoke verification passed.');
}

await main();
process.exit(0);
