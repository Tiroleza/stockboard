import { expect, test } from '@playwright/test';

test('redireciona visitantes sem login', async ({ page }) => {
  await page.goto('/assistente');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button', { name: 'Abrir assistente financeiro' })).toHaveCount(0);
});

test('envia uma pergunta e permite reenviá-la quando a consulta falha', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('auth-storage', JSON.stringify({
      state: {
        user: { id: 'assistant-test', tenantId: 'tenant-test', role: 'OWNER', plan: 'VIP' },
        accessToken: 'assistant-test-token',
      },
      version: 0,
    }));
  });
  await page.route('**/api/v1/**', route => route.fulfill({
    json: { data: [], meta: { total: 0, nextCursor: null } },
  }));
  await page.route('**/api/v1/assistant/alerts', route => route.fulfill({
    json: { data: [{ id: 'pending:8', title: '8 pedidos pendentes', message: 'Confira os pedidos pendentes.', level: 'info' }] },
  }));

  let attempts = 0;
  await page.route('**/api/v1/assistant/messages', async route => {
    expect(route.request().postDataJSON()).toEqual({ message: 'Vendas por canal', period: '7' });
    expect(route.request().headers().authorization).toBe('Bearer assistant-test-token');
    attempts++;
    await route.fulfill(attempts === 1
      ? { status: 500, json: { error: { message: 'Falha de teste' } } }
      : { json: { data: {
        paragraphs: ['Mercado Livre registrou R$ 120,00.', ...Array.from({ length: 20 }, (_, i) => `Detalhe de vendas ${i + 1} no período selecionado.`)],
        periodDays: 7,
        dataUpdatedAt: null,
      } } });
  });

  await page.goto('/orders');
  const launcher = page.getByRole('button', { name: 'Abrir assistente financeiro' });
  await expect(launcher).toHaveAttribute('aria-description', 'Novos alertas');
  await launcher.click();
  await expect(page.getByRole('heading', { name: 'Assistente financeiro' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '8 pedidos pendentes' })).toBeVisible();
  await expect(launcher).toHaveCount(0);
  await page.getByRole('button', { name: '7 dias', exact: true }).click();
  await page.getByRole('button', { name: 'Vendas por canal' }).click();
  const input = page.getByRole('textbox', { name: 'Escreva sua pergunta' });
  await expect(page.getByText('Não foi possível consultar os indicadores.')).toBeVisible();
  await expect(input).toHaveValue('Vendas por canal');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();

  const log = page.getByRole('log', { name: 'Conversa com o assistente' });
  await expect(log).toContainText('Mercado Livre registrou R$ 120,00.');
  await expect(log).toContainText('Janela do painel · 7 dias');
  await expect(input).toHaveValue('');
  expect(attempts).toBe(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.setViewportSize({ width: 844, height: 390 });
  const panel = page.getByRole('region', { name: 'Assistente financeiro', exact: true });
  const topbar = page.getByRole('banner');
  const [panelBox, topbarBox, inputBox] = await Promise.all([panel.boundingBox(), topbar.boundingBox(), input.boundingBox()]);
  expect(panelBox!.y).toBeGreaterThan(topbarBox!.y + topbarBox!.height);
  expect(inputBox!.y + inputBox!.height).toBeLessThan(panelBox!.y + panelBox!.height);
  expect(await log.evaluate(element => {
    const viewport = element.parentElement!;
    return viewport.scrollHeight > viewport.clientHeight && viewport.scrollTop > 0;
  })).toBe(true);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('link', { name: 'Conexões', exact: true }).click();
  await expect(page).toHaveURL(/\/connections$/);
  await expect(log).toContainText('Mercado Livre registrou R$ 120,00.');
  await page.getByRole('heading', { name: 'Assistente financeiro' }).focus();
  await page.keyboard.press('Escape');
  await expect(launcher).toBeFocused();
  await expect(launcher).not.toHaveAttribute('aria-description', 'Novos alertas');
});
