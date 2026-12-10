import { expect, test } from '@playwright/test';

/**
 * The single runtime check for startup and page availability.
 *
 * It boots the app and asserts that the main pages respond with a successful
 * status and render their expected content.
 */
test.describe('WortSpiel smoke test', () => {
  test('serves the sign-in screen at the homepage', async ({ page }) => {
    const response = await page.goto('/');

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole('heading', { name: /welcome back/i }),
    ).toBeVisible();
  });

  test('sends a signed-in learner from the homepage to the dashboard', async ({
    page,
  }) => {
    const email = `smoke-${Date.now()}@example.com`;

    const signup = await page.request.post('/api/auth/signup', {
      data: { email, password: 'correct horse 9', name: 'Smoke Learner' },
    });

    expect(signup.status()).toBe(201);

    await page.goto('/');
    await page.waitForURL(/\/dashboard/, { timeout: 20_000 });
    await expect(
      page.getByRole('heading', { name: /কী শিখবেন আজ\?/ }),
    ).toBeVisible();
  });

  test('serves the dashboard', async ({ page }) => {
    const response = await page.goto('/dashboard');

    expect(response?.status()).toBe(200);
    await expect(page.getByText(/A1/).first()).toBeVisible();
  });
});
