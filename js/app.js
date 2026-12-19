/* GrantFlow — clickable prototype app (hash-routed SPA, no backend). */
(function () {
  const D = window.GF_DATA;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---- state ----
  const state = {
    route: { name: "dashboard", param: null },
    filter: "all",
    activeSection: D.draft.sections[0].key,
    pipeline: JSON.parse(JSON.stringify(D.opportunities)), // mutable copy
  };
  const byId = (id) => state.pipeline.find((o) => o.id === id);

  // ---- helpers ----
  const money = (n) => (n == null ? "—" : "$" + (n >= 1e6 ? (n / 1e6).toFixed(n % 1e6 ? 1 : 0) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : n));
  const awardText = (o) => {
    const f = o.award.floor, c = o.award.ceiling;
    if (f && c && c !== f) return money(f) + "–" + money(c);
    if (f && c) return money(f);
    if (f) return "from " + money(f);
    if (c) return "up to " + money(c);
    return "Varies";
  };
  const fmtDate = (iso) => { if (!iso) return "Rolling"; const d = new Date(iso + "T00:00:00"); return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); };
  const daysLeft = (iso) => { if (!iso) return null; return Math.ceil((new Date(iso + "T23:59:59") - new Date()) / 86400000); };
  const scoreColor = (s) => (s >= 85 ? "var(--green)" : s >= 70 ? "var(--blue)" : s >= 55 ? "var(--amber)" : "var(--rose)");
  const statusPill = (st) => {
    const map = { posted: ["green", "Posted"], forecasted: ["amber", "Forecast"], closed: ["rose", "Closed"] };
    const [c, l] = map[st] || ["blue", st];
    return `<span class="pill ${c}"><span class="dot" style="background:currentColor"></span>${l}</span>`;
  };
  const srcLabel = (s) => ({ grants_gov: "Grants.gov · live", sbir_nih: "NIH SBIR", sbir_nsf: "NSF SBIR", barda: "BARDA" }[s] || s);

  function fitRing(score) {
    const r = 23, c = 2 * Math.PI * r, off = c * (1 - score / 100);
    return `<div class="fit"><svg width="54" height="54"><circle cx="27" cy="27" r="${r}" stroke="var(--line-soft)" stroke-width="5" fill="none"/>
      <circle cx="27" cy="27" r="${r}" stroke="${scoreColor(score)}" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"/></svg>
      <div class="num" style="color:${scoreColor(score)}">${score}</div></div>`;
  }

  function toast(title, sub) {
    let t = $("#toast");
    if (t) t.remove();
    t = el(`<div class="toast" id="toast"><div>${esc(title)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ""}</div>`);
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add("show"));
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, 3200);
  }

  // ---- navigation ----
  function go(name, param) { state.route = { name, param }; render(); window.scrollTo(0, 0); }
  function onHash() {
    const h = location.hash.replace(/^#\/?/, "");
    const [name, param] = h.split("/");
    state.route = { name: name || "dashboard", param: param || null };
    render();
  }

  // ---- shell ----
  const NAV = [
    { key: "dashboard", label: "Dashboard", ico: "◧" },
    { key: "matches", label: "Matched Grants", ico: "◎", badge: true },
    { key: "pipeline", label: "Pipeline", ico: "▤" },
    { key: "profile", label: "Company Profile", ico: "◪" },
    { key: "compliance", label: "Compliance", ico: "⛨" },
  ];

  function renderSidebar() {
    const matchCount = state.pipeline.filter((o) => o.inPipeline).length;
    return `<aside class="sidebar">
      <div class="brand">
        <div class="brand-mark">G</div>
        <div><div class="brand-name">GrantFlow</div><div class="brand-sub">Grant Operations</div></div>
      </div>
      <nav class="nav">
        <div class="nav-label">Workspace</div>
        ${NAV.map((n) => `<a class="nav-item ${state.route.name === n.key || (n.key === "matches" && state.route.name === "opportunity") ? "active" : ""}" href="#/${n.key}">
          <span class="ico">${n.ico}</span>${n.label}${n.badge ? `<span class="badge-count">${matchCount}</span>` : ""}</a>`).join("")}
      </nav>
      <div class="sidebar-foot">
        <div class="who">Alex Rivera</div>
        <div class="role">Founder-CTO · Owner</div>
      </div>
    </aside>`;
  }

  function crumb() {
    const names = { dashboard: "Dashboard", matches: "Matched Grants", pipeline: "Pipeline", profile: "Company Profile", compliance: "Compliance", opportunity: "Opportunity", draft: "Draft Editor" };
    let c = names[state.route.name] || "Dashboard";
    if (state.route.name === "opportunity") { const o = byId(state.route.param); c = o ? o.number : "Opportunity"; }
    if (state.route.name === "draft") c = "Draft Editor";
    return `<div class="crumb">GrantFlow&nbsp; / &nbsp;<b>${esc(c)}</b></div>`;
  }

  // ---- views ----
  function viewDashboard() {
    const inPipe = state.pipeline.filter((o) => o.inPipeline);
    const deadlines = inPipe.filter((o) => o.deadline).map((o) => ({ o, d: daysLeft(o.deadline) })).filter((x) => x.d != null).sort((a, b) => a.d - b.d);
    const topMatch = [...state.pipeline].sort((a, b) => b.fitScore - a.fitScore)[0];
    const readinessCount = Object.values(D.readiness).filter((r) => r.status === "complete").length;
    return `
      <div class="page-title">Good morning, Alex</div>
      <div class="page-sub">Here's your grant operations snapshot for <b style="color:var(--ink)">${esc(D.company.legalName)}</b>.</div>
      <div class="grid cols-4 mt">
        ${statCard("Matched Grants", state.pipeline.length, "▲ 3 new this week", "up", "◎", "var(--blue)")}
        ${statCard("In Pipeline", inPipe.length, "across 4 agencies", "", "▤", "var(--violet)")}
        ${statCard("Next Deadline", deadlines[0] ? deadlines[0].d + "d" : "—", deadlines[0] ? deadlines[0].o.number : "", deadlines[0] && deadlines[0].d < 30 ? "down" : "", "⏱", "var(--amber)")}
        ${statCard("Top Fit Score", topMatch.fitScore, topMatch.number, "up", "★", "var(--green)")}
      </div>
      <div class="two-col mt">
        <div>
          <div class="section-title">⏱ Upcoming deadlines</div>
          <div class="list">
            ${deadlines.slice(0, 4).map(({ o, d }) => `
              <div class="card hover opp" onclick="GF.go('opportunity','${o.id}')" style="grid-template-columns:1fr auto">
                <div><div class="title" style="margin:0 0 4px">${esc(o.title)}</div>
                  <div class="agency">${esc(o.agency)} · ${esc(o.phase)}</div></div>
                <div style="text-align:right"><span class="pill ${d < 14 ? "rose" : d < 30 ? "amber" : "green"}">${d} days</span>
                  <div class="faint mt-s" style="font-size:12px">${fmtDate(o.deadline)}</div></div>
              </div>`).join("")}
          </div>
        </div>
        <div>
          <div class="section-title">★ Best matches</div>
          <div class="list">
            ${[...state.pipeline].sort((a, b) => b.fitScore - a.fitScore).slice(0, 3).map((o) => `
              <div class="card hover opp" onclick="GF.go('opportunity','${o.id}')" style="grid-template-columns:auto 1fr">
                ${fitRing(o.fitScore)}
                <div><div class="title" style="margin:0 0 3px;font-size:14px">${esc(o.title)}</div>
                  <div class="agency">${esc(o.agency)}</div></div>
              </div>`).join("")}
          </div>
          <div class="card mt" style="cursor:pointer" onclick="GF.go('compliance')">
            <div class="row between"><div><b style="font-size:13.5px">Registration readiness</b>
              <div class="faint" style="font-size:12px">${readinessCount}/4 prerequisites complete</div></div>
              <span class="pill amber">Action needed</span></div>
            <div class="progress mt-s"><span style="width:${(readinessCount / 4) * 100}%"></span></div>
          </div>
        </div>
      </div>`;
  }
  function statCard(label, value, sub, dir, ico, color) {
    return `<div class="card stat"><div class="icon" style="background:${color}22;color:${color}">${ico}</div>
      <div class="label">${esc(label)}</div><div class="value">${esc(String(value))}</div>
      <div class="delta ${dir}">${esc(sub)}</div></div>`;
  }

  function viewMatches() {
    const filters = [["all", "All"], ["grants_gov", "Grants.gov"], ["sbir_nih", "NIH"], ["sbir_nsf", "NSF"], ["barda", "BARDA"]];
    let list = [...state.pipeline].sort((a, b) => b.fitScore - a.fitScore);
    if (state.filter !== "all") list = list.filter((o) => o.source === state.filter);
    return `
      <div class="page-title">Matched Grants</div>
      <div class="page-sub">Ranked by Fit Score for <b style="color:var(--ink)">${esc(D.company.legalName)}</b>. Hard eligibility gates already applied.</div>
      <div class="filters">${filters.map(([k, l]) => `<button class="chip ${state.filter === k ? "active" : ""}" onclick="GF.setFilter('${k}')">${l}</button>`).join("")}</div>
      <div class="list">
        ${list.map((o) => `
          <div class="card hover opp" onclick="GF.go('opportunity','${o.id}')">
            ${fitRing(o.fitScore)}
            <div>
              <div class="agency">${esc(o.agency)} · <span class="tag-src" style="color:var(--cyan)">${srcLabel(o.source)}</span></div>
              <div class="title">${esc(o.title)}</div>
              <div class="meta">
                ${statusPill(o.status)}
                <span class="pill pill-wrap">${esc(o.phase)}</span>
                <span class="pill cyan pill-wrap">${o.deadline ? "Due " + fmtDate(o.deadline) : "Rolling"}</span>
                <span class="pill violet pill-wrap">${awardText(o)}</span>
                ${o.inPipeline ? `<span class="pill green pill-wrap">In pipeline</span>` : ""}
              </div>
            </div>
            <div class="right"><span class="faint" style="font-size:12px">${esc(o.number)}</span><span class="btn sm">View →</span></div>
          </div>`).join("")}
      </div>`;
  }

  function viewPipeline() {
    return `
      <div class="between wrap"><div><div class="page-title">Pipeline</div>
        <div class="page-sub">Track every opportunity from discovery to submission.</div></div>
        <button class="btn primary" onclick="GF.go('matches')">+ Add opportunity</button></div>
      <div class="board mt">
        ${D.pipelineColumns.map((col) => {
          const items = state.pipeline.filter((o) => o.inPipeline && o.pipelineStatus === col.key);
          return `<div class="col"><div class="col-head"><span class="name">${col.label}</span><span class="count">${items.length}</span></div>
            ${items.map((o) => `<div class="kcard" onclick="GF.go('opportunity','${o.id}')">
              <div class="t">${esc(o.title)}</div><div class="a">${esc(o.agency)}</div>
              <div class="row"><span class="pill ${o.fitScore >= 85 ? "green" : "blue"}">${o.fitScore}</span>
              <span class="faint" style="font-size:11.5px">${o.deadline ? fmtDate(o.deadline) : "Rolling"}</span></div>
            </div>`).join("") || `<div class="empty" style="padding:24px">Empty</div>`}
          </div>`;
        }).join("")}
      </div>`;
  }

  function viewOpportunity(id) {
    const o = byId(id);
    if (!o) return `<div class="empty">Opportunity not found. <a href="#/matches" style="color:var(--blue)">Back to matches</a></div>`;
    const dl = daysLeft(o.deadline);
    const doneCount = o.requirements.filter((r) => r.done).length;
    return `
      <a class="btn ghost sm" href="#/matches">← Back to matches</a>
      <div class="two-col mt">
        <div>
          <div class="row wrap mb-s">${statusPill(o.status)}<span class="pill">${esc(o.phase)}</span><span class="pill cyan">${srcLabel(o.source)}</span></div>
          <div class="page-title" style="font-size:22px">${esc(o.title)}</div>
          <div class="muted mt-s">${esc(o.agency)} · <span class="mono">${esc(o.number)}</span></div>
          <div class="card mt"><p class="muted" style="font-size:14px;line-height:1.65">${esc(o.summary)}</p></div>
          <div class="grid cols-2 mt">
            ${miniStat("Fit Score", o.fitScore + "/100", scoreColor(o.fitScore))}
            ${miniStat("Deadline", o.deadline ? fmtDate(o.deadline) : "Rolling", dl != null && dl < 30 ? "var(--rose)" : "var(--ink)")}
            ${miniStat("Award", awardText(o), "var(--ink)")}
            ${miniStat("Posted", fmtDate(o.postingDate), "var(--ink)")}
          </div>
          <div class="section-title">Eligibility</div>
          <div class="card muted" style="font-size:13.5px;line-height:1.6">${esc(o.eligibility)}</div>
          ${o.id === "o3" ? `<div class="mt"><button class="btn primary" onclick="GF.go('draft')">✦ Open AI Draft Editor</button></div>` : ""}
        </div>
        <div>
          <div class="section-title">Why this matched <span class="pill blue" style="margin-left:6px">${o.fitScore}</span></div>
          <div class="card">
            ${o.fitFactors.map((f) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid var(--line-soft)">
              <span class="muted" style="font-size:13px">${esc(f.label)}</span><b style="font-size:13px">+${f.points}</b></div>`).join("")}
          </div>
          <div class="section-title">Requirements <span class="faint" style="font-size:12px">(${doneCount}/${o.requirements.length})</span></div>
          <div class="check">
            ${o.requirements.map((r, i) => `<div class="check-item ${r.done ? "done" : ""}" onclick="GF.toggleReq('${o.id}',${i})">
              <span class="box"></span><span class="lbl">${esc(r.label)}</span></div>`).join("")}
          </div>
          <div class="mt">
            ${o.inPipeline
              ? `<button class="btn" onclick="GF.advance('${o.id}')">Advance status →</button>`
              : `<button class="btn primary" onclick="GF.addToPipeline('${o.id}')">+ Add to pipeline</button>`}
          </div>
          <div class="section-title">Milestones</div>
          <div class="card"><div class="timeline">
            ${o.milestones.map((m) => { const od = !m.done && m.due && daysLeft(m.due) != null && daysLeft(m.due) < 0; return `
              <div class="tl-item ${m.done ? "done" : ""} ${od ? "overdue" : ""}"><span class="tl-dot"></span>
                <div class="tl-body"><div class="name">${esc(m.name)}</div><div class="due">${m.done ? "Done" : "Due " + fmtDate(m.due)}</div></div></div>`; }).join("")}
          </div></div>
        </div>
      </div>`;
  }
  function miniStat(label, value, color) {
    return `<div class="card stat" style="padding:14px"><div class="label">${esc(label)}</div><div class="value" style="font-size:19px;color:${color}">${esc(String(value))}</div></div>`;
  }

  function viewProfile() {
    const c = D.company;
    return `
      <div class="page-title">Company Profile</div>
      <div class="page-sub">Your eligibility fingerprint. Drives hard gates and Fit Scores across every opportunity.</div>
      <div class="two-col mt">
        <div class="card">
          <div class="section-title" style="margin-top:0">Business details</div>
          <div class="kv">
            <div class="k">Legal name</div><div class="v">${esc(c.legalName)}</div>
            <div class="k">Doing business as</div><div class="v">${esc(c.dba)}</div>
            <div class="k">Entity type</div><div class="v">${esc(c.entityType)}</div>
            <div class="k">State</div><div class="v">${esc(c.state)}</div>
            <div class="k">Founded</div><div class="v">${c.yearFounded}</div>
            <div class="k">Employees</div><div class="v">${esc(c.employeeBand)}</div>
            <div class="k">US ownership</div><div class="v">${c.ownershipUsPct}% <span class="pill green" style="margin-left:6px">SBIR eligible</span></div>
            <div class="k">NAICS</div><div class="v mono">${c.naics.join(", ")}</div>
          </div>
          <div class="divider"></div>
          <div class="section-title" style="margin-top:0">R&amp;D focus &amp; capabilities</div>
          <div class="row wrap mb-s">${c.rdFocus.map((f) => `<span class="pill blue">${esc(f)}</span>`).join("")}</div>
          <p class="muted" style="font-size:13px;line-height:1.6">${esc(c.capabilities)}</p>
        </div>
        <div>
          <div class="section-title" style="margin-top:0">Registration readiness</div>
          <div class="list">
            ${Object.values(D.readiness).map((r) => {
              const col = r.status === "complete" ? "green" : r.status === "action_needed" ? "amber" : r.status === "inapplicable" ? "" : "rose";
              const ico = { complete: "✓", action_needed: "!", unknown: "?", inapplicable: "–" }[r.status];
              return `<div class="card comp-item"><div class="ic" style="background:rgba(59,130,246,0.12);color:var(--blue)">⛨</div>
                <div class="body"><div class="name">${esc(r.label)}</div><div class="desc">${esc(r.detail)}</div></div>
                <span class="pill ${col}">${ico} ${r.status.replace("_", " ")}</span></div>`;
            }).join("")}
          </div>
          <div class="card mt" style="border-color:rgba(59,130,246,0.35)">
            <b style="font-size:13.5px">Next best action</b>
            <p class="muted mt-s" style="font-size:13px">Register on SAM.gov to obtain your UEI — it's the pacing item for every federal application (1–4 weeks).</p>
            <button class="btn primary mt-s" onclick="GF.toast('Opening SAM.gov','In the full product this launches the guided registration flow.')">Start SAM.gov registration</button>
          </div>
        </div>
      </div>`;
  }

  function viewCompliance() {
    const items = Object.entries(D.readiness);
    return `
      <div class="page-title">Compliance</div>
      <div class="page-sub">Pre-award prerequisites tracked per company. GrantFlow warns before a deadline makes one of these blocking.</div>
      <div class="list mt">
        ${items.map(([key, r]) => {
          const col = r.status === "complete" ? "green" : r.status === "action_needed" ? "amber" : r.status === "inapplicable" ? "" : "rose";
          const ico = { complete: "✓", action_needed: "!", unknown: "?", inapplicable: "–" }[r.status];
          return `<div class="card comp-item"><div class="ic" style="background:rgba(59,130,246,0.12);color:var(--blue)">⛨</div>
            <div class="body"><div class="name">${esc(r.label)}</div><div class="desc">${esc(r.detail)}</div></div>
            <span class="pill ${col}">${ico} ${r.status.replace("_", " ")}</span>
            <button class="btn sm" onclick="GF.toast('Marked complete','${esc(r.label)} — in the full product this records evidence + date.')">Mark done</button></div>`;
        }).join("")}
      </div>
      <div class="card mt" style="border-color:rgba(245,158,11,0.35)">
        <b style="font-size:13.5px">⚠ Deadline-linked warning</b>
        <p class="muted mt-s" style="font-size:13px"><b style="color:var(--ink)">PATRIOT (DAF27BZ03-DV046)</b> closes in ${daysLeft("2027-02-03")} days and requires <b style="color:var(--ink)">CMMC Level 2</b>. Your CMMC posture is unassessed — start the self-assessment now.</p>
      </div>`;
  }

  function viewDraft() {
    const d = D.draft;
    const sec = d.sections.find((s) => s.key === state.activeSection) || d.sections[0];
    const renderDoc = (content) => esc(content).replace(/\[NEEDS INPUT: ([^\]]+)\]/g, '<span class="placeholder">[NEEDS INPUT: $1]</span>');
    const warns = d.sections.filter((s) => s.guardrailStatus === "warn").length;
    return `
      <div class="between wrap"><div><div class="page-title">AI Draft Editor</div>
        <div class="page-sub">Guardrailed drafting — structure &amp; narrative only. Missing facts become placeholders, never invented prose.</div></div>
        <div class="row"><button class="btn" onclick="GF.toast('Regenerating section','Streaming from fact sheet… (prototype)')">↻ Regenerate</button>
        <button class="btn primary" onclick="GF.acceptDraft()">Accept &amp; finalize</button></div></div>
      <div class="guard-banner ${warns ? "warn" : "pass"} mt">
        ${warns ? `⚠ ${warns} section${warns > 1 ? "s have" : " has"} unresolved placeholders. Fill them before export — GrantFlow will not fabricate facts.` : "✓ All guardrail checks passed."}
      </div>
      <div class="draft-grid">
        <div class="section-nav">
          ${d.sections.map((s) => `<button class="${s.key === sec.key ? "active" : ""}" onclick="GF.setSection('${s.key}')">
            ${esc(s.label)} ${s.guardrailStatus === "warn" ? '<span class="pill amber" style="font-size:10px">!</span>' : '<span class="pill green" style="font-size:10px">✓</span>'}</button>`).join("")}
          <div class="card mt" style="padding:12px"><div class="faint" style="font-size:11.5px">Grounded in</div>
            ${sec.inputsCited.map((i) => `<span class="pill blue" style="margin:4px 4px 0 0;font-size:10.5px">${esc(i)}</span>`).join("")}</div>
        </div>
        <div class="editor"><div class="doc">${renderDoc(sec.content)}</div></div>
      </div>`;
  }

  // ---- actions (exposed) ----
  window.GF = {
    go,
    setFilter(k) { state.filter = k; render(); },
    setSection(k) { state.activeSection = k; render(); },
    toggleReq(oid, idx) { const o = byId(oid); o.requirements[idx].done = !o.requirements[idx].done; render(); },
    addToPipeline(oid) { const o = byId(oid); o.inPipeline = true; o.pipelineStatus = "discovered"; toast("Added to pipeline", o.number + " → Discovered"); render(); },
    advance(oid) {
      const o = byId(oid); const order = D.pipelineColumns.map((c) => c.key);
      const i = order.indexOf(o.pipelineStatus);
      if (i < order.length - 1) { o.pipelineStatus = order[i + 1]; toast("Status advanced", o.number + " → " + order[i + 1]); }
      else toast("Already submitted", o.number);
      render();
    },
    acceptDraft() { D.draft.status = "final"; D.draft.acceptedVersion = 1; toast("Draft finalized", "Version 1 accepted · ready to export (prototype)"); },
    toast,
  };

  // ---- router render ----
  function render() {
    const r = state.route;
    let body = "";
    if (r.name === "dashboard") body = viewDashboard();
    else if (r.name === "matches") body = viewMatches();
    else if (r.name === "pipeline") body = viewPipeline();
    else if (r.name === "opportunity") body = viewOpportunity(r.param);
    else if (r.name === "profile") body = viewProfile();
    else if (r.name === "compliance") body = viewCompliance();
    else if (r.name === "draft") body = viewDraft();
    else body = viewDashboard();

    $("#app").innerHTML = `
      ${renderSidebar()}
      <div class="main">
        <div class="topbar">${crumb()}<div class="spacer"></div>
          <div class="search">🔍<input placeholder="Search opportunities, agencies…" /></div>
          <div class="company-chip"><span class="dot"></span>${esc(D.company.dba)}</div>
        </div>
        <div class="content">${body}</div>
        <div class="mob-nav-pad"></div>
      </div>
      <nav class="mob-nav"><div class="row">
        ${NAV.map((n) => `<a class="${state.route.name === n.key || (n.key === "matches" && state.route.name === "opportunity") ? "active" : ""}" href="#/${n.key}">
          <span class="ico">${n.ico}</span>${n.label}</a>`).join("")}
      </div></nav>`;
  }

  window.addEventListener("hashchange", onHash);
  onHash();
})();
