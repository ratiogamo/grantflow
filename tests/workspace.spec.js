const { test, expect, request: api } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

// These tests create and delete records, so they only run against a local throwaway server.
const identity = { pin: '432198', username: 'test-account', password: 'test-only-password' };
let cookies;
test.describe.configure({ mode: 'serial' });
test.beforeAll(async ({ baseURL }) => {
  const request = await api.newContext({ baseURL, extraHTTPHeaders: { Origin: new URL(baseURL).origin }, maxRedirects: 0 });
  try {
    expect((await request.post('/unlock', { form: { pin: identity.pin } })).status()).toBe(303);
    expect((await request.post('/login', { form: { username: identity.username, password: identity.password } })).status()).toBe(303);
    cookies = (await request.storageState()).cookies;
  } finally { await request.dispose(); }
});

test('private data is closed to visitors and cross-site writes', async ({ page, context, baseURL }) => {
  expect((await context.request.get('/api/state')).status()).toBe(401);
  expect((await context.request.get('/js/app.js')).status()).toBe(401);
  expect((await context.request.get('/report/' + 'a'.repeat(32))).status()).toBe(404);
  expect((await context.request.get('/data/db.json')).status()).toBe(404);
  await context.addCookies(cookies);
  expect((await context.request.post('/api/clients', { headers: { Origin: 'https://example.com' }, data: { org: 'x' } })).status()).toBe(403);
  const state = await (await context.request.get('/api/state')).json();
  expect(state.settings.apiKey).toBeUndefined();
});

test('inquiry to paid, awarded grant with client report', async ({ page, context, browser, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByLabel('Your name').fill('Sam Rivera');
  await page.getByLabel('Organization').fill('River <Co>');
  await page.getByLabel('Email').fill('sam@example.org');
  await page.getByLabel('What do you want funded?').fill('Water sensors');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('heading', { name: 'Message sent' })).toBeVisible();

  await context.addCookies(cookies);
  await page.goto('/app/#/settings');
  await page.getByLabel('Business name').fill('Test Grants LLC');
  await page.getByLabel('Flat fee per application ($)').fill('1500');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('status')).toHaveText('Settings saved.');

  await page.goto('/app/#/clients');
  await page.getByRole('button', { name: 'Make client' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'River <Co>' })).toBeVisible();
  await page.getByLabel('What does the organization do?').fill('Monitors streams.');
  await page.getByRole('button', { name: 'Save intake' }).click();
  await expect(page.getByRole('status')).toHaveText('Intake saved.');
  await page.getByLabel('Add a grant by hand: title').fill('Clean streams fund');
  await page.getByRole('button', { name: 'Add grant' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Clean streams fund' })).toBeVisible();

  // Cannot be marked submitted without approval and proof.
  await page.getByLabel('Stage').selectOption('Submitted');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('approved the final package');
  await page.getByRole('checkbox', { name: /approved the final package/ }).check();
  await expect(page.getByRole('status')).toHaveText('Checklist updated.');
  await page.getByLabel('Submitted on').fill('2027-01-05');
  await page.getByLabel('Confirmation number').fill('ABC-123');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Saved.');

  await page.getByLabel('Project description').fill('Install sensors.');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('status')).toHaveText('Draft saved.');
  await page.getByRole('button', { name: 'Draft with AI' }).first().click();
  await expect(page.getByRole('status')).toContainText('Add your Anthropic API key');
  await page.getByLabel(/Upload a file/).setInputFiles({ name: 'receipt.txt', mimeType: 'text/plain', buffer: Buffer.from('received') });
  await expect(page.getByRole('link', { name: 'receipt.txt' })).toBeVisible();
  const href = await page.getByRole('link', { name: 'receipt.txt' }).getAttribute('href');
  expect(await (await context.request.get(href)).text()).toBe('received');

  await page.getByLabel('Stage').selectOption('Awarded');
  await page.getByLabel('Amount awarded ($)').fill('25000');
  await page.getByLabel('Fee paid on').fill('2027-02-01');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Saved.');
  await page.getByLabel('New update').fill('Private note');
  await page.getByRole('button', { name: 'Add update' }).click();
  await expect(page.getByText('Private note')).toBeVisible();

  await page.goto('/app/#/today');
  await expect(page.locator('.metric', { hasText: 'Fees collected' })).toContainText('$1,500');
  await expect(page.locator('.metric', { hasText: 'Won for clients' })).toContainText('$25,000');

  await page.goto('/app/#/clients');
  await page.getByRole('link', { name: /River/ }).click();
  await page.getByRole('button', { name: 'Create private report link' }).click();
  const report = await page.getByRole('link', { name: /\/report\// }).getAttribute('href');
  const visitor = await browser.newContext({ baseURL });
  const view = await visitor.newPage();
  await view.goto(report);
  await expect(view.getByRole('heading', { name: 'River <Co>' })).toBeVisible();
  await expect(view.locator('main')).toContainText('$25,000');
  await expect(view.locator('main')).toContainText('ABC-123');
  await expect(view.locator('main')).not.toContainText('Private note');
  await page.getByRole('button', { name: 'Turn link off' }).click();
  await expect(page.getByRole('button', { name: 'Create private report link' })).toBeVisible();
  expect((await view.goto(report)).status()).toBe(404);
  await visitor.close();
});

test('views fit a small phone and pass the accessibility scan', async ({ page, context }) => {
  await context.addCookies(cookies);
  await page.setViewportSize({ width: 320, height: 640 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const state = await (await context.request.get('/api/state')).json();
  const routes = ['today', 'clients', `client/${state.clients[0].id}`, `agreement/${state.clients[0].id}`, `grant/${state.grants[0].id}`, 'find', 'pipeline', 'settings', 'bad'];
  for (const url of ['/', ...routes.map(r => `/app/#/${r}`)]) {
    await page.goto(url);
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(320);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations.map(({ id, nodes }) => [id, nodes.map(n => n.target)]), url).toEqual([]);
  }
  expect(errors).toEqual([]);
});
