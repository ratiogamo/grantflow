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
  await page.getByRole('button', { name: 'Create client portal link' }).click();
  const report = await page.getByRole('link', { name: /\/report\// }).getAttribute('href');
  const visitor = await browser.newContext({ baseURL });
  const view = await visitor.newPage();
  await view.goto(report);
  await expect(view.getByRole('heading', { name: 'River <Co>' })).toBeVisible();
  await expect(view.locator('main')).toContainText('$25,000');
  await expect(view.locator('main')).toContainText('ABC-123');
  await expect(view.locator('main')).not.toContainText('Private note');
  await page.getByRole('button', { name: 'Turn link off' }).click();
  await expect(page.getByRole('button', { name: 'Create client portal link' })).toBeVisible();
  expect((await view.goto(report)).status()).toBe(404);
  await visitor.close();
});

test('client fills details, approves a draft, and edits withdraw approval', async ({ page, context, browser, baseURL }) => {
  await context.addCookies(cookies);
  const write = (method, url, data) => context.request[method](url, { headers: { Origin: new URL(baseURL).origin }, data });
  const client = await (await write('post', '/api/clients', { org: 'Hill Farm', notes: 'owner secret' })).json();
  const grant = await (await write('post', '/api/grants', { clientId: client.id, title: 'Soil fund', ask: 5000, deadline: '2030-01-01' })).json();
  const sections = [{ title: 'Project description', body: 'Plant <cover> crops.' }];
  await write('patch', `/api/grants/${grant.id}`, { sections, stage: 'Client review' });
  const { share } = await (await write('post', `/api/clients/${client.id}/share`, {})).json();

  const visitor = await browser.newContext({ baseURL, viewport: { width: 320, height: 640 } });
  const portal = await visitor.newPage();
  await portal.goto(`/report/${share}`);
  await expect(portal.locator('main')).not.toContainText('owner secret');
  expect(await portal.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page: portal }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([]);
  await portal.getByLabel('What does your organization do?').fill('Grows food.');
  await portal.getByRole('button', { name: 'Save my details' }).click();
  await expect(portal.getByRole('status')).toContainText('details are saved');
  await portal.getByLabel('Your full name').fill('Jo Hill');
  await portal.getByRole('checkbox').check();
  await portal.getByRole('button', { name: 'Approve' }).click();
  await expect(portal.getByRole('status')).toContainText('approval is recorded');
  expect((await visitor.request.post(`/report/${share}/approve`, { headers: { Origin: 'https://example.com' }, form: {} })).status()).toBe(403);

  const read = async () => (await (await context.request.get('/api/state')).json());
  let state = await read();
  expect(state.clients.find(c => c.id === client.id).mission).toBe('Grows food.');
  expect(state.grants.find(g => g.id === grant.id)).toMatchObject({ stage: 'Ready to submit', approval: { name: 'Jo Hill' } });
  await write('patch', `/api/grants/${grant.id}`, { sections: [{ title: 'Project description', body: 'Changed.' }] });
  state = await read();
  expect(state.grants.find(g => g.id === grant.id)).toMatchObject({ stage: 'Client review', approval: null, checks: { approval: false } });
  expect((await (await context.request.get('/api/calendar')).json()).calendar).toContain('SUMMARY:Deadline: Soil fund (Hill Farm)');

  await page.goto('/app/#/insights');
  await expect(page.locator('main')).toContainText('Hill Farm');
  await page.goto('/app/#/today');
  await expect(page.locator('main')).toContainText('Waiting for client approval');
  await visitor.close();
});

test('a representative sees only assigned clients and no money or settings', async ({ context, browser, baseURL }) => {
  await context.addCookies(cookies);
  const headers = { Origin: new URL(baseURL).origin };
  const admin = (method, url, data) => context.request[method](url, { headers, data });
  const rep = await (await admin('post', '/api/users', { name: 'Ana Rep', username: 'ana', password: 'a-long-test-password' })).json();
  expect(rep.hash).toBeUndefined();
  const state = await (await context.request.get('/api/state')).json();
  const [theirs, other] = state.clients;
  await admin('patch', `/api/clients/${theirs.id}`, { repId: rep.id });
  const foreign = state.grants.find(g => g.clientId === other.id);

  const visitor = await browser.newContext({ baseURL, extraHTTPHeaders: headers });
  await visitor.request.post('/unlock', { form: { pin: identity.pin }, maxRedirects: 0 });
  expect((await visitor.request.post('/login', { form: { username: 'ana', password: 'a-long-test-password' }, maxRedirects: 0 })).status()).toBe(303);
  const seen = await (await visitor.request.get('/api/state')).json();
  expect(seen.clients.map(c => c.id)).toEqual([theirs.id]);
  expect(seen.leads).toEqual([]);
  expect(seen.settings.phone).toBeUndefined();
  for (const g of seen.grants) expect(g.fee).toBeUndefined();
  expect((await visitor.request.get('/api/export')).status()).toBe(403);
  expect((await visitor.request.patch('/api/settings', { data: { business: 'x' } })).status()).toBe(403);
  expect((await visitor.request.post('/api/users', { data: {} })).status()).toBe(403);
  expect((await visitor.request.delete(`/api/clients/${theirs.id}`)).status()).toBe(403);
  expect((await visitor.request.patch(`/api/clients/${other.id}`, { data: { org: 'x' } })).status()).toBe(404);
  if (foreign) expect((await visitor.request.patch(`/api/grants/${foreign.id}`, { data: { title: 'x' } })).status()).toBe(404);
  expect((await visitor.request.post('/api/grants', { data: { clientId: other.id, title: 'x' } })).status()).toBe(404);
  const made = await (await visitor.request.post('/api/grants', { data: { clientId: theirs.id, title: 'Rep grant', fee: 1 } })).json();
  expect(made.title).toBe('Rep grant');
  expect(made.fee).toBeUndefined();

  const page = await visitor.newPage();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/app/#/settings');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('isn’t available');
  await expect(page.getByRole('navigation').getByRole('link')).toHaveCount(4);
  await admin('patch', `/api/users/${rep.id}`, { active: false });
  expect((await visitor.request.get('/api/state')).status()).toBe(401);
  await visitor.close();
});

test('views fit a small phone and pass the accessibility scan', async ({ page, context }) => {
  await context.addCookies(cookies);
  await page.setViewportSize({ width: 320, height: 640 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const state = await (await context.request.get('/api/state')).json();
  const routes = ['today', 'clients', `client/${state.clients[0].id}`, `agreement/${state.clients[0].id}`, `grant/${state.grants[0].id}`, 'find', 'pipeline', 'insights', 'settings', 'bad'];
  for (const url of ['/', ...routes.map(r => `/app/#/${r}`)]) {
    await page.goto(url);
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(320);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations.map(({ id, nodes }) => [id, nodes.map(n => n.target)]), url).toEqual([]);
  }
  expect(errors).toEqual([]);
});
