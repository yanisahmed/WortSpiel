import { expect, test } from '@playwright/test';

/**
 * Checks the live sign-in badge against the production deployment.
 *
 * The badge is only rendered from the lg breakpoint upwards, so the viewport
 * is widened before the page loads.
 *
 * Run with:
 *   E2E_BASE_URL=https://wortspiel-black.vercel.app npx playwright test tests/e2e/production-badge.spec.ts
 */
// The check is about the live deployment, so it only runs when the suite is
// pointed at it. The badge number comes from the data that is shipped, which
// the local build also has, but the deployment is what the check is for.
const productionBaseUrl = process.env.E2E_BASE_URL ?? '';
const isProduction = productionBaseUrl.includes('vercel.app');

test('the sign-in badge shows the real vocabulary size', async ({ page }) => {
  // The production server needs longer than the local one to answer.
  test.setTimeout(120_000);

  test.skip(
    !isProduction,
    'Runs against the live deployment — set E2E_BASE_URL to the production URL.',
  );

  // The brand panel only renders from the lg breakpoint upwards.
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto('/login', { waitUntil: 'commit' });

  const badge = page.getByText(/words,\s*A1 to B1/);
  await expect(badge).toBeVisible({ timeout: 60_000 });

  const text = await badge.textContent();
  expect(text?.trim()).toBe('1200 words, A1 to B1');
});
