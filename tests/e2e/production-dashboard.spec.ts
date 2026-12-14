import { expect, test } from '@playwright/test';

/**
 * Captures the production dashboard so the seeded topic counts can be
 * reviewed as an image.
 *
 * Run with:
 *   E2E_BASE_URL=https://wortspiel-black.vercel.app npx playwright test tests/e2e/production-dashboard.spec.ts
 */
test('the dashboard shows the seeded word counts for every topic', async ({
  page,
}) => {
  // The production server needs longer than the local one to answer.
  test.setTimeout(120_000);

  await page.setViewportSize({ width: 1440, height: 900 });

  const email = `prod-counts-${Date.now()}@example.com`;
  const password = 'correct horse 9';

  const signup = await page.request.post('/api/auth/signup', {
    data: { email, password, name: 'Production Learner' },
  });
  expect(signup.ok()).toBe(true);

  await page.goto('/login', { waitUntil: 'commit' });
  await page.getByLabel(/email address/i).fill(email);
  await page.getByLabel(/^password/i).fill(password);
  await page.getByRole('button', { name: /^log in$/i }).click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 });

  // The topic chips carry the per-topic counts.
  const counts = await page
    .locator('[aria-label="Choose a topic"] button')
    .evaluateAll((buttons) =>
      buttons.map((button) => button.textContent?.trim() ?? ''),
    );

  expect(counts.length).toBeGreaterThan(1);

  const total = counts
    .map((text) => {
      const match = text.match(/(\d+)\s*$/);
      return match ? Number(match[1]) : 0;
    })
    .reduce((sum, count) => sum + count, 0);

  expect(total).toBe(300);

  await page.screenshot({ path: 'screenshots/dashboard-300.png' });
});
