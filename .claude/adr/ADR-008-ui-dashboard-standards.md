# ADR-008 — UI & Dashboard Standards

## Status

**Accepted**

## Context

StockBoard's primary interface is a financial dashboard that merchants use daily to monitor their multichannel e-commerce business. The UI must be responsive across devices (RNF-006), compatible with major browsers (RNF-007), and load in under 3 seconds (RNF-001). The dashboard includes KPI cards, comparative charts, filters, alerts, and financial tables. A consistent design system is needed to ensure visual coherence, accessibility, and development speed.

## Decision

Adopt shadcn/ui as the component library, Tailwind CSS for styling, and Recharts for data visualization. The frontend is a Vite + React SPA with strict UI patterns.

### Rules

1. All UI components must use shadcn/ui as the base component library. Custom components are only created when shadcn/ui does not provide the needed functionality.
2. Styling must use Tailwind CSS utility classes exclusively. No inline styles, no CSS modules, no styled-components. Global CSS is limited to Tailwind's `@layer` directives and CSS variables for theming.
3. All charts and data visualizations must use Recharts. No mixing of charting libraries.
4. The dashboard must be fully responsive: desktop (≥1024px), tablet (768px–1023px), and mobile (<768px) (RNF-006). Mobile-first approach — design for mobile, enhance for desktop.
5. Browser compatibility: Chrome, Firefox, Safari, and Edge — last two versions of each (RNF-007). No IE11 support.
6. The home panel (RF-014) must load and display KPIs within 3 seconds. KPI data is fetched from cached endpoints (see ADR-006, Rule 4) — no heavy computations on page load.
7. Advanced filters (RF-012) must support: marketplace, date range, product category, and payment status. Filter state must be preserved in URL query parameters for shareability and browser back/forward navigation.
8. All interactive elements must be keyboard accessible and meet WCAG 2.1 AA contrast requirements.
9. Loading states must use skeleton components (not spinners) for all data-dependent sections.
10. Error states must display user-friendly messages with retry actions — never raw error objects or stack traces.
11. All color values, spacing scales, border radii, and typography must be defined as CSS custom properties (design tokens) in a centralized theme file. Components must reference tokens — never hardcode hex values or pixel sizes. This enables future theming and white-label capability.
12. Dashboard route modules must be lazy-loaded using React's `lazy()` and `Suspense`. Only the home panel and auth pages are included in the initial bundle. All other routes (reports, settings, marketplace details) are loaded on demand to minimize initial load time.
13. All user-facing text strings must be externalized into a centralized constants/locale file from day one — never hardcoded inline in components. This prepares the codebase for future internationalization (RNF-015) without requiring a full refactor.

## Consequences

### Positive

- shadcn/ui + Tailwind provides a cohesive, professional design system out of the box
- Utility-first CSS eliminates naming collisions and dead CSS accumulation
- Recharts integrates naturally with React's component model and handles responsive charts well
- URL-based filter state enables bookmarking and sharing of specific dashboard views
- Skeleton loading improves perceived performance
- Centralized design tokens enable future theming and white-label opportunities with minimal effort
- Lazy-loaded routes keep the initial bundle small — fast first paint even as the app grows
- Externalized strings make i18n adoption a configuration change rather than a codebase rewrite

### Negative

- shadcn/ui components may need customization for complex financial data displays (e.g., reconciliation tables)
- Tailwind's utility classes can make JSX verbose for complex layouts
- Recharts has limited support for some advanced chart types (may need D3 for edge cases)
- Maintaining a design tokens file adds an extra layer of indirection when styling components
- Externalized strings add overhead to every UI component — developers must look up keys instead of reading inline text

### Risks

- Tailwind CSS version updates may introduce breaking changes in utility class names
- Large data tables (thousands of orders) may cause rendering performance issues — virtualization may be needed later

## References

- [shadcn/ui Documentation](https://ui.shadcn.com/)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Recharts Documentation](https://recharts.org/)
- [WCAG 2.1 AA Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- StockBoard Requirements: RF-010 (comparatives), RF-012 (filters), RF-014 (home panel), RNF-001 (performance), RNF-006 (responsive), RNF-007 (browser compatibility)

---

**Date:** 2026-04-02
**Author(s):** StockBoard Team
