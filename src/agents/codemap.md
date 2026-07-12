# src/agents/

## Responsibility

Defines OMOS-derived coordination/specialist agents plus the selected V1 primary
lanes embedded in the current mainline. Primary lanes are active-agent choices;
specialist subagents are task delegation targets. OpenCode native `build`,
`plan`, `explore`, and `general` remain host-provided defaults outside this
directory.

## Design

### Agent Types and Factories

Each plugin-provided lane is prompt-driven and created through an
`AgentDefinition` factory. Its classification determines whether it is a hidden
primary lane, delegated subagent, or dual-mode council lane:

| Agent | Factory | Role | Permissions | Model Default |
|-------|---------|------|-------------|---------------|
| **orchestrator** | `createOrchestratorAgent()` | Workflow manager that delegates tasks to specialists | Primary agent with full tool access | Resolved from config or runtime preset |
| **deep-worker** | `createDeepWorkerAgent()` | Persistent long-form engineering | Hidden V1 primary lane | Inherits primary model unless overridden |
| **prometheus** | `createPrometheusAgent()` | Structured strategic planning | Hidden V1 primary lane | Inherits primary model unless overridden |
| **atlas** | `createAtlasAgent()` | Disciplined saved-plan execution | Hidden V1 primary lane | Inherits primary model unless overridden |
| **bio-orchestrator** | `createBioOrchestratorAgent()` | Biology and bioinformatics workflows | Hidden V1 primary lane | Inherits primary model unless overridden |
| **chem-orchestrator** | `createChemOrchestratorAgent()` | Chemistry and chemoinformatics workflows | Hidden V1 primary lane | Inherits primary model unless overridden |
| **explorer** | `createExplorerAgent()` | Fast codebase search and pattern matching | Read-only (glob, grep, ast_grep_search) | DEFAULT_MODELS.explorer |
| **librarian** | `createLibrarianAgent()` | External documentation and library research | Read-only (context7, gh_grep, websearch) | DEFAULT_MODELS.librarian |
| **oracle** | `createOracleAgent()` | Strategic technical advisor and code reviewer | Read-only (read, glob, grep, ast_grep_search) | DEFAULT_MODELS.oracle |
| **designer** | `createDesignerAgent()` | UI/UX design, review, and implementation | Read/write (read, glob, grep, write, edit) | DEFAULT_MODELS.designer |
| **fixer** | `createFixerAgent()` | Fast implementation specialist for bounded tasks | Read/write (read, glob, grep, write, edit) | DEFAULT_MODELS.fixer |
| **observer** | `createObserverAgent()` | Visual analysis specialist (images, PDFs, diagrams) | Read-only (read, glob, grep, ast_grep_search) | DEFAULT_MODELS.observer |
| **council** | `createCouncilAgent()` | Multi-LLM consensus engine for high-stakes decisions | Read-only + council_session tool | DEFAULT_MODELS.council |
| **councillor** | `createCouncillorAgent()` | Read-only council advisor (internal use only) | Read-only (read, glob, grep, ast_grep_search) | Inherited from council |

### Configuration System

- **Default prompts**: Each agent factory has a base prompt defined in its file (e.g., `explorer.ts`, `oracle.ts`)
- **User overrides**: From `~/.config/opencode/oh-my-opencode-slim.json` via `loadAgentPrompt()`
- **Permission wildcards**: Applied via `applyDefaultPermissions()` in `index.ts`
- **Model resolution**: Supports both string models and priority-ordered arrays (`_modelArray`) for runtime fallback
- **Skill permissions**: Per-agent MCP and tool access controlled via `getSkillPermissionsForAgent()`

### Agent Lifecycle

1. **Agent creation**: `createAgents(config)` instantiates all agents with merged configuration
2. **Permission application**: `applyDefaultPermissions()` sets read/write permissions based on agent type
3. **Display name injection**: Orchestrator prompt rewrites `@agent` mentions to user-configured display names
4. **Configuration export**: `getAgentConfigs()` converts `AgentDefinition` to OpenCode SDK format with classification metadata

## Flow

### Agent Instantiation Sequence (src/agents/index.ts)

```typescript
// 1. Gather sub-agent definitions with custom prompts
const protoSubAgents = Object.entries(SUBAGENT_FACTORIES)
  .filter(([name]) => !disabled.has(name))
  .map(([name, factory]) => {
    const customPrompts = loadAgentPrompt(name, config?.preset);
    return factory(getModelForAgent(name), customPrompts.prompt, customPrompts.appendPrompt);
  });

// 2. Apply overrides and default permissions
const builtInSubAgents = protoSubAgents.map((agent) => {
  const override = getAgentOverride(config, agent.name);
  if (override) applyOverrides(agent, override);
  applyDefaultPermissions(agent, override?.skills, config?.disabled_skills);
  return agent;
});

// 3. Create Orchestrator (with its own overrides and custom prompts)
const orchestrator = createOrchestratorAgent(
  orchestratorModel,
  orchestratorPrompts.prompt,
  orchestratorPrompts.appendPrompt,
  disabled,
);
applyDefaultPermissions(orchestrator, orchestratorOverride?.skills, config?.disabled_skills);

// 4. Collect display names and inject into orchestrator prompt
const displayNameMap = new Map<string, string>();
// ... populate from orchestrator and all subagents ...
injectDisplayNames(orchestrator, displayNameMap);

// 5. Return OMOS orchestrator, embedded V1 primaries, and subagents
return [orchestrator, ...hiddenPrimaryAgents, ...allSubAgents];
```

