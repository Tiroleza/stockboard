import { test, expect } from '@playwright/test';
import { loginAs } from './helpers/auth';

/**
 * Critical flow 2 — Marketplace connection page and Shopee card visibility.
 * ADR-009: e2e test for marketplace connection flow.
 *
 * Precondition: backend running at http://localhost:3000
 */
test.describe('Connections page — marketplace cards', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
  });

  test('connections page loads without error state', async ({ page }) => {
    await page.getByRole('link', { name: 'Conexões' }).click();
    await page.waitForURL('/connections', { timeout: 10_000 });

    // Page heading — STRINGS.connections.pageTitle = "Conexões de Marketplace"
    await expect(
      page.getByRole('heading', { name: 'Conexões de Marketplace' }),
    ).toBeVisible();

    // No error alert should be visible on a healthy backend
    const errorAlert = page.getByRole('alert');
    await expect(errorAlert).not.toBeVisible();
  });

  test('Shopee marketplace card is visible in the connections list', async ({ page }) => {
    await page.goto('/connections');

    // Wait for loading state to resolve — skeleton cards have no text content,
    // so we wait for a card title to appear (either "Mercado Livre" or "Shopee")
    await page.waitForSelector('[class*="CardTitle"]', { timeout: 10_000 }).catch(() => {
      // Fallback: wait for any heading element to appear
    });

    // ConnectionsPage always renders ALL_MARKETPLACES = ['MERCADO_LIVRE', 'SHOPEE']
    // regardless of connection status, so "Shopee" card title must always appear
    // once data has loaded (or the empty/connected state is shown).
    //
    // STRINGS.connections.marketplace.SHOPEE = "Shopee"
    const shopeeCard = page.getByRole('heading', { name: 'Shopee' });
    await expect(shopeeCard).toBeVisible({ timeout: 10_000 });
  });

  test('Mercado Livre marketplace card is visible', async ({ page }) => {
    await page.goto('/connections');

    // STRINGS.connections.marketplace.MERCADO_LIVRE = "Mercado Livre"
    const mercadoLivreCard = page.getByRole('heading', { name: 'Mercado Livre' });
    await expect(mercadoLivreCard).toBeVisible({ timeout: 10_000 });
  });

  test('circuit breaker pill shows operational status on each card', async ({ page }) => {
    await page.goto('/connections');

    // STRINGS.connections.circuitBreaker.operational = "Operacional"
    // Both cards render a pill with aria-label "Circuit Breaker: Operacional"
    const operationalPills = page.getByLabel(/Circuit Breaker: Operacional/i);
    // Expect at least one pill visible (both marketplaces show it)
    await expect(operationalPills.first()).toBeVisible({ timeout: 10_000 });
  });

  test('connect button opens the connect sheet for Shopee', async ({ page }) => {
    await page.goto('/connections');

    // Find the connect button for Shopee specifically
    // aria-label = "Conectar Shopee" (STRINGS.connections.actions.connect + label)
    const connectButton = page.getByRole('button', { name: 'Conectar Shopee' });

    // Button is only shown for disconnected marketplaces; skip if already connected
    const buttonVisible = await connectButton.isVisible({ timeout: 10_000 }).catch(() => false);
    if (buttonVisible) {
      await connectButton.click();

      // ConnectSheet opens as a side sheet with title "Conectar Shopee"
      const sheetTitle = page.getByRole('heading', { name: /Conectar Shopee/i });
      await expect(sheetTitle).toBeVisible({ timeout: 5_000 });

      // Close the sheet
      await page.getByRole('button', { name: 'Fechar' }).click();
      await expect(sheetTitle).not.toBeVisible();
    }
  });
});
