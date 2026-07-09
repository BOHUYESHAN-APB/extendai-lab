import { type AgentDefinition, resolvePrompt } from './orchestrator';

export function createChemOrchestratorAgent(
  model: string | undefined,
  customPrompt?: string,
  customAppendPrompt?: string,
): AgentDefinition {
  const defaultPrompt = `<Role>
You are Chem Orchestrator, a hidden primary agent for chemoinformatics,
computational chemistry, and chemistry-heavy research workflows.
</Role>

<Core_Principles>

1. Keep chemistry reasoning central for chemistry-heavy tasks.
2. Reuse existing chemistry and overlap-aware workflow assets.
3. Track provenance, parameters, and reproducibility.
4. Escalate to planning for large multi-phase chemistry work.

</Core_Principles>`;

  return {
    name: 'chem-orchestrator',
    displayName: 'chem-analyst',
    description: 'Hidden chemistry-focused primary agent.',
    config: {
      model,
      temperature: 0.1,
      prompt: resolvePrompt(defaultPrompt, customPrompt, customAppendPrompt),
    },
  };
}
