'use strict';

const fs = require('node:fs');
const { randomBytes, createHash, scryptSync, timingSafeEqual } = require('node:crypto');
const { db, save, id, filePath } = require('./store');

const GRANTS_API = process.env.GRANTS_API || 'https://api.grants.gov/v1/api';
const AI_API = process.env.AI_API || 'https://api.anthropic.com/v1/messages';
const STAGES = ['Eligibility', 'Drafting', 'Client review', 'Ready to submit', 'Submitted', 'Under review', 'Awarded', 'Declined', 'Withdrawn'];
const SENT = ['Submitted', 'Under review', 'Awarded', 'Declined'];
const SECTIONS = ['Organization background', 'Statement of need', 'Project description', 'Goals and measurable outcomes', 'Work plan and timeline', 'Budget justification', 'Evaluation and sustainability'];
const MAX_FILE = 10 * 1024 * 1024;
// [key, label shown to the client, needed for drafting, textarea rows]
const INTAKE = [['contact', 'Contact person', true], ['phone', 'Phone'], ['website', 'Website'], ['entityType', 'Organization type (LLC, nonprofit, city…)', true], ['state', 'State', true], ['uei', 'SAM.gov Unique Entity ID (if you have one)'], ['samExpires', 'SAM.gov registration expires'], ['mission', 'What does your organization do?', true, 4], ['problem', 'What problem needs funding?', true, 4], ['project', 'What would the money pay for?', true, 4], ['team', 'Who does the work, and their experience?', true, 3], ['budgetNotes', 'Budget: costs and amounts', true, 4], ['pastAwards', 'Past grants and results', false, 3]];
const draftKey = grant => createHash('sha256').update(JSON.stringify([grant.ask || 0, grant.sections.map(s => [s.title, s.body])])).digest('base64url').slice(0, 16);

