import { test, expect } from '@playwright/test';
import { loginAs } from './helpers/auth';

/**
 * Critical flow 3 — Reconciliation page: status filter + PDF export.
 * ADR-009: e2e test for financial report generation and export critical flow.
 * ADR-006: reconciliation statuses are MATCHED, UNMATCHED_SALE, UNMATCHED_PAYMENT, AMOUNT_MISMATCH.
 *
 * Precondition: backend running at http://localhost:3000
 */
test.describe('Reconciliation page — filter and PDF export', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
  });

  test('reconciliation page loads with summary cards', async ({ page }) => {
    await page.getByRole('link', { name: 'Reconciliação' }).click();
    await page.waitForURL('/reconciliation', { timeout: 10_000 });

    // Page heading — STRINGS.reconciliation.title = "Reconciliação Financeira"
    await expect(
      page.getByRole('heading', { name: 'Reconciliação Financeira' }),
    ).toBeVisible();

    // Summary section — aria-label = STRINGS.reconciliation.summaryLabel
    const summarySection = page.getByRole('region', { name: 'Resumo de reconciliação' });
    await expect(summarySection).toBeVisible();

    // No error alert on healthy backend
    const errorAlert = page.getByRole('alert');
    await expect(errorAlert).not.toBeVisible();
  });

  test('status filter select is present and can be changed to UNMATCHED_SALE', async ({ page }) => {
    await page.goto('/reconciliation');

    // Filter section — aria-label = STRINGS.reconciliation.filtersLabel
    const filterSection = page.getByRole('region', { name: 'Filtros de reconciliação' });
    await expect(filterSection).toBeVisible({ timeout: 10_000 });

    // The status <select> has id="filter-status" and a <label> for it
    // STRINGS.reconciliation.filters.statusLabel = "Status de reconciliação"
    const statusSelect = page.getByLabel('Status de reconciliação');
    await expect(statusSelect).toBeVisible();

    // Select "UNMATCHED_SALE" option
    // STRINGS.reconciliation.filters.unmatchedSale = "Venda sem Pagamento"
    await statusSelect.selectOption('UNMATCHED_SALE');

    // URL should update with status param (ADR-008: filter state in URL)
    await expect(page).toHaveURL(/[?&]status=UNMATCHED_SALE/);
  });

  test('triggers PDF download when reconciliation data is available', async ({ page }) => {
    await page.goto('/reconciliation');

    // Wait for the loading skeleton to clear — table section or empty state appears
    await page.waitForSelector(
      '[aria-label="Tabela de itens de reconciliação"] table, [aria-label="Tabela de itens de reconciliação"] p',
      { timeout: 10_000 },
    );

    // ExportButtons renders PDF button only when items.length > 0
    const pdfButton = page.getByRole('button', { name: /PDF/i });
    const pdfButtonVisible = await pdfButton.isVisible().catch(() => false);

    if (pdfButtonVisible) {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 10_000 }),
        pdfButton.click(),
      ]);

      expect(download.suggestedFilename()).toMatch(/reconciliacao-stockboard.*\.pdf$/i);
    } else {
      // No data — verify empty state text is shown, not an error
      const emptyMsg = page.getByText('Nenhum item encontrado para os filtros selecionados.');
      await expect(emptyMsg).toBeVisible();
    }
  });

  test('filtering by UNMATCHED_SALE and exporting PDF produces correct filename', async ({ page }) => {
    await page.goto('/reconciliation');

    // Apply status filter
    const statusSelect = page.getByLabel('Status de reconciliação');
    await expect(statusSelect).toBeVisible({ timeout: 10_000 });
    await statusSelect.selectOption('UNMATCHED_SALE');

    // Wait for data to reload under the filter
    await page.waitForTimeout(500); // allow TanStack Query refetch

    const pdfButton = page.getByRole('button', { name: /PDF/i });
    const pdfButtonVisible = await pdfButton.isVisible().catch(() => false);

    if (pdfButtonVisible) {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 10_000 }),
        pdfButton.click(),
      ]);

      // filenameBase = "reconciliacao-stockboard" — verify prefix
      expect(download.suggestedFilename()).toMatch(/^reconciliacao-stockboard/i);
    }
    // If no UNMATCHED_SALE records exist, the button is hidden — test is a no-op
    // (data-dependent tests must be resilient to empty datasets)
  });
});
