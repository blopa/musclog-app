import { defineConfig } from '@playwright/test';

// Serve the exact same export at a real project subpath, not at the server root.
const basePath = process.env.STORYBOOK_BASE_PATH || '';
if (basePath && !/^\/[\w-]+(?:\/[\w-]+)*$/.test(basePath)) {
  throw new Error('STORYBOOK_BASE_PATH must be an absolute path without a trailing slash');
}

const origin = 'http://127.0.0.1:4174';
const baseURL = `${origin}${basePath}/`;
const server = 'python3 -m http.server 4174 --bind 127.0.0.1';
const command = basePath
  ? `root=$(mktemp -d); trap 'rm -rf "$root"' EXIT; mkdir -p "$(dirname "$root${basePath}")"; ln -s "$PWD/storybook-static" "$root${basePath}"; ${server} --directory "$root"`
  : `${server} --directory storybook-static`;

export default defineConfig({
  testMatch: '**/tests/storybook.spec.ts',
  timeout: 90_000,
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    headless: true,
    launchOptions: process.env.MUSCLOG_CHROMIUM_PATH
      ? { executablePath: process.env.MUSCLOG_CHROMIUM_PATH }
      : {},
  },
  webServer: {
    command,
    url: baseURL,
    timeout: 30_000,
    reuseExistingServer: false,
  },
});
