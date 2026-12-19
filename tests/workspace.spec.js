const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

const routes = ['dashboard', 'matches', 'pipeline', 'profile', 'compliance', 'opportunity/o1', 'draft/o3', 'bad-link'];
for (const [width, height] of [[320, 640], [390, 844], [667, 375], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
  test(`all views fit and navigation works at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    for (const route of routes) {
      await page.goto(`/#/${route}`);
      await expect(page.locator('h1')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBeLessThanOrEqual(width);
      await expect(page.getByRole('navigation').getByRole('link')).toHaveCount(5);
    }
    await page.getByRole('link', { name: 'Discover', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Find your next opportunity' })).toBeFocused();
    expect(errors).toEqual([]);
  });
}

test('mobile flow: profile, filter, checklist, pipeline, draft export, and readiness persist', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/profile');
  await page.getByLabel('Company name').fill('Example & Co');
  await page.getByLabel('Focus topics').fill('water, sensors');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await page.reload();
  await expect(page.getByLabel('Company name')).toHaveValue('Example & Co');
  await page.getByRole('link', { name: 'View matches' }).click();
  await expect(page.locator('.opportunity').first()).toContainText('Clean water');
  await page.getByLabel('Search opportunities').fill('water');
  await page.getByLabel('Agency').selectOption('EPA');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('heading', { name: '1 result', exact: true })).toBeVisible();
  await page.getByRole('link', { name: /Clean water/ }).click();
  await page.getByRole('button', { name: 'Save to pipeline' }).click();
  await page.getByLabel('Pipeline stage').selectOption('Review');
  await page.getByLabel('Your target date').fill('2027-01-12');
  await page.getByLabel('Your target date').blur();
  await page.getByRole('checkbox', { name: /check the official notice/i }).check();
  await page.reload();
  await expect(page.getByLabel('Pipeline stage')).toHaveValue('Review');
  await expect(page.getByLabel('Your target date')).toHaveValue('2027-01-12');
  await expect(page.getByRole('checkbox', { name: /check the official notice/i })).toBeChecked();
  await expect(page.getByRole('link', { name: /EPA program resources/ })).toHaveAttribute('href', 'https://www.epa.gov/sbir');
  await page.getByRole('link', { name: 'Open draft' }).click();
  await page.getByLabel('Project summary').fill('Pilot notes');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await page.reload();
  await expect(page.getByLabel('Project summary')).toHaveValue('Pilot notes');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download text' }).click();
  expect((await download).suggestedFilename()).toBe('grantflow-draft.txt');
  await page.getByRole('link', { name: 'Readiness', exact: true }).click();
  await page.getByRole('checkbox').first().check();
  await page.reload();
  await expect(page.getByRole('checkbox').first()).toBeChecked();
  await page.goto('/#/pipeline');
  await expect(page.locator('.lane').filter({ has: page.getByRole('heading', { name: 'Review', exact: true }) })).toContainText('Clean water');
});

test('keyboard, empty results, and browser history', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.getByRole('link', { name: 'Explore opportunities' }).click();
  await page.getByLabel('Search opportunities').fill('no such match');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('heading', { name: 'No opportunities found' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: '6 results' })).toBeVisible();
});

test('automated accessibility scan across all views at mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of routes) {
    await page.goto(`/#/${route}`);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice']).analyze();
    expect(results.violations.map(({ id, nodes }) => [id, nodes.map(n => n.target)]), route).toEqual([]);
  }
});

test('touch navigation on a phone', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  try {
    const page = await context.newPage();
    await page.goto('/');
    const profile = page.getByRole('navigation').getByRole('link', { name: 'Profile' });
    await profile.tap();
    await expect(page.getByRole('heading', { name: 'Company profile' })).toBeVisible();
    expect((await profile.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  } finally { await context.close(); }
});

test('deployed nginx serves direct routes and rejects missing assets', async ({ page, request }) => {
  test.skip(!process.env.GRANTFLOW_TEST_URL, 'Requires the deployed nginx container');
  await page.goto('/pipeline');
  await expect(page.getByRole('heading', { name: 'Application pipeline' })).toBeVisible();
  expect((await request.get('/js/not-a-real-file.js')).status()).toBe(404);
});
