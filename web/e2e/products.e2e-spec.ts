import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import type { PrismaClient as Client } from '../../api/node_modules/@prisma/client';

const requireApi = createRequire(new URL('../../api/package.json', import.meta.url));
const { PrismaClient } = requireApi('@prisma/client');
const { PrismaPg } = requireApi('@prisma/adapter-pg');
const { parse } = requireApi('dotenv');
const { hash } = requireApi('bcrypt');
const env = { ...parse(readFileSync(new URL('../../api/.env', import.meta.url))), ...parse(readFileSync(new URL('../../api/.env.local', import.meta.url))) };
const url = env.DATABASE_POOL_URL ?? env.DATABASE_URL;
if (!url || new URL(url).hostname !== '127.0.0.1' || env.NODE_ENV === 'production') throw new Error('Test requires a local development database');
const db: Client = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const tag = `e2e-catalog-${Date.now()}`;
const ids = [tag, `${tag}-other`];
const password = 'ProductsTest!2026';
const ownerEmail = `${tag}@example.test`;
const assistantEmail = `${tag}-assistant@example.test`;
const otherEmail = `${tag}-other@example.test`;
let firstStore = '', secondStore = '', shopeeStore = '', foreignStore = '', realStore = '';

test.beforeAll(async () => {
  const passwordHash = await hash(password, 12);
  await db.tenant.create({ data: { id: ids[0], name: 'Catálogo de teste', isDemo: true } });
  await db.tenant.create({ data: { id: ids[1], name: 'Empresa isolada', isDemo: true } });
  await db.user.createMany({ data: [
    { tenantId: ids[0], email: ownerEmail, passwordHash, role: 'OWNER' },
    { tenantId: ids[0], email: assistantEmail, passwordHash, role: 'ASSISTANT' },
    { tenantId: ids[1], email: otherEmail, passwordHash, role: 'OWNER' },
  ] });
  for (const [name, marketplace, tenantId, demo] of [
    ['Loja ML Centro', 'MERCADO_LIVRE', ids[0], true], ['Loja ML Sul', 'MERCADO_LIVRE', ids[0], true], ['Loja Shopee', 'SHOPEE', ids[0], true],
    ['Loja de outra empresa', 'SHOPEE', ids[1], true], ['Loja oficial', 'SHOPEE', ids[0], false],
  ] as const) {
    const store = await db.marketplaceStore.create({ data: { tenantId, name, marketplace, isDemo: demo, externalAccountId: name } });
    if (name === 'Loja ML Centro') firstStore = store.id;
    if (name === 'Loja ML Sul') secondStore = store.id;
    if (name === 'Loja Shopee') shopeeStore = store.id;
    if (name === 'Loja de outra empresa') foreignStore = store.id;
    if (name === 'Loja oficial') realStore = store.id;
  }
});

test.afterAll(async () => {
  // Delete only records of the disposable tenants created by this test run.
  if (!ids.every(id => id.startsWith('e2e-catalog-'))) throw new Error('Invalid fixture scope');
  await db.productListing.deleteMany({ where: { tenantId: { in: ids } } });
  await db.product.deleteMany({ where: { tenantId: { in: ids } } });
  await db.marketplaceStore.deleteMany({ where: { tenantId: { in: ids } } });
  await db.auditLog.deleteMany({ where: { tenantId: { in: ids } } });
  await db.user.deleteMany({ where: { tenantId: { in: ids } } });
  await db.tenant.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});

