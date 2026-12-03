import { expect, test } from '@playwright/test';

test('calcula lucro, prejuízo e valida entradas sem usar a API', async ({ page }) => {
  const apiRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes(':3000/')) apiRequests.push(request.url());
  });
  await page.goto('/calculadora');
  const result = page.getByRole('region', { name: 'Resultado da venda' });
  await expect(result).toContainText('25,00');
  await expect(result).toContainText('Margem: 25%');
  await page.getByLabel('Custo do produto (R$)').fill('90');
  await expect(result).toContainText(/-R\$\s*15,00/);
  await expect(result).toContainText('Esta venda gera prejuízo');
  await page.getByLabel('Preço de venda (R$)').fill('0');
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Carregar exemplo' }).click();
  await page.getByLabel('Preço de venda (R$)').fill('100,50');
  await expect(result).toContainText('25,42');
  await page.getByLabel('Taxa do marketplace (%)').fill('101');
  await expect(page.getByRole('alert')).toBeVisible();
  expect(apiRequests).toEqual([]);
});
