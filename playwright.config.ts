import { defineConfig } from '@playwright/test';

export default defineConfig({
  testMatch: [
    '**/tests/screenshot-automation.spec.ts',
    '**/tests/screenshot-wrapped.spec.ts',
    '**/tests/screenshot-premium.spec.ts',
    '**/tests/screenshot-voice.spec.ts',
    '**/tests/screenshot-recipes.spec.ts',
    '**/tests/screenshot-devices.spec.ts',
    '**/tests/upgrade-compatibility.spec.ts',
    '**/tests/centered-scroll.spec.ts',
  ],
  timeout: 600000,
  use: {
    headless: true,
    launchOptions: process.env.MUSCLOG_CHROMIUM_PATH
      ? { executablePath: process.env.MUSCLOG_CHROMIUM_PATH }
      : {},
  },
  projects: [
    {
      name: 'portrait-6.5',
      use: {
        // Produces 1242 × 2688px screenshots (iPhone XS Max / 11 Pro Max)
        viewport: { width: 414, height: 896 },
        deviceScaleFactor: 3,
      },
    },
    {
      name: 'portrait-6.7',
      use: {
        // Produces 1284 × 2778px screenshots (iPhone 13/14/15 Pro Max)
        viewport: { width: 428, height: 926 },
        deviceScaleFactor: 3,
      },
    },
  ],
});
