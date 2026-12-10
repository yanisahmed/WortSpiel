import { chromium } from '@playwright/test';

/**
 * Capture screenshots of the redesigned screens.
 *
 * Usage: npx tsx scripts/screenshot.ts [baseUrl]
 */
async function main() {
  const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000';
  const browser = await chromium.launch();

  const shots: {
    name: string;
    path: string;
    size: { width: number; height: number };
    /** The learner identity the page is shown for. */
    anonymousId?: string;
  }[] = [
    {
      name: 'dashboard',
      path: '/dashboard',
      size: { width: 1440, height: 1100 },
    },
    {
      name: 'dashboard-mobile',
      path: '/dashboard',
      size: { width: 375, height: 900 },
    },
    { name: 'welcome', path: '/', size: { width: 1440, height: 1000 } },
    {
      name: 'login',
      path: '/login',
      size: { width: 1440, height: 1000 },
    },
    {
      name: 'login-mobile',
      path: '/login',
      size: { width: 375, height: 900 },
    },
    {
      name: 'signup',
      path: '/signup',
      size: { width: 1440, height: 1000 },
    },
    {
      name: 'review',
      path: '/review',
      size: { width: 1440, height: 900 },
      // A learner with words that still have to be reviewed.
      anonymousId: 'review-verify-1',
    },
  ];

  for (const shot of shots) {
    const context = await browser.newContext({
      viewport: shot.size,
      deviceScaleFactor: 1,
    });
    await context.addInitScript((id) => {
      window.localStorage.setItem('wortspiel:anonymous-id', id);
    }, shot.anonymousId ?? 'screenshot-preview');

    const page = await context.newPage();
    await page.goto(`${baseUrl}${shot.path}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `screenshots/${shot.name}.png`, fullPage: false });
    console.log(`captured ${shot.name}`);
    await context.close();
  }

  await browser.close();
  process.exit(0);
}

void main();
