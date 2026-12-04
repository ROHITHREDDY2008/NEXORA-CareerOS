import { defineConfig, devices } from '@playwright/test';

const E2E_PORT = process.env.E2E_PORT || '3100';

export default defineConfig({
  testDir: './src/tests',
  testMatch: '**/*.e2e.spec.ts',
  timeout: 60000,
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: `http://localhost:${E2E_PORT}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run start',
    port: Number(E2E_PORT),
    reuseExistingServer: false,
    timeout: 120000,
    env: {
      PORT: E2E_PORT,
      NODE_ENV: 'production',
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'] },
    },
  ],
});
