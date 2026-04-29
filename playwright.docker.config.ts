import { defineConfig, devices } from '@playwright/test';

// Smoke-test config for a running Docker Compose stack.
// Prereq: 'docker compose up -d --wait' must succeed before invoking this.
// No 'webServer' block — Compose is started manually.
export default defineConfig({
  testDir: './e2e',
  testMatch: ['docker-stack.spec.ts'],
  fullyParallel: false,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  workers: 1,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:3001',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
