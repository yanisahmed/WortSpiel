import { expect, test } from '@playwright/test';

/**
 * Checks the live sign-in badge against the production deployment.
 *
 * Run with:
 *   E2E_BASE_URL=https://wortspiel-black.vercel.app npx playwright test tests/e2e/production-badge.spec.ts
 */
test('the sign-in badge shows the real vocabulary size', async ({ page }) => {
  // The brand panel only renders from the lg breakpoint upwards.
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto('/login', { waitUntil: 'domcontentloaded' });

  const badge = page.getByText(/words,\s*A1 to B1/);
  await expect(badge).toBeVisible({ timeout: 30_000 });

  const text = await badge.textContent();
  expect(text?.trim()).toBe('900 words, A1 to B1');
});
