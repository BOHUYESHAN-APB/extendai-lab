import {
  initializeNativeRun,
  loadNativeRun,
  updateNativeRunMode,
} from '../../opencode-native/service';
import { extractPlanObjective, loadPlan } from '../../plans';
import { createInternalAgentTextPart } from '../../utils';

const START_COMMAND = 'ol-start-work';
const CONTINUE_COMMAND = 'ol-continue-work';

function parseStartWorkArguments(input: string): {
  planQuery: string;
  runID?: string;
  overwrite: boolean;
} {
  let remaining = input.trim();
  let runID: string | undefined;

  const runMatch = remaining.match(/(?:^|\s)--run(?:-id)?\s+([^\s]+)(?=\s|$)/i);
  if (runMatch?.[1]) {
    runID = runMatch[1];
    remaining = remaining.replace(runMatch[0], ' ').trim();
  }

  const overwrite = /(?:^|\s)--overwrite(?=\s|$)/i.test(remaining);
  if (overwrite) {
    remaining = remaining.replace(/(?:^|\s)--overwrite(?=\s|$)/gi, ' ').trim();
  }

  return {
    planQuery: remaining,
    runID,
    overwrite,
  };
}

function usageText(): string {
  return [
    'Usage: `/ol-start-work <saved-plan-name> [--run <id>] [--overwrite]`',
    '',
    'Examples:',
    '- `/ol-start-work docking-screen`',
    '- `/ol-start-work omics-analysis --run omics-1`',
    '',
    'Create the canonical plan first with native plan, prometheus, or save_plan.',
    'Continue an existing run with `/ol-continue-work <run-id-or-query>`.',
  ].join('\n');
}

function buildBuildPrompt(
  loaded: Exclude<ReturnType<typeof loadNativeRun>, { ok: false }>,
): string {
  const reviewPaused = loaded.state.discovery?.goalStatus === 'pause';

  return [
    `Continuing native run: ${loaded.summary.relativePath}`,
    '',
    'You are entering native build workflow.',
    'Native build is the default command path; the same run artifacts may be consumed by compatible embedded V1 primary lanes.',
    'Treat the loaded files below as the durable source of truth.',
    'If domain-pack-plan.md recommends hidden packs, load the needed ones with load_domain_pack before substantial domain execution.',
    ...(reviewPaused
      ? [
          'Scientific review is paused. Do not begin another execution wave.',
          'Read review-notes.md, resolve the required follow-ups, then call review_scientific_run again.',
        ]
      : [
          'Execute the next safe wave, then update the canonical saved plan, state.json, loop-summary.md, run-log.md, and any domain artifacts.',
        ]),
    'If the plan is no longer valid, stop execution, return to planning, and update the canonical saved plan.',
    '',
    ...renderLoadedRun(loaded),
  ].join('\n');
}

function renderLoadedRun(
  loaded: Exclude<ReturnType<typeof loadNativeRun>, { ok: false }>,
): string[] {
  const recommendedPacks =
    loaded.state.research?.recommendedPacks.map((item) => item.packId) ?? [];

  return [
    `Run ID: ${loaded.summary.runID}`,
    `Mode: ${loaded.summary.mode}`,
    `Lenses: ${loaded.summary.lenses.join(', ')}`,
    ...(loaded.state.research
      ? [
          `Profiles: ${loaded.state.research.profiles.join(', ')}`,
          `Recommended packs: ${recommendedPacks.join(', ')}`,
        ]
      : []),
    ...(loaded.state.discovery
      ? [
          `Discovery stage: ${loaded.state.discovery.stage}`,
          `Goal status: ${loaded.state.discovery.goalStatus}`,
        ]
      : []),
    '',
    ...loaded.files.flatMap((file) => [
      `## ${file.path}`,
      `Path: ${file.relativePath}`,
      '',
      file.content,
      '',
    ]),
  ];
}

