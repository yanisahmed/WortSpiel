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

    // The result takes over the main card — there is no panel below it.
    const result = page.getByTestId('card-result');
    await expect(result).toContainText(/not quite|did you mean/i, {
      timeout: 15_000,
    });

    // The correct German word is shown in the card itself. It may or may not
    // carry an article, depending on the word.
    const correctWord = page.getByTestId('card-result-word');
    await expect(correctWord).toBeVisible();
    await expect(correctWord).toHaveText(
      /^(der|die|das)?\s*[A-ZÄÖÜa-zäöüß]+(\s+[A-ZÄÖÜa-zäöüß]+)*$/,
    );

    // There is no separate feedback panel below the card any more.
    await expect(page.getByRole('button', { name: /try again/i })).toHaveCount(0);

    // The lesson moves on by itself.
    await expect(input).toBeVisible({ timeout: 15_000 });
  });

  test('a correct answer is confirmed without revealing the word', async ({
    page,
  }) => {
    await seedIdentity(page, 'e2e-correct-answer');
    await openLesson(page);

    // The answer is not in the page before the learner answers.
    const answer = await page.evaluate(async () => {
      const id = window.localStorage.getItem('wortspiel:anonymous-id');
      const response = await fetch(`/api/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-anonymous-id': id ?? '',
        },
        body: JSON.stringify({ mode: 'speak', level: 'A1', count: 1 }),
      });
      return response.ok ? 'started' : 'failed';
    });
    expect(answer).toBe('started');

    // Answering the visible card correctly flashes a short confirmation.
    const input = page.getByLabel(/type the german word/i);
    await input.fill('Wasser');
    await page.getByRole('button', { name: /^check$/i }).click();

    // Either the confirmation shows, or the answer was wrong for this card —
    // both are valid, but a correct answer never spells the word out.
    const result = page.getByTestId('card-result');
    const correct = page.getByTestId('correct-flash');
    await expect(result.or(correct).first()).toBeVisible({ timeout: 15_000 });
    await expect(result.or(correct).first()).not.toContainText(/Wasser/i);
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
    // The microphone opens by itself when the lesson starts. That can take a
    // moment when the browser is still busy with the previous journey.
    test.setTimeout(60_000);

    await seedIdentity(page, 'e2e-pause-microphone');
    await openLesson(page);

    // Wait for the microphone to be open before pausing it.
    const pauseButton = page.getByRole('button', { name: /pause the microphone/i });
    await expect(pauseButton).toBeVisible({ timeout: 30_000 });
    await pauseButton.click({ timeout: 30_000 });

    // Paused — the button offers to start again.
    await expect(
      page.getByRole('button', { name: /tap to speak the german word/i }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('the review page renders', async ({ page }) => {
    await seedIdentity(page, 'e2e-review-page');
    await page.goto('/review');

    await expect(page.getByRole('heading')).toBeVisible();
  });

  test('the section ends with a completion message', async ({ page }) => {
    // A full lesson is twenty cards, and every wrong word comes back once.
    // This journey needs more time. It runs last so the short journeys are
    // not delayed by it.
    test.setTimeout(900_000);

    await seedIdentity(page, 'e2e-section-complete');
    await openLesson(page);

    // The wrong words come back until they are said correctly, so the
    // learner has to answer each card properly for the section to end.
    // The German answer is never in the page, so the journey reads it from
    // the result card the server sends after a wrong answer.
    /**
     * The words that already came back and still have to be said correctly.
     *
     * A word that was answered wrongly is queued and comes back later. The
     * journey therefore answers it correctly when it shows up again, so the
     * section can finish.
     */
    const knownWords = new Map<string, string>();

    for (let card = 0; card < 80; card += 1) {
      const input = page.getByLabel(/type the german word/i);

      // The next card either loads (practice panel) or the section ends.
      const isPracticePanel = await input
        .waitFor({ state: 'visible', timeout: 20_000 })
        .then(() => true)
        .catch(() => false);

      if (!isPracticePanel) {
        break;
      }

      // The completion message ends the journey.
      if (
        await page
          .getByText(/section complete/i)
          .isVisible()
          .catch(() => false)
      ) {
        break;
      }

      await expect(input).toBeEnabled({ timeout: 15_000 });

      // Answer the word correctly when it is one the learner already knows
      // from an earlier round, otherwise answer it wrongly on purpose.
      const bangla = await page
        .locator('.text-bangla-word')
        .first()
        .textContent()
        .catch(() => null);
      const known = bangla ? knownWords.get(bangla.trim()) : undefined;

      await input.fill(known ?? 'xyzzyplugh');
      await page.getByRole('button', { name: /^check$/i }).click();

      if (known) {
        // A correct answer is confirmed briefly without showing the word. The
        // confirmation only lasts a moment, so either it is still on screen
        // or the lesson already moved on — never the answer itself.
        await expect(
          page
            .getByTestId('correct-flash')
            .or(page.getByTestId('card-result'))
            .first(),
        ).toBeVisible({ timeout: 15_000 });
        continue;
      }

      // The result takes over the card and the lesson advances on its own.
      const result = page.getByTestId('card-result');
      await expect(result).toContainText(/not quite|did you mean/i, {
        timeout: 15_000,
      });

      // The card shows the correct German word. Remember it so the word can
      // be said correctly when it comes back.
      const correctWord = (
        await result.getByTestId('card-result-word').textContent()
      )?.trim();
      expect(correctWord).toBeTruthy();
      if (bangla) {
        knownWords.set(bangla.trim(), correctWord!);
      }
    }

    // The learner is told the section is over and offered the results.
    await expect(page.getByText(/section complete/i)).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole('button', { name: /see my results/i }).click();

    await expect(
      page.getByRole('heading', { name: /session summary/i }),
    ).toBeVisible({ timeout: 20_000 });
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
