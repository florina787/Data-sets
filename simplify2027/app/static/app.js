// Simplify 2027 decision platform - single-page UI. Every number shown comes from the API (Python engine).
const $ = (s, el = document) => el.querySelector(s);
const view = () => $('#view');
const S = { meta: null, base: null, cur: null, curOv: {}, saved: [], rm: matchMedia('(prefers-reduced-motion: reduce)').matches };
const api = async (u, body, method) => {
  const r = await fetch(u, body ? { method: method || 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  if (!r.ok) throw new Error(`${u}: ${r.status} ${await r.text()}`);
  return r.json();
};
const fmt = {
  usd: v => v == null ? '-' : (Math.abs(v) >= 1e9 ? `$${(v / 1e9).toFixed(2)}bn` : `$${(v / 1e6).toFixed(0)}m`),
  int: v => v == null ? '-' : Math.round(v).toLocaleString('en-US'),
  pct: v => v == null ? '-' : `${(v * 100).toFixed(1)}%`,
  f2: v => v == null ? '-' : (+v).toFixed(2),
};
const ref = (id, txt) => `<span class="ref" data-ref="${id}">${txt ?? id}</span>`;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const spin = t => `<span class="spinner"></span> <span class="muted">${t || 'Running the engine...'}</span>`;
const DARK = { paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', font: { color: '#c9d3f0', size: 12 }, margin: { l: 56, r: 16, t: 30, b: 44 },
  xaxis: { gridcolor: '#1f2a45', zerolinecolor: '#2b3858' }, yaxis: { gridcolor: '#1f2a45', zerolinecolor: '#2b3858' }, legend: { orientation: 'h', y: -0.18 } };
const COLORS = ['#4f8cff', '#8b6cff', '#22d3ee', '#34d399', '#fbbf24', '#f87171', '#f472b6', '#a3e635', '#38bdf8', '#c084fc', '#fb923c', '#94a3b8', '#2dd4bf', '#e879f9'];
function plot(id, data, layout = {}, meta) {
  const el = document.getElementById(id); if (!el) return;
  const L = Object.assign({}, DARK, layout, { xaxis: Object.assign({}, DARK.xaxis, layout.xaxis), yaxis: Object.assign({}, DARK.yaxis, layout.yaxis) });
  if (!S.rm) L.transition = { duration: 500, easing: 'cubic-in-out' };
  Plotly.react(el, data, L, { displaylogo: false, responsive: true, toImageButtonOptions: { format: 'png', filename: id } });
  if (meta) { let m = el.nextElementSibling; if (!m || !m.classList.contains('meta')) { m = document.createElement('div'); m.className = 'meta'; el.after(m); }
    m.innerHTML = `Source: ${meta.calc.map(c => ref(c)).join(', ')} · scenario ${S.cur ? S.cur.scenario_hash : '-'} · ${meta.note || 'engine output'} · synthetic workforce`; }
}

// ------------------------------------------------------------------ navigation
const PAGES = [
  ['ask', 'Overview', '💬'], ['datamap', 'Data Map', ''], ['strategy', 'Strategy', ''], ['consequences', 'Consequences', ''], ['live', 'Live Change', '📡'], ['radar', 'Bottlenecks', '🎯'], ['war', 'War Room', '⚔️'], ['twin', 'Digital Twin', '🧊'], ['whatif', 'What-if', '🎛️'],
  ['newinfo', 'New Info', '📰'], ['challenge', 'Challenge', '🗣️'], ['finance', 'Finance', '💵'],
  ['people', 'People', '👥'], ['exceptions', 'Exceptions', '🚩'], ['feas', 'Feasibility', '🗓️'],
  ['evidence', 'Evidence', '📚'], ['data', 'Data & ML', '🧪'], ['qwen', 'Qwen Lab', '⚡'],
  ['present', 'Present', '🎬'], ['roadmap', 'Roadmap', '🧭'],
];
function buildNav() {
  const n = $('#nav');
  PAGES.forEach(([k, label, ic], i) => {
    if (i === PAGES.length - 1) n.insertAdjacentHTML('beforeend', '<div class="sep"></div>');
    n.insertAdjacentHTML('beforeend', `<button data-p="${k}">${label}</button>`);
  });
  n.addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (b) go(b.dataset.p); });
}
function go(p) {
  if (!PAGES.find(x => x[0] === p)) p = 'ask';
  location.hash = p; S.page = p; if (S.cleanup) { try { S.cleanup(); } catch (e) { } S.cleanup = null; }
  Chat.context(p);
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.p === p));
  $('#ptitle').textContent = (PAGES.find(x => x[0] === p) || PAGES[0])[1];
  view().innerHTML = '';
  (R[p] || R.ask)();
}

// ------------------------------------------------------------------ Fact Pages (click any number)
document.addEventListener('click', async e => {
  const r = e.target.closest('[data-ref]'); if (!r) return;
  const id = r.dataset.ref.split(/[ .]/)[0];
  if (S.facts && S.facts[id]) { const f = S.facts[id];
    openModal(`<div class="row"><h2 style="margin:0">${esc(f.id)}</h2><span class="pill">change impact</span><div style="flex:1"></div><button class="btn ghost" id="mclose">Close</button></div><p>${esc(f.title)} · source ${esc(f.source)}${f.ingestion ? ' · ingestion ' + esc(f.ingestion) : ''}</p>
      <h3 class="muted small">CITATIONS</h3>${f.citations.map(c => `<div class="small">“${esc(c.statement)}” — ${esc(c.source)}, ${esc(c.location)} → <b>${esc(JSON.stringify(c.value))}</b></div>`).join('')}
      <h3 class="muted small">LINEAGE</h3><div class="lineage">${f.lineage.map(l => `<div><b>${esc(l.step)}</b>: ${esc(l.detail)}</div>`).join('')}</div>`); return; }
  openModal(spin('Loading fact page'));
  try {
    const f = await api(`/api/fact/${encodeURIComponent(id)}`);
    const it = f.item;
    const title = it.claim || it.name || id;
    const val = it.value != null ? `<div class="kpi"><div class="v">${esc(Array.isArray(it.value) ? JSON.stringify(it.value) : it.value)} ${esc(it.units || it.unit || '')}</div></div>` : '';
    openModal(`<div class="row"><h2 style="margin:0">${esc(id)}</h2><span class="pill">${f.kind}</span>${it.status ? `<span class="pill ${it.status === 'VERIFIED' ? 'ok' : it.status === 'UNRESOLVED' ? 'bad' : 'warn'}">${it.status}</span>` : ''}${it.tag ? `<span class="pill">${it.tag}</span>` : ''}<div class="grow" style="flex:1"></div><button class="btn ghost" id="mclose">Close</button></div>
      <p>${esc(title)}</p>${val}
      ${it.url ? `<p class="small">Source URL: <a href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.url)}</a></p>` : ''}
      ${it.notes ? `<p class="small muted">${esc(it.notes)}</p>` : ''}
      <h3 class="muted small">LINEAGE</h3><div class="lineage">${f.lineage.map(l => `<div><b>${esc(l.step)}</b>: ${esc(l.detail)}</div>`).join('')}</div>
      <h3 class="muted small">USED BY</h3><div>${f.used_by.length ? f.used_by.map(x => ref(x)).join(' · ') : '<span class="muted">not referenced by a registered calculation</span>'}</div>`);
  } catch (err) { openModal(`<p>No fact page for <b>${esc(id)}</b>.</p><p class="muted small">${esc(err.message)}</p><button class="btn ghost" id="mclose">Close</button>`); }
});
function openModal(h) { $('#modal').style.display = 'flex'; $('#mbox').innerHTML = h; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.id === 'mclose') $('#modal').style.display = 'none'; });

// ------------------------------------------------------------------ engine state
async function ensureBase() {
  if (S.base) return S.base;
  const r = await api('/api/run', { overrides: S.curOv || {}, name: 'Active scenario' });
  S.base = r.summary; if (!S.cur) { S.cur = r.summary; S.curId = r.scenario_id; }
  return S.base;
}
async function runScenario(ov, name) {
  const r = await api('/api/run', { overrides: ov, name });
  S.cur = r.summary; S.curOv = ov; S.curId = r.scenario_id; S.lastRun = r;
  $('#scnpill').textContent = `scenario: ${r.scenario_id}${Object.keys(ov).length ? ' (what-if)' : ''}`;
  return r;
}
function kpis(s, el) {
  const met = s.compliance.filter(c => c.met).length;
  el.innerHTML = [
    ['Mandates met', `${met} / 5`, 'M1-M5', 'ORG-01'],
    ['Manager cost', `-${fmt.pct(s.manager_cost.reduction_pct)}`, `${fmt.usd(s.manager_cost.reduction)} of ${fmt.usd(s.manager_cost.baseline)}`, 'FIN-10'],
    ['Average span', fmt.f2(s.future.avg_span), `from ${fmt.f2(s.baseline.avg_span)}`, 'ORG-03'],
    ['Max layer', s.future.max_layer, `from ${s.baseline.max_layer}`, 'ORG-01'],
    ['2027 in-year net', fmt.usd(s.finance.in_year_2027_net), `run-rate ${fmt.usd(s.finance.run_rate_cash_dec2027)}`, 'FIN-08'],
    ['5-yr NPV', fmt.usd(s.finance.npv_5yr), `P10-P90 ${fmt.usd(s.monte_carlo.npv.P10)} - ${fmt.usd(s.monte_carlo.npv.P90)}`, 'FIN-11'],
    ['Exits / redeployed', `${fmt.int(s.people.exits)} / ${fmt.int(s.people.redeployed)}`, `${fmt.int(s.people.displaced)} roles removed`, 'PPL-02'],
    ['Exit waves done', s.feasibility.exits_complete, `buffer ${s.feasibility.buffer_weeks} wks`, 'DQ-02'],
  ].map(([l, v, sub, r]) => `<div class="card kpi fade"><h3>${l}</h3><div class="v">${ref(r, v)}</div><div class="s">${sub}</div></div>`).join('');
}

// ------------------------------------------------------------------ pages
const R = {};

// ------------------------------------------------------------------ COPILOT DOCK: centre of every page
const PAGE_PROMPTS = {
  strategy: ['Which strategy should the CEO approve?', 'What would make Option C fail?', 'What is option B?'],
  ask: ['Does the plan meet the mandate?', 'Challenge this strategy', 'Is the CFO right about 14,000 roles?'],
  live: ['What changed in the latest scenario?', 'Which mandates are affected?', 'What must leadership decide now?'],
  radar: ['What are the biggest bottlenecks?', 'Challenge this strategy', 'What if AI token costs double?'],
  war: ['Which option should we choose and why?', 'What does the CRO want and is it feasible?', 'Compare redeployment-first with cost-led'],
  twin: ['How do layers change in the future state?', 'Which units carry the cuts?', 'How many employees get a new manager?'],
  whatif: ['What if redeployment is 50%?', 'What if design slips 4 weeks?', 'What if AI adoption is 40%?'],
  newinfo: ['What if severance costs increase by 15%?', 'What if the CRO request is approved?', 'Are we still on time?'],
  challenge: ['Challenge this strategy', 'What would the CFO object to?', 'What does exempting IRM cost?'],
  finance: ['Explain the savings bridge', 'What is the payback?', 'How much is already in the 2027 plan?'],
  people: ['How many people are affected and how?', 'What does the fairness screen show?', 'What notices are required?'],
  exceptions: ['What does exempting IRM from the cost target cost us?', 'What does the CRO want and is it feasible?', 'Which units carry the cuts?'],
  feas: ['Can we finish by 31 Dec 2027?', 'What if design slips 4 weeks?', 'Who owns the critical tasks?'],
  evidence: ['Which facts are unresolved?', 'How is net savings calculated?', 'Where does the 15.8% come from?'],
  data: ['Is the attrition model fair enough to use?', 'How was the attrition model validated?', 'What data quality issues exist?'],
  qwen: ['How is the assistant evaluated?', 'Is Qwen trained or prompted?', 'What does a token cost?'],
  present: ['Does the plan meet the mandate?', 'Explain the savings bridge', 'Challenge this strategy'],
  roadmap: ['What would an enterprise rollout need?', 'Which features are prototype vs roadmap?', 'How are secrets handled in AWS?'],
};
const Chat = {
  log: [],
  init() {
    const th = $('#thread');
    th.innerHTML = `<div class="msg a fade"><b>Decision Copilot</b><ul class="tight"><li>Ask</li><li>What-if</li><li>Challenge</li></ul></div>`;
    th.addEventListener('click', e => { const b = e.target.closest('.sugg button'); if (b) Chat.send(b.textContent); const ap = e.target.closest('[data-apply]'); if (ap) { S.curOv = JSON.parse(ap.dataset.apply); runScenario(S.curOv, 'from copilot').then(() => go(S.page)); } });
    $('#pagesugg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) Chat.send(b.textContent); });
    $('#send').onclick = () => Chat.send($('#q').value);
    $('#q').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); Chat.send($('#q').value); } };
    document.querySelectorAll('[data-lay]').forEach(b => b.onclick = () => Chat.layout(b.dataset.lay));
    Chat.layout(localStorage.getItem('lay') || 'bal');
    const sp = $('#split'), st = $('#stage');
    sp.onmousedown = e => { e.preventDefault(); const mv = ev => { const r = st.getBoundingClientRect(); const p = Math.min(75, Math.max(30, (ev.clientX - r.left) / r.width * 100)); st.style.setProperty('--chatw', p + '%'); };
      const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); window.dispatchEvent(new Event('resize')); }; addEventListener('mousemove', mv); addEventListener('mouseup', up); };
    // any card title in the workspace can be handed to the copilot
    $('#view').addEventListener('click', e => { const h = e.target.closest('.card h3'); if (!h || e.target.closest('a,button,input,select')) return;
      $('#q').value = `Explain "${h.textContent.trim()}" on the ${(PAGES.find(x => x[0] === S.page) || [])[1]} page`; $('#q').focus(); });
  },
  layout(l) { const st = $('#stage'); st.classList.remove('lay-chat', 'lay-ws'); if (l !== 'bal') st.classList.add('lay-' + l); st.style.removeProperty('--chatw');
    document.querySelectorAll('[data-lay]').forEach(b => b.classList.toggle('on', b.dataset.lay === l)); localStorage.setItem('lay', l); setTimeout(() => window.dispatchEvent(new Event('resize')), 50); },
  context(p) {
    const name = (PAGES.find(x => x[0] === p) || PAGES[0])[1];
    $('#dockctx').innerHTML = `context: <b>${esc(name)}</b>`; $('#wstitle').textContent = name;
    $('#pagesugg').innerHTML = ['Explain this page', ...(PAGE_PROMPTS[p] || [])].map(q => `<button>${esc(q)}</button>`).join('');
    $('#q').placeholder = 'Ask...';
  },
  note(html) { $('#thread').insertAdjacentHTML('beforeend', `<div class="msg a fade">${html}</div>`); $('#thread').scrollTop = 1e9; },
  async send(q) {
    if (!q || !q.trim()) return; $('#q').value = '';
    const th = $('#thread');
    th.insertAdjacentHTML('beforeend', `<div class="msg q fade">${esc(q)}<span class="chip-ctx">${esc(S.page)}</span></div>`);
    const id = 'a' + Date.now(); th.insertAdjacentHTML('beforeend', `<div class="msg a" id="${id}">${spin('Understanding the question, calling engine tools, checking evidence...')}</div>`); th.scrollTop = 1e9;
    try {
      const r = await api('/api/chat', { question: q, overrides: S.curOv, page: S.page });
      const el = document.getElementById(id);
      const nums = (r.numbers || []).map(n => `<tr><td>${esc(n.label)}</td><td>${typeof n.value === 'number' ? (Math.abs(n.value) > 1e5 ? fmt.usd(n.value) : fmt.int(n.value)) : esc(n.value)}</td><td>${ref(String(n.ref).split(/[ ,/]/)[0], n.ref)}</td></tr>`).join('');
      const wf = r.overrides && Object.keys(r.overrides).length ? `<button class="btn ghost xs" data-apply='${esc(JSON.stringify(r.overrides))}'>Apply this scenario to the dashboard</button>` : '';
      el.innerHTML = `${r.asked_as && r.asked_as !== q ? `<div class="small muted">Interpreted on this page as: “${esc(r.asked_as)}”</div>` : ''}<ul class="bul">${(r.bullets || []).map(b => `<li>${esc(b)}</li>`).join('')}</ul>
        ${r.chart ? `<div class="chart" id="${id}c"></div>` : ''}<details class="calc"><summary>Detail</summary><pre class="ans"></pre></details>
        ${nums ? `<details class="calc"><summary>Show calculation inputs (${r.numbers.length})</summary><table><tr><th>Number</th><th>Value</th><th>Calc / evidence</th></tr>${nums}</table></details>` : ''}
        <div class="foot"><span class="pill">${r.intent}</span><span class="pill">${r.provider}${r.model && r.model !== 'none' ? ' · ' + r.model : ''}</span><span class="pill">confidence: ${r.confidence}</span>${r.guard ? `<span class="pill">guard: ${esc(r.guard)}</span>` : ''}<span class="pill">${r.latency_ms} ms</span>${wf}</div>
        ${r.citations.length ? `<div class="foot">Evidence: ${r.citations.map(c => ref(c)).join(' · ')}</div>` : ''}
        <div class="sugg" style="margin-top:8px">${(r.follow_ups || []).map(f => `<button>${esc(f)}</button>`).join('')}</div>`;
      const pre = el.querySelector('pre');
      pre.textContent = r.text; th.scrollTop = 1e9;
      Chat.log.push({ q, r }); S.lastAnswer = r;
      if (r.chart) await answerChart(id + 'c', r);
      if (S.page === 'ask') canvas(r);
    } catch (err) { document.getElementById(id).textContent = 'The engine could not answer: ' + err.message; }
  },
};

