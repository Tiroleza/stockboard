---
name: Reconciliation design decisions
description: Edge cases and design choices in ReconciliationService — orphan payments, multi-payment orders, status logic
type: project
---

## Reconciliation status assignment logic

Each reconciliation run produces exactly 4 statuses (ADR-006):

1. MATCHED — order found with ≥1 APPROVED payment whose amountCents equals order.totalAmountCents
2. UNMATCHED_SALE — order found but 0 APPROVED payments
3. AMOUNT_MISMATCH — order found + APPROVED payment found, but amounts differ (diffCents = abs diff in centavos)
4. UNMATCHED_PAYMENT — APPROVED payment found with no corresponding active order

## Multi-payment orders

When multiple APPROVED payments exist for one order, we use the most recent (ORDER BY paidAt DESC, take first).
This is a deliberate simplification — partial payments are not yet modelled in the schema.

## Orphan payment detection

After processing all active orders, a second query fetches APPROVED payments whose orderId is NOT IN the processed order IDs set. These become UNMATCHED_PAYMENT results.

Why notIn works: cancelled/returned orders are excluded from the first query, so their payments will correctly appear as UNMATCHED_PAYMENT.

## Soft-delete handling

All queries filter deletedAt: null on both orders and payments. Soft-deleted records are invisible to reconciliation (ADR-004 compliance).

## Scope filtering

reconcile() accepts optional marketplace and since parameters.
- marketplace filters both the order and the orphan-payment queries.
- since filters by createdAt on both queries.

## Amount comparison

All comparisons use integer centavos. Math.abs() is used for diffCents — no floating point involved (ADR-006).