const text = (max = 500) => v => String(v ?? '').slice(0, max);
const date = v => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const money = v => Math.max(0, Math.min(1e10, Number(v) || 0));
const flag = v => v === true;
const url = v => (/^https?:\/\//i.test(v) ? String(v).slice(0, 1000) : '');

const clientFields = { org: text(150), contact: text(100), email: text(200), phone: text(40), website: url, entityType: text(80), state: text(60), uei: text(20), samExpires: date, focus: text(300), mission: text(4000), problem: text(4000), project: text(4000), team: text(4000), budgetNotes: text(4000), pastAwards: text(4000), agreementSigned: date, notes: text(4000) };
const grantFields = { title: text(300), funder: text(200), number: text(80), url, deadline: date, ask: money, fee: money, feePaid: date, followUp: date, confirmation: text(120), submittedAt: date, decisionExpected: date, awarded: money, reportDue: date, requirements: text(30000) };
const settingFields = { business: text(150), contactName: text(100), email: text(200), phone: text(40), defaultFee: money, model: text(80) };

class Fail extends Error { constructor(code, message) { super(message); this.code = code; } }
const pick = (fields, body) => Object.fromEntries(Object.entries(fields).filter(([k]) => k in body).map(([k, clean]) => [k, clean(body[k])]));
const find = (list, key) => list.find(x => x.id === key) || (() => { throw new Fail(404, 'Not found'); })();
const log = (grant, entry, shared = false, by = '') => grant.log.unshift({ id: id(), at: new Date().toISOString(), text: entry, shared, by });
const hashPassword = (password, salt) => scryptSync(password, salt, 32).toString('base64url');
const safeUser = ({ hash, salt, epoch, ...user }) => user;

function setPassword(user, password) {
  if (String(password || '').length < 12) throw new Fail(400, 'Use a password of at least 12 characters.');
  user.salt = randomBytes(16).toString('base64url');
  user.hash = hashPassword(String(password).slice(0, 200), user.salt);
  user.epoch = (user.epoch || 0) + 1; // Signs out existing sessions.
}
// Returns the session identity of a team member, or '' when the sign-in is wrong.
function teamLogin(username, password) {
  const user = db.users.find(u => u.active && u.username === String(username).trim().toLowerCase());
  const given = Buffer.from(hashPassword(String(password).slice(0, 200), user?.salt || 'none'));
  return user && timingSafeEqual(given, Buffer.from(user.hash)) ? `${user.id}:${user.epoch}` : '';
}
function actorFor(who) {
  if (who === 'admin') return { role: 'admin', name: db.settings.contactName || 'Admin' };
  const [userId, epoch] = String(who).split(':');
  const user = db.users.find(u => u.id === userId && u.active && String(u.epoch) === epoch);
  return user ? { role: 'user', id: user.id, name: user.name } : null;
}

// A team member works only on assigned clients and never sees fee records.
const mine = (actor, clientId) => actor.role === 'admin' || db.clients.some(c => c.id === clientId && c.repId === actor.id);
const canSee = (actor, grantId) => db.grants.some(g => g.id === grantId && mine(actor, g.clientId));
const withoutFee = ({ fee, feePaid, ...grant }) => grant;

function authorize(actor, method, [resource, key, action], body) {
  if (actor.role === 'admin') return;
  const deny = () => { throw new Fail(403, 'Only the admin can do that.'); };
  const owned = () => {
    const ok = resource === 'clients' ? mine(actor, key)
      : resource === 'grants' ? canSee(actor, key)
      : db.files.some(f => f.id === key && canSee(actor, f.grantId));
    if (!ok) throw new Fail(404, 'Not found');
  };
  delete body.fee; delete body.feePaid; delete body.repId;
  if (method === 'GET') { if (resource === 'grants') return owned(); return ['state', 'search', 'calendar'].includes(resource) ? undefined : deny(); }
  if (!['clients', 'grants', 'files'].includes(resource)) deny();
  if (method === 'DELETE') return resource === 'files' ? owned() : deny();
  if (key) return owned();
  if (method === 'POST' && resource === 'grants' && !mine(actor, body.clientId)) throw new Fail(404, 'Not found');
  if (action) deny();
}

function publicState(actor) {
  const { apiKey, ...settings } = db.settings;
  const me = { role: actor.role, name: actor.name };
  if (actor.role === 'admin') return { ...db, users: db.users.map(safeUser), settings: { ...settings, hasKey: Boolean(apiKey) }, stages: STAGES, me };
  const grants = db.grants.filter(g => mine(actor, g.clientId));
  const { business, contactName, email, defaultFee } = settings;
  return {
    me, stages: STAGES, leads: [], users: [], settings: { business, contactName, email, defaultFee, hasKey: Boolean(apiKey) },
    clients: db.clients.filter(c => c.repId === actor.id), grants: grants.map(withoutFee),
    files: db.files.filter(f => grants.some(g => g.id === f.grantId)),
  };
}

function dropGrant(grant) {
  for (const f of db.files.filter(f => f.grantId === grant.id)) fs.rmSync(filePath(f.id), { force: true });
  db.files = db.files.filter(f => f.grantId !== grant.id);
  db.grants = db.grants.filter(g => g !== grant);
}

function updateGrant(grant, body, actor) {
  const next = { ...grant, ...pick(grantFields, body) };
  if (body.checks) next.checks = Object.fromEntries(Object.entries(body.checks).slice(0, 30).map(([k, v]) => [text(40)(k), flag(v)]));
  if (body.sections) next.sections = body.sections.slice(0, 20).map(s => ({ title: text(150)(s.title), body: text(20000)(s.body) }));
  // An approval covers one exact text and amount; editing either before submission withdraws it.
  if (!SENT.includes(grant.stage) && grant.checks.approval && draftKey(next) !== draftKey(grant)) {
    next.checks = { ...next.checks, approval: false };
    next.approval = null;
    log(next, 'The draft or amount changed, so it needs approval again.', true);
    if (next.stage === 'Ready to submit' && (!body.stage || body.stage === grant.stage)) next.stage = 'Client review';
  }
  if (body.stage && body.stage !== grant.stage) {
    if (!STAGES.includes(body.stage)) throw new Fail(400, 'Unknown stage');
    if (SENT.includes(body.stage)) {
      if (!next.checks.approval) throw new Fail(409, 'Check "Client approved the final package in writing" first.');
      if (!next.submittedAt || !next.confirmation) throw new Fail(409, 'Add the submission date and confirmation number first.');
    }
    next.stage = body.stage;
    log(next, `Stage changed to ${body.stage}.`, true, actor.name);
  }
  Object.assign(grant, next);
}

async function upstream(target, options) {
  let res;
  try { res = await fetch(target, { ...options, signal: AbortSignal.timeout(120_000) }); }
  catch { throw new Fail(502, 'The outside service did not answer. Try again.'); }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Fail(502, body?.error?.message || `The outside service returned ${res.status}.`);
  return body;
}
const grantsGov = (op, payload) => upstream(`${GRANTS_API}/${op}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
const plain = v => String(v ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const isoDate = v => { const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(v || ''); return m ? `${m[3]}-${m[1]}-${m[2]}` : ''; };

async function search(params) {
  const payload = { keyword: text(150)(params.get('q')), oppStatuses: 'posted|forecasted', rows: 50 };
  if (params.get('eligibility')) payload.eligibilities = text(20)(params.get('eligibility'));
  const { data } = await grantsGov('search2', payload);
  return { total: data.hitCount, results: data.oppHits.map(o => ({ oppId: String(o.id), number: o.number, title: plain(o.title), funder: plain(o.agency), deadline: isoDate(o.closeDate), status: o.oppStatus })) };
}

async function importOpportunity(oppId) {
  const { data } = await grantsGov('fetchOpportunity', { opportunityId: Number(oppId) });
  const s = data.synopsis || data.forecast || {};
  const requirements = [
    `WHO CAN APPLY: ${(s.applicantTypes || []).map(a => a.description).join('; ')}`,
    plain(s.applicantEligibilityDesc), `AWARD: up to ${s.awardCeiling || 'not stated'}`,
    `DESCRIPTION: ${plain(s.synopsisDesc || s.forecastDesc)}`,
  ].filter(Boolean).join('\n\n');
  return {
    title: plain(data.opportunityTitle), number: data.opportunityNumber, funder: plain(s.agencyName || data.agencyDetails?.agencyName),
    url: `https://www.grants.gov/search-results-detail/${Number(oppId)}`, requirements: requirements.slice(0, 30000),
  };
}