R.ask = async () => {
  view().innerHTML = `<div class="grid g2" id="kp"></div><div class="card" style="margin-top:14px"><h3>Answer canvas</h3><div id="canvas" class="muted small">Latest answer</div></div>`;
  const s = await ensureBase(); const k = $('#kp'); if (k) { kpis(S.cur || s, k); k.className = 'grid g4'; }
  if (S.lastAnswer) canvas(S.lastAnswer);
};
async function answerChart(id, r) {
  const s = r.overrides && Object.keys(r.overrides).length ? (await api('/api/run', { overrides: r.overrides })).summary : (S.cur || await ensureBase());
  drawChart(id, r.chart, s);
}
async function canvas(r) {
  const c = $('#canvas'); if (!c) return;
  const s = r.overrides && Object.keys(r.overrides).length ? (await api('/api/run', { overrides: r.overrides })).summary : await ensureBase();
  const nums = (r.numbers || []).map(n => `<tr><td>${esc(n.label)}</td><td>${typeof n.value === 'number' ? (Math.abs(n.value) > 1e5 ? fmt.usd(n.value) : fmt.int(n.value)) : esc(n.value)}</td><td>${ref(String(n.ref).split(/[ ,/]/)[0], n.ref)}</td></tr>`).join('');
  c.innerHTML = `${nums ? `<table><tr><th>Number</th><th>Value</th><th>Calc</th></tr>${nums}</table>` : ''}<div id="cv1" class="chart tall"></div>`;
  drawChart('cv1', r.chart, s);
}
async function drawChart(cid, chart, s) {
  const ch = chart && chart.data;
  if (ch === 'strategy') { const d = S.strat || (S.strat = await api('/api/strategy')); return frontier3d(cid, d); }
  if (ch === 'bottleneck') { const d = await api('/api/bottlenecks?overrides=' + encodeURIComponent(JSON.stringify(S.curOv || {}))); return radarChart(cid, d); }
  if (ch === 'bridge' || ch === 'cfo14k' && false) waterfall(cid, s);
  else if (ch === 'cfo14k') plot(cid, [{ type: 'bar', x: ['25% of VP+ officers', "CFO's figure", '25% of managers', 'Roles removed (plan)'], y: [14092, 14000, Math.round(.25 * s.baseline.managers), s.people.displaced], marker: { color: ['#8b6cff', '#f87171', '#4f8cff', '#22d3ee'] } }], { title: 'Reconciling the 14,000' }, { calc: ['D-OFFICERS', 'ORG-02'] });
  else if (ch === 'layer_capacity') plot(cid, [{ type: 'bar', x: ['IRM headcount', 'Capacity span 6', 'Capacity span 8', 'Capacity span 10'], y: [s.units.find(u => u.unit === 'IRM').H, 9331, 299593, 111111], marker: { color: ['#fbbf24', '#f87171', '#34d399', '#34d399'] } }], { title: 'IRM: span cap vs layer limit', yaxis: { type: 'log' } }, { calc: ['ORG-04'] });
  else if (ch === 'sankey') sankey(cid, s);
  else if (ch === 'gantt') gantt(cid, s.feasibility);
  else if (ch === 'ai') plot(cid, [{ type: 'bar', x: s.ai.by_unit.map(u => u.unit), y: s.ai.by_unit.map(u => u.capacity_fte), name: 'capacity FTE', marker: { color: '#22d3ee' } }, { type: 'bar', x: s.ai.by_unit.map(u => u.unit), y: s.ai.by_unit.map(u => u.nonbackfill_fte), name: 'converted to cash', marker: { color: '#34d399' } }], { title: 'AI capacity vs cash conversion', barmode: 'overlay' }, { calc: ['AI-02', 'FIN-03'] });
  else layers(cid, s);
}
function waterfall(id, s) {
  const b = s.bridge;
  plot(id, [{ type: 'waterfall', orientation: 'v', x: b.map(x => x.label), y: b.map(x => x.value / 1e6), measure: b.map(() => 'relative'),
    connector: { line: { color: '#2b3858' } }, increasing: { marker: { color: '#34d399' } }, decreasing: { marker: { color: '#f87171' } }, text: b.map(x => x.calc_id), textposition: 'outside' }],
    { title: 'Savings bridge, annualised run-rate Dec 2027 vs one-time ($m)', xaxis: { tickangle: -25 }, margin: { b: 120, l: 56, r: 10, t: 30 } }, { calc: b.map(x => x.calc_id), note: 'run-rate items x12; one-time items total' });
}
function layers(id, s) {
  const L = s.layer_dist; const ks = Object.keys(L.baseline).map(Number).sort((a, b) => a - b);
  plot(id, [{ type: 'bar', orientation: 'h', y: ks.map(k => 'L' + k), x: ks.map(k => -(L.baseline[k] || 0)), name: 'Current', marker: { color: '#8b6cff' } },
    { type: 'bar', orientation: 'h', y: ks.map(k => 'L' + k), x: ks.map(k => L.future[k] || 0), name: 'Future', marker: { color: '#22d3ee' } }],
    { title: 'Layer pyramid: current (left) vs future (right)', barmode: 'overlay', yaxis: { autorange: 'reversed' }, shapes: [{ type: 'line', x0: 0, x1: 0, y0: -0.5, y1: ks.length, line: { color: '#555' } }] }, { calc: ['ORG-01'] });
}
function sankey(id, s) {
  const nodes = [...new Set(s.sankey.flatMap(l => [l.source, l.target]))];
  plot(id, [{ type: 'sankey', node: { label: nodes, color: nodes.map((n, i) => n.includes('Exit') ? '#f87171' : COLORS[i % COLORS.length]), pad: 12 },
    link: { source: s.sankey.map(l => nodes.indexOf(l.source)), target: s.sankey.map(l => nodes.indexOf(l.target)), value: s.sankey.map(l => l.value),
      color: s.sankey.map(l => l.type === 'exit' ? 'rgba(248,113,113,.35)' : 'rgba(34,211,238,.3)') } }], { title: 'Displaced managers: redeployment vs exit' }, { calc: ['PPL-02'] });
}
function gantt(id, f) {
  plot(id, f.tasks.map(t => ({ type: 'bar', orientation: 'h', y: [t.id + ' ' + t.name], x: [(new Date(t.end) - new Date(t.start)) / 864e5], base: [t.start],
    marker: { color: t.critical ? '#f87171' : '#4f8cff' }, hovertext: `${t.owner} · slack ${t.slack_weeks} wks`, showlegend: false })),
  { title: `Critical path (red) · exits complete ${f.exits_complete}`, xaxis: { type: 'date' }, yaxis: { autorange: 'reversed' }, margin: { l: 280, r: 10, t: 30, b: 40 },
    shapes: [{ type: 'line', x0: f.deadline, x1: f.deadline, yref: 'paper', y0: 0, y1: 1, line: { color: '#fbbf24', dash: 'dash', width: 2 } }],
    annotations: [{ x: f.deadline, yref: 'paper', y: 1.04, text: 'Deadline 31 Dec 2027', showarrow: false, font: { color: '#fbbf24' } }] }, { calc: ['DQ-02'] });
}



