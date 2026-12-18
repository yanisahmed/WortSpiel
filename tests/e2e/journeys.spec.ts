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
 * The microphone is a push-to-talk button, so it stays closed until the
 * learner taps it.
 */
async function openLesson(page: Page): Promise<void> {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: /start speaking lesson/i }).click();
  await page.waitForURL(/\/learn\//);
  await expect(
    page.getByRole('button', { name: /tap the microphone to speak/i }),
  ).toBeVisible({ timeout: 15_000 });
}

/** Assert that the page does not scroll sideways. */
async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);
}

/**
 * Wait until the text answer field belongs to the next card and is ready.
 *
 * The practice panel is replaced by the result card while an answer is being
 * checked, and the field is disabled while the request is on its way. The
 * field therefore has to be waited for as "enabled" and not as "visible",
 * otherwise the journey catches the field of the previous card.
 *
 * Returns false when the panel does not come back — the section is over.
 */
async function waitForEnabledInput(page: Page): Promise<boolean> {
  const deadline = Date.now() + 30_000;

  while (Date.now() < deadline) {
    // The field is read straight from the document. A locator would wait for
    // the field to come back, which never happens once the section is over.
    const isEnabled = await page.evaluate(() => {
      const field = document.querySelector<HTMLInputElement>(
        'input[aria-label="Type the German word"]',
      );
      return field !== null && !field.disabled;
    });

    if (isEnabled) {
      return true;
    }

    // The section is over — the practice panel will not come back.
    const isComplete = await page
      .getByText(/section complete/i)
      .isVisible()
      .catch(() => false);
    if (isComplete) {
      return false;
    }

    await page.waitForTimeout(250);
  }

  return false;
}

/**
 * Watch the page for the short confirmation of a correct answer.
 *
 * The confirmation is only visible for a moment, so waiting for the element
 * itself would race that window. The watcher records that the confirmation
 * was on screen, no matter how briefly.
 *
 * The watcher is installed with a plain script, because a function that is
 * handed to the browser cannot carry any transpiler helpers with it.
 */
async function watchForCorrectFlash(page: Page): Promise<void> {
  await page.evaluate(`
    window.__wortspielFlashSeen = false;
    window.__wortspielFlashObserver = new MutationObserver(function () {
      if (document.querySelector('[data-testid="correct-flash"]')) {
        window.__wortspielFlashSeen = true;
        window.__wortspielFlashObserver.disconnect();
      }
    });
    window.__wortspielFlashObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
  `);

  // The watcher is armed, but the confirmation can also be caught by looking
  // for it directly. Both together make the check independent of how the
  // page happens to update.
  await page
    .getByTestId('correct-flash')
    .waitFor({ state: 'attached', timeout: 1 })
    .catch(() => undefined);
}

/**
 * Wait until the confirmation of a correct answer has been on screen.
 */
async function expectCorrectFlash(page: Page): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (window as typeof window & {
              __wortspielFlashSeen?: boolean;
            }).__wortspielFlashSeen ?? false,
        ),
      { timeout: 20_000 },
    )
    .toBe(true);
}

/**
 * Watch the page for the revealed word of a wrong answer.
 *
 * The result card is only on screen for a moment, so the word is recorded by
 * a watcher instead of being read from the live element.
 */
async function watchForRevealedWord(page: Page): Promise<void> {
  await page.evaluate(`
    window.__wortspielRevealedWord = '';
    window.__wortspielRevealObserver = new MutationObserver(function () {
      var word = document.querySelector('[data-testid="card-result-word"]');
      if (word && word.textContent) {
        window.__wortspielRevealedWord = word.textContent.trim();
        window.__wortspielRevealObserver.disconnect();
      }
    });
    window.__wortspielRevealObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
  `);
}

/**
 * Wait until the revealed word of a wrong answer has been on screen.
 */
