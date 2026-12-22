import { defineConfig } from '@playwright/test';

export default defineConfig({
  testMatch: '**/tests/storybook.spec.ts',
  timeout: 90_000,
  use: {
    baseURL: 'http://127.0.0.1:4174',
    viewport: { width: 390, height: 844 },
    headless: true,
    launchOptions: process.env.MUSCLOG_CHROMIUM_PATH
      ? { executablePath: process.env.MUSCLOG_CHROMIUM_PATH }
      : {},
  },
  webServer: {
    command: 'python3 -m http.server 4174 --bind 127.0.0.1 --directory storybook-static',
    url: 'http://127.0.0.1:4174',
    timeout: 30_000,
    reuseExistingServer: false,
  },
});
