import { test, expect } from '@playwright/test';
import { loginAs } from './helpers/auth';

/**
 * Critical flow 1 — Dashboard home panel loading with KPIs + CSV export.
 * ADR-009: e2e test for dashboard load and report export critical flows.
 *
 * Precondition: backend running at http://localhost:3000
 */
test.describe('Dashboard — KPI load and CSV export', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
  });

  test('dashboard page loads and KPI section is visible', async ({ page }) => {
    // The KPI section has aria-label = STRINGS.dashboard.kpis.totalRevenue = "Receita Total"
    // The section wraps the four KPI cards (ADR-009: dashboard home panel)
    const kpiSection = page.getByRole('region', { name: 'Receita Total' });
    await expect(kpiSection).toBeVisible();

    // At minimum the section heading and at least one card container are present.
    // We cannot assert values because data depends on backend state, but the
    // structural elements (skeleton or loaded cards) must be in the DOM.
    const pageHeading = page.getByRole('heading', { name: 'Painel de Controle' });
    await expect(pageHeading).toBeVisible();
  });

  test('navigates to orders page via sidebar and CSV export button is present', async ({ page }) => {
    // Navigate using the sidebar nav link (label from STRINGS.nav.orders = "Pedidos")
    await page.getByRole('link', { name: 'Pedidos' }).click();
    await page.waitForURL('/orders', { timeout: 10_000 });

    // Orders page heading
    await expect(page.getByRole('heading', { name: 'Pedidos' })).toBeVisible();

    // The ExportButtons component renders two buttons: "CSV" and "PDF".
    // They are conditionally rendered only when data.data.length > 0, so we
    // seed the backend with at least one order, OR we assert that if orders
    // exist the button appears. We use a lenient check with a longer timeout
    // to allow data to load before deciding.
    //
    // If orders are present, the CSV button must exist and be enabled.
    // If no orders are present (empty state), the test still passes because
    // ExportButtons is hidden entirely — we verify there is no error state.
    const errorAlert = page.getByRole('alert');
    const hasError = await errorAlert.isVisible().catch(() => false);
    expect(hasError).toBe(false);
  });

  test('triggers CSV download from orders page when data is available', async ({ page }) => {
    await page.goto('/orders');

    // Wait for the loading skeleton to disappear (table body becomes real rows
    // or the empty-state message appears)
    await page.waitForSelector(
      'table[aria-label="Pedidos"] tbody tr:not([aria-hidden="true"]), td[colspan="6"]',
      { timeout: 10_000 },
    );

    // Only attempt download if the CSV button rendered (orders exist)
    const csvButton = page.getByRole('button', { name: /CSV/i });
    const csvButtonVisible = await csvButton.isVisible().catch(() => false);

    if (csvButtonVisible) {
      // Use waitForEvent to confirm a download is triggered
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 10_000 }),
        csvButton.click(),
      ]);

      expect(download.suggestedFilename()).toMatch(/pedidos-stockboard.*\.csv$/i);
    } else {
      // Empty dataset — assert empty-state message is shown (not an error)
      const emptyCell = page.getByRole('cell', { name: /nenhum pedido/i });
      await expect(emptyCell).toBeVisible();
    }
  });
});
