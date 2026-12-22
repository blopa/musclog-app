import { defineConfig } from '@playwright/test';

// Narrow synthetic profile for the two external LLM review flows.
export default defineConfig({
  testMatch: '**/tests/draft-ingredient-details.spec.ts',
  outputDir: 'test-results/ingredient-review',
  timeout: 180000,
  use: {
    headless: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'en-GB',
    timezoneId: 'Europe/Amsterdam',
    launchOptions: process.env.MUSCLOG_CHROMIUM_PATH
      ? { executablePath: process.env.MUSCLOG_CHROMIUM_PATH }
      : {},
  },
});
