# ADR-000 — Adoption of Architectural Decision Records (ADRs)

## Status

**Proposed**

## Context

This project has evolved with important technical decisions that were not formally documented. This makes onboarding, automated review, and the traceability of "why" each choice was made difficult. Maintaining a centralized record of decisions is critical as the project grows.

## Decision

We have adopted ADRs as the formal mechanism for recording architectural decisions. Each ADR is a sequentially numbered Markdown file in `.claude/adr/`.

### Rules

1. Every significant architectural decision (new framework, new library, new communication pattern, new authentication strategy, new directory structure) must have a corresponding ADR.
2. ADRs follow the `TEMPLATE.md` template in this directory.
3. Valid statuses: `Proposed`, `Accepted`, `Deprecated`, `Superseded by ADR-XXX`.
4. When an ADR is replaced, the original file must have its status updated to `Superseded by ADR-XXX`.
5. The `README.md` in this directory maintains an up-to-date index of all ADRs.
6. The `CLAUDE.md` file at the root of the repository must be updated with detection signatures for each newly accepted ADR.
7. ADRs are immutable after acceptance — changes require a new ADR that supersedes the previous one.

## Consequences

### Positive

- Complete traceability of technical decisions.
- Accelerated onboarding: new devs (and AI agents) understand the "why" quickly.
- Automated review made possible via detection signatures in CLAUDE.md.

### Negative

- Maintenance overhead: every new decision requires documentation.

### Risks

- ADRs can become outdated if discipline is not maintained.

## References

- [Michael Nygard — Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)

---

**Date:** {{YYYY-MM-DD}}
**Author(s):** {{Team}}
