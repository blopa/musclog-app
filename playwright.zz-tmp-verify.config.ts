import { defineConfig } from '@playwright/test';

export default defineConfig({
  testMatch: ['**/tests/screenshot-voice.spec.ts'],
  timeout: 600000,
  use: { headless: true },
  projects: [
    { name: 'zz-tmp-verify', use: { viewport: { width: 414, height: 896 }, deviceScaleFactor: 2 } },
  ],
});