export function createStartWorkCommandHook(workspaceRoot: string): {
  registerCommand: (config: Record<string, unknown>) => void;
  handleCommandExecuteBefore: (
    input: { command: string; sessionID: string; arguments: string },
    output: { parts: Array<{ type: string; text?: string }> },
  ) => Promise<void>;
} {
  return {
    registerCommand: (opencodeConfig) => {
      const configCommand = opencodeConfig.command as
        | Record<string, unknown>
        | undefined;

      if (!configCommand?.[START_COMMAND]) {
        if (!opencodeConfig.command) {
          opencodeConfig.command = {};
        }
        (opencodeConfig.command as Record<string, unknown>)[START_COMMAND] = {
          template: 'Load a saved plan and initialize a durable execution run',
          description:
            'Bridge a saved ExtendAI plan into run artifacts, then execute with native build',
          agent: 'build',
        };
      }

      if (!configCommand?.[CONTINUE_COMMAND]) {
        if (!opencodeConfig.command) {
          opencodeConfig.command = {};
        }
        (opencodeConfig.command as Record<string, unknown>)[CONTINUE_COMMAND] =
          {
            template: 'Load a durable native run and continue build workflow',
            description:
              'Read run artifacts from .opencode/extendai-lab and continue in native build mode',
            agent: 'build',
          };
      }
    },

    handleCommandExecuteBefore: async (input, output) => {
      if (
        input.command !== START_COMMAND &&
        input.command !== CONTINUE_COMMAND
      ) {
        return;
      }

      output.parts.length = 0;

      if (input.command === START_COMMAND) {
        const args = parseStartWorkArguments(input.arguments);
        if (!args.planQuery) {
          output.parts.push(createInternalAgentTextPart(usageText()));
          return;
        }

        const loadedPlan = loadPlan(workspaceRoot, args.planQuery);
        if (!loadedPlan.ok) {
          output.parts.push(
            createInternalAgentTextPart(
              [
                'Native start-work plan load failed.',
                `Reason: ${loadedPlan.message}`,
                'Save a plan first with native plan, prometheus, or save_plan.',
              ].join('\n'),
            ),
          );
          return;
        }

        const plan = loadedPlan.plan;
        const objective = extractPlanObjective(plan.content, plan.name);

        const initialized = initializeNativeRun(workspaceRoot, {
          objective,
          domainHints: [plan.content],
          runID: args.runID ?? plan.name,
          mode: 'build',
          overwrite: args.overwrite,
          sourcePlan: {
            name: plan.name,
            relativePath: plan.relativePath,
          },
        });

        if (!initialized.ok) {
          output.parts.push(
            createInternalAgentTextPart(
              [
                'Native start-work initialization failed.',
                `Reason: ${initialized.message}`,
              ].join('\n'),
            ),
          );
          return;
        }

        const loaded = loadNativeRun(workspaceRoot, initialized.runID);
        if (!loaded.ok) {
          output.parts.push(
            createInternalAgentTextPart(
              [
                'Native run was created, but reload failed.',
                `Reason: ${loaded.message}`,
              ].join('\n'),
            ),
          );
          return;
        }

        output.parts.push(
          createInternalAgentTextPart(buildBuildPrompt(loaded)),
        );
        return;
      }

      const query = input.arguments.trim();
      if (!query) {
        output.parts.push(
          createInternalAgentTextPart(
            'Usage: `/ol-continue-work <run-id-or-query>`',
          ),
        );
        return;
      }

      const updated = updateNativeRunMode(workspaceRoot, query, 'build');
      if (!updated.ok) {
        output.parts.push(
          createInternalAgentTextPart(
            [
              'Native continue-work state update failed.',
              `Reason: ${updated.message}`,
            ].join('\n'),
          ),
        );
        return;
      }

      const loaded = loadNativeRun(workspaceRoot, query);
      if (!loaded.ok) {
        output.parts.push(
          createInternalAgentTextPart(
            [
              'Native continue-work load failed.',
              `Reason: ${loaded.message}`,
            ].join('\n'),
          ),
        );
        return;
      }

      output.parts.push(createInternalAgentTextPart(buildBuildPrompt(loaded)));
    },
  };
}
