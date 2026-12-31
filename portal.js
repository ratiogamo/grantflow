'use strict';

// The client's private page, reached by an unguessable link the owner can turn off.
const { db, save, id } = require('./store');
const { draftKey, INTAKE } = require('./api');

const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const usd = n => `$${Number(n || 0).toLocaleString('en-US')}`;
const STEPS = ['Eligibility', 'Drafting', 'Client review', 'Ready to submit', 'Submitted', 'Under review'];
const note = (grant, text) => grant.log.unshift({ id: id(), at: new Date().toISOString(), text, shared: true });

function page(client, message) {
  const s = db.settings;
  const grants = db.grants.filter(g => g.clientId === client.id);
  const action = `/report/${client.share}`;
  const missing = INTAKE.filter(([key, , needed]) => needed && !client[key]).map(([, label]) => label);
  const reviews = grants.filter(g => g.stage === 'Client review');
  const todo = [...reviews.map(g => `Review and approve: ${g.title}`), ...(client.portal && missing.length ? [`Fill in ${missing.length} missing detail${missing.length > 1 ? 's' : ''} below`] : [])];

  const cards = grants.map(g => {
    const step = STEPS.indexOf(g.stage);
    const rows = [['Status', g.stage], ['Deadline', g.deadline], ['Amount requested', g.ask ? usd(g.ask) : ''], ['Submitted', g.submittedAt], ['Confirmation number', g.confirmation], ['Decision expected', g.decisionExpected], ['Amount awarded', g.stage === 'Awarded' && g.awarded ? usd(g.awarded) : ''], ['Funder report due', g.stage === 'Awarded' ? g.reportDue : '']].filter(([, v]) => v);
    const text = g.sections.filter(x => x.body.trim());
    let review = '';
    if (client.portal && g.stage === 'Client review' && text.length) {
      const open = text.some(x => x.body.includes('[NEEDED'));
      review = `<h3>Draft for your review</h3>${text.map(x => `<h4>${e(x.title)}</h4><p class="doc">${e(x.body)}</p>`).join('')}${open
        ? '<p class="muted">Some facts are still marked [NEEDED]. Send us those details and we will finish the draft before you approve it.</p>'
        : `<form class="stack" method="post" action="${action}/approve"><input type="hidden" name="grant" value="${g.id}"><input type="hidden" name="version" value="${draftKey(g)}"><label>Your full name<input name="name" required maxlength="100" autocomplete="name"></label><label class="check-row"><input type="checkbox" name="agree" value="yes" required>I approve this application text${g.ask ? ` and the request of ${usd(g.ask)}` : ''} for submission.</label><button class="button primary">Approve</button></form><form class="stack" method="post" action="${action}/changes"><input type="hidden" name="grant" value="${g.id}"><label>Or ask for changes<textarea name="message" rows="3" maxlength="2000" required></textarea></label><button class="button">Send change request</button></form>`}`;
    }
    const updates = g.log.filter(l => l.shared);
    return `<section class="surface panel stack"><h2>${e(g.title)}</h2><p class="muted">${e(g.funder)}</p>${step >= 0 ? `<progress max="${STEPS.length}" value="${step + 1}" aria-label="Progress: step ${step + 1} of ${STEPS.length}"></progress>` : ''}<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${e(v)}</dd>`).join('')}</dl>${review}<h3>Updates</h3>${updates.map(l => `<p>${e(l.at.slice(0, 10))}: ${e(l.text)}</p>`).join('') || '<p class="muted">No updates yet.</p>'}</section>`;
  }).join('');

  const intake = client.portal ? `<section class="surface panel stack"><h2>Your details</h2><p class="muted">We write your applications from these answers. Do not enter tax IDs, Social Security numbers, bank details or passwords.</p><form class="stack" method="post" action="${action}/intake">${INTAKE.map(([key, label, , rows]) => `<label>${label}${rows ? `<textarea name="${key}" rows="${rows}" maxlength="4000">${e(client[key])}</textarea>` : `<input name="${key}" value="${e(client[key])}" type="${key === 'samExpires' ? 'date' : 'text'}" maxlength="200">`}</label>`).join('')}<button class="button primary">Save my details</button></form></section>` : '';

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Your grants | ${e(client.org)}</title><link rel="icon" href="/assets/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/css/styles.css?v=6"><link rel="stylesheet" href="/css/landing.css?v=2"></head><body><main class="landing-main stack report"><p class="eyebrow">YOUR GRANT PORTAL</p><h1>${e(client.org)}</h1><p class="muted">Prepared by ${e(s.business || s.contactName || 'your grant service')}${s.email ? ` · ${e(s.email)}` : ''}</p>${message ? `<p class="demo-note" role="status">${e(message)}</p>` : ''}${todo.length ? `<section class="surface panel stack alert"><h2>What we need from you</h2>${todo.map(t => `<p>${e(t)}</p>`).join('')}</section>` : ''}${cards || '<p>No applications yet.</p>'}${intake}</main></body></html>`;
}

const messages = { saved: 'Thank you. Your details are saved.', approved: 'Thank you. Your approval is recorded.', changes: 'Your change request was sent.', stale: 'The draft changed or is no longer open for approval. Please read the current version.' };

// Returns the name of the message to show, or null when the request is not allowed.
function post(client, action, values) {
  if (!client.portal) return null;
  if (action === 'intake') {
    let changed = false;
    for (const [key] of INTAKE) {
      const value = String(values.get(key) || '').replace(/\r\n/g, '\n').slice(0, 4000);
      if (!value.trim() || value === client[key] || (key === 'samExpires' && !/^\d{4}-\d{2}-\d{2}$/.test(value))) continue;
      client[key] = value; changed = true;
    }
    if (changed) { client.intakeUpdated = new Date().toISOString(); save(); }
    return 'saved';
  }
  const grant = db.grants.find(g => g.id === values.get('grant') && g.clientId === client.id);
  if (!grant || grant.stage !== 'Client review') return 'stale';
  if (action === 'changes') {
    const text = String(values.get('message') || '').trim().slice(0, 2000);
    if (!text) return null;
    grant.stage = 'Drafting';
    note(grant, `Change requested by client: ${text}`);
    save(); return 'changes';
  }
  const name = String(values.get('name') || '').trim().slice(0, 100);
  if (action !== 'approve' || !name || values.get('agree') !== 'yes') return null;
  const text = grant.sections.filter(s => s.body.trim());
  if (values.get('version') !== draftKey(grant) || !text.length || text.some(s => s.body.includes('[NEEDED'))) return 'stale';
  grant.approval = { name, at: new Date().toISOString(), version: draftKey(grant) };
  grant.checks.approval = true;
  grant.stage = 'Ready to submit';
  note(grant, `${name} approved the application text${grant.ask ? ` and the request of ${usd(grant.ask)}` : ''}.`);
  save(); return 'approved';
}

module.exports = { page, post, messages };