// ================================================================== STRATEGY FRONTIER
const MST = { PASS: '#34d399', CONDITIONAL: '#fbbf24', FAIL: '#f87171', 'NOT VALIDATED': '#64748b' };
function frontier3d(id, d) {
  const P = d.frontier.points;
  plot(id, [{ type: 'scatter3d', mode: 'markers+text', x: P.map(p => p.x_value / 1e9), y: P.map(p => p.y_risk), z: P.map(p => p.z_disruption), text: P.map(p => p.key), textfont: { size: 16, color: '#fff' },
    marker: { size: P.map(p => p.pareto ? 14 : 9), color: P.map(p => !p.feasible ? '#f87171' : p.pareto ? '#22d3ee' : '#8b6cff'), line: { color: '#fff', width: 1 }, opacity: 0.95 },
    hovertext: P.map(p => `${p.key} ${p.name}<br>NPV $${(p.x_value / 1e9).toFixed(2)}bn (P10 ${(p.p10 / 1e9).toFixed(2)} – P90 ${(p.p90 / 1e9).toFixed(2)})<br>risk ${p.y_risk} · exits ${p.z_disruption.toLocaleString()}<br>${p.fails.length ? 'FAILS ' + p.fails : p.pareto ? 'Pareto' : 'dominated by ' + p.dominated_by}`), hoverinfo: 'text' },
  ...P.map(p => ({ type: 'scatter3d', mode: 'lines', x: [p.p10 / 1e9, p.p90 / 1e9], y: [p.y_risk, p.y_risk], z: [p.z_disruption, p.z_disruption], line: { color: 'rgba(158,231,255,.5)', width: 4 }, hoverinfo: 'skip', showlegend: false }))],
  { scene: { xaxis: { title: 'NPV $bn', gridcolor: '#24314f' }, yaxis: { title: 'risk index', gridcolor: '#24314f' }, zaxis: { title: 'involuntary exits', gridcolor: '#24314f' }, bgcolor: 'rgba(0,0,0,0)', camera: { eye: { x: 1.6, y: -1.6, z: 0.9 } } },
    margin: { l: 0, r: 0, t: 10, b: 0 }, showlegend: false }, { calc: ['FIN-11', 'DQ-02', 'PPL-02'], note: 'cyan Pareto · violet dominated · red fails · line = NPV P10–P90' });
}
R.strategy = async () => {
  view().innerHTML = `<div class="card">${spin('Running five futures (first time ~90 s, then cached)')}</div>`;
  const d = S.strat = await api('/api/strategy' + (S.stratW ? '?weights=' + encodeURIComponent(JSON.stringify(S.stratW)) : ''));
  const rec = d.recommendation, O = d.options, w = d.frontier.weights;
  view().innerHTML = `<div class="card qhero"><div class="small muted">Executive question</div><b>${esc(d.question)}</b></div>
   <div class="grid g2" style="margin-top:12px"><div class="card"><h3>Strategy frontier</h3><div id="sf1" class="chart tall"></div></div>
    <div class="card"><h3>Five mandates × five futures</h3><div id="sf2" class="chart"></div>
     <h3 style="margin-top:8px">Weights</h3>${Object.entries(w).map(([k, v]) => `<div class="row small"><span style="width:80px">${k}</span><input type="range" min="0" max="1" step="0.05" value="${v.toFixed(2)}" data-sw="${k}" style="flex:1"><span>${(v * 100).toFixed(0)}%</span></div>`).join('')}</div></div>
   <div class="card reco" style="margin-top:12px"><div class="row"><span class="pill ok">Recommended</span><b style="font-size:18px">${rec.recommended} · ${esc(rec.name)}</b><span class="muted small">score ${rec.score}</span></div>
     <ul class="bul"><li>NPV ${fmt.usd(rec.financial.npv)} · 2027 net ${fmt.usd(rec.financial.net_2027)} · payback ${rec.financial.payback}</li><li>Exits ${fmt.int(rec.workforce.involuntary)} · redeployed ${fmt.int(rec.workforce.redeployed)}</li><li>Against: ${esc(rec.strongest_counter)}</li></ul></div>
   <div class="grid g3" style="margin-top:12px">${O.map(o => `<div class="opt ${o.key === rec.recommended ? 'best' : ''}" data-opt="${o.key}"><div class="row"><b>${o.key}</b><span>${esc(o.name)}</span></div>
     <div class="row" style="margin:6px 0">${o.mandates.map(m => `<span class="mchip" style="background:${MST[m.status]}" title="${m.id} ${m.status}: ${esc(m.result)}">${m.id}</span>`).join('')}</div>
     <ul class="bul small">${o.design.slice(0, 3).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
     <div class="small">NPV <b>${fmt.usd(o.metrics.npv)}</b> · exits <b>${fmt.int(o.metrics.involuntary)}</b> · risk <b>${o.metrics.risk_index}</b></div></div>`).join('')}</div>
   <div class="grid g2" style="margin-top:12px"><div class="card"><h3>Waterfall · <span id="wfk">${rec.recommended}</span></h3><div id="sf3" class="chart tall"></div></div><div class="card"><h3>People in motion · <span id="skk">${rec.recommended}</span></h3><div id="sf4" class="chart tall"></div><div id="sfrec" class="small muted"></div></div></div>
   <div class="grid g2" style="margin-top:12px"><div class="card"><h3>Span distribution</h3><div id="sf5" class="chart"></div></div><div class="card"><h3>Cumulative net cash</h3><div id="sf6" class="chart"></div></div></div>
   <div class="card" style="margin-top:12px"><h3>Six mandate tensions</h3><div class="grid g3">${d.tensions.map(t => `<div class="mini"><b>${t.id} ${esc(t.title)}</b><ul class="bul small"><li>${esc(t.math)}</li><li>${esc(t.solutions.join(' / '))}</li><li>Decide: ${esc(t.decision)}</li></ul></div>`).join('')}</div></div>`;
  frontier3d('sf1', d);
  plot('sf2', [{ type: 'heatmap', x: ['M1', 'M2', 'M3', 'M4', 'M5'], y: O.map(o => o.key), z: O.map(o => o.mandates.map(m => ({ PASS: 2, CONDITIONAL: 1, FAIL: 0 })[m.status] ?? -1)),
    text: O.map(o => o.mandates.map(m => m.status)), texttemplate: '%{text}', colorscale: [[0, '#7f1d1d'], [0.5, '#92400e'], [1, '#065f46']], showscale: false, zmin: 0, zmax: 2,
    hovertext: O.map(o => o.mandates.map(m => `${m.mandate}<br>${m.result}<br>${m.exceptions}`)), hoverinfo: 'text' }], { margin: { l: 30, r: 10, t: 10, b: 30 }, yaxis: { autorange: 'reversed' }, xaxis: { side: 'top' } }, { calc: ['ORG-01', 'ORG-02', 'ORG-03', 'FIN-10', 'DQ-02'], note: 'independent recomputation from manager_id edges' });
  const pick = k => { const o = O.find(x => x.key === k); $('#wfk').textContent = $('#skk').textContent = k;
    plot('sf3', [{ type: 'waterfall', x: o.bridge.map(b => b.label), y: o.bridge.map(b => b.value / 1e6), measure: o.bridge.map(() => 'relative'), text: o.bridge.map(b => b.category), textposition: 'outside',
      increasing: { marker: { color: '#34d399' } }, decreasing: { marker: { color: '#f87171' } }, connector: { line: { color: '#2b3858' } } }], { xaxis: { tickangle: -25 }, margin: { b: 120, l: 56, r: 10, t: 20 }, yaxis: { title: '$m' } }, { calc: o.bridge.map(b => b.calc_id), note: 'cash, avoidance and one-time kept separate' });
    const f = o.sankey, labels = ['Start: ' + f.start.toLocaleString(), ...f.terminals.map(t => `${t.outcome} ${t.count.toLocaleString()}`)];
    plot('sf4', [{ type: 'sankey', node: { label: labels, pad: 14, color: ['#4f8cff', '#334155', '#8b6cff', '#22d3ee', '#2dd4bf', '#34d399', '#fbbf24', '#f87171'] },
      link: { source: f.terminals.map(() => 0), target: f.terminals.map((_, i) => i + 1), value: f.terminals.map(t => t.count), color: f.terminals.map((t, i) => i >= 5 ? 'rgba(248,113,113,.35)' : 'rgba(34,211,238,.25)') } }], { margin: { l: 10, r: 10, t: 10, b: 10 } }, { calc: ['PPL-02'], note: f.reconciles ? 'reconciles exactly to start' : 'DOES NOT reconcile' });
    $('#sfrec').textContent = `Reconciles: ${f.reconciles ? 'yes' : 'NO (' + f.difference + ')'} · contingent ${fmt.int(f.contingent.total)} shown separately · AI ${fmt.int(f.overlays.ai_augmented_fte)} FTE overlay`;
    const h = o.mandates[2].distribution.hist; plot('sf5', [{ type: 'bar', x: h.map((_, i) => i), y: h, marker: { color: h.map((_, i) => i < 6 ? '#f87171' : '#22d3ee') } }], { xaxis: { title: 'direct reports' }, yaxis: { title: 'managers' },
      shapes: [{ type: 'line', x0: 5.5, x1: 5.5, yref: 'paper', y0: 0, y1: 1, line: { color: '#fbbf24', dash: 'dash' } }] }, { calc: ['ORG-02'], note: o.mandates[2].result });
    plot('sf6', O.map((x, i) => ({ type: 'scatter', mode: 'lines', name: x.key, x: x.cashflow.map(c => c.month), y: x.cashflow.map(c => c.cumulative_net / 1e6), line: { width: x.key === k ? 4 : 1.5, color: COLORS[i] } })), { yaxis: { title: '$m' } }, { calc: ['FIN-09'] });
    view().querySelectorAll('.opt').forEach(e => e.classList.toggle('sel', e.dataset.opt === k)); };
  pick(rec.recommended);
  view().querySelectorAll('[data-opt]').forEach(e => e.onclick = () => pick(e.dataset.opt));
  view().querySelectorAll('[data-sw]').forEach(sl => sl.onchange = () => { const nw = {}; view().querySelectorAll('[data-sw]').forEach(x => nw[x.dataset.sw] = +x.value); S.stratW = nw; R.strategy(); });
  $('#sf1').on && $('#sf1').on('plotly_click', e => { const k = e.points[0].text; if (k) pick(k); });
};

// ================================================================== DATA MAP + CONSEQUENCE SIMULATOR
R.datamap = async () => {
  view().innerHTML = `<div class="card">${spin('Counting data')}</div>`;
  const d = await api('/api/datamap');
  view().innerHTML = `<div class="card qhero"><b>A bank is not one dataset</b><ul class="bul small"><li>${Object.entries(d.totals).map(([k, v]) => `${k}: ${fmt.int(v)}`).join(' · ')}</li><li>${esc(d.note)}</li></ul></div>
   <div class="card" style="margin-top:12px"><h3>Pipeline</h3><div class="row">${d.pipeline.map((x, i) => `<span class="pill">${i + 1}. ${esc(x)}</span>`).join('<span class="muted">→</span>')}</div></div>
   <div class="grid g2" style="margin-top:12px"><div class="card"><h3>Records by source</h3><div id="dm1" class="chart tall"></div></div>
    <div class="card"><h3>Why it matters</h3><table class="tbl small"><tr><th>Source</th><th>Type</th><th>Records</th><th>Why</th></tr>${d.families.map(f => `<tr><td>${esc(f.source)}</td><td>${f.family}</td><td>${fmt.int(f.records)}</td><td>${esc(f.why)}</td></tr>`).join('')}</table></div></div>`;
  const fams = ['Structured', 'Semi-structured', 'Unstructured'];
  plot('dm1', fams.map((fm, i) => { const r = d.families.filter(f => f.family === fm); return { type: 'bar', orientation: 'h', name: fm, y: r.map(f => f.source), x: r.map(f => f.records), marker: { color: COLORS[i] } }; }),
    { xaxis: { type: 'log', title: 'records (log)' }, margin: { l: 220, r: 10, t: 10, b: 40 }, barmode: 'stack' });
};
R.consequences = async () => {
  const c = await api('/api/consequences');
  view().innerHTML = `<div class="card qhero"><b>Pick a decision. See what it does.</b><ul class="bul small"><li>Two engine runs: today's plan vs the decision</li><li>Customer effects are proxies</li></ul></div>
   <div class="row" style="margin:12px 0;flex-wrap:wrap;gap:6px">${c.decisions.map(x => `<button class="btn ghost xs" data-cq="${x.key}">${esc(x.label)}</button>`).join('')}</div><div id="cqout"></div>`;
  view().querySelectorAll('[data-cq]').forEach(b => b.onclick = () => cqRun(b.dataset.cq));
};
async function cqRun(k) {
  view().querySelectorAll('[data-cq]').forEach(b => b.classList.toggle('ghost', b.dataset.cq !== k));
  const o = $('#cqout'); o.innerHTML = `<div class="card">${spin('Running baseline and decision (~30 s)')}</div>`;
  const r = await api('/api/consequences/run/' + k);
  if (r.status !== 'OK') { o.innerHTML = `<div class="card"><span class="pill bad">Infeasible</span> ${esc(r.error)}</div>`; return; }
  const li = a => a.slice(0, 3).map(x => `<li>${esc(x.metric)}: ${val(x.before, x.unit)} → ${val(x.after, x.unit)}</li>`).join('') || '<li>none</li>';
  o.innerHTML = `<div class="grid g3"><div class="card"><h3>Gains</h3><ul class="bul small">${li(r.pros)}</ul></div><div class="card"><h3>Costs</h3><ul class="bul small">${li(r.cons)}</ul></div>
     <div class="card"><h3>Who bears it</h3><ul class="bul small">${r.tradeoff.who_bears.map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="row">${r.mandates.map(m => `<span class="mchip" style="background:${m.after ? '#065f46' : '#7f1d1d'}">${m.id}</span>`).join('')}</div></div></div>
   <div class="grid g2" style="margin-top:12px"><div class="card"><h3>Impact radar</h3><div id="cq1" class="chart tall"></div></div><div class="card"><h3>Cumulative net cash</h3><div id="cq2" class="chart tall"></div></div></div>
   <div class="grid g2" style="margin-top:12px"><div class="card"><h3>Manager cut by unit</h3><div id="cq3" class="chart"></div></div><div class="card"><h3>All consequences</h3><div style="max-height:320px;overflow:auto"><table class="tbl small"><tr><th>Dimension</th><th>Metric</th><th>Before</th><th>After</th><th>Effect</th><th>Basis</th></tr>${r.rows.map(x => `<tr><td>${esc(x.dimension)}</td><td>${esc(x.metric)}</td><td>${val(x.before, x.unit)}</td><td>${val(x.after, x.unit)}</td><td><span class="pill ${x.effect === 'positive' ? 'ok' : x.effect === 'negative' ? 'bad' : ''}">${x.effect}</span></td><td class="muted">${x.evidence}</td></tr>`).join('')}</table></div></div></div>`;
  const ks = Object.keys(r.radar.before);
  plot('cq1', [['before', 'Today\'s plan', '#64748b'], ['after', 'Decision', '#22d3ee']].map(([k2, n, col]) => ({ type: 'scatterpolar', fill: 'toself', name: n, r: [...ks.map(x => r.radar[k2][x]), r.radar[k2][ks[0]]], theta: [...ks.map(x => x.split(' (')[0]), ks[0].split(' (')[0]], line: { color: col } })),
    { polar: { radialaxis: { range: [0, 1] } }, margin: { l: 110, r: 110, t: 30, b: 30 }, legend: { orientation: 'h' } });
  const t = r.timeline; plot('cq2', [['monthly_before', 'Today\'s plan', '#64748b'], ['monthly_after', 'Decision', '#22d3ee']].map(([k2, n, col]) => ({ type: 'scatter', mode: 'lines', name: n, x: t.months, y: t[k2].map(v => v / 1e6), line: { color: col, width: 3 } })), { yaxis: { title: '$m' } });
  plot('cq3', [['cut_before', 'Today\'s plan', '#64748b'], ['cut_after', 'Decision', '#22d3ee']].map(([k2, n, col]) => ({ type: 'bar', name: n, x: r.units.map(u => u.unit), y: r.units.map(u => u[k2] * 100), marker: { color: col } })), { yaxis: { title: '% managers removed' }, barmode: 'group' });
}

// ================================================================== LIVE ENTERPRISE CHANGE SIMULATION
const STMAP = { 'File received': 'ingest', 'Document processing': 'ingest', 'Information extraction': 'extract', 'Evidence and change detection': 'extract',
  'Validation': 'validate', 'Approval': 'validate', 'Scenario engine': ['lake', 'engine', 'finance', 'workforce', 'ai'], 'Bottleneck engine': 'risk',
  'Immutable version': 'lake', 'Dashboard refresh': ['twin', 'dash'], 'Copilot notification': 'copilot' };
const val = (v, f) => v == null ? '-' : f === 'usd' ? fmt.usd(v) : f === 'pct' ? fmt.pct(v) : f === 'int' ? fmt.int(v) : f === 'f1' ? (+v).toFixed(1) : f === 'f2' ? fmt.f2(v) : esc(v);
R.live = async () => {
  S.live = S.live || { mode: 'doc' };
  view().innerHTML = `<div class="card livehdr" id="lvhdr">${spin('Loading scenario state...')}</div>
    <div class="row" style="margin:12px 0" id="lvtabs">${[['doc', 'A · Document upload'], ['ent', 'B · Enterprise sources'], ['par', 'C · Parameters & stress']].map(([k, l]) => `<button class="btn ${S.live.mode === k ? '' : 'ghost'}" data-m="${k}">${l}</button>`).join('')}
      <div style="flex:1"></div><button class="btn ghost xs" id="lvcmp">Compare versions</button><button class="btn ghost xs" id="lvrest">Restore original baseline</button></div>
    <div id="lvmode"></div><div id="lvresult"></div>`;
  $('#lvtabs').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; S.live.mode = b.dataset.m; document.querySelectorAll('#lvtabs [data-m]').forEach(x => x.className = 'btn ' + (x.dataset.m === S.live.mode ? '' : 'ghost')); liveMode(); };
  $('#lvrest').onclick = async () => { await fetch('/api/live/activate/V0', { method: 'POST', headers: { 'X-Role': 'executive' } }); S.live.appr = null; S.live.proc = 'idle'; S.live.lastApply = null; S.cur = null; S.base = null; $('#lvresult').innerHTML = ''; setTimeout(liveMode, 300); S.curOv = {}; Chat.note('<b>Original baseline (V0) restored as the active scenario.</b> No version was deleted; V1+ stay in history.'); liveHeader(); };
  $('#lvcmp').onclick = () => liveCompareUI();
  await liveHeader(); liveMode();
  if (S.live.lastApply) liveResult(S.live.lastApply);
};
async function liveHeader() {
  const st = S.liveState = await api('/api/live/state'); const a = st.active;
  S.curOv = a.overrides || {};
  $('#scnpill').textContent = `scenario: ${a.id} · ${a.scenario_id}`;
  const ing = S.live.ing;
  const h = $('#lvhdr'); if (!h) return;
  h.innerHTML = `<div class="row"><span class="orb"></span><b style="font-size:16px;letter-spacing:.5px">LIVE ENTERPRISE CHANGE SIMULATION</b><span class="pill syn">SYNTHETIC DOCUMENTS · DEMO CONNECTORS</span></div>
    <div class="grid g4" style="margin-top:10px">
      ${[['Current scenario', `${a.id} · ${a.scenario_id}`], ['Baseline version', `${st.baseline.id} (never modified)`], ['Active version', `${a.id} from ${a.parent || '-'}`], ['Last refresh', a.ts],
         ['Source of information', a.source], ['Detected changes', ing ? Object.entries(ing.counts).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(', ') || '0' : '-'],
         ['Affected components', ing ? ing.affected_calcs.length : '-'], ['Processing / approval', `${S.live.proc || 'idle'} / ${S.live.appr || (st.in_review ? st.in_review + ' in review' : 'none pending')}`]]
      .map(([k, v]) => `<div class="mini"><div class="muted small">${k}</div><div>${esc(v)}</div></div>`).join('')}</div>
    <div class="small muted" style="margin-top:8px">Versions: ${st.versions.map(v => `<span class="pill ${v.status === 'ACTIVE' ? 'ok' : ''}" title="${esc(v.source)} · ${esc(v.reason || '')}">${v.id}</span>`).join(' ')}</div>`;
}
function liveMode() {
  const m = $('#lvmode'); if (!m) return;
  if (S.live.mode === 'doc') {
    m.innerHTML = `<div class="grid g2"><div class="card"><h3>Upload a document</h3><div id="drop" class="drop"><div style="font-size:28px">⬆</div><b>Drop file</b><div class="small muted">PDF · DOCX · XLSX · CSV · TXT</div><input type="file" id="fin" accept=".pdf,.docx,.xlsx,.csv,.txt" hidden></div></div>
      <div class="card"><h3>Synthetic demo documents</h3><div class="small muted">Synthetic</div><div class="fixl">${['01_CFO_Financial_Update.pdf', '02_Workforce_Cost_Revision.xlsx', '03_AI_Vendor_Pricing_Update.docx', '04_CIB_Client_Coverage_Requirement.docx', '05_CRO_Risk_and_Control_Constraint.pdf', '06_CHRO_Redeployment_Policy.txt', '07_Training_Capacity_Update.csv', '08_OC_Approval_Delay.txt', '09_Revenue_Forecast_Revision.xlsx', '10_Finance_Memo_CONFLICTING_DRAFT.docx'].map(n => `<button class="btn ghost xs" data-fx="${n}">📄 ${n.replace(/_/g, ' ').replace(/\.\w+$/, '')} <span class="muted">${n.split('.').pop()}</span></button>`).join('')}</div></div></div>
      <div id="lvpipe"></div><div id="lvreview"></div>`;
    const drop = $('#drop'), fin = $('#fin');
    drop.onclick = () => fin.click(); fin.onchange = () => fin.files[0] && liveUpload(fin.files[0]);
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); e.dataTransfer.files[0] && liveUpload(e.dataTransfer.files[0]); };
    m.querySelectorAll('[data-fx]').forEach(b => b.onclick = async () => { const r = await fetch('/api/live/fixture/' + b.dataset.fx); const blob = await r.blob(); liveUpload(new File([blob], b.dataset.fx)); });
    if (S.live.ing) { pipeline($('#lvpipe'), S.live.ing.stages); review(S.live.ing); }
  } else if (S.live.mode === 'ent') liveEnterprise(m);
  else liveParams(m);
}
function pipeline(el, stages, title = 'Document pipeline') {
  el.innerHTML = `<div class="card" style="margin-top:14px"><h3>${title}</h3><div class="pipe">${stages.map((s, i) => `<div class="pst ${s.status}" style="animation-delay:${S.rm ? 0 : i * 0.25}s"><div class="dot"></div><b>${esc(s.stage)}</b><div class="small muted">${esc(s.detail || '')}</div></div>`).join('')}</div></div>`;
}
async function liveUpload(file) {
  S.live.proc = 'processing'; liveHeader();
  $('#lvpipe').innerHTML = `<div class="card" style="margin-top:14px"><h3>Document pipeline</h3><div class="pipe"><div class="pst running"><div class="dot"></div><b>File received</b><div class="small muted">${esc(file.name)} · ${fmt.int(file.size)} bytes · ${esc(file.type || file.name.split('.').pop())} · ${new Date().toISOString().slice(0, 19)}</div></div><div class="pst running"><div class="dot"></div><b>Parsing and extracting</b><div class="small muted">${spin('waiting for the backend')}</div></div></div></div>`;
  $('#lvreview').innerHTML = '';
  const fd = new FormData(); fd.append('file', file); fd.append('source', 'manual upload');
  const r = await fetch('/api/live/upload', { method: 'POST', body: fd }).then(x => x.json());
  S.live.proc = r.status === 'REJECTED' ? 'rejected' : 'awaiting review';
  pipeline($('#lvpipe'), r.stages || []);
  if (r.status === 'REJECTED') { $('#lvreview').innerHTML = `<div class="card"><b class="notmet">Rejected:</b> ${esc(r.error)}</div>`; Chat.note(`<b>Document rejected:</b> ${esc(file.name)} - ${esc(r.error)}`); liveHeader(); return; }
  S.live.ing = r; liveHeader(); review(r);
  Chat.note(`<b>New document received:</b> ${esc(r.filename)}. I found ${r.items.length} candidate change(s): ${Object.entries(r.counts).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}. Awaiting approval.`);
}
function review(r, el = $('#lvreview')) {
  const stc = { NEW: 'ok', CHANGED: 'ok', CONFLICT: 'bad', DUPLICATE: '', MISSING: 'warn', UNCERTAIN: 'warn', OUT_OF_RANGE: 'bad' };
  const ent = Object.entries(r.entities || {}).filter(([, v]) => v.length);
  el.innerHTML = `<div class="card" style="margin-top:14px"><h3>Extracted information</h3><div class="row small">${ent.map(([k, v]) => `<span class="pill" title="${esc(v.slice(0, 8).map(x => x.value + ' @ ' + x.loc).join('\n'))}">${k}: ${v.length}</span>`).join('')}</div>
    <div class="small muted" style="margin-top:4px">${esc(r.note)}</div></div>
    <div class="card" style="margin-top:14px"><h3>Human review · ${esc(r.filename || r.source)}</h3><div class="tbl"><table><tr><th>Accept</th><th>Statement</th><th>Extracted</th><th>Existing</th><th>Proposed</th><th>Source / location</th><th>Confidence</th><th>Status</th><th>Impact</th></tr>
    ${r.items.map(i => { const can = ['NEW', 'CHANGED', 'CONFLICT', 'UNCERTAIN'].includes(i.status);
      const inp = !can ? '<span class="muted">n/a</span>' : i.status === 'CONFLICT' ? `<input type="radio" name="cf_${i.param}" value="${i.item_id}">` : `<input type="checkbox" value="${i.item_id}" ${i.auto_acceptable ? 'checked' : ''}>`;
      return `<tr><td>${inp}</td><td>${esc(i.statement)}</td><td><code>${esc(i.extracted_text || '-')}</code></td><td>${esc(JSON.stringify(i.existing_value))}</td><td><b>${esc(JSON.stringify(i.proposed_value))}</b><div class="small muted">${esc(i.label)} · ${esc(i.tag)}</div></td>
      <td class="small">${esc(i.source)}<br>${esc(i.loc)}</td><td>${(i.confidence * 100).toFixed(0)}%<div class="small muted">${esc(i.confidence_basis)}</div></td><td><span class="pill ${stc[i.status]}">${i.status}</span></td><td class="small">${esc(i.impact)}<br>${i.affected_calcs.map(c => ref(c)).join(' ')}</td></tr>`; }).join('')}</table></div>
    <ul class="tight small muted"><li>Conflict: pick one</li><li>Uncertain: unticked</li><li>Missing / duplicate: blocked</li></ul>
    <div class="row" style="margin-top:10px"><input id="apname" placeholder="Approver name" value="${esc(S.live.approver || '')}"><input id="apreason" style="flex:1" placeholder="Reason for accepting (required)"><select id="aprole"><option value="executive">executive</option><option value="people_analytics">people_analytics</option><option value="hr_business_partner">hr_business_partner (cannot approve)</option></select><button class="btn" id="apgo">Approve and recalculate</button></div><div id="aperr" class="small notmet"></div></div>`;
  $('#apgo').onclick = () => { const acc = [...el.querySelectorAll('input[type=checkbox]:checked,input[type=radio]:checked')].map(x => x.value);
    if (!acc.length) { $('#aperr').textContent = 'Select at least one change.'; return; }
    S.live.approver = $('#apname').value;
    liveApply({ ingestion: r.id, accept: acc, approver: $('#apname').value, reason: $('#apreason').value }, $('#aprole').value); };
}
async function liveApply(body, role = 'executive') {
  S.live.proc = 'recalculating'; S.live.appr = 'approved - running engines'; liveHeader();
  const ov = cinema(); ov.set('source', 'done'); ov.set('ingest', 'done'); ov.set('extract', 'done'); ov.set('validate', 'running'); ov.msg('Validating and recording approval...');
  let r;
  try {
    r = await fetch('/api/live/apply', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Role': role }, body: JSON.stringify(body) }).then(x => x.json());
  } catch (e) { r = { status: 'FAILED', error: e.message, stages: [] }; }
  if (r.status !== 'APPLIED') {
    ov.set('validate', 'failed'); ov.msg(`<b class="notmet">${esc(r.status)}</b> · ${esc(r.error || '')} · nothing was applied; the active scenario is unchanged.`, true);
    S.live.proc = 'failed'; S.live.appr = r.status.toLowerCase(); liveHeader(); $('#aperr') && ($('#aperr').textContent = r.error || r.status);
    Chat.note(`<b>Change not applied (${esc(r.status)}):</b> ${esc(r.error || '')}. The active scenario is unchanged.`); return;
  }
  // replay the backend's confirmed stage log in order (all already confirmed)
  for (const s of r.stages) { const ks = [].concat(STMAP[s.stage] || []); ks.forEach(k => ov.set(k, s.status === 'done' ? 'done' : 'failed')); ov.msg(`${esc(s.stage)}: ${esc(s.detail)}`); await new Promise(z => setTimeout(z, S.rm ? 0 : 450)); }
  ov.msg(`<b class="met">${r.version} is live</b> · created from ${r.parent} in ${r.elapsed_s}s · ${r.explanation.changed.length} metrics changed, ${r.explanation.unchanged.length} unchanged`, true);
  S.curOv = r.overrides; S.cur = null; S.base = null; S.live.lastApply = r; S.live.proc = 'complete'; S.live.appr = `approved (${r.version})`; S.live.ing = null;
  liveHeader(); liveMode(); liveResult(r);
  Chat.note(`<b>Scenario ${r.version} - what changed</b><pre class="ans">${esc(r.explanation.text)}</pre><div class="foot">Fact page: ${ref(r.fact_page.id, r.fact_page.id)} · ${esc(r.explanation.generated_by)}</div>`);
  S.facts = S.facts || {}; S.facts[r.fact_page.id] = r.fact_page;
}
function cinema() {
  let o = $('#cine'); if (o) o.remove();
  document.body.insertAdjacentHTML('beforeend', `<div id="cine"><div class="cbox"><div class="row"><b>Change propagation · live backend state</b><span class="small muted">cyan done · amber running · red failed</span><div style="flex:1"></div><button class="btn ghost xs" id="cclose">Close</button></div><div id="c3d"></div><div id="cmsg" class="small"></div></div></div>`);
  let h = null; const list = {};
  const fallback = () => { $('#c3d').innerHTML = `<div class="pipe">${['source', 'ingest', 'extract', 'validate', 'lake', 'engine', 'finance', 'workforce', 'ai', 'risk', 'twin', 'dash', 'copilot'].map(k => `<div class="pst idle" id="cf_${k}"><div class="dot"></div><b>${k}</b></div>`).join('')}</div>`; };
  if (S.rm) fallback(); else import('/live3d.js').then(m => { h = m.mount($('#c3d'), { reduced: S.rm }); Object.entries(list).forEach(([k, s]) => h.setState(k, s)); }).catch(fallback);
  $('#cclose').onclick = () => { h && h.dispose(); $('#cine').remove(); };
  return { set(k, s) { list[k] = s; if (h) h.setState(k, s); const e = $('#cf_' + k); if (e) e.className = 'pst ' + s; if (s === 'done') ['lake', 'engine'].includes(k); },
    msg(t, keep) { $('#cmsg') && ($('#cmsg').innerHTML = t); } };
}
function liveResult(r) {
  const el = $('#lvresult'); if (!el) return;
  const rows = r.compare_parent, A = r.charts_before, B = r.charts_after;
  el.innerHTML = `<div class="card" style="margin-top:14px"><h3>${r.parent} → ${r.version} · before and after</h3><div class="tbl"><table><tr><th>Metric</th><th>${r.parent}</th><th>${r.version}</th><th>Change</th><th>%</th><th>Direction</th><th>Source</th></tr>
    ${rows.map(x => `<tr class="${x.changed ? 'chg ' + x.direction : 'same'}"><td>${esc(x.metric)}</td><td>${val(x.original, x.fmt)}</td><td><b>${val(x.revised, x.fmt)}</b></td><td>${x.abs_change == null ? (x.changed ? 'changed' : '-') : val(x.abs_change, x.fmt)}</td><td>${x.pct_change == null ? '' : fmt.pct(x.pct_change)}</td><td>${x.direction}</td><td>${ref(x.calc)}</td></tr>`).join('')}</table></div>
    <div class="small muted">Grey = unchanged</div></div>
    <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Financial waterfall transformation</h3><div class="row"><button class="btn ghost xs" id="wfplay">▶ Replay ${r.parent} → ${r.version}</button></div><div id="lv1" class="chart tall"></div></div>
      <div class="card"><h3>Mandate monitor</h3><table><tr><th>Mandate</th><th>${r.parent}</th><th>${r.version}</th><th>Evidence</th></tr>${r.mandates.map(m => `<tr><td>${m.id} ${esc(m.target)}</td><td class="${m.before ? 'met' : 'notmet'}">${m.before ? 'PASS' : 'FAIL'}</td><td class="${m.after ? 'met' : 'notmet'}"><b>${m.after ? 'PASS' : 'FAIL'}</b></td><td class="small">${esc(m.after_value)}</td></tr>`).join('')}</table>
      <h3 style="margin-top:12px">Bottleneck changes</h3><table>${r.bottlenecks.filter(b => b.change !== 'same').map(b => `<tr><td>${b.id}</td><td>${esc(b.title)}</td><td>${b.before || 'new'} → <b>${b.after}</b></td><td class="small">${esc(b.mitigation)}</td></tr>`).join('') || '<tr><td class="muted">No severity changed.</td></tr>'}</table></div></div>
    <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Cumulative net cash: ${r.parent} vs ${r.version}</h3><div id="lv2" class="chart"></div></div><div class="card"><h3>Bottleneck radar: before vs after</h3><div id="lv3" class="chart"></div></div></div>
    <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Workforce flows (${r.version})</h3><div id="lv4" class="chart"></div></div><div class="card"><h3>Layers: ${r.parent} vs ${r.version}</h3><div id="lv5" class="chart"></div></div></div>`;
  const wf = (C, name) => ({ type: 'waterfall', name, x: C.bridge.map(x => x.label), y: C.bridge.map(x => x.value / 1e6), measure: C.bridge.map(() => 'relative'), text: C.bridge.map(x => x.calc_id), textposition: 'outside',
    increasing: { marker: { color: '#34d399' } }, decreasing: { marker: { color: '#f87171' } }, connector: { line: { color: '#2b3858' } } });
  const draw = C => plot('lv1', [wf(C, 'bridge')], { title: `Savings bridge ($m) · ${C === A ? r.parent : r.version}`, xaxis: { tickangle: -25 }, margin: { b: 120, l: 56, r: 10, t: 30 } }, { calc: C.bridge.map(x => x.calc_id), note: 'engine output per version' });
  const play = () => { draw(A); setTimeout(() => draw(B), S.rm ? 0 : 900); }; play(); $('#wfplay').onclick = play;
  plot('lv2', [[A, r.parent, '#8b6cff'], [B, r.version, '#22d3ee']].map(([C, n, c]) => ({ type: 'scatter', mode: 'lines', name: n, x: C.cashflow_monthly.map(m => m.month), y: C.cashflow_monthly.map(m => m.cumulative_net / 1e6), line: { color: c, width: 3 } })),
    { title: `Payback ${A.finance.payback_month} → ${B.finance.payback_month}`, yaxis: { title: '$m' } }, { calc: ['FIN-09'] });
  plot('lv3', [[A, r.parent, '#8b6cff'], [B, r.version, '#f87171']].map(([C, n, c]) => ({ type: 'scatterpolar', name: n, r: [...C.radar.map(x => x.level), C.radar[0].level], theta: [...C.radar.map(x => x.dimension), C.radar[0].dimension], fill: 'toself', line: { color: c }, opacity: 0.7 })),
    { polar: { bgcolor: 'rgba(0,0,0,0)', radialaxis: { range: [0, 3], tickvals: [1, 2, 3], ticktext: ['Low', 'Med', 'High'] } } }, { calc: ['DQ-02'], note: 'severity by rule, not probability' });
  sankey('lv4', B);
  const ks = Object.keys(A.layer_dist.baseline).map(Number).sort((a, b) => a - b);
  plot('lv5', [[A, r.parent, '#8b6cff'], [B, r.version, '#22d3ee']].map(([C, n, c]) => ({ type: 'bar', name: n, x: ks.map(k => 'L' + k), y: ks.map(k => C.layer_dist.future[k] || 0), marker: { color: c } })), { barmode: 'group' }, { calc: ['ORG-01'] });
}
async function liveEnterprise(m) {
  m.innerHTML = spin('Loading enterprise sources...');
  const [st, lib, hist] = await Promise.all([api('/api/live/state'), api('/api/live/library'), api('/api/live/history')]);
  m.innerHTML = `<div class="grid g3">${st.connectors.map(c => `<div class="card conn"><div class="row"><b>${esc(c.name)}</b><span class="pill warn">${c.mode}</span></div><div class="small muted">${esc(c.scope)}</div>
      <div class="small">Last sync: ${c.last_sync || 'never'} · events ${c.events}</div>${c.kind === 'structured' ? `<div class="small" style="margin:6px 0">Next synthetic event: “${esc(c.event.statement)}”</div><button class="btn ghost xs" data-ev="${c.id}">Trigger event</button>` : '<div class="small" style="margin:6px 0">Pick a library document below.</div>'}</div>`).join('')}</div>
    <div class="grid g2" style="margin-top:14px"><div class="card"><h3>SharePoint library · ${esc(lib.label)}</h3><div class="row"><button class="btn ghost xs" id="spsync">Run scheduled sync</button><span id="spsyncout" class="small muted"></span></div>
      ${Object.entries(lib.folders).map(([f, ds]) => `<div class="folder"><b>📁 ${esc(f)}</b>${ds.map(d => `<div class="doc row"><span>📄 ${esc(d.name)}</span><span class="small muted">${fmt.int(d.bytes)} B · ${d.synced ? 'synced' : 'new'}</span><div style="flex:1"></div><a class="small" href="/api/live/fixture/${encodeURIComponent(d.name)}" target="_blank">preview</a><button class="btn ghost xs" data-sp="${esc(d.path)}">New-file event</button></div>`).join('')}</div>`).join('')}</div>
      <div class="card"><h3>Automation sequence</h3><div id="autoseq"></div><h3 style="margin-top:12px">Synchronisation history</h3><div class="tbl" style="max-height:260px"><table><tr><th>Time</th><th>Connector</th><th>Kind</th><th>Detail</th></tr>${hist.map(h => `<tr><td class="small">${h.ts}</td><td>${h.connector}</td><td>${h.kind}</td><td class="small">${esc(h.detail)}</td></tr>`).join('')}</table></div></div></div>
    <div id="entreview"></div>`;
  const seq = ['New document detected', 'File downloaded', 'Content extracted', 'Entity resolution', 'Change detection', 'Validation', 'Approval', 'Scenario recalculation', 'Dashboard refresh', 'Copilot notification'];
  const showSeq = (statuses) => $('#autoseq').innerHTML = `<div class="pipe">${seq.map((s, i) => `<div class="pst ${statuses[i] || 'idle'}"><div class="dot"></div><b>${s}</b></div>`).join('')}</div>`;
  showSeq([]);
  const handle = async (url, body) => {
    showSeq(['running']);
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then(x => x.json());
    if (r.status === 'DUPLICATE') { showSeq(['done', 'failed']); $('#entreview').innerHTML = `<div class="card" style="margin-top:14px"><b>Duplicate event ignored</b> (${esc(r.event_id)}): already processed as ${esc(r.ingestion)} at ${esc(r.first_seen)}. Idempotency check passed.</div>`; Chat.note(`<b>Connector event ignored</b> - duplicate of ${esc(r.ingestion)}.`); return; }
    if (!r.id) { showSeq(['done', 'failed']); $('#entreview').innerHTML = `<div class="card notmet">${esc(r.error || r.detail || 'failed')}</div>`; return; }
    showSeq(r.automation.map(a => a.status));
    S.live.ing = r; liveHeader(); review(r, $('#entreview'));
    Chat.note(`<b>Enterprise event (DEMO SIMULATION):</b> ${esc(r.source)} → ${r.items.length} candidate change(s). Awaiting approval.`);
  };
  m.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => handle('/api/live/connector/sharepoint', { path: b.dataset.sp }));
  m.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => handle('/api/live/connector/' + b.dataset.ev, {}));
  $('#spsync').onclick = async () => { const r = await api('/api/live/sync', {}); $('#spsyncout').textContent = `checked ${r.checked}; new: ${r.new.length ? r.new.join(', ') : 'none'}`; };
}
async function liveParams(m) {
  const d = await api('/api/live/params');
  const ctl = p => { if (p.key === 'start_date') return `<input type="date" data-k="${p.key}" value="${p.current}" min="2026-12-14">`;
    if (p.key === 'protect_units' || p.key === 'exempt_cost') return `<select data-k="${p.key}" multiple size="3">${S.meta.units.map(u => `<option ${(p.current || []).includes(u.key) ? 'selected' : ''}>${u.key}</option>`).join('')}</select>`;
    return `<input type="range" data-k="${p.key}" min="${p.lo}" max="${p.hi}" step="${p.step}" value="${p.current ?? 0}"><output>${p.current}</output>`; };
  m.innerHTML = `<div class="card"><h3>Parameters</h3><div class="grid g3">${d.params.map(p => `<div class="mini param" data-p="${p.key}"><div class="row"><b>${esc(p.label)}</b><span class="pill">${esc(p.tag)}</span>${p.confirm ? '<span class="pill warn">confirm</span>' : ''}</div>
    <div class="small muted">${esc(p.unit)} · register ${ref(p.aid)} · affects ${p.calcs.map(c => ref(c)).join(' ')}</div>${ctl(p)}<div class="small">previous <b>${esc(JSON.stringify(p.current))}</b> → new <b class="nv">-</b></div></div>`).join('')}</div>
    <div class="row" style="margin-top:12px"><input id="preason" style="flex:1" placeholder="Reason for the change (required)"><input id="pname" placeholder="Approver" value="${esc(S.live.approver || '')}"><label class="small"><input type="checkbox" id="pconf"> I confirm changes marked “confirm”</label><button class="btn" id="pgo">Apply parameter changes</button></div><div id="perr" class="small notmet"></div></div>
    <div class="card" style="margin-top:14px"><h3>Compound stress scenarios</h3><div class="row">${Object.entries(d.compound).map(([k, v]) => `<button class="btn ghost" data-cp="${esc(k)}" title="${esc(JSON.stringify(v))}">${esc(k)}</button>`).join('')}</div></div>`;
  const changed = {};
  m.querySelectorAll('[data-k]').forEach(i => i.oninput = () => { const k = i.dataset.k; const p = d.params.find(x => x.key === k);
    let v = i.type === 'range' ? +i.value : i.multiple ? [...i.selectedOptions].map(o => o.value) : i.value;
    if (i.nextElementSibling && i.nextElementSibling.tagName === 'OUTPUT') i.nextElementSibling.textContent = v;
    if (JSON.stringify(v) === JSON.stringify(p.current)) delete changed[k]; else changed[k] = v;
    i.closest('.param').classList.toggle('dirty', k in changed); i.closest('.param').querySelector('.nv').textContent = k in changed ? JSON.stringify(v) : '-'; });
  $('#pgo').onclick = () => { const keys = Object.keys(changed); if (!keys.length) { $('#perr').textContent = 'Change at least one parameter.'; return; }
    if (keys.some(k => d.params.find(p => p.key === k).confirm) && !$('#pconf').checked) { $('#perr').textContent = 'Some changes need explicit confirmation.'; return; }
    liveApply({ direct: changed, reason: $('#preason').value, approver: $('#pname').value }); };
  m.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => { const reason = $('#preason').value || `Compound stress test: ${b.dataset.cp}`; liveApply({ compound: b.dataset.cp, reason, approver: $('#pname').value || 'facilitator' }); });
}
async function liveCompareUI() {
  const st = S.liveState || await api('/api/live/state');
  const el = $('#lvresult');
  el.innerHTML = `<div class="card" style="margin-top:14px"><h3>Compare any two versions</h3><div class="row"><select id="ca">${st.versions.map(v => `<option>${v.id}</option>`).join('')}</select> vs <select id="cb">${st.versions.map(v => `<option ${v.status === 'ACTIVE' ? 'selected' : ''}>${v.id}</option>`).join('')}</select><button class="btn" id="cgo">Compare</button></div>
    <div class="tbl" style="margin-top:8px"><table><tr><th>Version</th><th>Parent</th><th>Created</th><th>Source</th><th>Approver</th><th>Reason</th><th>Status</th><th></th></tr>${st.versions.map(v => `<tr><td>${v.id}</td><td>${v.parent || '-'}</td><td class="small">${v.ts}</td><td class="small">${esc(v.source)}</td><td>${esc(v.approver)} (${esc(v.role)})</td><td class="small">${esc(v.reason)}</td><td>${v.status}</td><td>${v.status !== 'ACTIVE' ? `<button class="btn ghost xs" data-act="${v.id}">Make active</button>` : ''}</td></tr>`).join('')}</table></div><div id="cout"></div></div>`;
  el.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => { await fetch('/api/live/activate/' + b.dataset.act, { method: 'POST', headers: { 'X-Role': 'executive' } }); Chat.note(`<b>${b.dataset.act} is now the active scenario.</b>`); await liveHeader(); liveCompareUI(); });
  $('#cgo').onclick = async () => { $('#cout').innerHTML = spin('Loading both versions from the engine cache...'); const c = await api(`/api/live/compare?a=${$('#ca').value}&b=${$('#cb').value}`);
    liveResult({ parent: c.a.id, version: c.b.id, compare_parent: c.rows, charts_before: c.charts_a, charts_after: c.charts_b, mandates: c.charts_b.compliance.map((x, i) => ({ id: x.id, target: x.target, before: c.charts_a.compliance[i].met, after: x.met, after_value: x.value })),
      bottlenecks: [] }); };
}

