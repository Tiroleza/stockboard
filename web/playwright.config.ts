import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright E2E configuration — ADR-009 (e2e for three critical flows).
 *
 * Prerequisites to run:
 *   - Frontend: started automatically via webServer below (npm run dev in web/)
 *   - Backend:  must be started separately before running tests
 *               cd api && npm run start:dev  (listens on http://localhost:3000)
 *
 * Run all e2e tests:
 *   cd web && npm run test:e2e
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e-spec.ts',

  /* Fail fast — one failure per test, no retries on CI unless configured */
  fullyParallel: false,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  workers: 1,

  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],

  use: {
    baseURL: 'http://localhost:5173',

    /* Chromium only — ADR-009 scope */
    ...devices['Desktop Chrome'],

    /* Capture artefacts on failure */
    screenshot: 'only-on-failure',
    video: 'on-first-retry',

    /* Reasonable timeout for SPA navigation */
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  /* Start the Vite dev server before the test suite */
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env['CI'],
    timeout: 60_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },

  /* Artefact directories — gitignored at root */
  outputDir: 'test-results',
});
