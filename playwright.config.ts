import { defineConfig, devices } from '@playwright/test';

/**
 * The command that runs a package script.
 *
 * On Windows the PowerShell execution policy often blocks the `npm` shim, so
 * `npm.cmd` is used there. The README documents the same thing for manual
 * runs.
 */
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

/**
 * Playwright configuration for the end-to-end journeys.
 *
 * The journeys run against the production build, because that is what the
 * learners get. The dev server compiles the routes on the fly, which makes it
 * slower and slower over a long run and would let a timing problem hide in
 * the test.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `${npmCommand} run build && ${npmCommand} run start`,
        url: 'http://127.0.0.1:3000',
        reuseExistingServer: false,
        timeout: 300_000,
      },
});