// ---- Bottleneck Radar
function radarChart(id, d) {
  const r = d.radar;
  plot(id, [{ type: 'scatterpolar', r: [...r.map(x => x.level), r[0].level], theta: [...r.map(x => x.dimension), r[0].dimension], fill: 'toself', name: 'worst severity',
    line: { color: '#f87171' }, fillcolor: 'rgba(248,113,113,.25)', text: [...r.map(x => `${x.count} items · ${x.items.join(', ')}`), ''], hoverinfo: 'theta+text' }],
  { title: 'Bottleneck radar (worst severity per dimension: 1 Low, 2 Med, 3 High)', polar: { bgcolor: 'rgba(0,0,0,0)', radialaxis: { range: [0, 3], tickvals: [1, 2, 3], ticktext: ['Low', 'Med', 'High'], gridcolor: '#24314f' }, angularaxis: { gridcolor: '#24314f' } }, showlegend: false },
  { calc: ['DQ-02', 'PPL-01', 'ORG-04'], note: 'severity by stated rule, not probability' });
}
R.radar = async () => {
  view().innerHTML = `<div class="card">${spin('Detecting bottlenecks on the active scenario...')}</div>`;
  const ov = S.curOv || {};
  const d = await api('/api/bottlenecks?overrides=' + encodeURIComponent(JSON.stringify(ov))); S.bn = d;
  const lib = S.bnlib || (S.bnlib = await api('/api/bottlenecks/library'));
  const sevc = { High: 'bad', Med: 'warn', Low: 'ok' };
  view().innerHTML = `<div class="grid g2"><div class="card"><h3>Transformation bottleneck radar</h3><div id="br1" class="chart"></div></div>
    <div class="card"><h3>Selected dimension</h3><div id="brsel" class="small muted">Click a dimension on the radar, or a row below.</div></div></div>
    <div class="card" style="margin-top:14px"><h3>Mitigation priority engine</h3><div class="tbl"><table><tr><th>#</th><th>Bottleneck</th><th>Sev</th><th>Evidence</th><th>When</th><th>Action</th><th>Owner</th><th>Deadline</th><th>KPI / escalation</th></tr>
      ${d.priorities.map(r => `<tr data-bn="${r.bottleneck}"><td>${r.rank}</td><td><b>${r.bottleneck}</b> ${esc(r.title)}</td><td><span class="pill ${sevc[r.severity]}">${r.severity}</span></td><td>${r.evidence_type}</td><td>${r.horizon}</td><td>${esc(r.action)}</td><td>${esc(r.owner)}</td><td>${r.deadline}</td><td class="small">${esc(r.kpi)} · <i>${esc(r.escalation)}</i></td></tr>`).join('')}</table></div>
      <div class="small muted">Rank: severity › urgency › exposure › downstream · owners proposed · ${esc(d.legend.measured)} / ${esc(d.legend.modeled)} / ${esc(d.legend.assumed)}.</div></div>
    <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Propagation network</h3><div id="br2" class="chart tall"></div></div>
      <div class="card"><h3>Unit x category heatmap</h3><div id="br3" class="chart tall"></div></div></div>
    <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Mitigation simulator (re-runs the engine)</h3><div class="row"><select id="mitsel">${[...lib.simulatable, ...lib.whatifs].map(x => `<option>${x}</option>`).join('')}</select><button class="btn" id="mitgo">Simulate</button></div><div id="mitout" class="small" style="margin-top:8px"></div><div id="br5" class="chart"></div></div>
      <div class="card"><h3>Completion forecast (Monte Carlo, assumed duration ranges)</h3><div id="br4" class="chart"></div></div></div>
    <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Stress tests A-F</h3><div class="row">${Object.entries(lib.stress).map(([k, v]) => `<button class="btn ghost xs" data-st="${k}" title="${esc(v)}">${k}</button>`).join('')}</div><div id="stout" class="small" style="margin-top:8px">Pick a compound stress scenario.</div></div>
      <div class="card"><h3>AI adoption funnel</h3><div id="br6" class="chart"></div></div></div>
    <div class="card" style="margin-top:14px"><h3>Early warning indicators</h3><div class="tbl"><table><tr><th>Area</th><th>Indicator</th><th>Baseline</th><th>Target</th><th>Current</th><th>Threshold</th><th>Source</th><th>Owner</th><th>Escalation</th></tr>
      ${d.early_warning.map(w => `<tr><td>${w.area}</td><td>${esc(w.indicator)}</td><td>${esc(w.baseline)}</td><td>${esc(w.target)}</td><td>${esc(typeof w.current === 'number' ? +w.current.toFixed(3) : w.current)}</td><td>${esc(w.threshold)}</td><td class="small">${esc(w.source)}</td><td>${esc(w.owner)}</td><td>${esc(w.escalation)}</td></tr>`).join('')}</table></div></div>`;
  radarChart('br1', d);
  const show = dim => { const items = d.bottlenecks.filter(b => b.dimension === dim || b.id === dim);
    $('#brsel').innerHTML = items.map(b => `<div style="margin-bottom:10px"><b>${b.id} · ${esc(b.title)}</b> <span class="pill ${sevc[b.severity]}">${b.severity}</span> <span class="pill">${b.evidence_type}</span>
      <div>${esc(b.metric)}</div><div class="muted">Root cause: ${esc(b.root_cause)}</div><div class="muted">Severity rule: ${esc(b.severity_rule)} · impact in ~${b.time_to_impact_months} months${b.exposure_usd ? ` · exposure ${fmt.usd(b.exposure_usd)} (${esc(b.exposure_basis)})` : ''}</div>
      <div>Mitigation: ${esc(b.mitigation_detail.action)} · owner ${esc(b.owner)} · evidence ${b.evidence.map(x => ref(x)).join(' ')}</div></div>`).join('') || 'No bottleneck in this dimension.'; };
  $('#br1').on && $('#br1').on('plotly_click', e => show(e.points[0].theta));
  view().querySelectorAll('[data-bn]').forEach(tr => tr.onclick = () => show(tr.dataset.bn));
  const P = d.propagation, N = P.nodes, ang = N.map((_, i) => 2 * Math.PI * i / N.length), xy = N.map((n, i) => [Math.cos(ang[i]), Math.sin(ang[i])]);
  const idx = Object.fromEntries(N.map((n, i) => [n.id, i]));
  plot('br2', [...P.edges.map(e => ({ type: 'scatter', mode: 'lines', x: [xy[idx[e.source]][0], xy[idx[e.target]][0]], y: [xy[idx[e.source]][1], xy[idx[e.target]][1]], hoverinfo: 'skip', showlegend: false,
    line: { color: e.active ? (e.type === 'engine' ? '#22d3ee' : '#fbbf24') : '#24314f', width: e.active ? 2 : 1, dash: e.type === 'engine' ? 'solid' : 'dot' } })),
  { type: 'scatter', mode: 'markers+text', x: xy.map(p => p[0]), y: xy.map(p => p[1]), text: N.map(n => n.label), textposition: 'top center', textfont: { size: 9 }, showlegend: false,
    marker: { size: N.map(n => n.root ? 18 : 10), color: N.map(n => n.root ? '#f87171' : n.affected ? '#fbbf24' : '#334155') }, hovertext: N.map(n => `${n.label}<br>downstream: ${n.downstream.length}`), hoverinfo: 'text' }],
  { title: 'Red = active root cause · solid cyan = engine-computed link · dotted amber = modeled assumption', xaxis: { visible: false }, yaxis: { visible: false }, margin: { l: 10, r: 10, t: 30, b: 10 } }, { calc: ['DQ-02'], note: 'links labelled engine vs assumed' });
  const H = d.heatmap; plot('br3', [{ type: 'heatmap', x: H.units, y: H.categories, z: H.z, colorscale: 'YlOrRd', hovertemplate: '%{y} · %{x}: %{z}<extra></extra>' }], { title: 'Raw indicators per unit (see definitions)', margin: { l: 70, r: 10, t: 30, b: 80 } }, { calc: ['ORG-02', 'PPL-02'], note: H.note });
  const C = d.completion; plot('br4', [{ type: 'bar', x: C.histogram.dates, y: C.histogram.counts, marker: { color: C.histogram.dates.map(x => x > C.deadline ? '#f87171' : '#34d399') } }],
    { title: `Final exit wave: P10 ${C.P10} · P50 ${C.P50} · P90 ${C.P90} · ${(C.share_after_deadline * 100).toFixed(0)}% of runs after deadline`, xaxis: { type: 'date' },
      shapes: [{ type: 'line', x0: C.deadline, x1: C.deadline, yref: 'paper', y0: 0, y1: 1, line: { color: '#fbbf24', dash: 'dash' } }] }, { calc: ['DQ-02'], note: C.caveat });
  plot('br6', [{ type: 'funnel', y: d.ai_funnel.map(f => f.stage), x: d.ai_funnel.map(f => Math.round(f.value)), text: d.ai_funnel.map(f => f.basis), textposition: 'inside', marker: { color: COLORS } }], { margin: { l: 220, r: 10, t: 20, b: 30 } }, { calc: ['AI-01', 'AI-02'] });
  $('#mitgo').onclick = async () => { const b = $('#mitgo'); b.disabled = true; $('#mitout').innerHTML = spin('Re-running the engine with and without the mitigation...');
    try { const m = await api('/api/bottlenecks/simulate', { overrides: ov, lever: $('#mitsel').value }); if (m.error) { $('#mitout').textContent = m.error; return; }
      $('#mitout').innerHTML = `<table><tr><th></th><th>Before</th><th>After</th></tr><tr><td>NPV</td><td>${fmt.usd(m.before.npv)}</td><td>${fmt.usd(m.after.npv)}</td></tr><tr><td>2027 net</td><td>${fmt.usd(m.before.net_2027)}</td><td>${fmt.usd(m.after.net_2027)}</td></tr><tr><td>Exits</td><td>${fmt.int(m.before.exits)}</td><td>${fmt.int(m.after.exits)}</td></tr><tr><td>Mandates</td><td>${m.before.mandates_met}/5</td><td>${m.after.mandates_met}/5</td></tr><tr><td>Exits complete</td><td>${m.before.exits_complete}</td><td>${m.after.exits_complete}</td></tr><tr><td>Severity changed</td><td colspan=2>${m.changed.map(k => `${k}: ${m.severity_before[k]} → ${m.severity_after[k]}`).join('; ') || 'none'}</td></tr></table><div class="muted">${esc(m.note)}</div>`;
      plot('br5', [{ type: 'bar', x: ['Exposure before', 'Exposure after'], y: [m.exposure_before, m.exposure_after], marker: { color: ['#f87171', '#34d399'] } }], { title: 'Quantified exposure (stated bases)' }, { calc: ['FIN-08'] });
      Chat.note(`<b>Mitigation simulated:</b> ${esc(m.lever)}. NPV ${fmt.usd(m.before.npv)} → ${fmt.usd(m.after.npv)}; mandates ${m.after.mandates_met}/5; severity changed: ${m.changed.join(', ') || 'none'}.`);
    } finally { b.disabled = false; } };
  view().querySelectorAll('[data-st]').forEach(b => b.onclick = async () => { $('#stout').innerHTML = spin(`Running stress test ${b.dataset.st} (two engine runs)...`);
    const t = await api(`/api/bottlenecks/stress/${b.dataset.st}?overrides=` + encodeURIComponent(JSON.stringify(ov)));
    $('#stout').innerHTML = `<b>${t.key}: ${esc(t.name)}</b><div>What happens first: ${esc(t.what_happens_first)}</div><div>NPV Δ ${fmt.usd(t.financial.npv_delta)} · 2027 net Δ ${fmt.usd(t.financial.net_2027_delta)} · one-time Δ ${fmt.usd(t.financial.one_time_delta)}</div>
      <div>Exits Δ ${fmt.int(t.workforce.exits_delta)} · redeployed Δ ${fmt.int(t.workforce.redeployed_delta)} · exits complete ${t.timeline.exits_complete} (buffer ${t.timeline.buffer_weeks} wks)</div>
      <div>Mandates: ${t.mandates.map(m => `<span class="${m.met ? 'met' : 'notmet'}">${m.id}</span>`).join(' ')}</div><div>Worsened: ${t.worsened.map(w => w.id).join(', ') || 'none'}</div>
      <div>Critical actions: ${t.critical_actions.map(esc).join('; ')}</div>${t.not_modelled ? `<div class="muted">Not modelled: ${esc(t.not_modelled)}</div>` : ''}`;
    Chat.note(`<b>Stress test ${t.key}</b> (${esc(t.name)}): NPV Δ ${fmt.usd(t.financial.npv_delta)}, mandates met ${t.mandates.filter(m => m.met).length}/5, first impact: ${esc(t.what_happens_first)}.`); });
};

