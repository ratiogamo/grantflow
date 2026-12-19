(() => {
  'use strict';
  const D = window.GF_DATA;
  const app = document.querySelector('#app');
  const status = document.querySelector('#status');
  const key = 'grantflow-demo-v2';
  const fresh = () => ({ profile: { ...D.profile }, pipeline: { o1: 'Evaluating', o3: 'Drafting' }, checks: {}, readiness: {}, drafts: {}, targets: {} });
  let data = fresh();
  let storageAvailable = true;
  try { data = { ...data, ...JSON.parse(localStorage.getItem(key)) }; } catch { /* Start with demo defaults. */ }
  const save = (message) => {
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { storageAvailable = false; }
    const notice = storageAvailable ? message : `${message} Browser storage is unavailable; changes will not survive a reload.`;
    status.textContent = notice;
    clearTimeout(save.timer);
    save.timer = setTimeout(() => { status.textContent = ''; }, 4500);
  };
  const e = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nav = [['dashboard', 'Overview', 'home'], ['matches', 'Discover', 'search'], ['pipeline', 'Pipeline', 'board'], ['profile', 'Profile', 'user'], ['compliance', 'Readiness', 'check']];
  const paths = { home: 'M3 10l9-7 9 7v10H3z M9 20v-7h6v7', search: 'M21 21l-5-5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0', board: 'M3 4h18v16H3z M9 4v16 M15 4v16', user: 'M20 21v-2a8 8 0 0 0-16 0v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0', check: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z M8 11l3 3 5-5', arrow: 'M4 12h15m-6-6 6 6-6 6' };
  const icon = (name) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  const link = (route, label, cls = 'button') => `<a class="${cls}" href="#/${route}">${label}</a>`;
  const official = (url, label) => `<a class="text-link" href="${url}" target="_blank" rel="noopener noreferrer">${label} <span aria-hidden="true">↗</span><span class="sr-only"> (opens in new tab)</span></a>`;
  const tag = (label) => `<span class="tag">${e(label)}</span>`;
  const heading = (label, title, intro, action = '') => `<header class="page-head"><div><p class="eyebrow">${label}</p><h1 tabindex="-1">${title}</h1><p class="lede">${intro}</p></div>${action}</header>`;
  const date = (o) => new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(Date.UTC(2026, 11, 19 + o.days));
  const targetDate = (o) => {
    const value = new Date(`${data.targets[o.id]}T00:00:00Z`);
    return Number.isNaN(value.getTime()) ? '' : new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(value);
  };
  const checks = (id) => data.checks[id] || [];
  const tokens = (s) => new Set(s.toLowerCase().match(/[a-z0-9]+/g) || []);
  const fit = (o) => [...tokens(data.profile.focus)].filter(word => tokens(o.tags).has(word)).length;
  const sorted = () => [...D.opportunities].sort((a, b) => fit(b) - fit(a) || a.days - b.days);
  const find = (id) => D.opportunities.find(o => o.id === id);
  const resource = (o) => official(o.resource, `${o.agency} program resources`);
  function card(o) {
    const n = fit(o);
    return `<a class="opportunity surface" href="#/opportunity/${o.id}"><span class="agency" aria-hidden="true">${o.agency}</span><div><span class="meta">${o.agency} · ${o.type}</span><h3>${o.title}</h3><div class="tags">${tag(n ? `${n} shared topic${n === 1 ? '' : 's'}` : 'Explore fit')}${data.pipeline[o.id] ? tag(data.pipeline[o.id]) : ''}</div></div>${icon('arrow')}</a>`;
  }

  function dashboard() {
    const tracked = D.opportunities.filter(o => data.pipeline[o.id]);
    const ready = D.readiness.filter(([id]) => data.readiness[id]).length;
    const metrics = [['Sample opportunities', D.opportunities.length, 'matches', 'search'], ['In your pipeline', tracked.length, 'pipeline', 'board'], ['Readiness tasks done', `${ready}/${D.readiness.length}`, 'compliance', 'check']];
    return heading('WORKSPACE OVERVIEW', 'Your funding workspace', `A clear view of opportunities, next steps, and application prep for ${e(data.profile.name)}.`, link('matches', 'Explore opportunities', 'button primary'))
      + `<div class="metrics">${metrics.map(([label, val, route, i]) => `<a class="metric surface" href="#/${route}">${icon(i)}<strong>${val}</strong><span>${label}</span></a>`).join('')}</div>
      <div class="split"><section><h2>Recommended to explore</h2><div class="stack">${sorted().slice(0, 3).map(card).join('')}</div></section><section><h2>Dates to track</h2><div class="surface panel deadlines">${tracked.sort((a, b) => a.days - b.days).map(o => `<a href="#/opportunity/${o.id}"><strong>${o.title}</strong><span>${targetDate(o) ? `Your target: ${targetDate(o)}` : `Sample: ${date(o)}`}</span></a>`).join('') || '<p class="muted">Save an opportunity to see its dates here.</p>'}</div></section></div>`;
  }

  function matches(params) {
    const query = params.get('q') || '';
    const agency = params.get('agency') || '';
    const list = sorted().filter(o => (!agency || o.agency === agency) && query.toLowerCase().trim().split(/\s+/).every(term => `${o.title} ${o.agency} ${o.tags} ${o.summary}`.toLowerCase().includes(term)));
    return heading('OPPORTUNITY DISCOVERY', 'Find your next opportunity', 'Explore sample grants ranked by shared topics in your profile. Topic overlap is not an eligibility determination.')
      + `<form class="surface panel filters" data-form="search" role="search" aria-label="Opportunity filters"><label>Search opportunities<input name="q" type="search" placeholder="Try manufacturing or NSF" value="${e(query)}" maxlength="120"></label><label>Agency<select name="agency"><option value="">All agencies</option>${[...new Set(D.opportunities.map(o => o.agency))].sort().map(a => `<option${agency === a ? ' selected' : ''}>${a}</option>`).join('')}</select></label><button class="button primary">Search</button></form>
      <div class="section-row"><h2>${list.length} ${list.length === 1 ? 'result' : 'results'}</h2>${query || agency ? link('matches', 'Clear filters', 'text-link') : ''}</div>
      <div class="stack">${list.map(card).join('') || '<div class="surface panel"><h3>No opportunities found</h3><p class="muted">Try a broader keyword or clear the agency filter.</p></div>'}</div>`;
  }

  function pipeline() {
    return heading('APPLICATION TRACKER', 'Application pipeline', 'Track the stage of each saved opportunity. “Submitted” records your own status; it does not send an application.', link('matches', 'Find opportunities', 'button primary'))
      + `<div class="board">${D.stages.map(stage => {
        const list = D.opportunities.filter(o => data.pipeline[o.id] === stage);
        return `<section class="surface lane"><div class="section-row"><h2>${stage}</h2>${tag(list.length)}</div>${list.map(o => `<a class="pipeline-card" href="#/opportunity/${o.id}"><strong>${o.title}</strong><span>${checks(o.id).length}/${D.requirements.length} checklist items · ${targetDate(o) ? `Target: ${targetDate(o)}` : `Sample: ${date(o)}`}</span></a>`).join('') || '<p class="muted">No applications in this stage.</p>'}</section>`;
      }).join('')}</div>`;
  }

  function opportunity(o) {
    const stage = data.pipeline[o.id];
    return `<div class="back">${link('matches', '← Discover', 'text-link')} ${link('pipeline', 'Pipeline', 'text-link')}</div>`
      + heading(`${o.agency} · SAMPLE OPPORTUNITY`, o.title, o.summary, stage ? link(`draft/${o.id}`, 'Open draft', 'button primary') : `<button class="button primary" data-action="add" data-id="${o.id}">Save to pipeline</button>`)
      + `<div class="split"><section class="surface panel stack"><h2>Application checklist</h2><p class="muted">${checks(o.id).length} of ${D.requirements.length} complete · planning only; confirm against the actual notice.</p>${D.requirements.map((req, i) => `<label class="check-row"><input type="checkbox" data-check="${i}" data-id="${o.id}" ${checks(o.id).includes(i) ? 'checked' : ''}>${req}</label>`).join('')}</section>
      <section class="surface panel stack"><h2>Opportunity details</h2><dl><dt>Sample deadline</dt><dd>${date(o)}</dd><dt>Topic fit</dt><dd>${fit(o)} shared topics · ${o.tags}</dd><dt>Agency guidance</dt><dd>${resource(o)}</dd></dl>${stage ? `<label>Pipeline stage<select data-stage="${o.id}">${D.stages.map(s => `<option${s === stage ? ' selected' : ''}>${s}</option>`).join('')}</select></label><label>Your target date<input type="date" min="1900-01-01" max="2100-12-31" data-target="${o.id}" value="${e(data.targets[o.id])}"></label><button class="button subtle" data-action="remove" data-id="${o.id}">Remove from pipeline</button>` : ''}</section></div>`;
  }

  function profile() {
    return heading('BUSINESS SETTINGS', 'Company profile', 'Edit your basic information and focus topics. Don’t enter confidential or sensitive information in this demo.')
      + `<form class="surface panel stack form-panel" data-form="profile"><label>Company name<input required name="name" maxlength="100" value="${e(data.profile.name)}"></label><label>State or territory<input name="state" maxlength="80" value="${e(data.profile.state)}"></label><label>Focus topics<input name="focus" maxlength="250" value="${e(data.profile.focus)}" aria-describedby="focus-help"></label><p id="focus-help" class="muted">Use keywords separated by commas. These change how the demo ranks opportunities.</p><div class="actions"><button class="button primary">Save profile</button>${link('matches', 'View matches')}</div></form>`;
  }

  function readiness() {
    return heading('PRE-SUBMISSION PLANNING', 'Application readiness', 'Keep track of your own preparation. A completed task does not certify compliance or eligibility.')
      + `<div class="stack">${D.readiness.map(([id, name, desc, url]) => `<section class="surface panel readiness"><div><h2>${name}</h2><p class="muted">${desc}</p>${official(url, `Official guidance for ${name.toLowerCase()}`)}</div><label class="check-row"><input type="checkbox" data-ready="${id}" ${data.readiness[id] ? 'checked' : ''}>Mark as done<span class="sr-only">: ${name}</span></label></section>`).join('')}</div>`;
  }

  function draft(o) {
    const sections = data.drafts[o.id] || {};
    return `<div class="back">${link(`opportunity/${o.id}`, '← Back to opportunity', 'text-link')}</div>` + heading('APPLICATION WORKSPACE', 'Application draft', `${o.title} · Write and save draft notes locally. No AI generation or agency submission is connected.`)
      + `<form class="surface panel stack form-panel" data-form="draft" data-id="${o.id}">${D.sections.map((label, i) => `<label>${label}<textarea name="section${i}" rows="4" maxlength="5000" placeholder="Add verified details here…">${e(sections[i])}</textarea></label>`).join('')}
      <div class="actions"><button class="button primary" value="save">Save draft</button><button class="button" value="download">Download text</button></div></form>`;
  }

  const missing = () => heading('NOT FOUND', 'This page isn’t available', 'This link may be incomplete or no longer point to a demo page.', link('matches', 'Go to Discover', 'button primary'));
  function render(moveFocus = false) {
    const [pathname, query] = (location.hash.slice(1) || `${location.pathname.slice(4)}${location.search}`).replace(/^\//, '').replace(/\/(?=$|\?)/, '').split('?');
    const route = pathname || 'dashboard';
    const [page, param] = route.split('/');
    const o = find(param || (route === 'draft' ? 'o3' : ''));
    const current = page === 'opportunity' ? 'matches' : page === 'draft' ? 'pipeline' : page;
    const content = route === 'dashboard' ? dashboard() : route === 'matches' ? matches(new URLSearchParams(query)) : route === 'pipeline' ? pipeline() : route === 'profile' ? profile() : route === 'compliance' ? readiness() : o && (route === 'draft' || route === `draft/${o.id}`) ? draft(o) : o && route === `opportunity/${o.id}` ? opportunity(o) : missing();
    app.innerHTML = `<aside class="sidebar"><a class="brand" href="#/dashboard"><span class="mark" aria-hidden="true">G</span><span>GrantFlow<small>FUNDING WORKSPACE</small></span></a><nav aria-label="Workspace">${nav.map(([p, label, i]) => `<a href="#/${p}"${current === p ? ` aria-current="${page === p ? 'page' : 'location'}"` : ''}>${icon(i)}<span>${label}</span></a>`).join('')}</nav><div class="side-note"><strong>Demo workspace</strong><span>Local to this browser</span></div></aside>
      <main id="main" tabindex="-1"><div class="topbar"><span class="workspace-name">${e(data.profile.name)}</span><form method="post" action="/logout"><button class="button">Log out</button></form></div><div class="content"><p class="demo-note">Sample opportunities only. Changes are stored in this browser; nothing is sent to an agency.</p>${content}</div></main>`;
    document.title = `${app.querySelector('h1').textContent} · GrantFlow`;
    if (moveFocus) { scrollTo(0, 0); app.querySelector('h1').focus({ preventScroll: true }); }
  }

  app.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    if (action === 'add') { data.pipeline[id] = 'Saved'; render(); app.querySelector('[data-stage]').focus(); save('Saved to your pipeline.'); }
    if (action === 'remove') { delete data.pipeline[id]; render(); app.querySelector('[data-action="add"]').focus(); save('Removed from your pipeline.'); }
  });
  app.addEventListener('change', ({ target }) => {
    const { check, id, stage, ready, target: targetId } = target.dataset;
    if (check !== undefined) {
      const i = Number(check);
      const set = new Set(checks(id));
      if (target.checked) set.add(i); else set.delete(i);
      data.checks[id] = [...set];
      const summary = target.closest('section').querySelector('.muted');
      summary.textContent = `${set.size} of ${D.requirements.length} complete · planning only; confirm against the actual notice.`;
      save('Checklist updated.');
    }
    if (stage && D.stages.includes(target.value)) { data.pipeline[stage] = target.value; save('Pipeline stage updated.'); }
    if (targetId && target.validity.valid) { data.targets[targetId] = target.value; save(target.value ? 'Target date saved.' : 'Target date cleared.'); }
    if (ready) { data.readiness[ready] = target.checked; save('Readiness updated.'); }
  });
  app.addEventListener('submit', event => {
    const form = event.target;
    if (!form.dataset.form) return;
    event.preventDefault();
    const f = new FormData(form);
    if (form.dataset.form === 'search') {
      const params = new URLSearchParams();
      for (const [k, v] of f) if (v.trim()) params.set(k, v.trim());
      const hash = `/matches${params.size ? `?${params}` : ''}`;
      if (location.hash === `#${hash}`) render(true); else location.hash = hash;
    }
    if (form.dataset.form === 'profile') {
      if (!f.get('name').trim()) { save('Enter a company name.'); form.elements.name.focus(); return; }
      data.profile = { name: f.get('name').trim(), state: f.get('state').trim(), focus: f.get('focus').trim() };
      app.querySelector('.workspace-name').textContent = data.profile.name;
      save('Company profile saved.');
    }
    if (form.dataset.form === 'draft') {
      const sections = D.sections.map((_, i) => f.get(`section${i}`));
      data.drafts[form.dataset.id] = sections;
      if (event.submitter?.value === 'download') {
        const text = `GrantFlow demo draft\n${find(form.dataset.id).title}\n\n${D.sections.map((label, i) => `${label}\n${sections[i]}`).join('\n\n')}`;
        const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
        const a = document.createElement('a'); a.href = url; a.download = 'grantflow-draft.txt'; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        save('Draft downloaded.');
      } else save('Draft saved.');
    }
  });
  window.addEventListener('hashchange', () => render(true));
  document.querySelector('.skip').addEventListener('click', event => {
    event.preventDefault();
    document.querySelector('#main').focus();
  });
  render();
})();
