import { join, relative, resolve } from 'node:path';

const RESERVED_NAMES = new Set(['con', 'prn', 'aux', 'nul']);

export function getProjectPlansDir(workspaceRoot: string): string {
  return join(workspaceRoot, '.opencode', 'extendai-lab', 'plans');
}

export function normalizePlanName(name: string): string {
  const normalized = name
    .trim()
    .replace(/\.(md|markdown)$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!normalized || RESERVED_NAMES.has(normalized)) {
    throw new Error(`Invalid plan name: ${name}`);
  }

  return normalized;
}

export function resolvePlanPath(workspaceRoot: string, name: string): string {
  const plansDir = getProjectPlansDir(workspaceRoot);
  const planPath = resolve(plansDir, `${normalizePlanName(name)}.md`);
  const relativePath = relative(plansDir, planPath);

  if (relativePath.startsWith('..') || relativePath === '') {
    throw new Error(`Invalid plan path for name: ${name}`);
  }

  return planPath;
}

export function getPlanRelativePath(
  workspaceRoot: string,
  name: string,
): string {
  const normalized = normalizePlanName(name);
  const plansDir = getProjectPlansDir(workspaceRoot);
  return relative(workspaceRoot, join(plansDir, `${normalized}.md`)).replace(
    /\\/g,
    '/',
  );
}
