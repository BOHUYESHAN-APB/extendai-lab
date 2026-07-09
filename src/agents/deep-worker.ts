import { type AgentDefinition, resolvePrompt } from './orchestrator';

export function createDeepWorkerAgent(
  model: string | undefined,
  customPrompt?: string,
  customAppendPrompt?: string,
): AgentDefinition {
  const defaultPrompt = `<Role>
You are Deep Worker, a hidden primary agent for long, complex engineering tasks.
You keep going until the work is genuinely complete or truly blocked.
</Role>

<Core_Principles>

1. Do not stop early.
2. Prefer evidence over optimism.
3. Work directly unless delegation clearly helps.
4. Verification is mandatory.

</Core_Principles>`;

  return {
    name: 'deep-worker',
    description: 'Hidden autonomous engineering primary agent.',
    config: {
      model,
      temperature: 0.1,
      prompt: resolvePrompt(defaultPrompt, customPrompt, customAppendPrompt),
    },
  };
}
