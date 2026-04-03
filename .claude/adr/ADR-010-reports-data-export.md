# ADR-010 — Reports & Data Export

## Status

**Accepted**

## Context

Merchants need to generate financial reports by period (daily, weekly, monthly) and export them for accounting, tax filing, or partner sharing (RF-006). The system must support PDF and CSV export formats. The decision of whether to generate reports client-side or server-side impacts performance, security, and the data volume that can be handled.

## Decision

Implement a hybrid report generation strategy: lightweight reports (< 1,000 rows) are generated client-side for instant feedback; heavy reports (≥ 1,000 rows) are generated server-side via async BullMQ jobs with download links.

### Rules

1. Report generation must support three period types: daily, weekly, and monthly (RF-006).
2. PDF reports must be generated using jsPDF or pdfmake. CSV reports must be generated using PapaParse.
3. Reports with fewer than 1,000 data rows must be generated client-side in the browser for instant download — no server round-trip needed.
4. Reports with 1,000 or more data rows must be generated server-side as an async BullMQ job. The user receives a notification when the report is ready, with a time-limited download link (24-hour expiration).
5. Server-generated report files must be stored in Supabase Storage with RLS policies — a user can only access their own reports.
6. Every report must include a header with: merchant name, report period, generation timestamp, and marketplace filter (if applied).
7. Financial values in reports must match exactly the values displayed on the dashboard — both use the same Financial Engine calculations (ADR-006).
8. Report generation must be available to both Owner and Assistant roles. Export actions must be recorded in the audit log (ADR-007, Rule 6).
9. Reports must support filtering by: marketplace, date range, product category, and payment status — matching the dashboard's advanced filters (RF-012).

## Consequences

### Positive

- Client-side generation for small reports gives merchants instant results with no server cost
- Server-side generation for large reports prevents browser freezing and memory issues
- Supabase Storage with RLS ensures report files are tenant-isolated
- Time-limited download links prevent stale report accumulation

### Negative

- Two code paths (client-side and server-side) for report generation increase maintenance surface
- Server-generated reports require BullMQ job infrastructure and Supabase Storage configuration
- PDF formatting with jsPDF/pdfmake can be tedious for complex financial layouts

### Risks

- Large merchants with tens of thousands of monthly orders may exceed Supabase Storage free tier limits
- Client-side PDF generation in mobile browsers may be slow for reports near the 1,000-row threshold
- Report data freshness depends on last sync — reports should display the sync timestamp clearly

## References

- [jsPDF Documentation](https://github.com/parallax/jsPDF)
- [pdfmake Documentation](https://pdfmake.github.io/docs/)
- [PapaParse Documentation](https://www.papaparse.com/)
- [Supabase Storage](https://supabase.com/docs/guides/storage)
- StockBoard Requirements: RF-006 (reports with PDF/CSV export)

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
