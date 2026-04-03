# ADR-011 — Observability & Backups

## Status

**Accepted**

## Context

StockBoard operates as a financial tool where data loss or undetected failures directly impact merchant trust and decision-making. The system synchronizes with four marketplace APIs on 30-minute intervals, computes financial metrics, and serves a dashboard that must load in under 3 seconds. Without observability, silent sync failures could leave merchants with stale data, and without reliable backups, a database incident could destroy financial records. Requirements RNF-001 (performance), RNF-002 (scalability), RNF-003 (availability), and RNF-011 (backups) mandate these practices.

## Decision

Implement structured logging, health checks, sync monitoring, and backup policies using managed service capabilities and lightweight tooling.

### Rules

1. All backend logs must use structured JSON format via Pino (Fastify's default logger). Every log entry must include: timestamp, log level, request ID (correlation), module name, and message.
2. Log levels must follow standard severity: `error` (failures requiring immediate attention), `warn` (degraded state), `info` (significant events), `debug` (development only, disabled in production).
3. A `/health` endpoint must be exposed on the backend returning: overall status, database connectivity, Redis connectivity, and last successful sync timestamp per marketplace.
4. Marketplace sync status must be tracked per adapter: last sync time, records synced, errors encountered, next scheduled sync. This data must be visible in an admin panel accessible to the Owner role.
5. Sync failures must trigger an internal alert after 3 consecutive failures for the same marketplace. Alert channels: in-app notification to Owner (MVP), email notification (post-MVP).
6. Supabase managed backups must be relied upon for daily database backups. Backup retention must be at minimum 30 days (RNF-011).
7. A manual backup/export endpoint must be available for the Owner role to trigger an on-demand database export of their tenant data (supports LGPD data portability — ADR-007, Rule 8).
8. Dashboard page load time must be monitored. If the home panel consistently exceeds 2 seconds (warning threshold) or 3 seconds (critical threshold — RNF-001), an alert must be generated.
9. All BullMQ job queues must have dead-letter queues configured. Failed jobs must be retried 3 times before moving to the dead-letter queue for manual inspection.

## Consequences

### Positive

- Structured JSON logs enable easy searching and filtering in any log aggregation tool
- Health endpoint enables uptime monitoring via simple HTTP checks
- Sync tracking gives merchants transparency into data freshness
- Supabase managed backups eliminate the need for custom backup infrastructure
- Dead-letter queues prevent lost sync jobs

### Negative

- Structured logging adds slight overhead per request compared to plain text
- Monitoring dashboard (admin panel) is additional UI surface to build and maintain
- Alert fatigue risk if thresholds are too sensitive

### Risks

- Supabase free tier backup retention may not meet the 30-day requirement — verify with plan details
- Log volume may grow quickly with four marketplace syncs every 30 minutes — retention policy needed
- Health endpoint must not expose sensitive internal state to unauthenticated callers

## References

- [Pino Logger](https://getpino.io/)
- [BullMQ Documentation — Dead Letter Queues](https://docs.bullmq.io/)
- [Supabase Backup & Recovery](https://supabase.com/docs/guides/platform/backups)
- StockBoard Requirements: RNF-001 (performance), RNF-002 (scalability), RNF-003 (availability 99.5%), RNF-011 (daily backups, 30-day retention)

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
