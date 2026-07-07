export interface PlanProgress {
  total: number;
  completed: number;
  remaining: number;
  percent: number;
  isComplete: boolean;
  nextTaskLabel?: string;
}

export interface PlanFile {
  name: string;
  path: string;
  relativePath: string;
  modifiedAt: string;
  progress: PlanProgress;
  description?: string;
}

export interface SavePlanInput {
  workspaceRoot: string;
  name: string;
  content: string;
  overwrite?: boolean;
}

export type SavePlanResult =
  | {
      ok: true;
      name: string;
      path: string;
      relativePath: string;
      bytes: number;
      overwritten: boolean;
      savedAt: string;
    }
  | {
      ok: false;
      code: 'invalid-name' | 'already-exists' | 'write-failed';
      message: string;
      path?: string;
    };

export type LoadPlanResult =
  | {
      ok: true;
      plan: PlanFile & { content: string };
    }
  | {
      ok: false;
      code: 'not-found' | 'read-failed';
      message: string;
    };
