import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e', testMatch: 'products.e2e-spec.ts', workers: 1, reporter: 'list',
  outputDir: 'test-results/products', timeout: 60000,
  use: { baseURL: 'http://localhost:5173', ...devices['Desktop Chrome'], channel: 'chrome', screenshot: 'only-on-failure' },
});