// ---- War Room
R.war = async () => {
  view().innerHTML = `<div class="row" id="scnsel"></div><div id="wr" style="margin-top:12px"></div>`;
  $('#scnsel').innerHTML = S.meta.war_room.map(s => `<button class="btn ghost" data-s="${s.id}">${s.id} · ${esc(s.title)}</button>`).join('');
  $('#scnsel').onclick = e => { const b = e.target.closest('[data-s]'); if (b) loadWar(b.dataset.s); };
  loadWar(S.warId || 'S1');
};
async function loadWar(id, weights) {
  S.warId = id; const wr = $('#wr'); if (!wr) return;
  const sc = S.meta.war_room.find(s => s.id === id);
  if (!weights) wr.innerHTML = `<div class="card">${spin(`Running ${sc.options.length} options through the engine (first time ~10 s per option; cached afterwards)...`)}</div>`;
  const d = await api(`/api/warroom/${id}${weights ? '?weights=' + encodeURIComponent(JSON.stringify(weights)) : ''}`);
  S.war = d; const rk = d.ranking; const best = rk.ranking[0].key;
  const engine = sc.kind === 'engine';
  const w = rk.weights;
  wr.innerHTML = `<div class="grid g3">
    <div class="card" style="grid-column:span 2"><h3>Situation · owner ${esc(sc.owner)} · decide by ${sc.deadline}</h3><p>${esc(sc.situation)}</p>
      <div class="small">Facts: ${sc.facts.map(f => ref(f)).join(' · ')}</div><div class="small muted">${esc(d.note)}</div></div>
    <div class="card"><h3>Criteria weights (editable)</h3>${rk.criteria.map(c => `<div class="small">${c.label}<input type="range" min="0" max="0.5" step="0.05" value="${w[c.key]}" data-w="${c.key}"><span class="muted"> ${w[c.key]}</span></div>`).join('')}
      <div class="small muted">${esc(rk.method)}</div></div></div>
    <div class="grid g4" style="margin-top:14px">${d.options.map(o => {
      const r = rk.ranking.find(x => x.key === o.key); const m = o.metrics;
      return `<div class="opt ${o.key === best ? 'best' : ''} fade"><div class="row"><b>${o.key}</b><span>${esc(o.name)}</span></div>
      <div class="small" style="margin:6px 0">Score <b>${r.total.toFixed(3)}</b> ${r.pareto ? '<span class="pill ok">Pareto</span>' : `<span class="pill bad">dominated by ${r.dominated_by.join(',')}</span>`}</div>
      ${engine ? `<table><tr><td>Mandates met</td><td>${m.mandates_met}/5</td></tr><tr><td>NPV 5y</td><td>${ref('FIN-08', fmt.usd(m.npv))}</td></tr><tr><td>2027 net</td><td>${fmt.usd(m.net_2027)}</td></tr>
        <tr><td>Involuntary exits</td><td>${fmt.int(m.exits)}</td></tr><tr><td>Redeployed</td><td>${fmt.int(m.redeployed)}</td></tr><tr><td>Reassigned</td><td>${fmt.int(m.reassigned)}</td></tr><tr><td>High risks</td><td>${m.risk}</td></tr></table>`
        : `<table><tr><td>Capacity FTE</td><td>${ref('AI-02', fmt.int(m.capacity_fte))}</td></tr><tr><td>AI cost / yr</td><td>${ref('AI-04', fmt.usd(m.ai_cost))}</td></tr><tr><td>Token cost / yr</td><td>${fmt.usd(m.token_cost)}</td></tr><tr><td>Net if converted</td><td>${fmt.usd(m.net_value_if_converted)}</td></tr></table>`}
      ${o.basis ? `<div class="small muted">${esc(o.basis)}</div>` : ''}
      ${o.stakeholders ? `<div style="margin-top:6px">${o.stakeholders.map(x => `<span class="st ${x.stance}" title="${esc(x.reason)}">${x.stakeholder}: ${x.stance}</span>`).join('')}</div>` : ''}
      ${o.scenario_id ? `<div class="small" style="margin-top:6px"><a href="#" data-load="${o.key}">Open in What-if Studio</a></div>` : ''}</div>`;
    }).join('')}</div>
    <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Weighted scores by criterion</h3><div id="wr1" class="chart"></div></div>
      <div class="card"><h3>Risk-return frontier</h3><div id="wr2" class="chart"></div></div></div>
    <div class="card" style="margin-top:14px"><h3>Decision record</h3><div class="row"><select id="dsel">${d.options.map(o => `<option value="${o.key}">${o.key} · ${esc(o.name)}</option>`).join('')}</select>
      <input id="drat" style="flex:1" placeholder="Rationale (required)"><input id="down" placeholder="Decision owner" value="${esc(sc.owner)}"><button class="btn" id="dsave">Record decision</button></div><div id="dout" class="small"></div></div>`;
  plot('wr1', rk.criteria.map((c, i) => ({ type: 'bar', name: c.label, x: rk.ranking.map(r => r.key), y: rk.ranking.map(r => r.scores[c.key] * w[c.key]), marker: { color: COLORS[i] } })), { barmode: 'stack', title: 'Contribution to total score' }, { calc: ['DQ-01'] });
  const xs = d.options.map(o => engine ? o.metrics.exits + o.metrics.risk * 1000 : o.metrics.ai_cost), ys = d.options.map(o => engine ? o.metrics.npv : o.metrics.net_value_if_converted);
  plot('wr2', [{ type: 'scatter', mode: 'markers+text', x: xs, y: ys, text: d.options.map(o => o.key), textposition: 'top center',
    marker: { size: d.options.map(o => 16 + 6 * (o.metrics.mandates_met || 0)), color: d.options.map(o => rk.ranking.find(r => r.key === o.key).pareto ? '#22d3ee' : '#f87171') } }],
  { title: engine ? 'NPV vs people risk (exits + 1000 x high risks)' : 'Net value vs AI cost', xaxis: { title: engine ? 'people risk (lower is better)' : 'AI cost $' }, yaxis: { title: 'value $' } }, { calc: ['DQ-01', 'FIN-08'], note: 'marker size = mandates met; cyan = Pareto' });
  wr.querySelectorAll('[data-w]').forEach(sl => sl.onchange = () => { const nw = {}; wr.querySelectorAll('[data-w]').forEach(x => nw[x.dataset.w] = +x.value); loadWar(id, nw); });
  wr.querySelectorAll('[data-load]').forEach(a => a.onclick = async e => { e.preventDefault(); const o = d.options.find(x => x.key === a.dataset.load); S.curOv = o.params || {}; go('whatif'); });
  $('#dsave').onclick = async () => {
    const k = $('#dsel').value, o = d.options.find(x => x.key === k); if (!$('#drat').value.trim()) { $('#dout').textContent = 'Rationale is required.'; return; }
    const rec = await api('/api/decision', { scenario: id, title: sc.title, option: k, option_name: o.name, rationale: $('#drat').value, owner: $('#down').value,
      weights: rk.weights, ranking: rk.ranking, scenario_id: o.scenario_id, rejected: d.options.filter(x => x.key !== k).map(x => x.key), monitoring: sc.monitoring,
      model_version: S.meta.model_version, param_version: S.meta.param_version });
    $('#dout').innerHTML = `Saved <b>${rec.decision_id}</b> on ${rec.date}. Monitoring: ${sc.monitoring.join(', ')}.`;
  };
}

