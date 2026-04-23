import type { Page } from '@playwright/test';

const DEFAULT_EMAIL = 'test@example.com';
const DEFAULT_PASSWORD = 'password123';

export async function loginAs(
  page: Page,
  email: string = process.env['E2E_EMAIL'] ?? DEFAULT_EMAIL,
  password: string = process.env['E2E_PASSWORD'] ?? DEFAULT_PASSWORD,
): Promise<void> {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Login' }).click();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL('/', { timeout: 15_000 });
}
