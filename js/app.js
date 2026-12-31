(() => {
  'use strict';
  const app = document.querySelector('#app');
  const status = document.querySelector('#status');
  let S;
  let found = null;
  const admin = () => S.me.role === 'admin';

  const CHECKS = [
    ['eligibility', 'I read the notice and the client is eligible'],
    ['agreement', 'Client signed my service agreement'],
    ['registration', 'Client registrations are active past the deadline (SAM.gov for federal)'],
    ['access', 'Client authorized me in the funder portal under my own login'],
    ['narrative', 'Narrative is final'],
    ['budget', 'Budget and justification are final'],
    ['attachments', 'Required forms and attachments are collected'],
    ['approval', 'Client approved the final package in writing'],
    ['validated', 'Funder or portal confirmed receipt without errors'],
  ];
  const OPEN = ['Eligibility', 'Drafting', 'Client review', 'Ready to submit'];
  const WAITING = ['Submitted', 'Under review'];

  const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const usd = n => `$${Number(n || 0).toLocaleString('en-US')}`;
  const today = () => new Date().toLocaleDateString('en-CA');
  const days = d => Math.round((Date.parse(d) - Date.parse(today())) / 864e5);
  const due = d => { const n = days(d); return n < 0 ? `${-n} days overdue` : n === 0 ? 'today' : `in ${n} days`; };
  const client = id => S.clients.find(c => c.id === id);
  const link = (route, label, cls = 'text-link') => `<a class="${cls}" href="#/${route}">${label}</a>`;
  const head = (label, title, intro = '', action = '') => `<header class="page-head"><div><p class="eyebrow">${label}</p><h1 tabindex="-1">${title}</h1>${intro ? `<p class="lede">${intro}</p>` : ''}</div>${action}</header>`;
  const field = (name, label, value, type = 'text', extra = '') => `<label>${label}<input name="${name}" type="${type}" value="${e(value || '')}" ${extra}></label>`;
  const area = (name, label, value, rows = 3, extra = '') => `<label class="wide">${label}<textarea name="${name}" rows="${rows}" ${extra}>${e(value)}</textarea></label>`;
  const panel = (title, body, cls = '') => `<section class="surface panel stack ${cls}"><h2>${title}</h2>${body}</section>`;
  const card = g => `<a class="pipeline-card" href="#/grant/${g.id}"><strong>${e(g.title)}</strong><span>${e(client(g.clientId)?.org)} · ${e(g.stage)}${g.deadline ? ` · deadline ${g.deadline}` : ''} · ${ready(g)}% ready</span><span>Next: ${e(next(g))}</span></a>`;

  const drafted = g => g.sections.filter(s => s.body.trim()).length;
  const gaps = g => g.sections.reduce((n, s) => n + (s.body.split('[NEEDED').length - 1), 0);
  // Share of the checklist and draft sections that are done.
  const ready = g => Math.round(100 * (CHECKS.filter(([k]) => g.checks[k]).length + drafted(g)) / (CHECKS.length + g.sections.length));
  function next(g) {
    const c = client(g.clientId);
    if (g.stage === 'Eligibility') return !g.checks.eligibility ? 'Read the notice and confirm eligibility' : !c.agreementSigned ? 'Get the service agreement signed' : 'Move to Drafting';
    if (g.stage === 'Drafting') {
      if (g.log[0]?.text.startsWith('Change requested')) return 'Make the client’s changes';
      if (!c.mission || !c.project) return 'Collect the client’s details';
      if (!drafted(g)) return 'Start the draft';
      return gaps(g) ? `Fill ${gaps(g)} missing fact${gaps(g) > 1 ? 's' : ''} in the draft` : 'Finish the draft, then move to Client review';
    }
    if (g.stage === 'Client review') return c.portal ? 'Waiting for client approval: send a reminder' : 'Create the client’s portal link';
    if (g.stage === 'Ready to submit') return g.checks.approval ? 'Submit, then record the confirmation number' : 'Get written approval';
    if (WAITING.includes(g.stage)) return g.followUp && days(g.followUp) >= 0 ? `Follow up ${due(g.followUp)}` : 'Follow up with the funder and set the next date';
    if (g.stage === 'Awarded') return !g.feePaid && g.fee ? 'Collect your fee' : g.reportDue ? `Funder report ${due(g.reportDue)}` : 'Record the funder report date';
    if (g.stage === 'Declined') return 'Request reviewer feedback and plan a resubmission';
    return 'Closed';
  }
  const lastTouch = g => g.log[0]?.at || g.created;
  function risk(g) {
    if (OPEN.includes(g.stage) && g.deadline && days(g.deadline) < 0) return 'Deadline passed';
    if (OPEN.includes(g.stage) && g.deadline && days(g.deadline) <= 14 && ready(g) < 70) return `Due ${due(g.deadline)}, ${ready(g)}% ready`;
    if ([...OPEN, ...WAITING].includes(g.stage) && Date.now() - Date.parse(lastTouch(g)) > 14 * 864e5) return 'No update in 14 days';
    return '';
  }
  const say = message => {
    status.textContent = message;
    clearTimeout(say.timer);
    say.timer = setTimeout(() => { status.textContent = ''; }, 6000);
  };
  async function call(method, path, body, raw) {
    const res = await fetch(`/api/${path}`, { method, headers: body && !raw ? { 'Content-Type': 'application/json' } : {}, body: raw ? body : body && JSON.stringify(body) });
    if (res.status === 401) { location.assign('/login?next=%2Fapp%2F'); throw new Error('Session ended'); }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  }
  const load = async () => { S = await call('GET', 'state'); };

  function todayView() {
    const items = [];
    for (const g of S.grants) {
      if (OPEN.includes(g.stage) && g.deadline) items.push([g.deadline, 'Deadline', g]);
      if (g.followUp && !['Declined', 'Withdrawn'].includes(g.stage)) items.push([g.followUp, 'Follow up', g]);
      if (WAITING.includes(g.stage) && g.decisionExpected) items.push([g.decisionExpected, 'Decision expected', g]);
      if (g.stage === 'Awarded' && g.reportDue) items.push([g.reportDue, 'Funder report due', g]);
    }
    items.sort((a, b) => a[0].localeCompare(b[0]));
    const sam = S.clients.filter(c => c.samExpires && days(c.samExpires) <= 45);
    const won = S.grants.filter(g => g.stage === 'Awarded');
    const decided = won.length + S.grants.filter(g => g.stage === 'Declined').length;
    const sum = list => list.reduce((total, g) => total + (g.fee || 0), 0);
    const metrics = !admin() ? [['My clients', S.clients.length], ['Being prepared', S.grants.filter(g => OPEN.includes(g.stage)).length], ['Awaiting decision', S.grants.filter(g => WAITING.includes(g.stage)).length]] : [['Fees collected', usd(sum(S.grants.filter(g => g.feePaid)))], ['Fees unpaid', usd(sum(S.grants.filter(g => !g.feePaid && g.stage !== 'Withdrawn')))], ['Won for clients', usd(won.reduce((t, g) => t + (g.awarded || 0), 0))], ['Win rate', decided ? `${Math.round(100 * won.length / decided)}%` : 'No results yet'], ['Active clients', S.clients.length], ['New inquiries', S.leads.length]];
    const steps = admin() && !S.clients.length ? panel('Start here', `<p>1. ${link('settings', 'Add your business name, email and flat fee')}</p><p>2. ${link('clients', 'Add your first client')}, or share your public page: <a class="text-link" href="/" target="_blank">${e(location.origin)}</a></p><p>3. Send the client your service agreement from their file.</p><p>4. ${link('find', 'Find a grant')} or add one by hand in the client file.</p>`) : '';
    return head('TODAY', 'What needs you', admin() ? 'Deadlines, follow-ups and money in one place.' : 'Your assigned clients, deadlines and follow-ups.', '<button class="button" data-act="calendar">Download calendar</button>')
      + `<div class="metrics">${metrics.map(([label, value]) => `<div class="metric surface"><strong>${value}</strong><span>${label}</span></div>`).join('')}</div>${steps}
      ${panel('Your next moves', S.grants.filter(g => ![...WAITING, 'Withdrawn', 'Declined'].includes(g.stage) && next(g) !== 'Closed').sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999')).slice(0, 8).map(card).join('') || '<p class="muted">Nothing is waiting on you.</p>')}
      <div class="split">${panel('Due next', items.slice(0, 15).map(([d, what, g]) => `<a class="pipeline-card" href="#/grant/${g.id}"><strong>${what} ${due(d)}: ${e(g.title)}</strong><span>${e(client(g.clientId)?.org)} · ${d}</span></a>`).join('') || '<p class="muted">Nothing scheduled.</p>')}
      ${panel('Watch', [...S.grants.filter(risk).map(g => `<a class="pipeline-card alert" href="#/grant/${g.id}"><strong>${risk(g)}</strong><span>${e(g.title)} · ${e(client(g.clientId)?.org)}</span></a>`), ...sam.map(c => `<a class="pipeline-card alert" href="#/client/${c.id}"><strong>SAM.gov expires ${due(c.samExpires)}</strong><span>${e(c.org)}</span></a>`), ...S.leads.slice(0, 5).map(l => `<a class="pipeline-card" href="#/clients"><strong>New inquiry: ${e(l.org)}</strong><span>${e(l.name)}</span></a>`)].join('') || '<p class="muted">No warnings.</p>')}</div>`;
  }

  function clientsView() {
    const leads = S.leads.map(l => `<div class="pipeline-card"><strong>${e(l.org)}</strong><span>${e(l.name)} · ${e(l.email)} ${e(l.phone)}</span><p>${e(l.message)}</p><div class="actions"><button class="button primary" data-act="convert" data-id="${l.id}">Make client</button><button class="button" data-act="delete" data-path="leads/${l.id}">Delete</button></div></div>`).join('');
    return head('CLIENTS', 'Clients and inquiries')
      + (leads ? panel(`Inquiries (${S.leads.length})`, leads) : '')
      + `<div class="split">${panel('Your clients', S.clients.map(c => `<a class="pipeline-card" href="#/client/${c.id}"><strong>${e(c.org)}</strong><span>${e(c.contact)} · ${S.grants.filter(g => g.clientId === c.id).length} grants</span></a>`).join('') || '<p class="muted">No clients yet.</p>')}
      ${panel('Add a client', `<form class="stack" data-form="new-client">${field('org', 'Organization', '', 'text', 'required')}${field('contact', 'Contact person')}${field('email', 'Email', '', 'email')}${field('phone', 'Phone', '', 'tel')}<button class="button primary">Add client</button></form>`)}</div>`;
  }

  function clientView(c) {
    const reportUrl = c.share ? `${location.origin}/report/${c.share}` : '';
    const mail = `mailto:${encodeURIComponent(c.email || '')}?subject=${encodeURIComponent('Your grant portal')}&body=${encodeURIComponent(`Hello ${c.contact || ''},\n\nHere is your private grant portal. Fill in your details, check progress and approve drafts there:\n${reportUrl}\n\n${S.settings.contactName || ''}`)}`;
    return `<div class="back">${link('clients', '← Clients')}</div>` + head('CLIENT FILE', e(c.org), '', link(`agreement/${c.id}`, 'Service agreement', 'button'))
      + (admin() && S.users.length ? panel('Who handles this client', `<form class="grid2" data-form="client" data-id="${c.id}"><label>Representative<select name="repId"><option value="">You</option>${S.users.map(u => `<option value="${u.id}"${c.repId === u.id ? ' selected' : ''}>${e(u.name)}${u.active ? '' : ' (off)'}</option>`).join('')}</select></label><button class="button">Assign</button></form>`) : '')
      + panel('Grants', `${S.grants.filter(g => g.clientId === c.id).map(card).join('') || '<p class="muted">None yet.</p>'}<div class="actions">${link('find', 'Search Grants.gov', 'button')}</div>
        <form class="grid2" data-form="new-grant" data-id="${c.id}">${field('title', 'Add a grant by hand: title', '', 'text', 'required')}${field('funder', 'Funder')}${field('url', 'Notice link', '', 'url')}${field('deadline', 'Deadline', '', 'date')}<button class="button primary wide">Add grant</button></form>`)
      + panel('Client portal', c.share
        ? `<p><a class="text-link" href="${reportUrl}" target="_blank" rel="noopener">${reportUrl}</a></p><p class="muted">${c.portal ? 'Anyone with this link can read and edit this client’s details (not your private notes), and approve drafts in Client review. Send it only to the client.' : 'This older link is read-only. Turn it off and create a new one to let the client edit details and approve drafts.'}${c.intakeUpdated ? ` Client last updated their details on ${c.intakeUpdated.slice(0, 10)}.` : ''}</p><div class="actions"><button class="button" data-act="copy" data-text="${e(reportUrl)}">Copy link</button><a class="button" href="${e(mail)}">Email it</a><button class="button" data-act="share" data-id="${c.id}" data-off="1">Turn link off</button></div>`
        : `<div class="actions"><button class="button" data-act="share" data-id="${c.id}">Create client portal link</button></div>`)
      + panel('Intake', `<p class="muted">Drafts are written from these answers. Do not store tax IDs, Social Security numbers, bank details or client passwords.</p>
        <form class="grid2" data-form="client" data-id="${c.id}">${field('org', 'Organization', c.org, 'text', 'required')}${field('contact', 'Contact person', c.contact)}${field('email', 'Email', c.email, 'email')}${field('phone', 'Phone', c.phone, 'tel')}${field('website', 'Website', c.website, 'url')}${field('entityType', 'Type (LLC, nonprofit, city…)', c.entityType)}${field('state', 'State', c.state)}${field('uei', 'SAM.gov Unique Entity ID', c.uei)}${field('samExpires', 'SAM.gov expiration', c.samExpires, 'date')}${field('agreementSigned', 'Agreement signed on', c.agreementSigned, 'date')}${field('focus', 'Focus keywords', c.focus)}
        ${area('mission', 'What does the organization do?', c.mission)}${area('problem', 'What problem needs funding?', c.problem)}${area('project', 'What would the money pay for?', c.project)}${area('team', 'Who does the work, and their experience?', c.team)}${area('budgetNotes', 'Budget: costs and amounts', c.budgetNotes)}${area('pastAwards', 'Past grants and results', c.pastAwards)}${area('notes', 'Private notes (never sent to the AI or the report)', c.notes)}
        <button class="button primary wide">Save intake</button></form>`)
      + (admin() ? `<div class="actions"><button class="button subtle" data-act="delete" data-path="clients/${c.id}" data-go="clients">Delete client and all their grants</button></div>` : '');
  }

  function agreementView(c) {
    const me = S.settings.business || S.settings.contactName || '[your business name]';
    const agreement = `GRANT SERVICES AGREEMENT

Between ${me} ("Provider") and ${c.org} ("Client"). Date: ${today()}

1. Services. Provider checks eligibility, drafts the application from Client's information, submits it after Client's written approval, follows up until the funder's decision and reports status to Client.
2. Fee. A flat fee of ${usd(S.settings.defaultFee)} per application, due [ON SIGNING / SCHEDULE]. The fee is for services performed. It is not a percentage of any award and does not depend on winning. Client will not pay it from grant funds unless the award terms allow it.
3. No guarantee. The funder alone decides awards.
4. Client duties. Give true and complete information, review drafts on time, keep registrations active and approve the final package in writing. Client is responsible for the accuracy of what is submitted.
5. Portal access. Client gives Provider a delegated role under Provider's own login where the portal allows it. Client does not share passwords.
6. Confidentiality. Provider uses Client information only for this work. Drafting may use AI tools.
7. Ownership. Client owns the submitted application.
8. Ending. Either side may end this agreement in writing. Fees for work already done remain due. Refunds: [TERMS].
9. Governing law: [STATE].

Provider: ______________________    Client: ______________________
Name/date: _____________________    Name/date: _____________________`;
    return `<div class="back">${link(`client/${c.id}`, '← Client file')}</div>` + head('AGREEMENT', 'Service agreement', 'A starting template, not legal advice. Fill the [brackets] and have a lawyer review it before first use.')
      + `<div class="actions"><button class="button primary" data-act="copy" data-text="${e(agreement)}">Copy text</button><button class="button" data-act="print">Print or save PDF</button></div><div class="surface panel doc">${e(agreement)}</div>`;
  }

  function findView() {
    const q = found?.q ?? '';
    const results = found && (found.results.map(o => `<div class="pipeline-card"><strong>${e(o.title)}</strong><span>${e(o.funder)} · ${e(o.number)} · ${o.deadline ? `closes ${o.deadline}` : 'no close date'} · ${e(o.status)}</span><div class="actions"><a class="text-link" href="https://www.grants.gov/search-results-detail/${Number(o.oppId)}" target="_blank" rel="noopener">Read notice</a><button class="button" data-act="import" data-id="${e(o.oppId)}" data-deadline="${o.deadline}">Add to client</button></div></div>`).join('') || '<p class="muted">No matches.</p>');
    return head('FIND FUNDING', 'Search Grants.gov', 'Federal opportunities only. A keyword match is not eligibility: read the notice. Add state, city and foundation grants by hand from the client file.')
      + `<form class="surface panel grid2" data-form="search">${field('q', 'Keywords', q, 'text', 'required')}<label>Who is applying<select name="eligibility">${[['', 'Anyone'], ['23|99', 'Small business'], ['12|99', 'Nonprofit with 501(c)(3)'], ['13|99', 'Nonprofit without 501(c)(3)'], ['02|99', 'City or township'], ['06|99', 'Public college']].map(([v, l]) => `<option value="${v}"${found?.eligibility === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="wide">Add results to client<select name="client">${S.clients.map(c => `<option value="${c.id}"${found?.client === c.id ? ' selected' : ''}>${e(c.org)}</option>`).join('')}</select></label><button class="button primary wide">Search</button></form>`
      + (found ? panel(`${found.total} matches${found.total > 50 ? ', showing 50' : ''}`, results) : '');
  }

  function pipelineView() {
    return head('PIPELINE', 'Every application')
      + `<div class="board">${S.stages.map(stage => { const list = S.grants.filter(g => g.stage === stage); return `<section class="surface lane"><div class="section-row"><h2>${stage}</h2><span class="tag">${list.length}</span></div>${list.map(card).join('')}</section>`; }).join('')}</div>`;
  }

  function grantView(g) {
    const c = client(g.clientId);
    const files = S.files.filter(f => f.grantId === g.id);
    return `<div class="back">${link(`client/${c.id}`, `← ${e(c.org)}`)} ${link('pipeline', 'Pipeline')}</div>`
      + head(e(g.funder || 'GRANT'), e(g.title), `${e(g.stage)}${g.deadline ? ` · deadline ${g.deadline} (${due(g.deadline)})` : ' · no deadline set'}`, g.url ? `<a class="button" href="${e(g.url)}" target="_blank" rel="noopener">Open notice</a>` : '')
      + panel('Next step', `<p>${e(next(g))}</p><progress max="100" value="${ready(g)}" aria-label="Readiness ${ready(g)}%"></progress><p class="muted">${ready(g)}% ready: ${CHECKS.filter(([k]) => g.checks[k]).length} of ${CHECKS.length} checks, ${drafted(g)} of ${g.sections.length} sections${gaps(g) ? `, ${gaps(g)} facts still marked [NEEDED]` : ''}.</p>${g.approval ? `<p>Approved by ${e(g.approval.name)} on ${g.approval.at.slice(0, 10)}.</p>` : ''}`, risk(g) ? 'alert' : '')
      + panel('Status, dates and fee', `<form class="grid2" data-form="grant" data-id="${g.id}"><label>Stage<select name="stage">${S.stages.map(s => `<option${s === g.stage ? ' selected' : ''}>${s}</option>`).join('')}</select></label>${field('deadline', 'Deadline', g.deadline, 'date')}${field('ask', 'Amount requested ($)', g.ask, 'number', 'min="0"')}${field('submittedAt', 'Submitted on', g.submittedAt, 'date')}${field('confirmation', 'Confirmation number', g.confirmation)}${field('followUp', 'Next follow-up', g.followUp, 'date')}${field('decisionExpected', 'Decision expected', g.decisionExpected, 'date')}${field('awarded', 'Amount awarded ($)', g.awarded, 'number', 'min="0"')}${field('reportDue', 'Funder report due', g.reportDue, 'date')}${admin() ? field('fee', 'Your flat fee ($)', g.fee, 'number', 'min="0"') + field('feePaid', 'Fee paid on', g.feePaid, 'date') : ''}${field('title', 'Title', g.title, 'text', 'required')}${field('funder', 'Funder', g.funder)}${field('url', 'Notice link', g.url, 'url')}<button class="button primary wide">Save</button></form>`)
      + `<div class="split">${panel('Submission checklist', CHECKS.map(([k, label]) => `<label class="check-row"><input type="checkbox" data-check="${k}" data-id="${g.id}" ${g.checks[k] ? 'checked' : ''}>${label}</label>`).join(''))}
        ${panel('Follow-up log', `<form class="stack" data-form="log" data-id="${g.id}">${area('text', 'New update', '', 2, 'required')}<label class="check-row"><input type="checkbox" name="shared">Show in client report</label><button class="button">Add update</button></form>${g.log.map(l => `<p><span class="meta">${l.at.slice(0, 10)}${l.by ? ` · ${e(l.by)}` : ''}${l.shared ? ' · client can see' : ''}</span>${e(l.text)}</p>`).join('')}`)}</div>`
      + panel('Notice requirements', `<form class="stack" data-form="grant" data-id="${g.id}">${area('requirements', 'Paste or edit the rules, scoring criteria and page limits', g.requirements, 8, 'maxlength="30000"')}<button class="button">Save requirements</button></form>`)
      + panel('Application draft', `<p class="muted">AI drafts use only the client intake and the notice. Check every fact and fill each [NEEDED] before the client sees it.${S.settings.hasKey ? '' : ' Without an API key, use "Copy prompt" in any AI chat and paste the result back.'}</p>
        ${S.grants.some(o => o.clientId === g.clientId && o.id !== g.id && drafted(o)) ? `<div class="grid2"><label>Reuse writing from<select name="source">${S.grants.filter(o => o.clientId === g.clientId && o.id !== g.id && drafted(o)).map(o => `<option value="${o.id}">${e(o.title)}</option>`).join('')}</select></label><button type="button" class="button" data-act="reuse" data-id="${g.id}">Fill empty sections</button></div>` : ''}
        <form class="stack" data-form="sections" data-id="${g.id}">${g.sections.map((s, i) => `<label>${e(s.title)}<textarea name="s${i}" rows="6" maxlength="20000">${e(s.body)}</textarea></label><div class="actions"><button type="button" class="button" data-act="draft" data-id="${g.id}" data-i="${i}">Draft with AI</button><button type="button" class="button subtle" data-act="prompt" data-id="${g.id}" data-i="${i}">Copy prompt</button></div>`).join('')}
        <div class="actions"><button class="button primary">Save draft</button><button type="button" class="button" data-act="download" data-id="${g.id}">Download full draft</button></div></form>`)
      + panel('Files (10 MB each)', `${files.map(f => `<div class="section-row"><a class="text-link" href="/api/files/${f.id}">${e(f.name)}</a><button class="button subtle" data-act="delete" data-path="files/${f.id}">Delete<span class="sr-only"> ${e(f.name)}</span></button></div>`).join('')}<label>Upload a file (notice, approval email, final package, receipt)<input type="file" data-upload="${g.id}"></label>`)
      + (admin() ? `<div class="actions"><button class="button subtle" data-act="delete" data-path="grants/${g.id}" data-go="client/${c.id}">Delete this grant</button></div>` : '');
  }

  function settingsView() {
    const s = S.settings;
    return head('SETTINGS', 'Your business')
      + `<form class="surface panel grid2" data-form="settings">${field('business', 'Business name', s.business)}${field('contactName', 'Your name', s.contactName)}${field('email', 'Business email', s.email, 'email')}${field('phone', 'Phone', s.phone, 'tel')}${field('defaultFee', 'Flat fee per application ($)', s.defaultFee, 'number', 'min="0"')}${field('model', 'AI model', s.model)}
        <label class="wide">Anthropic API key (${s.hasKey ? 'saved; leave empty to keep it' : 'optional, turns on "Draft with AI"'})<input name="apiKey" type="password" autocomplete="off"></label>${s.hasKey ? '<label class="check-row wide"><input type="checkbox" name="clearKey">Remove the saved key</label>' : ''}<button class="button primary wide">Save settings</button></form>`
      + panel('Team', `<p class="muted">Representatives sign in with the same access PIN and their own username and password. They see only the clients you assign to them, and no fee records.</p>${S.users.map(u => `<div class="pipeline-card"><strong>${e(u.name)}${u.active ? '' : ' (off)'}</strong><span>${e(u.username)} · ${S.clients.filter(c => c.repId === u.id).length} clients</span><form class="grid2" data-form="user" data-id="${u.id}"><label>New password for ${e(u.name)}<input name="password" type="password" minlength="12" required autocomplete="new-password"></label><button class="button">Reset password</button></form><div class="actions"><button class="button subtle" data-act="toggle" data-id="${u.id}" data-on="${u.active ? '' : '1'}">${u.active ? 'Turn off' : 'Turn on'}</button><button class="button subtle" data-act="delete" data-path="users/${u.id}">Remove</button></div></div>`).join('')}
        <form class="grid2" data-form="new-user">${field('name', 'Representative name', '', 'text', 'required')}${field('username', 'Username', '', 'text', 'required autocomplete="off"')}${field('password', 'Password (12+ characters)', '', 'password', 'required minlength="12" autocomplete="new-password"')}<button class="button primary">Add representative</button></form>`)
      + panel('Your data', '<p class="muted">Download a copy of your records regularly. Uploaded files are downloaded one at a time from each grant.</p><div class="actions"><a class="button" href="/api/export">Download records</a></div>');
  }

  function insightsView() {
    const open = S.grants.filter(g => OPEN.includes(g.stage));
    const waiting = S.grants.filter(g => WAITING.includes(g.stage));
    const total = (list, key) => list.reduce((t, g) => t + (g[key] || 0), 0);
    const turnaround = S.grants.filter(g => g.submittedAt).map(g => Math.max(0, Math.round((Date.parse(g.submittedAt) - Date.parse(g.created.slice(0, 10))) / 864e5)));
    const table = (title, key) => {
      const groups = new Map();
      for (const g of S.grants) { const k = key(g) || 'Not set'; groups.set(k, [...(groups.get(k) || []), g]); }
      const rows = [...groups].map(([name, list]) => { const won = list.filter(g => g.stage === 'Awarded'); const decided = won.length + list.filter(g => g.stage === 'Declined').length; return [name, list.length, decided ? `${won.length} of ${decided}` : 'none yet', usd(total(won, 'awarded')), usd(total(list.filter(g => g.feePaid), 'fee'))]; }).sort((a, b) => b[1] - a[1]);
      return panel(title, rows.map(([name, n, won, amount, fees]) => `<div class="pipeline-card"><strong>${e(name)}</strong><span>${n} application${n > 1 ? 's' : ''} · won ${won} · ${amount} awarded · ${fees} fees collected</span></div>`).join('') || '<p class="muted">Add grants to see this.</p>');
    };
    const metrics = [['Being prepared', usd(total(open, 'ask'))], ['Awaiting decision', usd(total(waiting, 'ask'))], ['Fees still to collect', usd(total(S.grants.filter(g => !g.feePaid && g.stage !== 'Withdrawn'), 'fee'))], ['Average days to submit', turnaround.length ? Math.round(turnaround.reduce((a, b) => a + b, 0) / turnaround.length) : 'None yet']];
    return head('INSIGHTS', 'What is working', 'Calculated from your own records. Small numbers are not a trend.')
      + `<div class="metrics">${metrics.map(([label, value]) => `<div class="metric surface"><strong>${value}</strong><span>${label}</span></div>`).join('')}</div><div class="split">${table('By funder', g => g.funder)}${table('By client', g => client(g.clientId)?.org)}${table('By team member', g => S.users.find(u => u.id === client(g.clientId)?.repId)?.name || 'You')}</div>`
;
  }

  const NAV = [['today', 'Today'], ['clients', 'Clients'], ['find', 'Find'], ['pipeline', 'Pipeline'], ['insights', 'Insights'], ['settings', 'Settings']];
  function render(focus = false) {
    const [page = 'today', id] = (location.hash.replace(/^#\/?/, '') || 'today').split('/');
    const c = client(id);
    const g = S.grants.find(x => x.id === id);
    const views = { today: todayView, clients: clientsView, find: findView, pipeline: pipelineView, insights: insightsView, settings: settingsView, client: c && (() => clientView(c)), agreement: c && (() => agreementView(c)), grant: g && (() => grantView(g)) };
    const content = (admin() || !['insights', 'settings'].includes(page)) && views[page]?.() || head('NOT FOUND', 'This page isn’t available', '', link('today', 'Go to Today', 'button'));
    const current = { client: 'clients', agreement: 'clients', grant: 'pipeline' }[page] || page;
    app.innerHTML = `<aside class="sidebar"><a class="brand" href="#/today"><span class="mark" aria-hidden="true">G</span><span>GrantFlow<small>GRANT SERVICE</small></span></a><nav aria-label="Workspace">${NAV.filter(([p]) => admin() || !['insights', 'settings'].includes(p)).map(([p, label]) => `<a href="#/${p}"${current === p ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav></aside>
      <main id="main" tabindex="-1"><div class="topbar"><span class="workspace-name">${e(S.settings.business || 'Your grant service')}</span><form method="post" action="/logout"><button class="button">Log out</button></form></div><div class="content stack">${content}</div></main>`;
    document.title = `${app.querySelector('h1').textContent} · GrantFlow`;
    if (focus) { scrollTo(0, 0); app.querySelector('h1').focus({ preventScroll: true }); }
  }

  // Re-rendering replaces every form, so keep whatever the user typed but has not saved.
  async function refresh(saved) {
    const forms = [...app.querySelectorAll('form[data-form]')].filter(f => f !== saved);
    const typed = forms.flatMap(f => [...f.elements].filter(el => el.name && (el.type === 'checkbox' ? el.checked !== el.defaultChecked : el.tagName === 'SELECT' ? !el.options[el.selectedIndex]?.defaultSelected : el.value !== el.defaultValue)).map(el => [f.dataset.form, el.name, el.type === 'checkbox' ? el.checked : el.value]));
    const y = scrollY;
    await load();
    render();
    for (const [form, name, value] of typed) {
      const el = app.querySelector(`form[data-form="${form}"] [name="${name}"]`);
      if (el?.type === 'checkbox') el.checked = value; else if (el) el.value = value;
    }
    scrollTo(0, y);
  }
  const sectionsFrom = (g, form) => g.sections.map((s, i) => ({ title: s.title, body: form.elements[`s${i}`].value }));

  const submit = {
    'new-client': async (form, v) => { const c = await call('POST', 'clients', v); await load(); location.hash = `/client/${c.id}`; },
    'new-grant': async (form, v) => { const g = await call('POST', 'grants', { ...v, clientId: form.dataset.id }); await load(); location.hash = `/grant/${g.id}`; },
    'new-user': async (form, v) => { await call('POST', 'users', v); await refresh(form); say('Representative added.'); },
    user: async (form, v) => { await call('PATCH', `users/${form.dataset.id}`, v); await refresh(form); say('Password changed.'); },
    client: async (form, v) => { await call('PATCH', `clients/${form.dataset.id}`, v); await refresh(form); say('Intake saved.'); },
    grant: async (form, v) => { await call('PATCH', `grants/${form.dataset.id}`, v); await refresh(form); say('Saved.'); },
    log: async (form, v) => { await call('POST', `grants/${form.dataset.id}/log`, { text: v.text, shared: v.shared === 'on' }); await refresh(form); say('Update added.'); },
    sections: async form => { const g = S.grants.find(x => x.id === form.dataset.id); await call('PATCH', `grants/${g.id}`, { sections: sectionsFrom(g, form) }); await refresh(form); say('Draft saved.'); },
    settings: async (form, v) => { await call('PATCH', 'settings', { ...v, clearKey: v.clearKey === 'on' }); await refresh(form); say('Settings saved.'); },
    search: async (form, v) => { say('Searching…'); const data = await call('GET', `search?q=${encodeURIComponent(v.q)}&eligibility=${encodeURIComponent(v.eligibility)}`); found = { ...data, ...v }; render(); say(`${data.total} matches.`); },
  };

  const act = {
    convert: async b => { const c = await call('POST', `leads/${b.dataset.id}/convert`, {}); await load(); location.hash = `/client/${c.id}`; },
    share: async b => { await call('POST', `clients/${b.dataset.id}/share`, { off: Boolean(b.dataset.off) }); await refresh(); },
    reuse: async b => {
      const source = S.grants.find(x => x.id === app.querySelector('[name=source]').value);
      const form = app.querySelector('form[data-form=sections]');
      let filled = 0;
      source.sections.forEach((s, i) => { const box = form.elements[`s${i}`]; if (box && !box.value.trim() && s.body.trim()) { box.value = s.body; filled++; } });
      say(filled ? `Filled ${filled} section${filled > 1 ? 's' : ''}. Adapt them to this notice, then press Save draft.` : 'No empty sections to fill.');
    },
    calendar: async () => {
      const { calendar } = await call('GET', 'calendar');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([calendar], { type: 'text/calendar' }));
      a.download = 'grantflow.ics';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    toggle: async b => { await call('PATCH', `users/${b.dataset.id}`, { active: Boolean(b.dataset.on) }); await refresh(); },
    copy: async b => { await navigator.clipboard.writeText(b.dataset.text); say('Copied.'); },
    print: async () => print(),
    delete: async b => { if (!confirm('Delete this permanently?')) return; await call('DELETE', b.dataset.path); if (b.dataset.go) { await load(); location.hash = `/${b.dataset.go}`; } else await refresh(); },
    import: async b => {
      const target = app.querySelector('[name=client]').value;
      if (!target) return say('Add a client first.');
      const g = await call('POST', 'grants', { clientId: target, oppId: b.dataset.id, deadline: b.dataset.deadline });
      await load(); location.hash = `/grant/${g.id}`;
    },
    draft: async b => {
      const form = b.closest('form');
      const g = S.grants.find(x => x.id === b.dataset.id);
      const box = form.elements[`s${b.dataset.i}`];
      say('Writing a draft. This can take a minute.');
      // Save first so the AI sees what is on screen.
      await call('PATCH', `grants/${g.id}`, { sections: sectionsFrom(g, form) });
      const { text } = await call('POST', `grants/${g.id}/draft`, { section: Number(b.dataset.i) });
      box.value = text;
      say('Draft added. Review it, then press Save draft.');
    },
    prompt: async b => {
      const form = b.closest('form');
      const g = S.grants.find(x => x.id === b.dataset.id);
      await call('PATCH', `grants/${g.id}`, { sections: sectionsFrom(g, form) });
      const { text } = await call('GET', `grants/${g.id}/prompt/${b.dataset.i}`);
      await navigator.clipboard.writeText(text);
      say('Prompt copied. Paste it into your AI chat.');
    },
    download: async b => {
      const g = S.grants.find(x => x.id === b.dataset.id);
      const body = sectionsFrom(g, b.closest('form')).map(s => `${s.title.toUpperCase()}\n\n${s.body}`).join('\n\n\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([`${g.title}\n${client(g.clientId).org}\n\n${body}\n`], { type: 'text/plain;charset=utf-8' }));
      a.download = 'application-draft.txt';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  };

  const run = async (work, control) => {
    if (control) control.disabled = true;
    try { await work(); } catch (error) { say(error.message); } finally { if (control?.isConnected) control.disabled = false; }
  };
  app.addEventListener('click', event => {
    const button = event.target.closest('[data-act]');
    if (button) run(() => act[button.dataset.act](button), button);
  });
  app.addEventListener('submit', event => {
    const form = event.target;
    if (!form.dataset.form) return;
    event.preventDefault();
    run(() => submit[form.dataset.form](form, Object.fromEntries(new FormData(form))), event.submitter);
  });
  app.addEventListener('change', ({ target }) => {
    const { check, id, upload } = target.dataset;
    if (check) run(async () => {
      const g = S.grants.find(x => x.id === id);
      await call('PATCH', `grants/${id}`, { checks: { ...g.checks, [check]: target.checked } });
      g.checks[check] = target.checked;
      say('Checklist updated.');
    });
    if (upload && target.files[0]) run(async () => {
      const file = target.files[0];
      await call('POST', `grants/${upload}/files?name=${encodeURIComponent(file.name)}`, file, true);
      await refresh();
      say('File uploaded.');
    });
  });
  addEventListener('hashchange', () => render(true));
  document.querySelector('.skip').addEventListener('click', event => { event.preventDefault(); document.querySelector('#main').focus(); });
  run(async () => { await load(); render(); });
})();
