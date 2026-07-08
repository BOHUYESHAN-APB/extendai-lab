# ExtendAI Domain Core

## Why This Matters

ExtendAI's most important value is not generic multi-agent theater.

Its strongest assets are domain capabilities for research and computational
workflows, especially where a model can move from papers and databases into
practical analysis, screening, and writing pipelines.

## Core Asset Groups

### 1. Bioinformatics Skill Pack

The bundled V1 bio skill pack is the largest domain asset:

- `617` skills
- `88` categories

Reference:

- [resources/bioSkills/catalog.json](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\bioSkills\catalog.json:1)

The existing V1 loader system already supports:

- category loading
- query-based narrowing
- per-session loaded-skill state
- resource reuse policies (`direct`, `adapt`, `reference`)

Code:

- [src/bio-skills/tool.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\bio-skills\tool.ts:8)
- [src/bio-skills/session-manager.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\bio-skills\session-manager.ts:31)
- [src/bio-skills/loader.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\bio-skills\loader.ts:23)

### 2. Literature and Citation Workflow

The academic pack is a compact but high-value automation layer around papers,
citations, and writing:

- CNKI export parsing
- citation matching
- citation vector database from PDFs
- research writing support
- DOCX generation
- LaTeX pipeline
- academic Word/PPT workflow
- scientific computing support
- full research-to-publication pipeline

References:

- [resources/academicSkills/citation/cnki-parser/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\academicSkills\citation\cnki-parser\SKILL.md:2)
- [resources/academicSkills/citation/cite-match/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\academicSkills\citation\cite-match\SKILL.md:3)
- [resources/academicSkills/writing/citation-database/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\academicSkills\writing\citation-database\SKILL.md:2)
- [resources/academicSkills/writing/research-writing-skill/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\academicSkills\writing\research-writing-skill\SKILL.md:3)
- [resources/academicSkills/formatting/md2docx/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\academicSkills\formatting\md2docx\SKILL.md:3)
- [resources/academicSkills/writing/latex-pipeline/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\academicSkills\writing\latex-pipeline\SKILL.md:3)
- [resources/academicSkills/office/office-academic-skill/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\academicSkills\office\office-academic-skill\SKILL.md:3)
- [resources/academicSkills/pipeline/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\academicSkills\pipeline\SKILL.md:2)

### 3. Molecular Docking and Virtual Screening

This is one of the clearest ExtendAI differentiators.

The V1 resource set already includes concrete docking and screening workflows:

- AutoDock Vina virtual screening
- DiffDock pose prediction and batch docking
- Rowan cloud-native docking and chemistry workflows
- ADMET filtering support

References:

- [resources/bioSkills/chemoinformatics/virtual-screening/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\bioSkills\chemoinformatics\virtual-screening\SKILL.md:2)
- [resources/bioSkills/drug-discovery/diffdock/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\bioSkills\drug-discovery\diffdock\SKILL.md:2)
- [resources/bioSkills/drug-discovery/rowan/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\bioSkills\drug-discovery\rowan\SKILL.md:3)
- [resources/bioSkills/chemoinformatics/admet-prediction/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\bioSkills\chemoinformatics\admet-prediction\SKILL.md:3)

### 4. Network Pharmacology and Knowledge Graph Workflows

The V1 asset set also contains graph-driven biological discovery capabilities.

PrimeKG is the clearest example:

- disease-gene relations
- drug-target relations
- drug-disease paths
- phenotype context
- network pharmacology exploration

Reference:

- [resources/bioSkills/knowledge-graphs/primekg/SKILL.md](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\resources\bioSkills\knowledge-graphs\primekg\SKILL.md:10)

### 5. Hidden Pack Loading Model

One important part of the old design is still correct:

- large domain packs should not flood the normal visible skill list
- they should load by category and session when needed

That model already exists in V1:

- bio pack loading through `load_bio_skills`
- hidden template/academic/html pack loading through `load_skill_template`

References:

- [src/bio-skills/tool.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\bio-skills\tool.ts:8)
- [src/template-skills/tool.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\template-skills\tool.ts:7)
- [src/template-skills/session-manager.ts](D:\-Users-\Documents\GitHub\chat-model\openagent-labforge\Future\extendai-lab-v1\src\template-skills\session-manager.ts:15)

## What Is Support, Not Core

These features may still be useful, but they are support layers, not the main
product identity:

- generic saved-plan persistence
- generic plan resume
- specialist prompt loading
- memory/preferences
- workflow-only command wrappers

They matter only if they improve the domain workflows above.

## Practical Implication

The migration order should reflect the actual product value:

1. restore hidden domain pack loading
2. restore academic literature/citation tools
3. restore docking, screening, and graph-driven workflows
4. add only the minimum support infrastructure needed to make those reliable in
   OpenCode
