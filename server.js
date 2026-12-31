'use strict';

const http = require('node:http');
const { createHash, createHmac, randomBytes, timingSafeEqual } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { handle, addLead, Fail, MAX_FILE } = require('./api');
const { db, filePath } = require('./store');

const { GRANTFLOW_USERNAME, GRANTFLOW_PASSWORD, GRANTFLOW_PIN } = process.env;
const configured = Boolean(GRANTFLOW_USERNAME && GRANTFLOW_PASSWORD && /^\d{3,12}$/.test(GRANTFLOW_PIN || ''));
const origin = process.env.PUBLIC_ORIGIN || 'https://portfolio-grantflow.zi1cc5.easypanel.host';
const secure = new URL(origin).protocol === 'https:';
if (!secure && !['127.0.0.1', 'localhost'].includes(new URL(origin).hostname)) throw new Error('HTTPS required outside localhost');
const signingKey = randomBytes(32); // A container restart intentionally ends sessions.
const name = (kind) => `${secure ? '__Host-' : ''}gf-${kind}`;
const mimes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const policy = "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

function cookie(kind, value, seconds) {
  return `${name(kind)}=${value}; Max-Age=${seconds}; Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
}
function issue(kind, seconds) {
  const payload = `${kind}.${Date.now() + seconds * 1000}.${randomBytes(18).toString('base64url')}`;
  return cookie(kind, `${payload}.${signature(payload)}`, seconds);
}
function signature(value) { return createHmac('sha256', signingKey).update(value).digest('base64url'); }
function same(a, b) { return timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest()); }
function authorized(req, kind) {
  const token = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(`${name(kind)}=`))?.slice(name(kind).length + 1) || '';
  const [type, expiration, nonce, sig, extra] = token.split('.');
  return configured && type === kind && !extra && /^\d{13}$/.test(expiration) && Number(expiration) > Date.now() && /^[\w-]{24}$/.test(nonce) && /^[\w-]{43}$/.test(sig) && same(sig, signature(`${type}.${expiration}.${nonce}`));
}
const attempts = new Map();
function allowAttempt(kind) {
  const now = Date.now();
  let bucket = attempts.get(kind);
  if (!bucket || now >= bucket.until) { bucket = { left: kind === 'pin' ? 12 : kind === 'inquiry' ? 30 : 20, until: now + 10 * 60 * 1000 }; attempts.set(kind, bucket); }
  if (bucket.left === 0) return Math.ceil((bucket.until - now) / 1000);
  bucket.left--;
  return 0;
}
function headers(res, isPublic = false) {
  res.setHeader('Content-Security-Policy', policy);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Cache-Control', isPublic ? 'no-cache' : 'private, no-store');
  if (!isPublic) res.setHeader('X-Robots-Tag', 'noindex');
  if (secure) res.setHeader('Strict-Transport-Security', 'max-age=86400');
}
function send(req, res, code, body, type = mimes['.html']) {
  res.writeHead(code, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body) });
  res.end(req.method === 'HEAD' ? undefined : body);
}
function redirect(res, to, cookies) {
  if (cookies) res.setHeader('Set-Cookie', cookies);
  res.writeHead(303, { Location: to }).end();
}
function safeNext(value) { return typeof value === 'string' && /^\/app\/(?:[a-z0-9/?#&=._%+\-]*)$/i.test(value) ? value : '/app/'; }
function htmlEscape(s) { return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function login(req, res, { message = '', code = 200, next = '/app/' } = {}) {
  const unlocked = authorized(req, 'pin');
  const field = unlocked
    ? '<label>Username<input name="username" autocomplete="username" required maxlength="100"></label><label>Password<input name="password" type="password" autocomplete="current-password" required maxlength="200"></label>'
    : '<label>Access PIN<input name="pin" type="password" inputmode="numeric" autocomplete="off" pattern="[0-9]{3,12}" maxlength="12" required></label>';
  const title = unlocked ? 'Log in' : 'Unlock login';
  send(req, res, configured ? code : 503, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title} | GrantFlow</title><link rel="icon" href="/assets/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/css/styles.css?v=5"><link rel="stylesheet" href="/css/landing.css?v=2"></head><body><main class="auth-shell"><a class="brand" href="/"><span class="mark" aria-hidden="true">G</span>GrantFlow</a><div class="surface panel stack auth-card"><p class="eyebrow">OWNER SIGN-IN · STEP ${unlocked ? '2' : '1'} OF 2</p><h1>${title}</h1><p class="muted">${unlocked ? 'Your PIN was accepted. Enter your username and password.' : 'Enter the access PIN to open the username and password form.'}</p>${message ? `<p class="login-error" role="alert">${htmlEscape(message)}</p>` : ''}${configured ? `<form class="stack" method="post" action="${unlocked ? '/login' : '/unlock'}"><input type="hidden" name="next" value="${htmlEscape(safeNext(next))}">${field}<button class="button primary">${unlocked ? 'Log in' : 'Unlock login'}</button></form>` : '<p class="login-error">Sign-in is temporarily unavailable.</p>'}<a class="text-link" href="/">← Back to home</a></div></main></body></html>`);
}

