import { defineConfig } from '@playwright/test';

const url = 'http://localhost:8090';

// Run this through `make screenshots`, which builds the app first.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  timeout: 20_000,
  reporter: 'list',
  use: {
    baseURL: url,
    // About the size of a current iPhone.
    viewport: { width: 402, height: 874 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
  webServer: {
    command: 'npx expo serve --port 8090',
    cwd: process.env.SCREENSHOT_APP ?? '.',
    url,
  },
});
