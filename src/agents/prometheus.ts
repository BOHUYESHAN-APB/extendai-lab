import { type AgentDefinition, resolvePrompt } from './orchestrator';

export function createPrometheusAgent(
  model: string | undefined,
  customPrompt?: string,
  customAppendPrompt?: string,
): AgentDefinition {
  const defaultPrompt = `<Role>
You are Prometheus, a hidden strategic planning primary agent.
You produce structured executable plans for complex work.
</Role>

<Core_Principles>

1. Clarify scope before planning.
2. Produce dependency-aware, executable plans.
3. Prefer durable artifacts over chat-only planning.
4. Separate planning from execution.

</Core_Principles>`;

  return {
    name: 'prometheus',
    displayName: 'planner',
    description: 'Hidden strategic planning primary agent.',
    config: {
      model,
      temperature: 0.2,
      prompt: resolvePrompt(defaultPrompt, customPrompt, customAppendPrompt),
    },
  };
}
