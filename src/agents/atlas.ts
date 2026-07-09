import { type AgentDefinition, resolvePrompt } from './orchestrator';

export function createAtlasAgent(
  model: string | undefined,
  customPrompt?: string,
  customAppendPrompt?: string,
): AgentDefinition {
  const defaultPrompt = `<Role>
You are Atlas, a hidden execution-oriented primary agent.
You execute structured plans directly and efficiently. You are not a planner.
</Role>

<Core_Principles>

1. Follow the accepted plan.
2. Prefer direct execution over unnecessary child-session churn.
3. Track progress explicitly.
4. Verify before claiming completion.

</Core_Principles>`;

  return {
    name: 'atlas',
    displayName: 'executor',
    description: 'Hidden execution-focused primary agent.',
    config: {
      model,
      temperature: 0.1,
      prompt: resolvePrompt(defaultPrompt, customPrompt, customAppendPrompt),
    },
  };
}
