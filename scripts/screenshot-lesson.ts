import { chromium } from '@playwright/test';

/**
 * Capture the lesson card of a running site, so the microphone and reveal
 * buttons can be checked visually.
 *
 * Usage: npx tsx scripts/screenshot-lesson.ts [baseUrl]
 */
async function main() {
  const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000';
  const browser = await chromium.launch();

  const email = `lesson-shot-${Date.now()}@wortspiel.test`;
  const password = '[REDACTED]';

  const setup = await browser.newContext();
  const setupPage = await setup.newPage();
  const created = await setupPage.request.post(`${baseUrl}/api/auth/signup`, {
    data: { email, password, name: 'Lesson Shot' },
  });
  console.log(`signup: ${created.status()}`);
  await setup.close();

  for (const size of [
    { name: 'lesson-card', width: 1440, height: 900 },
    { name: 'lesson-card-mobile', width: 375, height: 800 },
  ]) {
    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: 1,
    });

    await context.request.post(`${baseUrl}/api/auth/login`, {
      data: { email, password },
    });

    const page = await context.newPage();
    await page.goto(`${baseUrl}/dashboard`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /start speaking lesson/i }).click();
    await page.waitForURL(/\/learn\//);
    await page.waitForTimeout(2000);

    // The microphone is push-to-talk, so the card starts with it closed.
    await page.screenshot({ path: `screenshots/${size.name}.png` });
    console.log(`captured ${size.name}`);
    await context.close();
  }

  await browser.close();
  process.exit(0);
}

void main();
