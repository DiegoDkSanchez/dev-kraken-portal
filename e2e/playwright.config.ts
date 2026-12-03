import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';
import { portalURL } from './config/environment.js';

const artifacts = process.env.E2E_ARTIFACTS_DIR || path.resolve(import.meta.dirname, 'artifacts');
export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  outputDir: path.join(artifacts, 'results'),
  reporter: [['list'], ['html', { outputFolder: path.join(artifacts, 'report'), open: 'never' }]],
  use: {
    baseURL: portalURL,
    screenshot: 'on',
    video: 'on',
    trace: 'on',
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 1000 },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
