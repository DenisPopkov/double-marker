import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

const baseURL = process.env.DM_LOCAL_URL || 'http://127.0.0.1:4375';
if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(baseURL).hostname))
  throw Error('Only loopback is allowed.');
const alternate =
  process.env.CHROMIUM_PATH ||
  [
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(existsSync);

export default defineConfig({
  testDir: 'tests/browser',
  globalSetup: './tests/browser/setup.ts',
  timeout: 65000,
  expect: { timeout: 7500 },
  forbidOnly: true,
  workers: 3,
  fullyParallel: true,
  retries: 0,
  outputDir: 'test-results/stage6',
  reporter: [['list'], ['json', { outputFile: 'test-results/stage6/results.json' }]],
  use: {
    baseURL,
    locale: 'ru-RU',
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    actionTimeout: 7000,
    navigationTimeout: 18000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', launchOptions: { executablePath: alternate } } },
    { name: 'webkit', use: { browserName: 'webkit' } },
    ...(process.env.DM_FIREFOX === '1' ? [{ name: 'firefox', use: { browserName: 'firefox' as const } }] : []),
  ],
  webServer: process.env.DM_LOCAL_URL
    ? undefined
    : {
        command: 'node --import tsx server/start.ts',
        url: new URL('/api/health', baseURL).href,
        env: { DM_PORT: '4375', DM_LAN: 'false', DM_HOST: '127.0.0.1', PUBLIC_SITE_URL: baseURL },
        reuseExistingServer: false,
        gracefulShutdown: { signal: 'SIGTERM', timeout: 10000 },
      },
});