async function form(req) {
  if (req.headers.origin !== origin || !/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers['content-type'] || '')) return null;
  let value = '';
  for await (const chunk of req) {
    value += chunk.toString();
    if (value.length > 4096) return null;
  }
  return new URLSearchParams(value);
}
async function body(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Fail(413, 'That is too large. The limit is 10 MB per file.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
function json(req, res, code, value) { send(req, res, code, JSON.stringify(value), 'application/json; charset=utf-8'); }
async function api(req, res, url) {
  try {
    if (!authorized(req, 'session')) throw new Fail(401, 'Your session ended. Log in again.');
    const parts = url.pathname.slice(5).split('/');
    if (req.method === 'GET' && parts[0] === 'files') {
      const found = db.files.find(f => f.id === parts[1]);
      if (!found) throw new Fail(404, 'Not found');
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(found.name)}`);
      return send(req, res, 200, await readFile(filePath(found.id)), 'application/octet-stream');
    }
    let values = {}, raw;
    if (req.method !== 'GET') {
      // The exact-origin check blocks cross-site writes.
      if (req.headers.origin !== origin) throw new Fail(403, 'Invalid request');
      const upload = req.method === 'POST' && parts[0] === 'grants' && parts[2] === 'files';
      raw = await body(req, upload ? MAX_FILE : 1024 * 1024);
      if (!upload && raw.length) {
        try { values = JSON.parse(raw.toString()); } catch { throw new Fail(400, 'Invalid request'); }
      }
    }
    if (parts[0] === 'export') res.setHeader('Content-Disposition', 'attachment; filename="grantflow-export.json"');
    return json(req, res, 200, await handle(req.method, parts, url.searchParams, values || {}, raw));
  } catch (error) {
    if (!(error instanceof Fail)) console.error(error);
    return json(req, res, error instanceof Fail ? error.code : 500, { error: error instanceof Fail ? error.message : 'Something went wrong. Nothing else changed.' });
  }
}
function report(req, res, token) {
  const client = token.length === 32 && db.clients.find(c => c.share && same(c.share, token));
  if (!client) return send(req, res, 404, 'This report link is not active.', mimes['.txt']);
  const e = v => htmlEscape(String(v ?? ''));
  const grants = db.grants.filter(g => g.clientId === client.id);
  const items = grants.map(g => `<section class="surface panel stack"><h2>${e(g.title)}</h2><p class="muted">${e(g.funder)}</p><dl><dt>Status</dt><dd>${e(g.stage)}</dd>${[['Deadline', g.deadline], ['Submitted', g.submittedAt], ['Confirmation number', g.confirmation], ['Decision expected', g.decisionExpected], ['Amount requested', g.ask ? `$${g.ask.toLocaleString('en-US')}` : ''], ['Amount awarded', g.stage === 'Awarded' && g.awarded ? `$${g.awarded.toLocaleString('en-US')}` : ''], ['Funder report due', g.stage === 'Awarded' ? g.reportDue : '']].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${e(v)}</dd>`).join('')}</dl><h3>Updates</h3>${g.log.filter(l => l.shared).map(l => `<p>${e(l.at.slice(0, 10))}: ${e(l.text)}</p>`).join('')}</section>`).join('');
  send(req, res, 200, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Grant status report | ${e(client.org)}</title><link rel="icon" href="/assets/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/css/styles.css?v=5"><link rel="stylesheet" href="/css/landing.css?v=2"></head><body><main class="landing-main stack report"><p class="eyebrow">GRANT STATUS REPORT</p><h1>${e(client.org)}</h1><p class="muted">Prepared by ${e(db.settings.business || db.settings.contactName || 'your grant service')}${db.settings.email ? ` · ${e(db.settings.email)}` : ''} · ${new Date().toISOString().slice(0, 10)}</p>${items || '<p>No applications yet.</p>'}</main></body></html>`);
}
async function file(req, res, filename) {
  try { send(req, res, 200, await readFile(path.join(__dirname, filename)), mimes[path.extname(filename)]); }
  catch (error) { if (error.code !== 'ENOENT') throw error; send(req, res, 404, 'Not found', mimes['.txt']); }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    const p = url.pathname;
    const isPublic = p === '/' || ['/robots.txt', '/sitemap.xml'].includes(p) || /^\/(?:css|assets)\/[\w.-]+$/.test(p) || p === '/js/landing.js' || p === '/thanks';
    headers(res, isPublic);
    if (p.startsWith('/api/')) return await api(req, res, url);
    if (req.method === 'POST' && p === '/inquiry') {
      const values = await form(req);
      if (!values) return send(req, res, 403, 'Invalid request', mimes['.txt']);
      // "company_url" is hidden from people; bots fill it in.
      if (values.get('company_url')) return redirect(res, '/?sent=1#contact');
      if (allowAttempt('inquiry')) return send(req, res, 429, 'Too many requests. Please try again later.', mimes['.txt']);
      return addLead(values) ? redirect(res, '/thanks') : send(req, res, 400, 'Please go back and add your name, organization and a valid email.', mimes['.txt']);
    }
    if (req.method === 'POST' && ['/unlock', '/login', '/logout'].includes(p)) {
      const values = await form(req);
      if (!values) return send(req, res, 403, 'Invalid request', mimes['.txt']);
      if (p === '/logout') return redirect(res, '/', [cookie('session', '', 0), cookie('pin', '', 0)]);
      const next = safeNext(values.get('next'));
      if (!configured) return login(req, res, { next });
      if (p === '/login' && !authorized(req, 'pin')) return login(req, res, { message: 'Unlock the login form with the PIN first.', code: 403, next });
      const retry = allowAttempt(p === '/unlock' ? 'pin' : 'password');
      if (retry) { res.setHeader('Retry-After', retry); return login(req, res, { message: 'Too many attempts. Please wait before trying again.', code: 429, next }); }
      if (p === '/unlock') {
        if (!same(values.get('pin') || '', GRANTFLOW_PIN)) return login(req, res, { message: 'That PIN was not accepted.', code: 401, next });
        return redirect(res, `/login?next=${encodeURIComponent(next)}`, [issue('pin', 300)]);
      }
      const userMatches = same(values.get('username') || '', GRANTFLOW_USERNAME);
      const passMatches = same(values.get('password') || '', GRANTFLOW_PASSWORD);
      if (!userMatches || !passMatches) return login(req, res, { message: 'The username or password was not accepted.', code: 401, next });
      return redirect(res, next, [issue('session', 8 * 60 * 60), cookie('pin', '', 0)]);
    }
    if (!['GET', 'HEAD'].includes(req.method)) return send(req, res, 405, 'Method not allowed', mimes['.txt']);
    if (p === '/') return file(req, res, 'index.html');
    if (p === '/healthz') return send(req, res, configured ? 200 : 503, configured ? 'ok' : 'auth configuration missing', mimes['.txt']);
    if (p === '/login') return authorized(req, 'session') ? redirect(res, safeNext(url.searchParams.get('next'))) : login(req, res, { next: safeNext(url.searchParams.get('next')) });
    if (p === '/thanks') return file(req, res, 'thanks.html');
    if (p.startsWith('/report/')) return report(req, res, p.slice(8));
    if (p === '/app') return redirect(res, '/app/');
    if (p === '/app/') return authorized(req, 'session') ? file(req, res, 'workspace.html') : redirect(res, '/login?next=%2Fapp%2F');
    if (isPublic && p !== '/') return file(req, res, p.slice(1));
    if (p === '/js/app.js') return authorized(req, 'session') ? file(req, res, p.slice(1)) : send(req, res, 401, 'Login required', mimes['.txt']);
    return send(req, res, 404, 'Page not found', mimes['.txt']);
  } catch {
    if (!res.headersSent) send(req, res, 500, 'Request could not be completed', mimes['.txt']);
    else res.end();
  }
});
server.requestTimeout = 150_000;
server.headersTimeout = 10_000;
server.listen(Number(process.env.PORT || 8080), process.env.HOST || '0.0.0.0');