// ---- Digital twin (3D, with 2D fallback)
R.twin = async () => {
  view().innerHTML = `<div class="grid g3"><div class="card" style="grid-column:span 2"><div class="row"><h3 style="margin:0">Organisation twin · unit x layer · bar height = headcount (log)</h3><div style="flex:1"></div>
    <button class="btn ghost" id="tb">Current</button><button class="btn" id="tf">Transform to future</button></div><div id="twin3d" style="margin-top:8px"></div>
    <div class="meta">Each column is a unit, each row a layer (1 at top). Nodes below layer 7 dissolve in the future state; numbers are the engine's (unit, layer) counts. ${ref('ORG-01')} ${ref('ORG-05')}</div></div>
    <div class="card"><h3>Selected cell</h3><div id="tinfo" class="small muted">Hover a block.</div><h3 style="margin-top:14px">Filter unit</h3><select id="tunit"><option value="">All units</option>${S.meta.units.map(u => `<option>${u.key}</option>`).join('')}</select>
    <div id="t2d" class="chart" style="margin-top:10px"></div></div></div>`;
  const d = await api('/api/twin?overrides=' + encodeURIComponent(JSON.stringify(S.curOv || {})));
  heat2d(d, '');
  $('#tunit').onchange = () => { heat2d(d, $('#tunit').value); S.twinFilter && S.twinFilter($('#tunit').value); };
  try { const m = await import('/twin3d.js'); m.mount($('#twin3d'), d, { reduced: S.rm, info: h => $('#tinfo').innerHTML = h, setFilter: f => S.twinFilter = f, btnB: $('#tb'), btnF: $('#tf') }); }
  catch (e) { $('#twin3d').innerHTML = `<div style="padding:20px" class="muted">3D view unavailable (${esc(e.message)}). The 2D twin on the right shows the same data.</div>`; }
};
function heat2d(d, unit) {
  const U = S.meta.units.map(u => u.key).filter(u => !unit || u === unit); const Ls = [...Array(16)].map((_, i) => i + 1);
  const z = (side) => Ls.map(l => U.map(u => { const n = d.twin[side].nodes.find(x => x.unit === u && x.layer === l); return n ? n.n : null; }));
  plot('t2d', [{ type: 'heatmap', x: U, y: Ls, z: z('future'), colorscale: [[0, '#0e1526'], [1, '#22d3ee']], showscale: false, hovertemplate: '%{x} L%{y}: %{z}<extra>future</extra>' }],
    { title: 'Future headcount by unit x layer (2D twin)', yaxis: { autorange: 'reversed', dtick: 1 }, margin: { l: 30, r: 5, t: 30, b: 70 } }, { calc: ['ORG-01'] });
}

