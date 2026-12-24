import { defineConfig, devices } from '@playwright/test'

// Start the API and the frontend first (see README, "Run the application").
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true, // every test signs up its own learner
  timeout: 60_000,
  expect: { timeout: 7_000 },
  use: {
    actionTimeout: 7_000,
    baseURL: process.env.APP_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
    { name: 'phone', use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 800 } } },
  ],
})