### Agent Configuration Export

```typescript
export function getAgentConfigs(config?: PluginConfig): Record<string, SDKAgentConfig> {
  const agents = createAgents(config);
  
  const applyClassification = (name: string, sdkConfig: SDKAgentConfig) => {
    if (name === 'council') {
      sdkConfig.mode = 'all'; // Primary + subagent
    } else if (name === 'councillor') {
      sdkConfig.mode = 'subagent';
      sdkConfig.hidden = true; // Internal only
    } else if (isSubagent(name)) {
      sdkConfig.mode = 'subagent';
    } else if (name === 'orchestrator') {
      sdkConfig.mode = 'primary';
      sdkConfig.hidden = true;
    } else if (isPrimaryAgent(name)) {
      sdkConfig.mode = 'primary';
      sdkConfig.hidden = true;
    }
  };
  
  // Build SDK config with classification and MCP permissions
  const entries: Array<[string, SDKAgentConfig]> = [];
  for (const a of agents) {
    const sdkConfig = { ...a.config, description: a.description };
    applyClassification(a.name, sdkConfig);
    
    // Handle display names: create both displayName and hidden alias
    if (a.displayName) {
      entries.push([normalizeDisplayName(a.displayName), sdkConfig]);
      entries.push([a.name, { ...sdkConfig, hidden: true }]);
    } else {
      entries.push([a.name, sdkConfig]);
    }
  }
  
  return Object.fromEntries(entries);
}
```

### Model Resolution and Fallback

- **Priority arrays**: When `model` is configured as an array in user config, it's stored as `_modelArray`
- **Runtime fallback**: ForegroundFallbackManager resolves models at runtime when API errors occur
- **Preset overrides**: Runtime presets can override model/variant/temperature per agent

## Integration

### Consumed by src/index.ts

The main plugin entry point (`src/index.ts`) consumes the agent system:

```typescript
import { createAgents, getAgentConfigs, getDisabledAgents } from './agents';

// During plugin initialization:
const disabledAgents = getDisabledAgents(config);
const agentDefs = createAgents(config);
const agents = getAgentConfigs(config);

// Register with OpenCode SDK
return {
  name: 'oh-my-opencode-slim',
  agent: agents, // SDK agent configs
  tool: tools,  // Tools including council tools
  mcp: mcps,    // MCP servers
  config: async (opencodeConfig) => { /* merge agent configs */ },
  event: async (input) => { /* session tracking, TUI state */ },
};
```

### Key Integration Points

1. **Agent selection**: OpenCode native agents remain defaults; plugin primary lanes are hidden optional selections
2. **Primary lane rule**: `deep-worker`, `prometheus`, `atlas`, `bio-orchestrator`, and `chem-orchestrator` are not task subagents
3. **Task delegation**: Orchestrator uses `task()` with `subagent_type` only for specialist subagents
4. **Session tracking**: `sessionAgentMap` tracks which agent owns each session for TUI prompts
5. **Model resolution**: ForegroundFallbackManager handles runtime model switching for rate limits
6. **Permission system**: MCP permissions are injected based on agent's `mcps` list

### Routing Rules (src/agents/orchestrator.ts)

The orchestrator's system prompt contains dynamic routing rules that reference agent capabilities:

- **@explorer**: Fast codebase recon, parallel searches
- **@librarian**: Library research, web search
- **@oracle**: Architecture decisions, code review
- **@designer**: UI/UX design and polish
- **@fixer**: Bounded implementation tasks
- **@observer**: Visual/media analysis
- **@council**: Multi-model consensus for high-stakes decisions

These rules are filtered based on disabled agents and injected into the orchestrator's prompt at startup.

## File Structure

- `index.ts` - Main agent factory and configuration system
- `orchestrator.ts` - Orchestrator agent definition and prompt builder
- `deep-worker.ts`, `prometheus.ts`, `atlas.ts` - V1 workflow primary lanes
- `bio-orchestrator.ts`, `chem-orchestrator.ts` - V1 domain primary lanes
- `explorer.ts` - Fast codebase search specialist
- `librarian.ts` - Documentation and library research specialist
- `oracle.ts` - Architecture and code review specialist
- `designer.ts` - UI/UX design specialist
- `fixer.ts` - Implementation execution specialist
- `observer.ts` - Visual analysis specialist
- `council.ts` - Multi-LLM council agent
- `councillor.ts` - Read-only council advisor (internal)
- `permissions.ts` - Permission factory for read-only agents

## Design Patterns

- **Factory Pattern**: Each agent has a factory function that creates its `AgentDefinition`
- **Strategy Pattern**: Different agents implement different strategies for different tasks
- **Decorator Pattern**: Configuration decorators (overrides, permissions, display names) wrap agent definitions
- **Observer Pattern**: Session tracking via `sessionAgentMap` and event handlers
- **Chain of Responsibility**: Task delegation flows from orchestrator to specialists
