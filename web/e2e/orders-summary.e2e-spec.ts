import { expect, test } from '@playwright/test';
import { MOCK_ORDERS } from '../src/lib/mocks/orders';

test('demonstra resumo, filtro por status e detalhes sem API', async ({ page }) => {
  const apiRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes(':3000/')) apiRequests.push(request.url());
  });
  await page.goto('/demo/pedidos');
  await expect(page.getByRole('note')).toContainText('pedidos fictícios');
  const summary = page.getByRole('region', { name: 'Resumo por status' });
  const paid = MOCK_ORDERS.filter((order) => order.status === 'PAID');
  const card = summary.getByRole('button', { name: /^Pago/ });
  await expect(card).toContainText(String(paid.length));
  await expect(card).toContainText((paid.reduce((sum, order) => sum + order.totalAmountCents, 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
  await card.click();
  await expect(page).toHaveURL(/status=PAID/);
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  const rows = page.getByRole('table').locator('tbody tr');
  await expect(rows).toHaveCount(paid.length);
  await expect(rows.first()).toContainText('Pago');
  await rows.first().getByRole('button').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await summary.getByRole('button', { name: 'Todos os status' }).click();
  await expect(card).toHaveAttribute('aria-pressed', 'false');
  await expect(page).not.toHaveURL(/status=/);
  await page.goto('/demo/pedidos?search=pedido-inexistente');
  await expect(summary.getByRole('button', { name: /^Pago/ })).toContainText('R$ 0,00');
  expect(apiRequests).toEqual([]);
});
