import { defineConfig, devices } from '@playwright/test';

const PORT = 4190;

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  // Away from Seattle on purpose: event times must not shift for visitors elsewhere.
  use: { baseURL: `http://localhost:${PORT}`, trace: 'on-first-retry', timezoneId: 'America/New_York' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    // The real server and the real build, with an empty throwaway database.
    command: 'npm run build && node ../api/server.js',
    env: { PORT: String(PORT), DB_PATH: ':memory:', CITY_EVENTS: 'false', SAMPLE_EVENTS: 'true', TRUST_PROXY: 'true' },
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