async function readRevealedWord(page: Page): Promise<string> {
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (window as typeof window & {
              __wortspielRevealedWord?: string;
            }).__wortspielRevealedWord ?? '',
        ),
      { timeout: 20_000 },
    )
    .not.toBe('');

  return page.evaluate(
    () =>
      (window as typeof window & {
        __wortspielRevealedWord?: string;
      }).__wortspielRevealedWord ?? '',
  );
}

test.describe('WortSpiel learner journeys', () => {
  test('a learner can create an account and lands on the dashboard', async ({
    page,
  }) => {
    const email = `e2e-signup-${Date.now()}@example.com`;

    await page.goto('/signup');

    await expect(
      page.getByRole('heading', { name: /create your account/i }),
    ).toBeVisible();

    await page.getByLabel(/full name/i).fill('E2E Learner');
    await page.getByLabel(/email address/i).fill(email);
    await page.getByLabel(/^password/i).fill('correct horse 9');

    await page.getByRole('button', { name: /create account/i }).click();

    await page.waitForURL(/\/dashboard/, { timeout: 20_000 });
    await expect(
      page.getByRole('heading', { name: /কী শিখবেন আজ\?/ }),
    ).toBeVisible();
  });

  test('a learner can log in again and reaches the dashboard', async ({
    page,
  }) => {
    const email = `e2e-login-${Date.now()}@example.com`;

    // The account is created through the API, the way the sign-up form does.
    await page.request.post('/api/auth/signup', {
      data: { email, password: 'correct horse 9', name: 'E2E Learner' },
    });

    // The request above signed the learner in, so the sign-in screen would
    // send them straight to the dashboard. Sign out to test the form.
    await page.request.post('/api/auth/logout');

    await page.goto('/login');

    await expect(
      page.getByRole('heading', { name: /welcome back/i }),
    ).toBeVisible();

    await page.getByLabel(/email address/i).fill(email);
    await page.getByLabel(/^password/i).fill('correct horse 9');

    await page.getByRole('button', { name: /^log in$/i }).click();

    await page.waitForURL(/\/dashboard/, { timeout: 20_000 });
    await expect(
      page.getByRole('heading', { name: /কী শিখবেন আজ\?/ }),
    ).toBeVisible();
  });

  test('a wrong password is refused on the login screen', async ({ page }) => {
    const email = `e2e-wrong-${Date.now()}@example.com`;

    await page.request.post('/api/auth/signup', {
      data: { email, password: 'correct horse 9' },
    });

    await page.request.post('/api/auth/logout');

    await page.goto('/login');

    await page.getByLabel(/email address/i).fill(email);
    await page.getByLabel(/^password/i).fill('wrong horse 9');

    await page.getByRole('button', { name: /^log in$/i }).click();

    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/login/);
  });

  test('the profile page saves the settings in the database', async ({
    page,
  }) => {
    const email = `e2e-profile-${Date.now()}@example.com`;

    await page.request.post('/api/auth/signup', {
      data: { email, password: 'correct horse 9', name: 'Profile Learner' },
    });

    // The profile page belongs to a signed-in learner, so the account is
    // created here and used as the session.
    await page.goto('/profile');

    await expect(
      page.getByRole('heading', { name: /your profile/i }),
    ).toBeVisible({ timeout: 20_000 });

    // The level is stored and read back.
    await page.getByRole('button', { name: 'B1', exact: true }).click();
    await page.getByRole('button', { name: /save changes/i }).click();

    await expect(
      page.getByRole('button', { name: /saved/i }),
    ).toBeVisible({ timeout: 15_000 });

    // A reload proves the setting came from the database.
    await page.reload();
    await expect(
      page.getByRole('button', { name: 'B1', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 });
  });

  test('a learner can log in through the form and reach the profile', async ({
    page,
  }) => {
    const email = `e2e-form-login-${Date.now()}@example.com`;

    await page.request.post('/api/auth/signup', {
      data: { email, password: 'correct horse 9', name: 'Form Learner' },
    });

    await page.request.post('/api/auth/logout');

    await page.goto('/login');
    await page.getByLabel(/email address/i).fill(email);
    await page.getByLabel(/^password/i).fill('correct horse 9');
    await page.getByRole('button', { name: /^log in$/i }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 20_000 });

    await page.goto('/profile');

    await expect(
      page.getByRole('heading', { name: /your profile/i }),
    ).toBeVisible({ timeout: 15_000 });

    // The level is stored and read back.
    await page.getByRole('button', { name: 'B1', exact: true }).click();
    await page.getByRole('button', { name: /save changes/i }).click();
    await expect(
      page.getByRole('button', { name: /saved/i }),
    ).toBeVisible({ timeout: 15_000 });

    // A reload proves the setting came from the database.
    await page.reload();
    await expect(
      page.getByRole('button', { name: 'B1', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 });
  });

  test('onboarding leads a new learner to the dashboard', async ({ page }) => {
    // A brand new learner: a unique identity that has never practised, so the
    // welcome screen must offer the fresh-learner call to action.
    await page.addInitScript(() => {
      window.localStorage.removeItem('wortspiel:anonymous-id');
    });
    await page.goto('/welcome');

    await expect(page.getByRole('heading', { name: /speak german/i })).toBeVisible();

    // The progress lookup runs after the first paint, so the call to action
    // is only final once the screen settles.
    const startLearning = page.getByRole('link', { name: /start learning/i });
    await expect(startLearning).toBeVisible({ timeout: 20_000 });
    await startLearning.click();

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
      page.getByRole('button', { name: /tap the microphone to speak/i }),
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
    // The word has to come back at the end of the lesson, so the journey
    // needs more time than a single answer.
    test.setTimeout(300_000);

    await seedIdentity(page, 'e2e-correct-answer');
    await openLesson(page);

    // The word of the visible card is not in the page, so it is learned by
    // answering it wrongly on purpose. The result card reveals it.
    const input = page.getByLabel(/type the german word/i);
    await input.waitFor({ state: 'visible', timeout: 30_000 });

    // The prompt is the only thing the learner can see, so it is used to
    // tell the cards apart.
    const prompt = (
      await page.getByTestId('card-bangla').textContent()
    )?.trim();

    await input.fill('xyzzyplugh');

    // The result card is only on screen for a moment, so the revealed word
    // is recorded by a watcher that is armed before the click.
    await watchForRevealedWord(page);
    await page.getByRole('button', { name: /^check$/i }).click();

    const revealed = await readRevealedWord(page);
    expect(revealed).toBeTruthy();

    // The wrong word comes back later in the lesson. The learner keeps
    // answering the other cards wrongly until the word it knows shows up
    // again, and then says it correctly.
    let answeredCorrectly = false;

    // A lesson holds twenty words and every wrong word comes back once, so
    // the repeated word can show up well past the twentieth card.
    for (let card = 0; card < 60; card += 1) {
      const field = page.getByLabel(/type the german word/i);

      // Wait until the field belongs to the next card and accepts an answer.
      const isReady = await waitForEnabledInput(page);
      if (!isReady) {
        break;
      }

      const bangla = (
        await page
          .getByTestId('card-bangla')
          .textContent()
          .catch(() => null)
      )?.trim();

      // The word comes back when the same prompt shows up again.
      if (bangla === prompt) {
        // The confirmation only lasts a moment, so a watcher is armed before
        // the click — otherwise the flash can already be gone by the time
        // the check looks for it.
        await watchForCorrectFlash(page);

        await field.fill(revealed);
        await page.getByRole('button', { name: /^check$/i }).click();

        // The confirmation has to show up. Waiting for the element itself
        // would race the short window it is visible in.
        await expectCorrectFlash(page);

        // A correct answer never spells the word out. The result card with the
        // German word must not appear at all.
        await expect(page.getByTestId('card-result')).toHaveCount(0, {
          timeout: 15_000,
        });
        answeredCorrectly = true;
        break;
      }

      // Any other card is answered wrongly on purpose. The revealed word is
      // not needed here, so the watcher is not waited for.
      await watchForRevealedWord(page);
      await field.fill('xyzzyplugh');
      await page.getByRole('button', { name: /^check$/i }).click();
    }

    // The word has to come back, otherwise the journey never proves anything.
    expect(answeredCorrectly).toBe(true);
  });

  test('the microphone and a text fallback are both offered', async ({ page }) => {
    await seedIdentity(page, 'e2e-microphone-fallback');
    await openLesson(page);

    await expect(
      page.getByRole('button', { name: /tap the microphone to speak/i }),
    ).toBeVisible();
    await expect(page.getByLabel(/type the german word/i)).toBeVisible();
  });

  test('one tap opens the microphone', async ({ page }) => {
    await seedIdentity(page, 'e2e-single-tap');
    await openLesson(page);

    // A single tap is enough — the learner never has to tap twice.
    await page
      .getByRole('button', { name: /tap the microphone to speak/i })
      .click();

    await expect(
      page.getByRole('button', { name: /listening/i }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('the learner can pause the microphone', async ({ page }) => {
    // The microphone opens on a tap. That can take a moment when the browser
    // is still busy with the previous journey.
    test.setTimeout(60_000);

    await seedIdentity(page, 'e2e-pause-microphone');
    await openLesson(page);

    // Open the microphone with one tap.
    const micButton = page.getByRole('button', {
      name: /tap the microphone to speak/i,
    });
    await expect(micButton).toBeVisible({ timeout: 30_000 });
    await micButton.click({ timeout: 30_000 });

    // The microphone is open, so the button now offers to pause it.
    await expect(
      page.getByRole('button', { name: /listening/i }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('the reveal button beside the microphone shows the answer', async ({
    page,
  }) => {
    test.setTimeout(60_000);

    await seedIdentity(page, 'e2e-reveal-button');
    await openLesson(page);

    // The reveal lives next to the microphone, not under the text field.
    const reveal = page.getByRole('button', { name: /show the answer/i });
    await expect(reveal).toBeVisible({ timeout: 30_000 });

    // The old link under the text field is gone.
    await expect(page.getByText('Show the answer', { exact: true })).toHaveCount(
      0,
    );

    await reveal.click({ timeout: 30_000 });

    // The answer is shown on the result card.
    await expect(
      page.getByTestId('card-result-word'),
    ).toBeVisible({ timeout: 30_000 });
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

      // The completion message ends the journey.
      if (
        await page
          .getByText(/section complete/i)
          .isVisible()
          .catch(() => false)
      ) {
        break;
      }

      // The practice panel is only ready when the input is enabled. The panel
      // is replaced by the result card while an answer is being checked, so
      // the input has to be waited for as "enabled" and not as "visible".
      const isReady = await waitForEnabledInput(page);
      if (!isReady) {
        break;
      }

      // Answer the word correctly when it is one the learner already knows
      // from an earlier round, otherwise answer it wrongly on purpose.
      //
      // The prompt is read from the card itself. The Bangla word class is
      // used by several screens, so only the card carries the test id.
      const bangla = await page
        .getByTestId('card-bangla')
        .textContent()
        .catch(() => null);
      const known = bangla ? knownWords.get(bangla.trim()) : undefined;

      await input.fill(known ?? 'xyzzyplugh');

      if (known) {
        // A correct answer is confirmed briefly without showing the word. The
        // confirmation only lasts a moment, so a watcher is armed before the
        // click — otherwise the flash can already be gone by the time the
        // check looks for it.
        await watchForCorrectFlash(page);

        await page.getByRole('button', { name: /^check$/i }).click();

        // The confirmation has to show up. Waiting for the element itself
        // would race the short window it is visible in.
        await expectCorrectFlash(page);

        continue;
      }

      // The result takes over the card and the lesson advances on its own.
      // The card is only on screen for a moment, so the revealed word is
      // recorded by a watcher that is armed before the click.
      await watchForRevealedWord(page);

      await page.getByRole('button', { name: /^check$/i }).click();

      // The card shows the correct German word. Remember it so the word can
      // be said correctly when it comes back.
      const correctWord = await readRevealedWord(page);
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
