import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 390, height: 844 },
    channel: 'chrome',
    acceptDownloads: true
  },
  webServer: {
    command: 'npx vite dev --port 5173',
    url: 'http://localhost:5173/login',
    reuseExistingServer: true
  }
});
