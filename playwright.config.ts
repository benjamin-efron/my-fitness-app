import path from 'node:path';

import { defineConfig } from '@playwright/test';

const url = 'http://127.0.0.1:8090';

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
    // Sends the headers expo-sqlite needs in a browser. It's this copy's script,
    // since the app being served may be another copy, such as main's.
    command: `python3 ${JSON.stringify(path.join(__dirname, 'scripts', 'serve.py'))} dist --port 8090`,
    cwd: process.env.SCREENSHOT_APP ?? '.',
    url,
  },
});
