import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e', testMatch: ['presentation.e2e-spec.ts', 'orders-summary.e2e-spec.ts'], workers: 1,
  reporter: 'list', outputDir: 'test-results/presentation',
  use: { baseURL: 'http://localhost:5173', ...devices['Desktop Chrome'], channel: 'chrome', screenshot: 'only-on-failure' },
});
