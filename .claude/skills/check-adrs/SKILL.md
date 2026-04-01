---
name: check-adrs
description: Review code for compliance with Architectural Decision Records (ADRs). Use after implementing features, before merging PRs, or when auditing a module for ADR violations.
disable-model-invocation: false
user-invocable: true
argument-hint: [file-path-or-module]
---

Review the current branch's changes for compliance with the team's Architectural Decision Records (ADRs).

## Steps

1. Read `CLAUDE.md` (project root) for detection signatures and review guidance
2. Read all ADR files in `.claude/adr/` (glob for `ADR-*`)
3. Determine what to review:
   - **If `$ARGUMENTS` is provided**, treat it as a file path or module scope (e.g., `src/modules/auth`, `lib/services`). Glob for source files under that path and review them directly against ADRs. Skip non-source files: migrations, lock files, `.md`, images, CSS/SCSS, YAML, JSON, snapshots, test files, type definitions.
   - **If no arguments are provided**, ask the user what they'd like to review — for example a module path, a directory, or the current branch diff against main.
4. Focus on the relevant source code identified in step 3
5. Review the remaining source-code changes for ADR violations
6. If you need more context to determine whether something is a real violation (e.g., checking whether an import is cross-module or intra-module), read the relevant source files

## Review Principles

1. **Only flag clear violations.** Do not speculate. If the code does not clearly violate an ADR, do not flag it.
2. **Cite exactly.** Every finding must reference the specific ADR number, the file path, and the relevant line range from the diff.
3. **New code vs. pre-existing code:**
   - Newly added lines (lines starting with `+`) that introduce a violation **must** be flagged.
   - Pre-existing code (context lines without `+`) should only be flagged if the PR is actively modifying the relevant pattern.
4. **Ambiguity → "Needs human verification".** If you suspect a violation but cannot be certain from the diff alone, mark it as "Needs human verification" instead of a definitive violation.
5. **Actionable fixes.** For every violation, provide a concrete "How to fix" section explaining exactly what the developer should change so they can act immediately without re-reading the ADR.

## Output Format

If there are **no violations**, respond with:

> **ADR Compliance Review** — No violations detected.

If there **are violations**, list each one:

### <severity>: <short title>

**ADR:** ADR-<number> — <title>
**File:** `<file path>`
**Lines:** <line range or "N/A">

**Issue:** <description of the violation>

**How to fix:** <concrete, actionable steps the developer should take>

Where `<severity>` is one of:
- **Violation** — Clear breach of an accepted ADR
- **Needs human verification** — Suspicious pattern a reviewer should check

## Step 7 — Interactive fix flow (post-review)

1. If no violations were found, stop (nothing to fix).
2. If violations were found, ask the user which violations they'd like help fixing (multi-select via `AskUserQuestion`).
3. **Enter plan mode** (`EnterPlanMode`) to design a comprehensive fix plan for all selected violations. In plan mode:
   - Explore the codebase to understand the full context of each violation (related modules, existing patterns, dependencies).
   - Design concrete fixes for each selected violation, referencing existing code patterns.
   - Present the plan for user approval via `ExitPlanMode`.
4. Once the user approves the plan, implement all fixes.
5. **Re-run the full ADR review** on the same scope to confirm all selected violations are resolved. If new or remaining violations are detected, report them and offer another fix cycle.
