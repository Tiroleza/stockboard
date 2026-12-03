import { test, expect } from '@playwright/test';

test('apresentação com banco local: login, totais, filtros, detalhes, exportação e sincronização', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/login');
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await page.getByLabel('E-mail', { exact: true }).fill('stockboard@visitante.com');
  await page.getByLabel('Senha', { exact: true }).fill('stock777@');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
  await expect(page.getByRole('note')).toContainText('dados simulados');
  const token = await page.evaluate(() => JSON.parse(localStorage.getItem('auth-storage')!).state.accessToken);
  const headers = { Authorization: `Bearer ${token}` };
  const api = 'http://localhost:3000/api/v1';
  const get = async (path: string) => {
    const result = await page.request.get(`${api}/${path}`, { headers });
    expect(result.ok()).toBeTruthy(); return result.json();
  };
  expect((await get('health')).status).toBe('ok');
  expect((await page.request.post(`${api}/demo/sync/SHOPEE`)).status()).toBe(401);
  const all = [];
  let cursor = '';
  do {
    const result = await get(`orders?limit=100${cursor ? `&cursor=${cursor}` : ''}`);
    all.push(...result.data); cursor = result.meta.nextCursor;
  } while (cursor);
  expect(all.length).toBeGreaterThanOrEqual(360);
  expect(new Set(all.map(o => o.marketplace)).size).toBe(2);
  expect(new Set(all.map(o => o.status)).size).toBe(6);
  for (const o of all) {
    expect(o.items.reduce((n: number, item: { quantity: number; unitPriceCents: number }) => n + item.quantity * item.unitPriceCents, 0)).toBe(o.totalAmountCents);
    if (o.netMarginCents !== null) {
      const f = o.financialBreakdown;
      expect(o.netMarginCents).toBe(f.grossRevenueCents - f.marketplaceFeeCents - f.shippingCents - f.otherFeesCents - f.productCostCents);
    }
  }
  const kpis = (await get('kpis?period=90')).data;
  const active = all.filter(o => ['PAID', 'SHIPPED', 'DELIVERED'].includes(o.status));
  expect(kpis.financialAvailable).toBe(true);
  expect(kpis.orderVolume).toBe(active.length);
  expect(kpis.totalRevenueCents).toBe(active.reduce((n, o) => n + o.totalAmountCents, 0));
  expect(kpis.netProfitCents).toBe(active.reduce((n, o) => n + o.netMarginCents, 0));
  const connections = (await get('marketplace/connections')).data;
  expect(connections).toHaveLength(2);
  expect(connections.every((c: { isDemo: boolean }) => c.isDemo)).toBe(true);
  expect(JSON.stringify(connections)).not.toMatch(/accessToken|refreshToken/);
  await expect(page.getByText('Pedidos reais importados.', { exact: false })).toHaveCount(0);
  await expect(page.locator('.recharts-line-curve')).toHaveCount(2);
  expect(await page.locator('.recharts-line-curve').first().getAttribute('d')).toMatch(/^M/);
  await page.screenshot({ path: 'test-results/presentation/dashboard.png', fullPage: true });
  await page.goto('/orders?period=90');
  const rows = page.getByRole('table').locator('tbody tr');
  await expect(rows.first()).toContainText('DEMO-');
  await rows.first().getByRole('button').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({ path: 'test-results/presentation/order-detail.png', fullPage: true });
  await page.keyboard.press('Escape');
  await page.getByRole('region', { name: 'Resumo por status' }).getByRole('button', { name: /^Pago/ }).click();
  await expect(page).toHaveURL(/status=PAID/);
  await expect(rows.first()).toContainText('Pago');
  for (const kind of ['CSV', 'PDF']) {
    await page.getByRole('button', { name: 'Exportar', exact: true }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: `Exportar ${kind}` }).click();
    expect((await download).suggestedFilename()).toMatch(new RegExp(`\\.${kind.toLowerCase()}$`));
  }
  await page.goto('/orders?period=90&preset=negativeMargin');
  await expect(rows.first()).toContainText('DEMO-');
  const negative = (await get('orders?attentionPreset=negativeMargin&limit=100')).data;
  expect(negative.length).toBeGreaterThan(0);
  expect(negative.every((o: { netMarginCents: number }) => o.netMarginCents < 0)).toBe(true);
  await page.goto('/pendencias?period=90');
  await expect(page.getByRole('article').first()).toBeVisible();
  await page.getByRole('link', { name: 'Ver pedido' }).first().click();
  await expect(page).toHaveURL(/search=DEMO/);
  await expect(rows).toHaveCount(1);
  await page.goto('/connections');
  await expect(page.getByText('• Simulado')).toHaveCount(2);
  await page.getByRole('button', { name: 'Sincronizar demonstração' }).first().click();
  await expect(page.getByRole('status')).toContainText('3 novos pedidos simulados');
  const after = await get('orders?limit=1');
  expect(after.meta.total).toBe(all.length + 3);
  expect(after.data[0].externalId).toMatch(/^DEMO-LIVE-/);
  await page.screenshot({ path: 'test-results/presentation/connections.png', fullPage: true });
  await page.reload();
  await expect(page.getByText('• Simulado')).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/orders');
  await expect(page.getByRole('heading', { name: 'Pedidos', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Menu da conta' }).click();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(errors).toEqual([]);
});
