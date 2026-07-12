import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import {
  getPlanRelativePath,
  getProjectPlansDir,
  normalizePlanName,
  resolvePlanPath,
} from './paths';
import type {
  LoadPlanResult,
  PlanFile,
  PlanProgress,
  SavePlanInput,
  SavePlanResult,
} from './types';

const CHECKBOX_PATTERN = /^- \[( |x|X)\] (.+)$/;
const STRUCTURED_TASK_PATTERN = /^(?:\d+\.|F\d+\.)\s+/;
const COUNTED_SECTIONS = /^##\s+(?:TODOs|Final\s+Verification\s+Wave)\s*$/;
const ANY_HEADING = /^##\s+/;

export {
  getPlanRelativePath,
  getProjectPlansDir,
  normalizePlanName,
  resolvePlanPath,
};

export function savePlan(input: SavePlanInput): SavePlanResult {
  let name: string;
  let planPath: string;
  try {
    name = normalizePlanName(input.name);
    planPath = resolvePlanPath(input.workspaceRoot, name);
  } catch (error) {
    return {
      ok: false,
      code: 'invalid-name',
      message: error instanceof Error ? error.message : 'Invalid plan name',
    };
  }

  const exists = existsSync(planPath);
  if (exists && input.overwrite !== true) {
    return {
      ok: false,
      code: 'already-exists',
      message: `Plan already exists: ${getPlanRelativePath(input.workspaceRoot, name)}`,
      path: planPath,
    };
  }

  try {
    mkdirSync(dirname(planPath), { recursive: true });
    const tempPath = `${planPath}.${process.pid}.${Date.now()}.tmp`;
    const content = input.content.endsWith('\n')
      ? input.content
      : `${input.content}\n`;
    writeFileSync(tempPath, content, 'utf8');
    renameSync(tempPath, planPath);

    return {
      ok: true,
      name,
      path: planPath,
      relativePath: getPlanRelativePath(input.workspaceRoot, name),
      bytes: Buffer.byteLength(content, 'utf8'),
      overwritten: exists,
      savedAt: new Date().toISOString(),
    };
  } catch (error) {
    return {
      ok: false,
      code: 'write-failed',
      message: error instanceof Error ? error.message : 'Failed to write plan',
      path: planPath,
    };
  }
}

export function loadPlan(
  workspaceRoot: string,
  query?: string,
): LoadPlanResult {
  const plan = findPlanFile(workspaceRoot, query);
  if (!plan) {
    return {
      ok: false,
      code: 'not-found',
      message: query ? `Plan not found: ${query}` : 'No plans found',
    };
  }

  try {
    const content = readFileSync(plan.path, 'utf8');
    return {
      ok: true,
      plan: {
        ...plan,
        content,
      },
    };
  } catch (error) {
    return {
      ok: false,
      code: 'read-failed',
      message: error instanceof Error ? error.message : 'Failed to read plan',
    };
  }
}

export function listPlans(workspaceRoot: string): PlanFile[] {
  const plansDir = getProjectPlansDir(workspaceRoot);
  if (!existsSync(plansDir)) {
    return [];
  }

  const plans: PlanFile[] = [];
  for (const entry of readdirSync(plansDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) {
      continue;
    }

    const planPath = resolve(plansDir, entry.name);
    const stats = statSync(planPath);
    const content = readFileSync(planPath, 'utf8');
    plans.push({
      name: planNameFromPath(planPath),
      path: planPath,
      relativePath: getPlanRelativePath(
        workspaceRoot,
        planNameFromPath(planPath),
      ),
      modifiedAt: stats.mtime.toISOString(),
      progress: getPlanProgress(content),
      description: extractPlanDescription(content),
    });
  }

  return plans.sort((left, right) => {
    const modifiedCompare = right.modifiedAt.localeCompare(left.modifiedAt);
    if (modifiedCompare !== 0) {
      return modifiedCompare;
    }

    return normalizePlanName(left.name).localeCompare(
      normalizePlanName(right.name),
    );
  });
}

export function findPlanFile(
  workspaceRoot: string,
  query?: string,
): PlanFile | null {
  const plans = listPlans(workspaceRoot);
  if (plans.length === 0) {
    return null;
  }

  const rawQuery = query?.trim() ?? '';
  if (!rawQuery) {
    return plans.find((plan) => !plan.progress.isComplete) ?? plans[0] ?? null;
  }

  let normalizedQuery: string;
  try {
    normalizedQuery = normalizePlanName(rawQuery);
  } catch {
    return null;
  }

  if (!normalizedQuery) {
    return plans.find((plan) => !plan.progress.isComplete) ?? plans[0] ?? null;
  }

  return (
    plans.find((plan) => normalizePlanName(plan.name) === normalizedQuery) ??
    plans.find((plan) =>
      normalizePlanName(plan.name).includes(normalizedQuery),
    ) ??
    null
  );
}

export function getPlanProgress(content: string): PlanProgress {
  const lines = content.split(/\r?\n/);
  const hasCountedSections = lines.some((line) => COUNTED_SECTIONS.test(line));

  let tasks: RegExpMatchArray[];
  if (hasCountedSections) {
    let inCountedSection = false;
    tasks = [];
    for (const line of lines) {
      if (ANY_HEADING.test(line)) {
        inCountedSection = COUNTED_SECTIONS.test(line);
        continue;
      }
      if (!inCountedSection) {
        continue;
      }
      const match = line.match(CHECKBOX_PATTERN);
      if (match && STRUCTURED_TASK_PATTERN.test(match[2]?.trim() ?? '')) {
        tasks.push(match);
      }
    }
  } else {
    tasks = lines
      .map((line) => line.match(CHECKBOX_PATTERN))
      .filter((match): match is RegExpMatchArray => Boolean(match));
  }

  const completed = tasks.filter((match) =>
    /^[xX]$/.test(match[1] ?? ''),
  ).length;
  const total = tasks.length;
  const remaining = Math.max(total - completed, 0);
  const nextUnchecked = tasks.find((match) => match[1] === ' ');

  return {
    total,
    completed,
    remaining,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
    isComplete: total > 0 && remaining === 0,
    nextTaskLabel: nextUnchecked ? nextUnchecked[2]?.trim() : undefined,
  };
}

export function extractPlanDescription(content: string): string | undefined {
  const lines = content.split(/\r?\n/);
  let foundTitle = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('# ') && !foundTitle) {
      foundTitle = true;
      continue;
    }

    if (/^#{2,3}\s+/.test(trimmed)) {
      return trimmed
        .replace(/^#+\s+/, '')
        .trim()
        .slice(0, 120);
    }

    if (
      foundTitle &&
      trimmed.length > 10 &&
      !trimmed.startsWith('-') &&
      !trimmed.startsWith('>') &&
      !trimmed.startsWith('```')
    ) {
      const sentence = trimmed
        .replace(/^[#*\s]+/, '')
        .split(/[.。]/)[0]
        ?.trim();
      if (sentence && sentence.length > 10) {
        return sentence.slice(0, 120);
      }
    }
  }

  return undefined;
}

export function extractPlanObjective(
  content: string,
  fallbackName: string,
): string {
  const title = content.match(/^#\s+(.+)$/m)?.[1]?.trim();
  return title || extractPlanDescription(content) || fallbackName;
}

function planNameFromPath(filePath: string): string {
  return basename(filePath).replace(/\.md$/i, '');
}
