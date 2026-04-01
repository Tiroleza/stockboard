# Agent Memory

This directory contains persistent memory for each specialized agent. Each agent has its own subdirectory.

## Structure

```
agent-memory/
├── {{agent-name}}/
│   ├── MEMORY.md          ← Always loaded into agent context (keep under 200 lines)
│   ├── patterns.md        ← Detailed patterns and conventions
│   └── decisions.md       ← Key decisions and their rationale
└── README.md              ← This file
```

## How it works

- Each agent defined in `.claude/agents/` has a corresponding memory directory here.
- `MEMORY.md` is automatically loaded into the agent's system prompt each conversation.
- Agents create additional files for detailed notes that don't fit in MEMORY.md.
- Memory persists across conversations — agents build institutional knowledge over time.

## Setup

When creating a new agent, also create its memory directory:

```bash
mkdir -p .claude/agent-memory/{{agent-name}}
touch .claude/agent-memory/{{agent-name}}/MEMORY.md
```

Then add initial content to MEMORY.md:

```markdown
# {{Agent Name}} — Agent Memory

<!-- This file is loaded into the agent's context each conversation. -->
<!-- Keep under 200 lines. Use separate files for detailed notes. -->

## Project Structure (confirmed)
<!-- Key paths and conventions this agent cares about -->

## Known Issues
<!-- Tracked issues in this agent's domain -->

## Decisions
<!-- Important decisions and their rationale -->
```