// ---- What-if Studio / simulator
const LEVERS = [
  ['cost_target', 'Manager cost target', 0.1, 0.35, 0.01, 'pct'], ['avg_span_target', 'Average span target', 6, 10, 0.5, 'f2'], ['min_span', 'Minimum span', 3, 8, 1, 'int'],
  ['max_layer', 'Max layer', 6, 9, 1, 'int'], ['redeploy_rate', 'Redeployment rate', 0.1, 0.8, 0.05, 'pct'], ['max_unit_cut', 'Max cut per unit', 0.2, 0.6, 0.05, 'pct'],
  ['ai_adoption', 'AI adoption', 0, 0.8, 0.05, 'pct'], ['att_mgr', 'Manager attrition', 0.03, 0.15, 0.01, 'pct'], ['discount_rate', 'Discount rate', 0.04, 0.16, 0.01, 'pct'],
  ['implementation_delay_weeks', 'Implementation delay (weeks)', 0, 12, 1, 'int'], ['mgr_comp_multiple', 'Manager comp multiple', 1.6, 2.6, 0.1, 'f2'], ['reinvest_share', 'Reinvest share of savings', 0, 0.4, 0.05, 'pct'],
];
R.whatif = async () => {
  const p = S.meta.params, ov = S.curOv || {};
  view().innerHTML = `<div class="grid g3"><div class="card"><h3>Scenario levers</h3>${LEVERS.map(([k, l, a, b, st, f]) => {
    const v = ov[k] ?? p[k]; return `<div class="small" style="margin-bottom:6px">${l} <b id="v_${k}">${fmt[f](v)}</b> <span class="muted">(default ${fmt[f](p[k])})</span><input type="range" min="${a}" max="${b}" step="${st}" value="${v}" data-k="${k}" data-f="${f}"></div>`; }).join('')}
    <div class="small">Exceptions: ${S.meta.exceptions.map(e => `<label title="${esc(e.unit + ': ' + e.rule)}"><input type="checkbox" data-ex="${e.exception_id}"> ${e.exception_id}</label>`).join(' ')}</div>
    <div class="row" style="margin-top:10px"><input id="sname" placeholder="Scenario name" style="flex:1"><button class="btn" id="srun">Run</button><button class="btn ghost" id="sreset">Reset</button></div>
    <div class="small muted" style="margin-top:6px">Full engine run · baseline untouched</div></div>
    <div style="grid-column:span 2"><div class="grid g4" id="wk"></div><div class="card" style="margin-top:14px"><h3>Scenario vs baseline</h3><div id="wdiff">${spin('Loading baseline')}</div></div>
    <div class="card" style="margin-top:14px"><h3>Simulator record</h3><div id="wprov" class="small"></div><div class="row" style="margin-top:8px"><button class="btn ghost" id="sdup">Duplicate</button><button class="btn ghost" id="sexp">Export JSON</button><select id="scmp"></select><button class="btn ghost" id="scmpb">Compare with selected</button></div><div id="scmpo"></div></div></div></div>`;
  view().querySelectorAll('[data-k]').forEach(sl => sl.oninput = () => $('#v_' + sl.dataset.k).textContent = fmt[sl.dataset.f](+sl.value));
  const collect = () => { const o = {}; view().querySelectorAll('[data-k]').forEach(sl => { const v = +sl.value; if (Math.abs(v - p[sl.dataset.k]) > 1e-9) o[sl.dataset.k] = v; });
    const ex = [...view().querySelectorAll('[data-ex]:checked')].map(x => x.dataset.ex); if (ex.length) o.__exceptions = ex; return o; };
  const show = async (r) => {
    const s = r.summary; kpis(s, $('#wk'));
    const b = await ensureBase(); const dd = await api('/api/compare', { a: {}, b: S.curOv });
    $('#wdiff').innerHTML = `${dd.diff.newly_violated.length ? `<p class="notmet">Newly violated: ${dd.diff.newly_violated.join(', ')}</p>` : ''}<table><tr><th>Metric</th><th>Baseline</th><th>Scenario</th><th>Change</th></tr>${dd.diff.rows.map(x => `<tr><td>${x.metric}</td><td>${fmt[x.fmt](x.a)}</td><td>${fmt[x.fmt](x.b)}</td><td class="${x.delta > 0 ? 'met' : x.delta < 0 ? 'notmet' : ''}">${x.fmt === 'pct' ? fmt.pct(x.delta) : x.fmt === 'usd' ? fmt.usd(x.delta) : fmt.f2(x.delta)}</td></tr>`).join('')}</table>`;
    const risk = s.risks.map(x => `<span class="pill ${x.level === 'High' ? 'bad' : 'warn'}">${x.level}: ${esc(x.risk)}</span>`).join(' ');
    $('#wprov').innerHTML = `<b>${r.scenario_id}</b> · owner local-user · ${new Date().toISOString().slice(0, 10)} · baseline ${s.baseline_id} · params ${s.param_version} · model ${s.model_version} · runtime ${r.runtime_sec}s<br>
      <table><tr><th>Input</th><th>Value</th><th>Default</th><th>Register</th></tr>${(r.provenance || []).map(x => `<tr><td>${x.param}</td><td>${esc(JSON.stringify(x.value))}</td><td>${esc(JSON.stringify(x.default))}</td><td>${x.register_id ? ref(x.register_id, x.register_id + ' (' + x.register_tag + ')') : x.register_tag}</td></tr>`).join('')}</table><div style="margin-top:6px">Risk flags: ${risk || 'none'}</div>`;
    const sv = await api('/api/scenarios'); $('#scmp').innerHTML = sv.map(x => `<option value='${esc(JSON.stringify(x.overrides))}'>${esc(x.name)}</option>`).join('');
  };
  const doRun = async (o, name) => { $('#srun').disabled = true; $('#wdiff').innerHTML = spin(); try { await show(await runScenario(expand(o), name)); } finally { $('#srun').disabled = false; } };
  $('#srun').onclick = () => doRun(collect(), $('#sname').value || undefined);
  $('#sreset').onclick = () => { S.curOv = {}; R.whatif(); };
  $('#sdup').onclick = () => { $('#sname').value = ($('#sname').value || S.curId) + ' (copy)'; };
  $('#sexp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ scenario_id: S.curId, overrides: S.curOv, summary: S.cur }, null, 1)], { type: 'application/json' })); a.download = `${S.curId}.json`; a.click(); };
  $('#scmpb').onclick = async () => { const d = await api('/api/compare', { a: JSON.parse($('#scmp').value || '{}'), b: S.curOv }); $('#scmpo').innerHTML = `<table>${d.diff.rows.map(x => `<tr><td>${x.metric}</td><td>${fmt[x.fmt](x.a)}</td><td>${fmt[x.fmt](x.b)}</td></tr>`).join('')}</table>`; };
  await doRun(ov);
};
function expand(o) {
  o = Object.assign({}, o); const ex = o.__exceptions; delete o.__exceptions;
  (ex || []).forEach(id => { const e = S.meta.exceptions.find(x => x.exception_id === id); if (!e) return;
    Object.entries(e.params).forEach(([k, v]) => { o[k] = Array.isArray(v) ? [...new Set([...(o[k] || []), ...v])].sort() : v; }); });
  return o;
}

// ---- New information mode
R.newinfo = async () => {
  view().innerHTML = `<div class="grid g2"><div class="card"><h3>New information</h3><textarea id="nt" rows="3" style="width:100%" placeholder="e.g. Finance now says redeployment was 25% in 2026, not 35%"></textarea>
    <div class="row" style="margin-top:8px"><select id="np">${LEVERS.map(l => `<option value="${l[0]}">${l[1]}</option>`).join('')}<option value="headcount">Headcount</option></select><input id="nv" placeholder="new value e.g. 0.25"><button class="btn" id="ngo">Record and re-run</button></div>
    <p class="small muted">Stored as dated scenario input · register untouched</p></div>
    <div class="card"><h3>History</h3><div id="nh" class="tbl small"></div></div></div><div id="nout" style="margin-top:14px"></div>`;
  const hist = async () => { const h = await api('/api/newinfo'); $('#nh').innerHTML = `<table>${h.map(x => `<tr><td>${x.created}</td><td>${esc(x.text)}</td><td>${esc(x.overrides)}</td></tr>`).join('')}</table>`; };
  hist();
  $('#ngo').onclick = async () => {
    const v = parseFloat($('#nv').value); if (isNaN(v)) return; $('#nout').innerHTML = `<div class="card">${spin('Re-running before and after')}</div>`;
    const r = await api('/api/newinfo', { text: $('#nt').value || `${$('#np').value} = ${v}`, overrides: { [$('#np').value]: v }, base_overrides: {} });
    $('#nout').innerHTML = `<div class="grid g2"><div class="card"><h3>${r.id} · ${esc(r.recommendation_change)}</h3><p class="small">Affected inputs: ${r.affected_inputs.map(a => `${a.param}=${a.value} (${esc(a.register)})`).join('; ')}</p>
      <p class="small">Recalculated: ${r.affected_calculations.join(', ')}</p><p class="small">Changed: ${r.changed.join(', ') || 'none'}</p><p class="small muted">Stable: ${r.stable.join(', ')}</p>
      <p class="small">Open questions: ${r.unresolved.join(' ')}</p></div>
      <div class="card"><h3>Mandates before -> after</h3><table>${r.after.map((c, i) => `<tr><td>${c.id}</td><td class="${r.before[i].met ? 'met' : 'notmet'}">${r.before[i].met ? 'MET' : 'NOT MET'}</td><td class="${c.met ? 'met' : 'notmet'}">${c.met ? 'MET' : 'NOT MET'}</td><td class="small">${esc(c.value)}</td></tr>`).join('')}</table>
      <table style="margin-top:8px">${r.diff.rows.filter(x => x.a !== x.b).map(x => `<tr><td>${x.metric}</td><td>${fmt[x.fmt](x.a)}</td><td>${fmt[x.fmt](x.b)}</td></tr>`).join('')}</table></div></div>`;
    hist();
  };
};

// ---- Stakeholder challenge room
R.challenge = async () => {
  view().innerHTML = `<div class="card">${spin('Running S1 options')}</div>`;
  const d = await api('/api/warroom/S1');
  const P = S.meta.stakeholders;
  view().innerHTML = `<div class="card"><h3>Positions (the case's fictional executive positions)</h3><table>${Object.entries(P).map(([k, v]) => `<tr><td><b>${k}</b></td><td>${esc(v)}</td></tr>`).join('')}</table></div>
   <div class="card" style="margin-top:14px"><h3>Stakeholder stance (engine-derived)</h3><table><tr><th>Stakeholder</th>${d.options.map(o => `<th>${o.key} · ${esc(o.name)}</th>`).join('')}</tr>
   ${Object.keys(P).filter(k => d.options.some(o => (o.stakeholders || []).some(x => x.stakeholder === k))).map(k => `<tr><td><b>${k}</b></td>${d.options.map(o => { const x = (o.stakeholders || []).find(y => y.stakeholder === k); return `<td>${x ? `<span class="st ${x.stance}">${x.stance}</span><div class="small muted">${esc(x.reason)}</div>` : '-'}</td>`; }).join('')}</tr>`).join('')}</table></div>
   <div class="card" style="margin-top:14px"><h3>Challenge the plan</h3><div class="sugg">${['What does the CFO\'s 14,000 mean?', 'Can IRM keep spans of 6 and meet layer 7?', 'Is anything double counted in the savings?', 'What if redeployment is 60%?', 'Which notices drive the timeline?', 'How are keepers selected?'].map(q => `<button>${q}</button>`).join('')}</div><div id="chout" style="margin-top:10px"></div></div>`;
  view().querySelector('.sugg').onclick = async e => { const b = e.target.closest('button'); if (!b) return; $('#chout').innerHTML = spin(); const r = await api('/api/chat', { question: b.textContent }); $('#chout').innerHTML = `<pre class="ans">${esc(r.text)}</pre><div class="small">${r.citations.map(c => ref(c)).join(' · ')}</div>`; };
};

// ---- Finance
R.finance = async () => {
  const s = S.cur || await ensureBase();
  view().innerHTML = `<div class="grid g4" id="fk"></div><div class="grid g2" style="margin-top:14px"><div class="card"><h3>Savings bridge</h3><div id="f1" class="chart tall"></div></div>
    <div class="card"><h3>Monthly cash flow and cumulative net</h3><div id="f2" class="chart tall"></div></div><div class="card"><h3>Monte Carlo (600 draws, seed 7)</h3><div id="f3" class="chart"></div></div>
    <div class="card"><h3>Tornado: NPV sensitivity</h3><div id="f4" class="chart"></div></div></div>
    <div class="card" style="margin-top:14px"><h3>Savings attribution ledger · CFO: "already in the 2027 plan"</h3><div class="row small">Roles already in plan <input id="lr" value="14000" style="width:90px"><button class="btn ghost" id="lgo">Recompute</button></div><div id="led"></div></div>
    <div class="card" style="margin-top:14px"><h3>Revenue scenario (excluded from savings bridge)</h3><div id="f5" class="chart"></div></div>`;
  kpis(s, $('#fk')); waterfall('f1', s);
  const cf = s.cashflow_monthly;
  plot('f2', [{ type: 'bar', x: cf.map(c => c.month), y: cf.map(c => c.net / 1e6), name: 'net $m', marker: { color: cf.map(c => c.net < 0 ? '#f87171' : '#34d399') } },
    { type: 'scatter', x: cf.map(c => c.month), y: cf.map(c => c.cumulative_net / 1e6), name: 'cumulative $m', yaxis: 'y2', line: { color: '#22d3ee', width: 3 } }],
  { yaxis2: { overlaying: 'y', side: 'right', gridcolor: 'rgba(0,0,0,0)' }, title: `Payback ${s.finance.payback_month}`, shapes: [{ type: 'line', x0: '2027-12', x1: '2027-12', yref: 'paper', y0: 0, y1: 1, line: { color: '#fbbf24', dash: 'dash' } }] }, { calc: ['FIN-01', 'FIN-09'] });
  plot('f3', [{ type: 'histogram', x: s.monte_carlo.samples.map(v => v / 1e9), marker: { color: '#8b6cff' }, nbinsx: 40 }], { title: `NPV $bn · P10 ${fmt.usd(s.monte_carlo.npv.P10)} · P50 ${fmt.usd(s.monte_carlo.npv.P50)} · P90 ${fmt.usd(s.monte_carlo.npv.P90)}` }, { calc: ['FIN-11'], note: s.monte_carlo.caveat });
  const t = [...s.tornado].sort((a, b) => a.swing - b.swing);
  plot('f4', [{ type: 'bar', orientation: 'h', y: t.map(x => x.driver), x: t.map(x => x.low / 1e6), name: 'low', marker: { color: '#f87171' } }, { type: 'bar', orientation: 'h', y: t.map(x => x.driver), x: t.map(x => x.high / 1e6), name: 'high', marker: { color: '#34d399' } }],
    { barmode: 'overlay', title: 'Change in NPV ($m) vs base', margin: { l: 200, r: 10, t: 30, b: 40 } }, { calc: ['FIN-08'] });
  plot('f5', ['y2027', 'y2028'].map((y, i) => ({ type: 'bar', name: y, x: s.revenue.map(r => r.segment), y: s.revenue.map(r => r[y]), marker: { color: COLORS[i + 2] } })), { title: 'Segment revenue scenario, $m (assumed growth; revenue != contribution != profit)' }, { calc: ['FIN-08'], note: 'revenue from F08/F09; growth assumed (A-REV)' });
  const led = async () => { const L = await api('/api/ledger?planned_roles=' + (+$('#lr').value || 0), { overrides: S.curOv || {} });
    $('#led').innerHTML = `<table><tr><th>ID</th><th>Initiative</th><th>Population</th><th>Gross</th><th>Already in plan</th><th>Incremental</th><th>Category</th><th>Confidence</th><th>Owner</th><th>Evidence</th></tr>${L.rows.map(r => `<tr><td>${r.saving_id}</td><td>${r.initiative}</td><td>${r.population}</td><td>${fmt.usd(r.gross)}</td><td>${fmt.usd(r.in_plan)}</td><td>${fmt.usd(r.incremental)}</td><td>${r.category}</td><td>${r.confidence}</td><td>${r.owner}</td><td>${r.evidence.split(', ').map(x => ref(x)).join(' ')}</td></tr>`).join('')}
    <tr><th colspan="3">Total</th><th>${fmt.usd(L.totals.gross)}</th><th>${fmt.usd(L.totals.in_plan)}</th><th>${fmt.usd(L.totals.incremental)}</th><th colspan="4"></th></tr></table><p class="small muted">${esc(L.no_double_count)} Capacity not cash: ${fmt.int(L.capacity_not_cash_fte)} FTE. Plan input: ${fmt.int(L.plan_assumption.planned_roles)} roles x ${fmt.usd(L.plan_assumption.cost_per_role)}.</p>`; };
  $('#lgo').onclick = led; led();
};

// ---- People & fairness
R.people = async () => {
  const s = S.cur || await ensureBase();
  view().innerHTML = `<div class="grid g2"><div class="card"><h3>Layer pyramid</h3><div id="p1" class="chart tall"></div></div><div class="card"><h3>Span distribution</h3><div id="p2" class="chart tall"></div></div>
    <div class="card"><h3>Displaced managers flow</h3><div id="p3" class="chart tall"></div></div><div class="card"><h3>Top-rated manager retention after restructuring</h3><div id="p4" class="chart tall"></div></div></div>
    <div class="card" style="margin-top:14px"><h3>Adverse-impact screen · flags for counsel</h3><div class="tbl" id="pf"></div></div>
    <div class="card" style="margin-top:14px"><h3>Notice plan</h3><div id="pl" class="small"></div></div>
    <div class="card" style="margin-top:14px"><h3>Unit design</h3><div class="tbl" id="pu"></div></div>`;
  layers('p1', s);
  const sh = s.span_hist, ks = [...new Set([...Object.keys(sh.baseline), ...Object.keys(sh.future)])].map(Number).sort((a, b) => a - b).filter(k => k <= 30);
  plot('p2', [{ type: 'bar', x: ks, y: ks.map(k => sh.baseline[k] || 0), name: 'current', marker: { color: '#8b6cff' }, opacity: .7 }, { type: 'bar', x: ks, y: ks.map(k => sh.future[k] || 0), name: 'future', marker: { color: '#22d3ee' }, opacity: .7 }],
    { barmode: 'overlay', title: 'Managers by number of direct reports', xaxis: { title: 'direct reports' }, shapes: [6, 8].map(x => ({ type: 'line', x0: x - .5, x1: x - .5, yref: 'paper', y0: 0, y1: 1, line: { color: '#fbbf24', dash: 'dot' } })) }, { calc: ['ORG-02'] });
  sankey('p3', s);
  const sv = s.attrition.survival;
  plot('p4', Object.keys(sv).filter(k => k !== 'months').map((k, i) => ({ type: 'scatter', x: sv.months, y: sv[k], name: k, line: { color: COLORS[i + 2], width: 3 } })), { title: `~${fmt.int(s.attrition.expected_extra_regretted)} extra regretted departures in 12 months`, xaxis: { title: 'months after announcement' } }, { calc: ['PPL-01', 'ML-03'] });
  $('#pf').innerHTML = `<table><tr><th>Population</th><th>Characteristic</th><th>Groups (n, adverse rate)</th><th>Impact ratio</th><th>Fisher p</th><th>Flag</th></tr>${s.fairness.map(f => `<tr><td>${f.population}</td><td>${f.characteristic}</td><td class="small">${Object.entries(f.groups).map(([g, v]) => `${g}: ${fmt.int(v.n)}, ${fmt.pct(v.adverse_rate)}`).join('<br>')}</td><td>${ref('FAIR-01', f.impact_ratio.toFixed(3))}</td><td>${ref('FAIR-02', (+f.fisher_p).toPrecision(3))}</td><td>${f.flag_four_fifths || f.flag_significant ? '<span class="pill bad">review</span>' : '<span class="pill ok">none</span>'}</td></tr>`).join('')}</table>`;
  const L = s.legal; $('#pl').innerHTML = `Federal WARN sites ${ref('F22', L.sites_federal_warn)} · CA WARN sites ${ref('F25', L.sites_ca_warn)} · NY WARN sites ${ref('F26', L.sites_ny_warn)} · UK consultations ${ref('F27', L.uk_consultations)} · OWBPA 40+ exits ${ref('F23', fmt.int(L.owbpa_40plus_exits))} · Philippines exits ${ref('F28', L.ph_exits)} · India exits ${L.india_exits} (${ref('U06', 'rules unresolved')})<br>Earliest exit: ${L.earliest_exit}. Latest notice for a 2027 exit: ${L.latest_notice_for_2027_exit}.`;
  $('#pu').innerHTML = `<table><tr><th>Unit</th><th>Headcount</th><th>Managers now</th><th>Managers future</th><th>Removed</th><th>Exits</th><th>Redeployed</th><th>Max layer</th><th>Avg span</th><th>Layer feasible</th></tr>${s.units.map(u => `<tr><td>${u.unit}</td><td>${fmt.int(u.H)}</td><td>${fmt.int(u.M0)}</td><td>${fmt.int(u.M)}</td><td>${fmt.int(u.eliminated)}</td><td>${fmt.int(u.exits)}</td><td>${fmt.int(u.redeployed)}</td><td>${u.future_max_layer}</td><td>${fmt.f2(u.future_avg_span)}</td><td>${u.layer_feasible ? 'yes' : '<span class="notmet">NO</span>'}</td></tr>`).join('')}</table>`;
};

// ---- Exceptions
R.exceptions = async () => {
  view().innerHTML = `<div class="card"><h3>Exception register</h3><table><tr><th>ID</th><th>Unit</th><th>Rule excepted</th><th>Justification</th><th>Evidence</th><th>Approver</th><th>Review</th><th>Expires</th></tr>${S.meta.exceptions.map(e => `<tr><td>${e.exception_id}</td><td>${e.unit}</td><td>${esc(e.rule)}</td><td class="small">${esc(e.justification)}</td><td class="small">${esc(e.evidence)}</td><td>${esc(e.approver)}</td><td>${e.review}</td><td>${e.expires}</td></tr>`).join('')}</table></div>
   <div class="card" style="margin-top:14px"><h3>Raw compliance vs compliance with approved exceptions</h3><div class="row small">${S.meta.exceptions.map(e => `<label><input type="checkbox" data-ex="${e.exception_id}"> ${e.exception_id}</label>`).join(' ')}<button class="btn" id="exgo">Run with exceptions</button></div><div id="exout" style="margin-top:10px"></div>
   <p class="small muted">Exceptions shown separately · denominators fixed</p></div>`;
  $('#exgo').onclick = async () => {
    const ids = [...view().querySelectorAll('[data-ex]:checked')].map(x => x.dataset.ex); $('#exout').innerHTML = spin();
    const [a, b] = await Promise.all([api('/api/run', { overrides: {} }), api('/api/run', { overrides: expand({ __exceptions: ids }) })]);
    const row = (s, lab) => `<tr><td>${lab}</td>${s.compliance.map(c => `<td class="${c.met ? 'met' : 'notmet'}" title="${esc(c.value)}">${c.met ? 'MET' : 'NOT MET'}<div class="small muted">${esc(c.value)}</div></td>`).join('')}<td>${fmt.usd(s.finance.npv_5yr)}</td></tr>`;
    $('#exout').innerHTML = `<table><tr><th></th>${a.summary.compliance.map(c => `<th>${c.id}</th>`).join('')}<th>NPV</th></tr>${row(a.summary, 'No exceptions')}${row(b.summary, 'With ' + (ids.join(', ') || 'none'))}</table>`;
  };
};

// ---- Feasibility & governance
R.feas = async () => {
  view().innerHTML = `<div class="card"><div class="row"><h3 style="margin:0">Transformation feasibility</h3><span class="small">Delay in design / legal review (weeks)</span><input type="range" id="dl" min="0" max="12" value="0" style="width:200px"><b id="dlv">0</b></div><div id="g1" class="chart tall"></div><div id="fs" class="small"></div></div>
    <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Quarterly governance KPIs</h3><div id="gk" class="tbl"></div></div><div class="card"><h3>Quarterly operating cycle</h3><div id="gc"></div></div></div>
    <div class="card" style="margin-top:14px"><h3>Workstream tracking (synthetic Jira)</h3><div id="gj" class="chart"></div></div>`;
  const load = async d => { const f = await api('/api/feasibility?delay=' + d); gantt('g1', f);
    $('#fs').innerHTML = `<span class="pill ${f.feasible ? 'ok' : 'bad'}">${f.feasible ? 'FEASIBLE' : 'NOT FEASIBLE'}</span> exits complete ${f.exits_complete} · buffer ${f.buffer_weeks} weeks · ${esc(f.rule)}`; };
  $('#dl').oninput = e => { $('#dlv').textContent = e.target.value; load(e.target.value); }; load(0);
  const g = await api('/api/governance', { overrides: S.curOv || {} });
  $('#gk').innerHTML = `<table><tr><th>KPI</th><th>Target</th><th>Plan</th><th>Escalation trigger</th></tr>${g.kpis.map(k => `<tr><td>${k.kpi}</td><td>${esc(k.target)}</td><td>${esc(k.plan)}</td><td>${esc(k.trigger)}</td></tr>`).join('')}</table><p class="small">Roles: ${g.roles.map(r => `${r.role}: ${r.who}`).join(' · ')}</p><p class="small">Reviews: ${g.review_dates.join(', ')}</p>`;
  $('#gc').innerHTML = `<ol class="small">${g.quarterly_cycle.map(x => `<li>${x}</li>`).join('')}</ol>`;
  const c = await api('/api/connectors');
  plot('gj', [{ type: 'bar', x: c.jira.epics.map(e => e.epic), y: c.jira.epics.map(e => e.points), name: 'story points', marker: { color: '#4f8cff' } }, { type: 'bar', x: c.jira.epics.map(e => e.epic), y: c.jira.epics.map(e => e.blocked), name: 'blocked issues', marker: { color: '#f87171' } }], { title: 'Epics by task (SYNTHETIC issues)' }, { calc: ['DQ-02'], note: c.jira.note });
};

// ---- Evidence
R.evidence = async () => {
  const e = await api('/api/evidence');
  view().innerHTML = `<div class="row"><input id="ef" placeholder="Filter" style="flex:1"><span class="small muted">Accessed ${e.access_date}. UNRESOLVED items are shown, not hidden. Click any ID for its Fact Page.</span></div>
   <div class="card" style="margin-top:12px"><h3>Fact base (${e.facts.length})</h3><div class="tbl"><table id="et1"><tr><th>ID</th><th>Status</th><th>Claim</th><th>Value</th><th>Source</th><th>Location</th></tr>${e.facts.map(f => `<tr><td>${ref(f.fact_id)}</td><td><span class="pill ${f.status === 'VERIFIED' ? 'ok' : f.status === 'UNRESOLVED' ? 'bad' : 'warn'}">${f.status}</span></td><td>${esc(f.claim)}</td><td>${esc(f.value)} ${esc(f.units || '')}</td><td class="small">${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.source_title)}</a>` : esc(f.source_title || '-')}</td><td class="small">${esc(f.location || '')}</td></tr>`).join('')}</table></div></div>
   <div class="card" style="margin-top:12px"><h3>Assumption register (${e.assumptions.length})</h3><div class="tbl"><table id="et2"><tr><th>ID</th><th>Tag</th><th>Assumption</th><th>Value</th><th>Basis</th><th>Sensitivity</th></tr>${e.assumptions.map(a => `<tr><td>${ref(a.id)}</td><td>${a.tag}</td><td>${esc(a.name)}</td><td class="small">${esc(typeof a.value === 'object' ? JSON.stringify(a.value) : a.value)}</td><td class="small">${esc(a.source)}</td><td>${a.sensitivity}</td></tr>`).join('')}</table></div></div>
   <div class="card" style="margin-top:12px"><h3>Calculation registry (${e.calcs.length})</h3><div class="tbl"><table id="et3"><tr><th>ID</th><th>Name</th><th>Formula</th><th>Function</th><th>Test</th></tr>${e.calcs.map(c => `<tr><td>${ref(c.id)}</td><td>${c.name}</td><td class="small">${esc(c.formula)}</td><td class="small">${c.function}</td><td class="small">${c.test}</td></tr>`).join('')}</table></div></div>
   <div class="card" style="margin-top:12px"><h3>Model prices</h3><table>${e.prices.map(p => `<tr>${Object.values(p).map(v => `<td class="small">${esc(v)}</td>`).join('')}</tr>`).join('')}</table></div>`;
  $('#ef').oninput = ev => { const q = ev.target.value.toLowerCase(); view().querySelectorAll('#et1 tr, #et2 tr, #et3 tr').forEach((tr, i) => { if (tr.querySelector('th')) return; tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none'; }); };
};

// ---- Data & ML lab
R.data = async () => {
  view().innerHTML = spin('Loading data catalog, models and connectors');
  const [L, M, C] = await Promise.all([api('/api/lake'), api('/api/ml'), api('/api/connectors')]);
  const a = M.attrition;
  view().innerHTML = `<div class="card"><h3>Data catalog · bronze -> silver -> gold</h3><div class="tbl"><table><tr><th>Dataset</th><th>Kind</th><th>Licence</th><th>Rows (bronze -> silver)</th><th>Use</th><th>SHA-256</th></tr>${L.catalog.map(c => `<tr><td>${c.name}</td><td class="small">${esc(c.kind || c.layer || '')}</td><td class="small">${esc(c.licence || '-')}</td><td>${fmt.int(c.rows_bronze)} -> ${fmt.int(c.rows_silver)}</td><td class="small">${esc(c.use || c.lineage || '')}</td><td class="small muted">${(c.bronze_sha256 || '').slice(0, 12)}</td></tr>`).join('')}</table></div>
    <h3 style="margin-top:12px">Data-quality checks</h3><div class="tbl"><table>${L.dq.map(d => `<tr><td>${d.dataset}</td><td>${d.rule}</td><td>${d.passed ? '<span class="pill ok">pass</span>' : `<span class="pill warn">${d.severity}</span>`}</td><td class="small">${esc(d.detail)}</td></tr>`).join('')}</table></div>
    <p class="small">Drift (PSI, IBM vs user-supplied derivative): ${L.drift.map(d => `${d.feature} ${d.psi}`).join(' · ')} - identical distributions confirm the upload duplicates the IBM data, so it is not co-trained (leakage).</p></div>
   <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Attrition classifiers · 5-fold CV · ${esc(a.dataset)}</h3><div id="m1" class="chart"></div><table><tr><th>Model</th><th>AUC</th><th>Brier</th><th>ECE</th><th>Gate</th></tr>${Object.entries(a.candidates).map(([k, v]) => { const g = M.registry.find(r => r.model === 'ATT-' + k); return `<tr><td>${k}</td><td>${v.cv_auc_mean} ± ${v.cv_auc_sd}</td><td>${v.brier}</td><td>${v.ece}</td><td><span class="pill ${g.status === 'REJECTED' ? 'bad' : 'ok'}" title="${esc(g.reasons.join('; '))}">${g.status}</span></td></tr>`; }).join('')}</table><p class="small muted">${esc(a.note)} Gate: AUC >= ${M.gate.min_auc}, ECE <= ${M.gate.max_ece}, flag impact ratio >= ${M.gate.min_impact_ratio}. Rejected models are never deployed.</p></div>
    <div class="card"><h3>SHAP (TreeSHAP via LightGBM pred_contrib)</h3><div id="m2" class="chart"></div></div>
    <div class="card"><h3>Survival (Kaplan-Meier, voluntary exits, MFG 10-year)</h3><div id="m3" class="chart"></div></div>
    <div class="card"><h3>Segmentation (silhouette)</h3><div id="m4" class="chart"></div><p class="small muted">${esc(M.segmentation.note)}</p><p class="small">Mobility model (job change, CC0): AUC ${M.mobility.cv_auc}, ECE ${M.mobility.ece}</p></div></div>
   <div class="card" style="margin-top:14px"><h3>Enterprise connectors · ${esc(C.mode)}</h3><table><tr><th>System</th><th>Mode</th><th>Records</th><th>Latency</th><th>Status</th><th>Auth</th></tr>${C.health.map(h => `<tr><td>${h.system}</td><td>${h.mode}</td><td>${fmt.int(h.records)}</td><td>${h.latency_ms} ms</td><td><span class="pill ok">${h.status}</span></td><td class="small">${h.auth.mode} · secret ${h.auth.secret_reference}</td></tr>`).join('')}</table>
    <h3 style="margin-top:12px">Entity resolution (Workday-like extract)</h3><p class="small">${Object.entries(C.entity_resolution.counts).map(([k, v]) => `${k}: ${fmt.int(v)}`).join(' · ')}</p><p class="small">${esc(C.entity_resolution.rule)}</p><p class="small"><b>Finding:</b> ${esc(C.entity_resolution.finding)}</p>
    <p class="small muted">RBAC roles: ${Object.keys(C.rbac).join(', ')}. Every request is written to the audit log.</p></div>`;
  plot('m1', Object.entries(a.candidates).map(([k, v], i) => ({ type: 'scatter', mode: 'lines+markers', x: v.calibration.pred, y: v.calibration.obs, name: k, line: { color: COLORS[i] } })).concat([{ type: 'scatter', x: [0, .8], y: [0, .8], mode: 'lines', line: { dash: 'dot', color: '#555' }, name: 'perfect' }]), { title: 'Calibration (out-of-fold)', xaxis: { title: 'predicted' }, yaxis: { title: 'observed' } }, { calc: ['ML-01', 'ML-02'] });
  const sh = [...a.shap_top].reverse(); plot('m2', [{ type: 'bar', orientation: 'h', y: sh.map(x => x.feature), x: sh.map(x => x.mean_abs_shap), marker: { color: '#8b6cff' } }], { margin: { l: 190, r: 10, t: 20, b: 40 }, title: 'mean |SHAP|' }, { calc: ['ML-01'] });
  const sv = M.survival; plot('m3', [{ type: 'scatter', x: sv.grid_years, y: sv.km_overall, name: 'all', line: { width: 4, color: '#22d3ee' } }].concat(Object.entries(sv.km_by_unit).map(([k, v], i) => ({ type: 'scatter', x: sv.grid_years, y: v, name: k, line: { color: COLORS[i + 3] } }))), { title: `S(t), n=${fmt.int(sv.n)}`, xaxis: { title: 'years of service' } }, { calc: ['ML-03'] });
  plot('m4', [{ type: 'bar', x: Object.keys(M.segmentation.algorithms), y: Object.values(M.segmentation.algorithms).map(v => v.silhouette), marker: { color: '#34d399' } }], { title: 'Silhouette by algorithm (k=4)' }, { calc: ['ML-01'] });
};

// ---- Qwen performance lab
R.qwen = async () => {
  const b = await api('/api/benchmark');
  const c = b.qwen_comparison;
  if (!c) { view().innerHTML = `<div class="card"><h3>No benchmark results yet</h3><p>Run <code>python -m simplify.benchmark</code>.</p></div>`; return; }
  view().innerHTML = `<div class="card"><h3>What was actually executed</h3><p>${esc(c.execution_note)}</p></div>
   <div class="grid g4" style="margin-top:14px">${['A', 'B'].map(p => { const x = c.passes[p]; return x ? `<div class="card kpi"><h3>Pass ${p} · ${esc(x.label)}</h3><div class="v">${x.mean_score.toFixed(2)} / 5</div><div class="s">provider ${esc(x.provider)} · p50 ${x.latency_p50_ms} ms · p95 ${x.latency_p95_ms} ms · numeric accuracy ${fmt.pct(x.numeric_accuracy)}</div></div>` : ''; }).join('')}</div>
   <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Score by category</h3><div id="q1" class="chart"></div></div><div class="card"><h3>Latency by question</h3><div id="q2" class="chart"></div></div></div>
   <div class="card" style="margin-top:14px"><h3>Per-question results</h3><div class="tbl"><table><tr><th>ID</th><th>Category</th><th>Question</th><th>A</th><th>B</th><th>B intent</th></tr>${b.qwen_optimized_results.results.map((r, i) => { const a = b.qwen_baseline_results.results[i]; return `<tr><td>${r.id}</td><td>${r.category}</td><td class="small">${esc(r.question)}</td><td>${a.score}</td><td>${r.score}</td><td class="small">${r.intent}</td></tr>`; }).join('')}</table></div></div>`;
  const cats = Object.keys(c.by_category);
  plot('q1', ['A', 'B'].map((p, i) => ({ type: 'bar', name: 'Pass ' + p, x: cats, y: cats.map(k => c.by_category[k][p]), marker: { color: COLORS[i] } })), { barmode: 'group', yaxis: { range: [0, 5] } }, { calc: ['DQ-01'], note: 'rubric 0-5, automated' });
  plot('q2', ['qwen_baseline_results', 'qwen_optimized_results'].map((k, i) => ({ type: 'scatter', mode: 'markers', name: i ? 'Pass B' : 'Pass A', x: b[k].results.map(r => r.id), y: b[k].results.map(r => r.latency_ms), marker: { color: COLORS[i] } })), { yaxis: { type: 'log', title: 'ms' } }, { calc: ['DQ-01'] });
};

// ---- Presentation mode
R.present = async () => {
  const s = S.cur || await ensureBase(); const f = s.feasibility;
  const slides = [
    `<div class="slide"><div class="muted">Simplify 2027 · decision for the Operating Committee</div><h1>Meet the mandate by redesigning, not by headcount targets</h1><p class="muted">Synthetic workforce calibrated to ${ref('F01', '194,369')} employees at 30 Sep 2026. Fictional executive positions from the case.</p></div>`,
    `<div class="slide"><h1>All five mandates are met in the base plan</h1><div class="grid g4" id="pk"></div></div>`,
    `<div class="slide"><h1>The CFO's 14,000 is a different denominator</h1><div class="big">${ref('D-OFFICERS', '14,092')}</div><p>= 25% of VP+ officers. 25% of managers is ${fmt.int(.25 * s.baseline.managers)}. The plan removes ${fmt.int(s.people.displaced)} manager roles to cut manager cost ${fmt.pct(s.manager_cost.reduction_pct)}.</p></div>`,
    `<div class="slide"><h1>The CRO's request cannot hold as stated</h1><div class="big">${ref('ORG-04', '9,331')} &lt; 15,549</div><p>Spans of 6 with a 7-layer limit cap one IRM line at 9,331 people. Choose: span up to 10, a second IRM head, or a time-bound layer exception.</p></div>`,
    `<div class="slide"><h1>Money</h1><div id="ps1" class="chart tall"></div></div>`,
    `<div class="slide"><h1>Timeline is tight: ${f.buffer_weeks} weeks of buffer</h1><div id="ps2" class="chart tall"></div></div>`,
    `<div class="slide"><h1>People</h1><p>${fmt.int(s.people.redeployed)} redeployed · ${fmt.int(s.people.exits)} exits · ${fmt.int(s.people.reassigned)} employees change manager · ~${fmt.int(s.attrition.expected_extra_regretted)} extra top-rated departures expected.</p><p class="muted">Span · rating · skills only · counsel review</p></div>`,
    `<div class="slide"><h1>Decision asked today</h1><ol><li>Approve the common framework with two controlled exceptions (IRM cost, branch depth) and expiry dates.</li><li>Approve legal review and notices plan (latest notice ${esc(s.legal.latest_notice_for_2027_exit)}).</li><li>Quarterly re-run of this model with real data under governance.</li></ol></div>`,
  ];
  let i = 0;
  const show = () => { view().innerHTML = `<div class="card fade">${slides[i]}</div><div class="row" style="margin-top:10px"><button class="btn ghost" id="pp">Prev</button><span class="muted">${i + 1} / ${slides.length}</span><button class="btn" id="pn">Next</button><span class="small muted">Arrow keys work</span></div>`;
    $('#pp').onclick = () => { i = Math.max(0, i - 1); show(); }; $('#pn').onclick = () => { i = Math.min(slides.length - 1, i + 1); show(); };
    if ($('#pk')) kpis(s, $('#pk')); if ($('#ps1')) waterfall('ps1', s); if ($('#ps2')) gantt('ps2', f); };
  document.onkeydown = e => { if (location.hash !== '#present') return; if (e.key === 'ArrowRight') { i = Math.min(slides.length - 1, i + 1); show(); } if (e.key === 'ArrowLeft') { i = Math.max(0, i - 1); show(); } };
  show();
};

