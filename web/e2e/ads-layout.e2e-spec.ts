import { expect, test } from '@playwright/test';

for (const plan of ['FREE', 'VIP'] as const) {
  test(`layout de publicidade no plano ${plan}`, async ({ page }) => {
    await page.addInitScript((selectedPlan) => {
      localStorage.setItem('auth-storage', JSON.stringify({
        state: { user: { id: 'ad-test-user', email: 'ads@example.com', role: 'OWNER', tenantId: 'ad-test-tenant', plan: selectedPlan }, accessToken: 'layout-test-token' },
        version: 0,
      }));
    }, plan);
    await page.route('**/api/v1/**', (route) => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, nextCursor: null, requestId: 'layout-test' } }),
    }));
    await page.setViewportSize({ width: 1800, height: 1000 });
    await page.goto('/orders');
    const placements = page.locator('[data-ad-placement]');
    await expect(page.getByRole('heading', { name: 'Pedidos', exact: true })).toBeVisible();
    if (plan === 'VIP') {
      await expect(placements).toHaveCount(0);
    } else {
      await expect(placements).toHaveCount(2);
      await expect(page.getByRole('complementary', { name: 'Publicidade à esquerda' })).toBeVisible();
      await expect(page.getByRole('complementary', { name: 'Publicidade à direita' })).toBeVisible();
      await page.setViewportSize({ width: 1366, height: 900 });
      await expect(page.getByRole('complementary', { name: 'Publicidade à esquerda', includeHidden: true })).toBeHidden();
      await expect(page.getByRole('complementary', { name: 'Publicidade à direita' })).toBeVisible();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    for (const placement of await placements.all()) await expect(placement).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
