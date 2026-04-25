import type { Page } from '@playwright/test';

/**
 * E2E auth helper — fills and submits the login form on /login.
 *
 * Credentials resolution order:
 *   1. Arguments passed explicitly to loginAs()
 *   2. E2E_EMAIL / E2E_PASSWORD environment variables
 *   3. Fallback values for local development
 *
 * After a successful submission the app redirects to / (dashboard).
 * The helper waits for that redirect before returning.
 */

const DEFAULT_EMAIL = 'test@example.com';
const DEFAULT_PASSWORD = 'password123';

export async function loginAs(
  page: Page,
  email: string = process.env['E2E_EMAIL'] ?? DEFAULT_EMAIL,
  password: string = process.env['E2E_PASSWORD'] ?? DEFAULT_PASSWORD,
): Promise<void> {
  await page.goto('/login');

  // The login form now lives inside an expandable glass card on the landing.
  const openLoginButton = page.getByTestId('open-login-card');
  if (await openLoginButton.isVisible()) {
    await openLoginButton.click();
  }

  // Email field — identified by the label "E-mail" (matches LoginPage FormLabel)
  await page.getByLabel('E-mail').fill(email);

  // Password field
  await page.getByLabel('Senha').fill(password);

  // Submit — button text comes from STRINGS.auth.login.submitButton = "Entrar"
  await page.getByTestId('submit-login').click();

  // Wait for redirect to dashboard root
  await page.waitForURL('/', { timeout: 15_000 });
}