test('cadastro e custos, lojas distintas, edição local, permissões e celular', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/login');
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await page.getByLabel('E-mail', { exact: true }).fill(ownerEmail);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
  await page.goto('/products');
  await expect(page.getByText('Seu catálogo começa aqui')).toBeVisible();
  await page.getByRole('button', { name: 'Novo produto', exact: true }).click();
  await page.getByLabel('Nome do produto').fill('Fone de teste');
  await page.getByRole('dialog').getByLabel('SKU', { exact: false }).fill('fone-qa');
  await page.getByLabel('Custo de compra').fill('100,25');
  await page.getByLabel('Embalagem').fill('3,50');
  await page.getByLabel('Outros custos').fill('1,25');
  await page.getByLabel('Preço de referência').fill('199,90');
  await expect(page.getByRole('dialog')).toContainText('R$ 105,00');
  await page.getByRole('button', { name: 'Salvar produto', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const row = page.getByRole('row').filter({ hasText: 'Fone de teste' });
  await expect(row).toContainText('FONE-QA');
  await expect(row).toContainText('R$ 105,00');

  const token = await page.evaluate(() => JSON.parse(localStorage.getItem('auth-storage')!).state.accessToken);
  const headers = { Authorization: `Bearer ${token}` };
  const api = 'http://localhost:3000/api/v1';
  const data = (await (await page.request.get(`${api}/products`, { headers })).json()).data[0];
  const productId = data.id;
  const body = { storeId: firstStore, externalId: 'SIM-FONE', title: 'Fone ML Centro', priceCents: 19990, stock: 12, status: 'ACTIVE' };
  for (const value of [body, { ...body, storeId: secondStore, priceCents: 20990, stock: 8 }, { ...body, storeId: shopeeStore, priceCents: 21990, stock: 5 }]) {
    expect((await page.request.post(`${api}/products/${productId}/listings`, { headers, data: value })).status()).toBe(201);
  }
  expect((await page.request.post(`${api}/products/${productId}/listings`, { headers, data: { ...body, storeId: foreignStore } })).status()).toBe(404);
  expect((await page.request.post(`${api}/products/${productId}/listings`, { headers, data: { ...body, storeId: realStore } })).status()).toBe(403);
  expect((await page.request.post(`${api}/products/${productId}/listings`, { headers, data: body })).status()).toBe(409);
  expect((await page.request.get(`${api}/products`)).status()).toBe(401);
  const assistant = await page.request.post(`${api}/auth/login`, { data: { email: assistantEmail, password } });
  const assistantHeaders = { Authorization: `Bearer ${(await assistant.json()).data.accessToken}` };
  expect((await page.request.patch(`${api}/products/${productId}/archive`, { headers: assistantHeaders, data: { archived: true } })).status()).toBe(403);
  const other = await page.request.post(`${api}/auth/login`, { data: { email: otherEmail, password } });
  const otherHeaders = { Authorization: `Bearer ${(await other.json()).data.accessToken}` };
  expect((await page.request.get(`${api}/products/${productId}`, { headers: otherHeaders })).status()).toBe(404);

  const otherProductResponse = await page.request.post(`${api}/products`, { headers: otherHeaders, data: { name: 'Produto temporário', sku: 'OTHER-001', salePriceCents: 20000, purchaseCostCents: 10000, packagingCostCents: 0, otherCostCents: 0, notes: null } });
  expect(otherProductResponse.status()).toBe(201);
  const otherProductId = (await otherProductResponse.json()).data.id;
  expect((await page.request.post(`${api}/products/${otherProductId}/listings`, { headers: otherHeaders, data: { ...body, storeId: foreignStore } })).status()).toBe(201);
  expect((await page.request.delete(`${api}/users/me`, { headers: otherHeaders })).status()).toBe(200);
  expect(await db.tenant.count({ where: { id: ids[1] } })).toBe(0);
  expect(await db.product.count({ where: { id: productId, tenantId: ids[0] } })).toBe(1);

  await page.getByRole('button', { name: 'Editar Fone de teste', exact: true }).click();
  await page.getByLabel('Custo de compra').fill('110,25');
  await page.getByRole('button', { name: 'Salvar produto', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(row).toContainText('R$ 115,00');
  const updatedProduct = (await (await page.request.get(`${api}/products/${productId}`, { headers })).json()).data;
  expect(updatedProduct.purchaseCostCents).toBe(11025);
  expect(updatedProduct.listings.find((l: { storeId: string }) => l.storeId === firstStore).priceCents).toBe(19990);
  expect((await page.request.post(`${api}/products`, { headers, data: { name: 'Duplicado', sku: 'fone-qa', salePriceCents: null, purchaseCostCents: 0, packagingCostCents: 0, otherCostCents: 0, notes: null } })).status()).toBe(409);
  await expect(db.productListing.create({ data: { tenantId: ids[1], productId, storeId: foreignStore, externalId: 'cross-tenant', title: 'Should fail', priceCents: 1, stock: 0 } })).rejects.toMatchObject({ code: 'P2003' });
  await page.reload();
  await expect(row.getByText('Mercado Livre', { exact: true })).toHaveCount(2);
  await expect(row.getByText('Shopee', { exact: true })).toHaveCount(1);
  await page.getByRole('group', { name: 'Filtrar por marketplace' }).getByRole('button', { name: 'Shopee', exact: true }).click();
  await expect(row.getByText('Mercado Livre', { exact: true })).toHaveCount(0);
  await expect(row).toContainText('R$ 219,90');
  await page.getByRole('group', { name: 'Filtrar por marketplace' }).getByRole('button', { name: 'Mercado Livre', exact: true }).click();
  await page.getByLabel('Loja', { exact: true }).selectOption(secondStore);
  await expect(row).toContainText('R$ 209,90');
  await expect(row).not.toContainText('Loja ML Centro');
  await page.getByRole('button', { name: 'Anúncios de Fone de teste', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('article')).toHaveCount(3);
  await page.getByRole('dialog').getByRole('article').filter({ hasText: 'Loja Shopee' }).getByRole('button', { name: 'Editar anúncio simulado' }).click();
  await page.getByLabel('Preço do anúncio').fill('229,90');
  await page.getByLabel('Estoque', { exact: true }).fill('7');
  await page.getByRole('button', { name: 'Salvar anúncio simulado' }).click();
  await expect(page.getByRole('dialog').getByRole('article').filter({ hasText: 'Loja Shopee' })).toContainText('R$ 229,90');
  await page.keyboard.press('Escape');
  await page.getByRole('group', { name: 'Filtrar por marketplace' }).getByRole('button', { name: 'Todos os canais' }).click();
  await page.getByRole('button', { name: 'Arquivar Fone de teste', exact: true }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole('button', { name: 'Arquivados', exact: true }).click();
  await expect(row).toBeVisible();
  await page.getByRole('button', { name: 'Reativar Fone de teste', exact: true }).click();
  await page.getByRole('button', { name: 'Ativos', exact: true }).click();
  await expect(row).toBeVisible();
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: 'Exportar CSV' }).click();
  expect((await download).suggestedFilename()).toMatch(/produtos-stockboard.*\.csv$/);
  await page.getByLabel('Buscar por nome ou SKU').fill('inexistente');
  await expect(page.getByText('Nenhum produto encontrado')).toBeVisible();
  await page.getByRole('button', { name: 'Limpar busca' }).click();
  await expect(row).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('article').filter({ hasText: 'Fone de teste' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});


test('visual do catálogo demonstrativo e anúncios por loja', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await page.getByLabel('E-mail', { exact: true }).fill('stockboard@visitante.com');
  await page.getByLabel('Senha', { exact: true }).fill('stock777@');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
  await page.goto('/products');
  await expect(page.getByRole('table')).toContainText('DEMO-FONE-BT');
  await page.screenshot({ path: 'test-results/products/catalog-demo.png', fullPage: true });
  await page.getByRole('button', { name: 'Anúncios de Fone Bluetooth JBL Tune', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('article')).toHaveCount(2);
  await page.screenshot({ path: 'test-results/products/listings-demo.png' });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('article').filter({ hasText: 'Fone Bluetooth JBL Tune' })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'test-results/products/catalog-mobile.png' });
});
