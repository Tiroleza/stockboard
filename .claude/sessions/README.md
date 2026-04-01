# Sessions

A session is a **named working context** for a multi-step task that spans multiple conversations. Its primary purpose is **zero-waste resumption**: when a conversation ends mid-task — due to context limits, credit exhaustion, or interruption — the next conversation reads the session files and continues immediately without spending tokens re-discovering what was already done.

Without a session, resuming a complex task typically costs hundreds of tokens just re-reading git history, re-exploring file trees, and re-asking questions that were already answered. Session files make that overhead near-zero.

---

## When to create a session

Create a session when any of these are true:

- **The task will not fit in one conversation** (large refactors, multi-phase features, migrations)
- **You are likely to hit context or credit limits before finishing**
- **The task has intermediate state worth preserving** — decisions made, constraints discovered, partial progress
- **Resumption without context would be expensive** — e.g., the task required non-obvious exploration to reach the current point

Create the session files **proactively** — before you hit the limit, not after. The right moment is as soon as a task is confirmed complex enough that losing the conversation would be costly.

Do not create a session for:
- One-off tasks that resolve in a single conversation
- Information that belongs in agent memory (reusable patterns, institutional knowledge)
- Information that belongs in an ADR (architectural decisions)
- Temporary scratch notes — those go in the conversation itself

---

## Directory structure

Each session is a subdirectory named after the task in **kebab-case**:

```
.claude/sessions/
├── README.md                        ← this file
├── {{task-name}}/
│   ├── state.md                     ← current status, what's done, what's next
│   ├── decisions.md                 ← decisions made and why (not ADR-worthy ones)
│   ├── context.md                   ← background needed to resume cold
│   └── {{phase}}-notes.md           ← optional per-phase scratch (research-notes.md, etc.)
```

Every session directory must contain at least `state.md`. The other files are created as needed.

---

## File contracts

### `state.md` — required

Tracks the live status of the session. Overwrite it as the task progresses — it is not a log, it is a snapshot.

```markdown
# {{task-name}} — State

**Status:** in-progress | blocked | paused | done
**Last updated:** {{YYYY-MM-DD}}
**Current phase:** {{e.g., implementation / verification / waiting-for-review}}

## Done
- [x] {{completed step}}
- [x] {{completed step}}

## Next
- [ ] {{immediate next action}}
- [ ] {{queued action}}

## Blocked on
<!-- Remove this section when not blocked -->
- {{blocker description and who/what can unblock it}}
```

### `decisions.md` — when choices were made

Captures decisions that are scoped to this task and not worth an ADR. If a decision turns out to be reusable across the project, promote it to an ADR.

```markdown
# {{task-name}} — Decisions

## {{YYYY-MM-DD}} — {{decision title}}
**Context:** {{what forced the decision}}
**Options considered:** {{brief list}}
**Choice:** {{what was decided}}
**Rationale:** {{why}}
**Reversibility:** {{easy / hard / irreversible}}
```

### `context.md` — the resumption brief

The most important file. A self-contained brief designed to be pasted at the start of a new conversation so work continues immediately — no git archaeology, no re-exploration, no repeated questions.

**Write it to minimize tokens on resumption.** Every sentence should answer something the next conversation would otherwise have to discover. If something is trivially inferable from the code, omit it. If something took exploration to learn, include it.

```markdown
# {{task-name}} — Context

## What this task is
{{One paragraph. What problem, what the goal is, what success looks like.}}

## What was already done
{{Bullet list of completed work, with file paths where relevant.}}

## Key constraints discovered during the work
{{Non-obvious findings that would change the approach if ignored.
   Skip anything trivially readable from the code.}}

## Files to read before continuing
{{Ordered list — most context-dense first. Include line ranges if relevant.}}

## Open questions
{{Unresolved questions that will surface again. Include what was tried if applicable.}}

## Exact next action
{{The single concrete next step. Specific enough that it can be executed without re-reading state.md.}}
```

The "Exact next action" field is the key difference between a useful context file and one that still wastes tokens on re-orientation. It should be specific: not "continue the refactor" but "edit `src/auth/token.ts` line 47 to replace the manual fetch with the shared API client, then run the tests".

---

## Naming conventions

| Rule | Example |
|---|---|
| kebab-case, no spaces | `auth-token-refresh` not `Auth Token Refresh` |
| task-oriented, not date-oriented | `migrate-db-schema` not `2026-03-work` |
| short enough to type | max ~4 words |
| specific enough to distinguish | `fix-payment-webhook` not `fix-bug` |

---

## Lifecycle

```
create session files early
         ↓
     in-progress ──────────────────── update state.md + context.md as work progresses
         ↓                                         ↑
  conversation ends                     new conversation opens:
  (limit / credits / interrupt)         read context.md → continue immediately
         ↓
       done → delete session dir (work is shipped and merged)
```

**Update `context.md` before ending a conversation**, not after starting the next one. The cost of writing 10 lines before hitting stop is near-zero. The cost of re-establishing context cold is not.

A session directory is safe to delete once the work is merged. There is no automated cleanup — do it manually when the task closes.

---

## Relationship to other persistence layers

| Layer | Scope | What goes there |
|---|---|---|
| `sessions/` | Per-task, temporary | Working state, in-progress decisions, resumption context |
| `agent-memory/` | Per-agent, permanent | Reusable patterns, project conventions, recurring issues |
| `adr/` | Project-wide, permanent | Architectural decisions binding on all code |
| `CLAUDE.md` | Project-wide, permanent | Rules and orchestration instructions read every conversation |

If you find yourself copying a pattern from a session into a second task, it belongs in `agent-memory/` or an ADR, not another session.
