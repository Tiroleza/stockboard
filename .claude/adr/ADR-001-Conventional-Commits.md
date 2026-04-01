# ADR-001 — Conventional Commits

## Status

**Proposed**

## Context

Without a standardized commit message format, git history becomes hard to parse, automated changelog generation is impossible, and semantic versioning must be done manually. As Claude Code writes most commits, enforcing a convention is trivial and high-impact.

## Decision

All commits must follow the [Conventional Commits](https://www.conventionalcommits.org/) specification.

### Format

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

### Rules

1. Every commit message must start with a valid type prefix followed by a colon and space.
2. Valid types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
3. Scope is optional but recommended. It should be a module, feature, or area name (e.g., `auth`, `api`, `ci`).
4. Description must be lowercase, imperative mood, no period at the end.
5. Breaking changes must include `BREAKING CHANGE:` in the footer or `!` after the type/scope (e.g., `feat!: remove legacy endpoint`).
6. Multi-line body is optional — use it to explain "why", not "what" (the diff shows "what").
7. `Co-Authored-By` footers are allowed and expected when Claude Code writes the commit.

### Type Reference

| Type | When to use | Bumps version? |
|---|---|---|
| `feat` | New feature or capability | MINOR |
| `fix` | Bug fix | PATCH |
| `docs` | Documentation only | - |
| `style` | Formatting, whitespace, semicolons (no logic change) | - |
| `refactor` | Code change that neither fixes a bug nor adds a feature | - |
| `perf` | Performance improvement | PATCH |
| `test` | Adding or fixing tests | - |
| `build` | Build system, dependencies, tooling | - |
| `ci` | CI/CD configuration | - |
| `chore` | Maintenance tasks, cleanup | - |
| `revert` | Reverts a previous commit | - |

### Examples

```
feat(auth): add OAuth2 login flow
fix(api): handle null response from payment endpoint
docs: update ADR-003 with new retry policy
refactor(repo): extract shared validation logic
ci: add secrets scan to PR workflow
feat!: drop support for Node 16

BREAKING CHANGE: minimum Node version is now 18.
```

## Consequences

### Positive

- Git history is machine-readable and human-scannable.
- Automated changelog generation becomes possible.
- Semantic versioning can be derived from commit types.
- Claude Code naturally follows this pattern when instructed.

### Negative

- Slight overhead for manual commits (but most are Claude-assisted).

### Risks

- None significant — convention is lightweight and widely adopted.

## References

- [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)
- [Angular Commit Guidelines](https://github.com/angular/angular/blob/main/CONTRIBUTING.md#-commit-message-format)

---

**Date:** {{YYYY-MM-DD}}
**Author(s):** {{Team}}
