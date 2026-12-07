import { expect, test, type Page } from '@playwright/test';

/**
 * The learner journeys that matter for the MVP.
 *
 * These run against a real browser and a real database, so they cover the
 * paths the unit and component tests cannot: routing, the network round trip
 * to the API, and the layout at every supported viewport.
 */

const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
] as const;

/**
 * Give the learner a stable identity across the requests of one test.
 *
 * Every test gets its own identity so a previous run's progress cannot
 * change what the dashboard shows.
 */
async function seedIdentity(page: Page, id: string): Promise<void> {
  await page.addInitScript((value) => {
    window.localStorage.setItem(
      'wortspiel:anonymous-id',
      value,
    );
  }, id);
}

/**
 * Open a lesson from the dashboard and wait for the card screen.
 *
 * The microphone opens by itself, so the button offers a pause rather than
 * a start.
 */
async function openLesson(page: Page): Promise<void> {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: /start speaking lesson/i }).click();
  await page.waitForURL(/\/learn\//);
  await expect(
    page.getByRole('button', { name: /pause the microphone/i }),
  ).toBeVisible({ timeout: 15_000 });
}

/** Assert that the page does not scroll sideways. */
async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);
}

test.describe('WortSpiel learner journeys', () => {
  test('onboarding leads a new learner to the dashboard', async ({ page }) => {
    // A brand new learner has no identity yet.
    await page.addInitScript(() => {
      window.localStorage.removeItem('wortspiel:anonymous-id');
    });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: /speak german/i })).toBeVisible();

    await page.getByRole('link', { name: /start learning/i }).click();

    await page.waitForURL(/\/dashboard/);
    await expect(
      page.getByRole('heading', { name: /কী শিখবেন আজ\?/ }),
    ).toBeVisible();
  });

  test('the dashboard offers every level and starts a lesson', async ({ page }) => {
    await seedIdentity(page, 'e2e-dashboard-levels');
    await page.goto('/dashboard');

    await expect(page.getByRole('radio', { name: /^A1/ })).toBeVisible();
    await expect(page.getByRole('radio', { name: /^A2/ })).toBeVisible();
    await expect(page.getByRole('radio', { name: /^B1/ })).toBeVisible();

    // No error banner when the database is reachable. The Next.js dev-tools
    // overlay also uses role="alert", so the assertion targets the message.
    await expect(page.getByText(/could not start the lesson/i)).toHaveCount(0);

    await page.getByRole('button', { name: /start speaking lesson/i }).click();
    await page.waitForURL(/\/learn\//);
    await expect(
      page.getByRole('button', { name: /pause the microphone/i }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('a wrong text answer is graded and the learner can retry', async ({
    page,
  }) => {
    await seedIdentity(page, 'e2e-wrong-answer');
    await openLesson(page);

    const input = page.getByLabel(/type the german word/i);
    await input.fill('xyzzyplugh');
    await page.getByRole('button', { name: /^check$/i }).click();

    const feedback = page.getByRole('status');
    await expect(feedback).toContainText(/not quite|did you mean/i, {
      timeout: 15_000,
    });
    await expect(page.getByRole('button', { name: /try again/i })).toBeVisible();

    // Retrying must return the learner to the practice panel.
    await page.getByRole('button', { name: /try again/i }).click();
    await expect(input).toBeVisible();
  });

  test('the microphone and a text fallback are both offered', async ({ page }) => {
    await seedIdentity(page, 'e2e-microphone-fallback');
    await openLesson(page);

    await expect(
      page.getByRole('button', { name: /pause the microphone/i }),
    ).toBeVisible();
    await expect(page.getByLabel(/type the german word/i)).toBeVisible();
  });

  test('the learner can pause the microphone', async ({ page }) => {
    await seedIdentity(page, 'e2e-pause-microphone');
    await openLesson(page);

    await page.getByRole('button', { name: /pause the microphone/i }).click();

    // Paused — the button offers to start again.
    await expect(
      page.getByRole('button', { name: /tap to speak the german word/i }),
    ).toBeVisible();
  });

  test('the section ends with a completion message', async ({ page }) => {
    // A full lesson is twenty cards, so this journey needs more time.
    test.setTimeout(180_000);

    await seedIdentity(page, 'e2e-section-complete');
    await openLesson(page);

    // Answer every card with a deliberately wrong answer, then use
    // "Continue" until the section is finished.
    for (let card = 0; card < 30; card += 1) {
      const input = page.getByLabel(/type the german word/i);

      // The next card either loads (practice panel) or the section ends.
      const isPracticePanel = await input
        .waitFor({ state: 'visible', timeout: 20_000 })
        .then(() => true)
        .catch(() => false);

      if (!isPracticePanel) {
        break;
      }

      await expect(input).toBeEnabled({ timeout: 15_000 });
      await input.fill('xyzzyplugh');
      await page.getByRole('button', { name: /^check$/i }).click();

      // A wrong answer shows the feedback panel with a "Continue" button.
      const continueButton = page.getByRole('button', { name: /^continue$/i });
      await continueButton.waitFor({ state: 'visible', timeout: 15_000 });
      await continueButton.click();
    }

    // The learner is told the section is over and offered the results.
    await expect(page.getByText(/section complete/i)).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole('button', { name: /see my results/i }).click();

    await expect(
      page.getByRole('heading', { name: /session summary/i }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/of 20 correct/i)).toBeVisible();
  });

  test('the review page renders', async ({ page }) => {
    await seedIdentity(page, 'e2e-review-page');
    await page.goto('/review');

    await expect(page.getByRole('heading')).toBeVisible();
  });
});

test.describe('WortSpiel responsive layout', () => {
  for (const viewport of VIEWPORTS) {
    test(`the dashboard is usable at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await seedIdentity(page, `e2e-dashboard-${viewport.name}`);
      await page.goto('/dashboard');

      await expect(
        page.getByRole('heading', { name: /কী শিখবেন আজ\?/ }),
      ).toBeVisible();

      await expectNoHorizontalOverflow(page);

      await expect(
        page.getByRole('button', { name: /start speaking lesson/i }),
      ).toBeVisible();
    });

    test(`the lesson card is usable at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await seedIdentity(page, `e2e-lesson-${viewport.name}`);
      await openLesson(page);

      await expectNoHorizontalOverflow(page);
    });
  }
});