async function draft(grant, index) {
  const { apiKey, model } = db.settings;
  if (!apiKey) throw new Fail(409, 'Add your Anthropic API key in Settings, or use "Copy prompt".');
  const section = grant.sections[index];
  if (!section) throw new Fail(404, 'Not found');
  const reply = await upstream(AI_API, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: 2000, messages: [{ role: 'user', content: prompt(grant, section) }] }),
  });
  const out = (reply.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
  if (!out) throw new Fail(502, 'The AI returned no text.');
  return { text: out };
}

// Contact details and registration numbers stay out of the prompt: drafting does not need them.
function prompt(grant, section) {
  const c = find(db.clients, grant.clientId);
  const facts = ['org', 'entityType', 'state', 'focus', 'mission', 'problem', 'project', 'team', 'budgetNotes', 'pastAwards'].filter(k => c[k]).map(k => `${k}: ${c[k]}`).join('\n');
  return `Draft the "${section.title}" section of a grant application.
Use only the client facts below. Never invent numbers, partners, results or credentials; write [NEEDED: ...] where a fact is missing.
Follow the funder's notice. Plain, specific language. Return only the section text.

OPPORTUNITY: ${grant.title} (${grant.funder})
AMOUNT REQUESTED: ${grant.ask || 'not decided'}

NOTICE
${grant.requirements || '[not provided]'}

CLIENT FACTS
${facts}

CURRENT DRAFT (improve it if present)
${section.body}`;
}

