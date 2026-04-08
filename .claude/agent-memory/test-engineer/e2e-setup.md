---
name: E2E Playwright Setup
description: Playwright installed in web/, three critical-flow e2e specs created, auth helper, config details
type: project
---

Playwright (@playwright/test ^1.59.1) installed as devDependency in web/. Chromium only. Test dir: web/e2e/.

**Why:** ADR-009 mandates e2e tests for three critical flows: marketplace connection, dashboard load, report export.

**How to apply:** When extending or debugging e2e tests, all files live under web/e2e/. Run with `cd web && npm run test:e2e`. Backend must be started separately at http://localhost:3000 before tests run.

## Key files

- `web/playwright.config.ts` — baseURL 5173, chromium only, webServer starts `npm run dev`, screenshot on failure, video on retry
- `web/e2e/helpers/auth.ts` — `loginAs(page, email?, password?)` helper; reads E2E_EMAIL/E2E_PASSWORD env vars, falls back to test@example.com/password123
- `web/e2e/01-dashboard-export.e2e-spec.ts` — dashboard KPI load + CSV export from orders page
- `web/e2e/02-connections-filter.e2e-spec.ts` — connections page, Shopee card visible, connect sheet opens
- `web/e2e/03-reconciliation-export.e2e-spec.ts` — reconciliation filter UNMATCHED_SALE + PDF export

## Selector strategy

- Login form: `getByLabel('E-mail')`, `getByLabel('Senha')`, `getByRole('button', { name: 'Entrar' })`
- Sidebar nav: `getByRole('link', { name: 'Pedidos' })` etc. (labels from STRINGS.nav)
- KPI section: `getByRole('region', { name: 'Receita Total' })` (aria-label on <section>)
- Export buttons: `getByRole('button', { name: /CSV/i })` and `getByRole('button', { name: /PDF/i })`
- Reconciliation status filter: `getByLabel('Status de reconciliação')` then `selectOption('UNMATCHED_SALE')`
- Marketplace cards: `getByRole('heading', { name: 'Shopee' })` / `'Mercado Livre'`

## Notes

- Tests are data-resilient: export assertions are gated on button visibility (buttons hidden when data is empty)
- The sidebar label opacity is CSS-toggled at lg breakpoint but the link element is always in DOM, so getByRole works regardless of viewport
- No root package.json exists (not a workspace monorepo at root level) — test:e2e script lives only in web/package.json
- Artefact dirs (web/playwright-report/, web/test-results/) are gitignored at root
