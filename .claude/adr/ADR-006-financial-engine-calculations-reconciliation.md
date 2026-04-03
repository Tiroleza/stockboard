# ADR-006 — Financial Engine: Calculations & Reconciliation

## Status

**Accepted**

## Context

The core value proposition of StockBoard is revealing the real cash flow and profit margins across multiple marketplaces. Merchants currently manage this manually across spreadsheets, leading to errors and blind spots. The system must calculate net profit margins per product and per platform (RF-004), automatically reconcile payments received versus sales made (RF-005), compute KPIs (RF-007), and trigger alerts on divergences (RF-008). The viability analysis identified that internal costs (supplier, own logistics) are not available via marketplace APIs and require manual input (RF-004 — Partially Viable).

## Decision

Implement a dedicated Financial Engine as a Domain-layer service that centralizes all financial calculations, reconciliation logic, and KPI computation. The engine operates on normalized data from marketplace adapters and merchant-provided cost inputs.

### Rules

1. All financial calculations must be performed using integer arithmetic (cents/centavos) to avoid floating-point precision errors. Monetary values are stored as integers in the database and only formatted to decimal for display.
2. Net profit margin calculation must follow the formula: `(revenue - marketplace_fees - shipping_costs - product_cost) / revenue * 100`, where `product_cost` is merchant-provided manual input.
3. Payment reconciliation must cross-reference: orders marked as paid in marketplace APIs vs. actual payments received (from financial APIs or imported bank statements). Divergences must be flagged with status `MATCHED`, `UNMATCHED_SALE`, `UNMATCHED_PAYMENT`, or `AMOUNT_MISMATCH`.
4. KPIs must be calculated server-side and cached in Redis, not computed on-the-fly in the frontend. Required KPIs: gross revenue, net revenue, average ticket, order volume, cancellation rate (RF-007).
5. Alert thresholds must be configurable per merchant (not global). Default thresholds: reconciliation divergence > 0 items, KPI drop > 15% compared to previous period (RF-008).
6. Alerts must be dispatched via in-app notifications as MVP, with email notifications as a follow-up. Alert generation runs as a scheduled BullMQ job after each sync cycle.
7. Merchant cost data (product cost, internal logistics) must be manageable via a dedicated UI screen with CSV/OFX import capability for bank statements (mitigating RF-004 and RF-005 partial viability).
8. All financial calculations must be auditable — every computed value must be traceable to its source data (order IDs, payment IDs, fee records).
9. Revenue targets and margin goals per channel (RF-013) are stored per merchant and compared against actuals in the dashboard with visual progress indicators.

## Consequences

### Positive

- Centralized financial logic ensures consistent calculations across dashboard, reports, and alerts
- Integer arithmetic eliminates floating-point rounding errors in financial data
- Cached KPIs enable sub-3-second dashboard loads (RNF-001)
- Reconciliation automation saves merchants hours of manual spreadsheet work
- Auditable calculations build trust with merchants

### Negative

- Dependency on merchant manual input for product costs reduces full automation
- Bank statement import (CSV/OFX) adds parsing complexity for varying bank formats
- Alert threshold configuration adds UI and storage complexity

### Risks

- Incorrect fee registry data (ADR-005, Rule 9) would cascade into wrong margin calculations
- Reconciliation accuracy depends on marketplace financial API granularity — Shopee and Magalu may have lower match rates
- High order volumes may make real-time reconciliation expensive — batch processing may be needed

## References

- [Martin Fowler — Money Pattern](https://martinfowler.com/eaaCatalog/money.html)
- StockBoard Requirements: RF-003 (cash flow), RF-004 (profit margin), RF-005 (reconciliation), RF-007 (KPIs), RF-008 (alerts), RF-013 (targets)
- StockBoard Viability Analysis: RF-004 and RF-005 partial viability, Section 5.5 (operation costs)

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