// ---- Enterprise roadmap (last)
R.roadmap = async () => {
  const r = await api('/api/roadmap');
  const lg = Object.entries(r.legend).map(([k, v]) => `<span class="status-${k}">● ${k}</span> <span class="muted">${v}</span>`).join(' &nbsp; ');
  view().innerHTML = `<div class="card"><div class="small">${lg}</div><div class="small" style="margin-top:4px">Deadline always visible: <b class="notmet">${r.deadline}</b></div></div>
   <div class="grid g4" style="margin-top:14px">${r.phases.map(p => `<div class="card fade"><h3>${p.id} · ${p.window}</h3><b class="status-${p.status}">${p.name}</b><div class="small status-${p.status}">${p.status}</div><ul class="small">${p.scope.map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="small muted">Exit: ${esc(p.exit_criteria)}</div></div>`).join('')}</div>
   <div class="grid g2" style="margin-top:14px"><div class="card"><h3>10-step rollout</h3><table>${r.rollout.map(x => `<tr><td>${x.step}</td><td>${esc(x.name)}</td><td class="small">${esc(x.owner)}</td><td class="status-${x.status} small">${x.status}</td></tr>`).join('')}</table></div>
   <div class="card"><h3>Domain packs (config-driven workspaces)</h3><table>${r.domain_packs.map(d => `<tr><td>${d.name}</td><td class="small">${d.owner}</td><td class="small">${d.metrics.join(', ')}</td><td class="status-${d.status} small">${d.status}</td></tr>`).join('')}</table>
   <h3 style="margin-top:12px">Benefit categories</h3><table>${r.benefits.map(b => `<tr><td>${b.category}</td><td class="small">${b.examples}</td><td>${b.counted_in_bridge ? 'in bridge' : '<span class="muted">not in bridge</span>'}</td></tr>`).join('')}</table></div></div>
   <div class="card" style="margin-top:14px"><h3>Timeline to the deadline</h3><div id="rt" class="chart"></div></div>`;
  const ph = [['P1', '2026-12-01', '2027-01-31'], ['P2', '2027-01-01', '2027-03-31'], ['P3', '2027-04-01', '2027-12-31'], ['P4', '2028-01-01', '2028-06-30']];
  plot('rt', ph.map(([id, a, b], i) => ({ type: 'bar', orientation: 'h', y: [id + ' ' + r.phases[i].name], x: [(new Date(b) - new Date(a)) / 864e5], base: [a], marker: { color: ['#34d399', '#fbbf24', '#8d9bc0', '#64748b'][i] }, showlegend: false })),
    { xaxis: { type: 'date' }, yaxis: { autorange: 'reversed' }, margin: { l: 230, r: 10, t: 20, b: 40 }, shapes: [{ type: 'line', x0: r.deadline, x1: r.deadline, yref: 'paper', y0: 0, y1: 1, line: { color: '#f87171', width: 3 } }] }, { calc: ['DQ-02'], note: 'phase windows from roadmap config' });
};

// ------------------------------------------------------------------ boot
addEventListener('hashchange', () => { const p = location.hash.slice(1); if (p && p !== S.page) go(p); });
(async function boot() {
  const rmb = $('#rm'); rmb.checked = S.rm; rmb.onchange = () => { S.rm = rmb.checked; document.body.classList.toggle('rm', S.rm); };
  document.body.classList.toggle('rm', S.rm);
  const tick = () => { const d = Math.ceil((new Date('2027-12-31T23:59:59') - new Date()) / 864e5); $('#deadline').textContent = `${d} days to 31 Dec 2027`; }; tick(); setInterval(tick, 36e5);
  buildNav(); Chat.init();
  S.meta = await api('/api/meta');
  $('#provpill').textContent = `assistant: ${S.meta.provider.active}${S.meta.provider.model !== 'none' ? ' · ' + S.meta.provider.model : ' (deterministic)'}`;
  try { const st = await api('/api/live/state'); S.curOv = st.active.overrides || {}; $('#scnpill').textContent = `scenario: ${st.active.id} · ${st.active.scenario_id}`; } catch (e) { }
  go((location.hash || '#ask').slice(1));
  ensureBase().catch(() => { });
})();
