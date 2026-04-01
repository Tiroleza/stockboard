# {{PROJECT_NAME}} — Project Instructions

Claude Code reads this file automatically at the start of every conversation. Keep it accurate — it is the single source of truth for project rules, agent ownership, and orchestration behavior.

When a new ADR is accepted, this file **must** be updated with a corresponding detection signatures section before the ADR is considered enforced.

## About the Project

**{{PROJECT_NAME}}** — {{one-line project description}}.

- **Language/Stack:** {{e.g., Python 3.12, FastAPI, SQLAlchemy / TypeScript, Next.js, Prisma / Kotlin, Jetpack Compose}}
- **Architecture:** {{e.g., Clean Architecture, Hexagonal, MVVM, MVC}}
- **Key Libraries:** {{list the main libraries/frameworks}}
- **APIs/Services:** {{external services the project uses}}
- **Target:** {{deployment target — web, mobile, CLI, embedded, etc.}}

---

## General

- Always read all `ADR-*.md` files in `.claude/adr/` before reviewing.
- Only flag violations in ADRs with status **Accepted**. Ignore `Proposed`, `Deprecated`, or `Superseded`.
- When an ADR is superseded, follow the replacement ADR, not the original.

---

## Agent → ADR Ownership

<!-- Map each specialized agent to the ADRs it is responsible for enforcing. -->
<!-- Agents are defined in `.claude/agents/`. Each agent focuses on a specific domain. -->

| Agent | Primary ADRs | Focus |
|---|---|---|
| `{{agent-name}}` | ADR-000, ADR-001 | {{description of focus area}} |
<!-- Add more agents as you create them -->

### Recommended Workflows

<!-- Define common task flows as agent chains for recurring scenarios. -->
<!-- Each arrow represents a handoff: the output of one agent becomes the input of the next. -->

| Scenario | Agent Chain |
|---|---|
| Feature Development | `architect` → `data-layer` → `test-engineer` |
| Release Preparation | `build-release` → `security` → `test-engineer` |
| Production Incident | `observability` → `perf-stability` → `data-layer` |
| Security Review | `security` → `architect` → `build-release` |
<!-- Customize these for your project — remove rows that don't apply -->

---

## Agent Parallelism

When implementing fixes or doing exploration that spans multiple independent files or concerns, **spin parallel subagents** instead of doing everything in the main conversation. This keeps the main context window lean and speeds up execution.

### Rules

1. **Identify non-overlapping file sets first.** Two agents must never edit the same file. If there is overlap, merge them into one agent or sequence them.
2. **Launch all independent agents in a single message** using multiple `Task` tool calls. Never launch them one at a time across separate messages — that serializes them unnecessarily.
3. **Run agents in the background** (`run_in_background: true`) when you have other independent work to do in parallel. Otherwise run them in the foreground.
4. **Give each agent complete, self-contained context.** Include: working directory, exact file paths, what to read first, what to change, and the acceptance criteria. The agent starts with no memory of the main conversation.
5. **Scope agents tightly.** Prefer smaller, focused agents over one large agent. A focused agent is less likely to go into plan mode or get confused.
6. **Never enter plan mode inside a subagent prompt** — phrase the prompt as a direct execution task ("read X, then edit Y to do Z"), not as a planning exercise.
7. **Verify outputs before proceeding.** After agents complete, grep or read key lines to confirm their changes are correct before running the next phase or reporting success to the user.

### Suggested Split Strategies

| Situation | Split by |
|---|---|
| ADR violations across many files | ADR category (e.g., Agent A = module structure, Agent B = error handling) |
| New feature implementation | Layer (Agent A = types+services, Agent B = logic/hooks, Agent C = UI+routes) |
| Locale / config file updates | One agent for all config files (small, fast, safe to bundle) |
| Cross-cutting refactors | Group files that share the same import graph; keep infrastructure changes in a separate agent that runs first |
| Test authoring | One agent per test suite / module boundary |

---

## Detection Signatures

<!-- For each accepted ADR, add a section below with the violation signals that Claude should check. -->
<!-- This is what powers automated ADR compliance reviews via the /check-adrs skill. -->
<!-- Follow the format: "Violation signals" (must-flag) and "Not a violation" (known exceptions). -->

### ADR-000 — Adoption of ADRs

Violation signals:

- A new `ADR-*.md` is added but this file (`CLAUDE.md`) is not updated with detection signatures
- A new `ADR-*.md` is added but `README.md` in `.claude/adr/` is not updated with the index entry
- Title/status of an ADR does not match the `README.md` index entry
- An ADR is superseded but the original file's status is not updated to "Superseded by ADR-XXX"
- A PR introduces a significant architectural change (new framework, new lib, new external API, new communication pattern, new DI system) without a corresponding ADR

---

### ADR-001 — Conventional Commits

Violation signals:

- Commit message that does not start with a valid type prefix (`feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`)
- Type prefix with uppercase letters (e.g., `Feat:` or `FIX:` instead of `feat:` or `fix:`)
- Missing colon and space after type/scope (e.g., `feat add` instead of `feat: add`)
- Description starting with uppercase letter (must be lowercase)
- Description ending with period
- Breaking change without `BREAKING CHANGE:` footer or `!` marker
- Scope containing spaces or special characters (must be alphanumeric + hyphen)

Not a violation:

- Commit without scope (scope is optional): `fix: resolve null pointer`
- Multi-line body explaining the "why" of a change
- `Co-Authored-By` footer (expected when Claude Code writes the commit)
- Merge commits generated by git/GitHub (these follow git's default format)

---

<!-- ### ADR-002 — {{Title}}

Violation signals:

- {{signal 1}}
- {{signal 2}}

Not a violation:

- {{exception 1}}

--- -->
