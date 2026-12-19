const { test, expect, request: api } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

const routes = ['dashboard', 'matches', 'pipeline', 'profile', 'compliance', 'opportunity/o1', 'draft/o3', 'bad-link'];
const identity = process.env.GRANTFLOW_TEST_URL ? {
  pin: process.env.GRANTFLOW_PIN, username: process.env.GRANTFLOW_USERNAME, password: process.env.GRANTFLOW_PASSWORD,
} : { pin: '432198', username: 'test-account', password: 'test-only-password' };
let cookies;
test.beforeAll(async ({ baseURL }) => {
  const request = await api.newContext({ baseURL, extraHTTPHeaders: { Origin: new URL(baseURL).origin }, maxRedirects: 0 });
  try {
    expect((await request.post('/unlock', { form: { pin: identity.pin } })).status()).toBe(303);
    expect((await request.post('/login', { form: { username: identity.username, password: identity.password } })).status()).toBe(303);
    cookies = (await request.storageState()).cookies;
  } finally { await request.dispose(); }
});
test.beforeEach(async ({ context }) => { await context.addCookies(cookies); });
for (const [width, height] of [[320, 640], [390, 844], [667, 375], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
  test(`all views fit and navigation works at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    for (const route of routes) {
      await page.goto(`/app/#/${route}`);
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
  await page.goto('/app/#/profile');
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
  await page.goto('/app/#/pipeline');
  await expect(page.locator('.lane').filter({ has: page.getByRole('heading', { name: 'Review', exact: true }) })).toContainText('Clean water');
});

test('keyboard, empty results, and browser history', async ({ page }) => {
  await page.goto('/app/');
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
    await page.goto(`/app/#/${route}`);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice']).analyze();
    expect(results.violations.map(({ id, nodes }) => [id, nodes.map(n => n.target)]), route).toEqual([]);
  }
});

test('touch navigation on a phone', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  try {
    await context.addCookies(cookies);
    const page = await context.newPage();
    await page.goto('/app/');
    const profile = page.getByRole('navigation').getByRole('link', { name: 'Profile' });
    await profile.tap();
    await expect(page.getByRole('heading', { name: 'Company profile' })).toBeVisible();
    expect((await profile.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  } finally { await context.close(); }
});

test('server serves authenticated direct routes and rejects missing assets', async ({ page, request }) => {
  await page.goto('/app/pipeline');
  await expect(page.getByRole('heading', { name: 'Application pipeline' })).toBeVisible();
  expect((await request.get('/assets/not-a-real-file.png')).status()).toBe(404);
  expect((await request.get('/not-a-real-page')).status()).toBe(404);
});

test('search and social previews work from raw HTML without JavaScript', async ({ browser, baseURL, request }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    const response = await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Small business grant workspace' })).toBeVisible();
    await expect(page).toHaveTitle('GrantFlow | Small Business Grant Workspace Demo');
    const canonical = await page.locator('link[rel=canonical]').getAttribute('href');
    expect(canonical).toBe('https://portfolio-grantflow.zi1cc5.easypanel.host/');
    const imageUrl = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(imageUrl).toBe(`${canonical}assets/grantflow-share-v1.png`);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', imageUrl);
    const image = await request.get(new URL(imageUrl).pathname);
    expect(image.ok()).toBeTruthy();
    expect(image.headers()['content-type']).toContain('image/png');
    const png = await image.body();
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(png.length).toBeLessThan(1024 * 1024);
    expect(JSON.parse(await page.locator('script[type="application/ld+json"]').textContent()).url).toBe(canonical);
    expect(await (await request.get('/robots.txt')).text()).toContain(`Sitemap: ${canonical}sitemap.xml`);
    expect(await (await request.get('/sitemap.xml')).text()).toContain(`<loc>${canonical}</loc>`);
    for (const icon of ['/assets/favicon-48.png', '/assets/apple-touch-icon.png']) expect((await request.get(icon)).ok()).toBeTruthy();
    expect(response.headers()['x-robots-tag']).toBeUndefined();
    expect((await request.get('/login')).headers()['x-robots-tag']).toBe('noindex');
    expect(image.headers()['x-robots-tag']).toBeUndefined();
  } finally { await context.close(); }
});

test('public landing, server-side PIN and password gates, direct URL, and logout', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 640 } });
  try {
    const page = await context.newPage();
    const origin = new URL(baseURL).origin;
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Small business grant workspace' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await expect(page.getByRole('navigation', { name: 'Workspace' })).toHaveCount(0);
    expect((await context.request.get('/js/app.js')).status()).toBe(401);
    expect((await context.request.post('/login', { headers: { Origin: origin }, form: { username: identity.username, password: identity.password } })).status()).toBe(403);
    await page.goto('/app/pipeline');
    await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.getByLabel('Access PIN').fill('000000000000');
    await page.getByRole('button', { name: 'Unlock login' }).click();
    await expect(page.getByRole('alert')).toContainText('PIN was not accepted');
    await page.getByLabel('Access PIN').fill(identity.pin);
    await page.getByRole('button', { name: 'Unlock login' }).click();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
    expect((await context.request.get('/app/', { maxRedirects: 0 })).status()).toBe(303);
    await page.getByLabel('Username').fill(identity.username);
    await page.getByLabel('Password', { exact: true }).fill('invalid-test-password');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('alert')).toContainText('username or password was not accepted');
    await page.getByLabel('Username').fill(identity.username);
    await page.getByLabel('Password', { exact: true }).fill(identity.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { name: 'Application pipeline' })).toBeVisible();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Small business grant workspace' })).toBeVisible();
    expect((await context.request.get('/app/', { maxRedirects: 0 })).status()).toBe(303);
  } finally { await context.close(); }
});