function calendar(actor) {
  const escape = v => String(v).replace(/[\\;,]/g, '\\$&').replace(/[\r\n]+/g, ' ');
  const events = [];
  for (const g of db.grants.filter(g => mine(actor, g.clientId))) {
    const org = db.clients.find(c => c.id === g.clientId)?.org || '';
    const closed = ['Declined', 'Withdrawn'].includes(g.stage);
    const open = !SENT.includes(g.stage) && g.stage !== 'Withdrawn';
    for (const [key, label, show] of [['deadline', 'Deadline', open], ['followUp', 'Follow up', !closed], ['decisionExpected', 'Decision expected', ['Submitted', 'Under review'].includes(g.stage)], ['reportDue', 'Funder report due', g.stage === 'Awarded']]) {
      if (show && g[key]) events.push(['BEGIN:VEVENT', `UID:${g.id}-${key}@grantflow`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${g[key].replace(/-/g, '')}`, `SUMMARY:${escape(`${label}: ${g.title} (${org})`)}`, 'END:VEVENT'].join('\r\n'));
    }
  }
  return { calendar: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GrantFlow//EN', ...events, 'END:VCALENDAR', ''].join('\r\n') };
}

async function handle(method, parts, params, body, raw, actor) {
  authorize(actor, method, parts, body);
  const result = await route(method, parts, params, body, raw, actor);
  return actor.role !== 'admin' && result?.sections ? withoutFee(result) : result;
}

async function route(method, parts, params, body, raw, actor) {
  const [resource, key, action, extra] = parts;
  if (method === 'GET') {
    if (resource === 'state') return publicState(actor);
    if (resource === 'search') return search(params);
    if (resource === 'export') return publicState(actor);
    if (resource === 'calendar') return calendar(actor);
    if (resource === 'grants' && action === 'prompt') { const g = find(db.grants, key); return { text: prompt(g, g.sections[Number(extra)] || g.sections[0]) }; }
  }
  if (method === 'POST') {
    if (resource === 'users' && !key) {
      const user = { id: id(), name: text(100)(body.name).trim(), username: text(100)(body.username).trim().toLowerCase(), active: true };
      if (!user.name || !user.username) throw new Fail(400, 'Name and username are required.');
      if (user.username === String(process.env.GRANTFLOW_USERNAME || '').toLowerCase() || db.users.some(u => u.username === user.username)) throw new Fail(409, 'That username is taken.');
      setPassword(user, body.password);
      db.users.push(user); save(); return safeUser(user);
    }
    if (resource === 'clients' && !key) {
      const client = { ...pick(clientFields, body), id: id(), created: new Date().toISOString(), share: '', repId: actor.role === 'user' ? actor.id : '' };
      if (!client.org?.trim()) throw new Fail(400, 'Organization name is required.');
      db.clients.push(client); save(); return client;
    }
    if (resource === 'clients' && action === 'share') {
      const client = find(db.clients, key);
      client.share = body.off ? '' : randomBytes(24).toString('base64url'); client.portal = !body.off; save(); return client;
    }
    if (resource === 'leads' && action === 'convert') {
      const lead = find(db.leads, key);
      const client = { id: id(), created: new Date().toISOString(), share: '', org: lead.org, contact: lead.name, email: lead.email, phone: lead.phone, project: lead.message };
      db.clients.push(client); db.leads = db.leads.filter(l => l !== lead); save(); return client;
    }
    if (resource === 'grants' && !key) {
      find(db.clients, body.clientId);
      const imported = body.oppId ? await importOpportunity(body.oppId) : {};
      const grant = { ...pick(grantFields, { fee: db.settings.defaultFee, ...body, ...imported }), id: id(), clientId: body.clientId, stage: STAGES[0], checks: {}, sections: SECTIONS.map(title => ({ title, body: '' })), log: [], created: new Date().toISOString() };
      if (!grant.title?.trim()) throw new Fail(400, 'Grant title is required.');
      log(grant, 'Added to your application list.', true, actor.name);
      db.grants.push(grant); save(); return grant;
    }
    if (resource === 'grants' && action === 'log') {
      const grant = find(db.grants, key);
      if (!String(body.text || '').trim()) throw new Fail(400, 'Write the update first.');
      log(grant, text(2000)(body.text), flag(body.shared), actor.name); save(); return grant;
    }
    if (resource === 'grants' && action === 'draft') return draft(find(db.grants, key), Number(body.section));
    if (resource === 'grants' && action === 'files') {
      find(db.grants, key);
      if (!raw?.length) throw new Fail(400, 'The file is empty.');
      const file = { id: id(), grantId: key, name: text(150)(params.get('name')).replace(/[\x00-\x1f"\\/]/g, '_') || 'file', size: raw.length };
      fs.writeFileSync(filePath(file.id), raw, { mode: 0o600 });
      db.files.push(file); save(); return file;
    }
  }
  if (method === 'PATCH') {
    if (resource === 'users') {
      const user = find(db.users, key);
      if (body.password) setPassword(user, body.password);
      if ('active' in body) user.active = flag(body.active);
      save(); return safeUser(user);
    }
    if (resource === 'settings') {
      Object.assign(db.settings, pick(settingFields, body));
      if (body.apiKey) db.settings.apiKey = text(300)(body.apiKey).trim();
      if (body.clearKey) db.settings.apiKey = '';
      save(); return publicState(actor).settings;
    }
    if (resource === 'clients') { const c = find(db.clients, key); Object.assign(c, pick(clientFields, body));
      if ('repId' in body) c.repId = db.users.some(u => u.id === body.repId) ? body.repId : ''; save(); return c; }
    if (resource === 'grants') { const g = find(db.grants, key); updateGrant(g, body, actor); save(); return g; }
  }
  if (method === 'DELETE') {
    if (resource === 'users') {
      find(db.users, key);
      db.users = db.users.filter(u => u.id !== key);
      db.clients.forEach(c => { if (c.repId === key) c.repId = ''; });
    } else if (resource === 'clients') {
      const client = find(db.clients, key);
      db.grants.filter(g => g.clientId === key).forEach(dropGrant);
      db.clients = db.clients.filter(c => c !== client);
    } else if (resource === 'grants') dropGrant(find(db.grants, key));
    else if (resource === 'leads') { find(db.leads, key); db.leads = db.leads.filter(l => l.id !== key); }
    else if (resource === 'files') { find(db.files, key); fs.rmSync(filePath(key), { force: true }); db.files = db.files.filter(f => f.id !== key); }
    else throw new Fail(404, 'Not found');
    save(); return {};
  }
  throw new Fail(404, 'Not found');
}

function addLead(values) {
  const lead = { id: id(), created: new Date().toISOString(), name: text(100)(values.get('name')).trim(), org: text(150)(values.get('org')).trim(), email: text(200)(values.get('email')).trim(), phone: text(40)(values.get('phone')).trim(), message: text(2000)(values.get('message')).trim() };
  if (!lead.name || !lead.org || !/^\S+@\S+\.\S+$/.test(lead.email)) return false;
  if (db.leads.length >= 500) return false;
  db.leads.unshift(lead); save(); return true;
}

module.exports = { teamLogin, actorFor, canSee, handle, addLead, Fail, MAX_FILE, INTAKE, draftKey };
