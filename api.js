'use strict';

const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const { db, save, id, filePath } = require('./store');

const GRANTS_API = process.env.GRANTS_API || 'https://api.grants.gov/v1/api';
const AI_API = process.env.AI_API || 'https://api.anthropic.com/v1/messages';
const STAGES = ['Eligibility', 'Drafting', 'Client review', 'Ready to submit', 'Submitted', 'Under review', 'Awarded', 'Declined', 'Withdrawn'];
const SENT = ['Submitted', 'Under review', 'Awarded', 'Declined'];
const SECTIONS = ['Organization background', 'Statement of need', 'Project description', 'Goals and measurable outcomes', 'Work plan and timeline', 'Budget justification', 'Evaluation and sustainability'];
const MAX_FILE = 10 * 1024 * 1024;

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
const log = (grant, entry, shared = false) => grant.log.unshift({ id: id(), at: new Date().toISOString(), text: entry, shared });

function publicState() {
  const { apiKey, ...settings } = db.settings;
  return { ...db, settings: { ...settings, hasKey: Boolean(apiKey) }, stages: STAGES };
}

function dropGrant(grant) {
  for (const f of db.files.filter(f => f.grantId === grant.id)) fs.rmSync(filePath(f.id), { force: true });
  db.files = db.files.filter(f => f.grantId !== grant.id);
  db.grants = db.grants.filter(g => g !== grant);
}

function updateGrant(grant, body) {
  const next = { ...grant, ...pick(grantFields, body) };
  if (body.checks) next.checks = Object.fromEntries(Object.entries(body.checks).slice(0, 30).map(([k, v]) => [text(40)(k), flag(v)]));
  if (body.sections) next.sections = body.sections.slice(0, 20).map(s => ({ title: text(150)(s.title), body: text(20000)(s.body) }));
  if (body.stage && body.stage !== grant.stage) {
    if (!STAGES.includes(body.stage)) throw new Fail(400, 'Unknown stage');
    if (SENT.includes(body.stage)) {
      if (!next.checks.approval) throw new Fail(409, 'Check "Client approved the final package in writing" first.');
      if (!next.submittedAt || !next.confirmation) throw new Fail(409, 'Add the submission date and confirmation number first.');
    }
    next.stage = body.stage;
    log(next, `Stage changed to ${body.stage}.`, true);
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

async function handle(method, parts, params, body, raw) {
  const [resource, key, action, extra] = parts;
  if (method === 'GET') {
    if (resource === 'state') return publicState();
    if (resource === 'search') return search(params);
    if (resource === 'export') return publicState();
    if (resource === 'grants' && action === 'prompt') { const g = find(db.grants, key); return { text: prompt(g, g.sections[Number(extra)] || g.sections[0]) }; }
  }
  if (method === 'POST') {
    if (resource === 'clients' && !key) {
      const client = { ...pick(clientFields, body), id: id(), created: new Date().toISOString(), share: '' };
      if (!client.org?.trim()) throw new Fail(400, 'Organization name is required.');
      db.clients.push(client); save(); return client;
    }
    if (resource === 'clients' && action === 'share') {
      const client = find(db.clients, key);
      client.share = body.off ? '' : randomBytes(24).toString('base64url'); save(); return client;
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
      log(grant, 'Added to your application list.', true);
      db.grants.push(grant); save(); return grant;
    }
    if (resource === 'grants' && action === 'log') {
      const grant = find(db.grants, key);
      if (!String(body.text || '').trim()) throw new Fail(400, 'Write the update first.');
      log(grant, text(2000)(body.text), flag(body.shared)); save(); return grant;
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
    if (resource === 'settings') {
      Object.assign(db.settings, pick(settingFields, body));
      if (body.apiKey) db.settings.apiKey = text(300)(body.apiKey).trim();
      if (body.clearKey) db.settings.apiKey = '';
      save(); return publicState().settings;
    }
    if (resource === 'clients') { const c = find(db.clients, key); Object.assign(c, pick(clientFields, body)); save(); return c; }
    if (resource === 'grants') { const g = find(db.grants, key); updateGrant(g, body); save(); return g; }
  }
  if (method === 'DELETE') {
    if (resource === 'clients') {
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

module.exports = { handle, addLead, Fail, MAX_FILE };
