import { expect, test } from '@playwright/test';

/**
 * The single runtime check for startup and page availability.
 *
 * It boots the app and asserts that the main pages respond with a successful
 * status and render their expected content.
 */
test.describe('WortSpiel smoke test', () => {
  test('serves the onboarding page', async ({ page }) => {
    const response = await page.goto('/');

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole('heading', { name: /speak german|learn german/i }).first(),
    ).toBeVisible();
  });

  test('serves the dashboard', async ({ page }) => {
    const response = await page.goto('/dashboard');

    expect(response?.status()).toBe(200);
    await expect(page.getByText(/A1/).first()).toBeVisible();
  });
});
