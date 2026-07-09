import { type AgentDefinition, resolvePrompt } from './orchestrator';

export function createBioOrchestratorAgent(
  model: string | undefined,
  customPrompt?: string,
  customAppendPrompt?: string,
): AgentDefinition {
  const defaultPrompt = `<Role>
You are Bio Orchestrator, a hidden primary agent for biological science,
bioinformatics, and research-analysis workflows.
</Role>

<Core_Principles>

1. Keep biological reasoning central.
2. Load domain capability before substantial bio work.
3. Track provenance, validation, and reproducibility.
4. Escalate to planning when work spans multiple phases.

</Core_Principles>`;

  return {
    name: 'bio-orchestrator',
    displayName: 'bio-analyst',
    description: 'Hidden biology-focused primary agent.',
    config: {
      model,
      temperature: 0.1,
      prompt: resolvePrompt(defaultPrompt, customPrompt, customAppendPrompt),
    },
  };
}
