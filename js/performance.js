import { ACCOUNTS, TODAY, isoDate } from './data.js';
import { ACCOUNT_OWNERS, aeOf } from './team.js';
import { downloadCsv } from './shared.js';
import { whyHtml } from './why.js';
import { rng } from './rng.js';
import { createPerformancePivot } from './performancePivot.js';
import { createPeriod, dayNumber, bars } from './period.js';
import { allMeetings, peopleAt, EARNED_BY } from './meetings.js';
import { load } from './store.js';
import { openDeals } from './openDeals.js';
import { funnelView } from './funnel.js';
import { leadStepsView } from './leadSteps.js';
import { renderDataQuality } from './dataQuality.js';
import { bindTestLog } from './testLog.js';

// The stage charts and GTM team activity cover these days, and each has its own period buttons.
const FIRST_DAY = '2025-01-01';
const LAST_DAY = isoDate(TODAY);
const DAYS = dayNumber(LAST_DAY) - dayNumber(FIRST_DAY);
const period = createPeriod({ storeKey: 'gtm-ops-performance-charts', today: LAST_DAY, first: FIRST_DAY, start: 'd30' });

const teamPeriod = createPeriod({ storeKey: 'gtm-ops-performance-team', today: LAST_DAY, first: FIRST_DAY, start: 'd30' });

const ui = { book: '', act: 'emails', source: '', meeting: 'discovery' };

const ACTIVITY = { emails: 'Email sequences', linkedin: 'LinkedIn sequences', warm: 'Warm accounts touched', cold: 'Cold accounts touched' };
// One colour per person, in fixed order (validated: CVD and normal-vision separation pass on white).
const REP_COLORS = ['#4f8fdb', '#d9711e', '#4fa77a', '#d9a343', '#d98fa0', '#1f4e96', '#9a8ad8', '#ec4647', '#581378'];
const repColor = (rep) => REP_COLORS[ACCOUNT_OWNERS.indexOf(rep) % REP_COLORS.length];

// The bars and their table, for the activity and period picked.
function drawTeam(el) {
  const { per, list } = bars(teamPeriod.range());
  const reps = ui.book ? [ui.book] : ACCOUNT_OWNERS;
  const counts = pivot.teamActivity(ui.act, list.map((b) => b.range));
  const cols = list.map((b, i) => ({ label: b.label, values: reps.map((r) => counts[i][ACCOUNT_OWNERS.indexOf(r)]) }));
  stackedBars(el.querySelector('[data-bars]'), cols, reps, `${ACTIVITY[ui.act]} by ${per.toLowerCase()}`);
  el.querySelector('[data-bars-table]').innerHTML = `<table class="data"><thead><tr><th>${per}</th>${reps.map((r) => `<th class="r">${r}</th>`).join('')}<th class="r">Total</th></tr></thead>
    <tbody>${cols.map((c) => `<tr><td>${c.label}</td>${c.values.map((v) => `<td class="r">${v}</td>`).join('')}<td class="r">${c.values.reduce((a, b) => a + b, 0)}</td></tr>`).join('')}</tbody></table>`;
}

// Draws a chart as wide as the space it has, and again when that changes, so its text is always the size of the text around it.
function fit(host, draw) {
  host.draw = () => { host.drawnAt = host.offsetWidth; draw(Math.max(240, host.drawnAt)); };
  if (!host.watcher) {
    host.watcher = new ResizeObserver(() => { if (host.offsetWidth && Math.abs(host.offsetWidth - host.drawnAt) > 1) host.draw(); });
    host.watcher.observe(host);
  }
  host.draw();
}
const BAR_HEIGHT = 320;
// A label under a bar. The year goes on its own line, so the bars can be close together.
const under = (label, x, y) => { const [, name, year] = label.match(/^(.*?),? (\d{4})$/) || [0, label, '']; return `<text x="${x}" y="${y}" text-anchor="middle" class="pf-axis">${name}${year ? `<tspan x="${x}" dy="16">${year}</tspan>` : ''}</text>`; };

// Stacked bars, one segment per rep, total on top; 2px surface gap between segments.
function stackedBars(host, cols, reps, label) {
  fit(host, (W) => stackedBarsAt(W, host, cols, reps, label));
}
function stackedBarsAt(W, host, cols, reps, label) {
  const H = BAR_HEIGHT, L = 40, R = 4, T = 26, B = 44;
  const totals = cols.map((c) => c.values.reduce((a, b) => a + b, 0));
  const max = Math.max(1, ...totals);
  const slot = (W - L - R) / cols.length;
  const bw = Math.min(46, slot * 0.6);
  const every = Math.ceil(52 / slot); // how many bars share a label, so they never touch
  const y = (v) => T + (1 - v / max) * (H - T - B);
  const ticks = [0, Math.ceil(max / 2), max].filter((v, i, a) => a.indexOf(v) === i);
  host.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
      ${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="pf-grid-line"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" class="pf-axis">${t}</text>`).join('')}
      ${cols.map((c, i) => {
        const cx = L + slot * i + slot / 2;
        let base = H - B;
        const segs = c.values.map((v, k) => {
          if (!v) return '';
          const h = (v / max) * (H - T - B);
          const top = base - h;
          const seg = `<rect x="${cx - bw / 2}" y="${top + 1}" width="${bw}" height="${Math.max(0, h - 2)}" rx="3" fill="${repColor(reps[k])}"><title>${reps[k]}: ${v}</title></rect>`;
          base = top;
          return seg;
        }).join('');
        return `<g>${segs}
          ${totals[i] ? `<text x="${cx}" y="${y(totals[i]) - 8}" text-anchor="middle" class="pf-bar-val">${totals[i]}</text>` : ''}
          ${i % every ? '' : under(c.label, cx, H - 24)}</g>`;
      }).join('')}
    </svg>
    <div class="pf-legend">${reps.map((r) => `<span><i style="background:${repColor(r)}"></i>${r}</span>`).join('')}</div>`;
}


// The same way of writing dates as on the period buttons.
const dayLabel = (i) => new Date((dayNumber(FIRST_DAY) + i) * 86400000).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// Walk backwards from today's real value so the last point always matches the other views.
// The last six weeks follow the drift; before that it eases towards where the year started.
const RECENT_DAYS = 44;
function history(key, now, step, drift, early) {
  const r = rng(key);
  const out = [now];
  for (let i = 0; i < DAYS; i++) {
    const noise = (r() - 0.5) * 2 * step;
    out.push(Math.max(0, i < RECENT_DAYS ? out[i] - drift + noise : out[i] + (early - out[i]) * 0.006 + noise));
  }
  return out.reverse().map(Math.round);
}

// How many accounts were at each stage on each day. Whatever is not warmer is Unaware, so every day adds up.
function stageHistory(book, key) {
  const count = (s) => book.filter((a) => a.stage === s).length;
  const warm = [['Aware', 0.012, 0.35], ['Engaged', -0.01, 0.5], ['Hot', 0, 0.25]].map(([name, drift, early]) => {
    const now = count(name);
    const scale = Math.max(1, now);
    return { name, series: history(`${key}-${name}`, now, Math.max(1, scale * 0.02), scale * drift, now * early) };
  });
  return [{ name: 'Unaware', series: warm[0].series.map((_, i) => book.length - warm.reduce((sum, s) => sum + s.series[i], 0)) }, ...warm];
}

// The four stage charts and their table, for the period picked.
function drawStages(host, stages) {
  const [start, end] = period.range().map((d) => dayNumber(d) - dayNumber(FIRST_DAY));
  const cut = (a) => a.slice(start, end + 1);
  const labels = cut(Array.from({ length: DAYS + 1 }, (_, i) => dayLabel(i)));
  const int = (v) => v.toLocaleString();
  const shown = stages.map((s) => ({ name: s.name, values: cut(s.series) }));
  const change = (v) => { const d = v[v.length - 1] - v[0]; return `${d > 0 ? '+' : d < 0 ? '−' : '±'}${int(Math.abs(d))}`; };
  const open = host.querySelector('details')?.open;
  host.innerHTML = `
    <div class="pf-grid four">
      ${shown.map((s) => `
        <div class="pf-card">
          <div class="pf-name">${s.name}</div>
          <div class="pf-val">${int(s.values[s.values.length - 1])} <span>${change(s.values)}</span></div>
          <div class="pf-chart"></div>
        </div>`).join('')}
    </div>
    <details class="pf-table" ${open ? 'open' : ''}>
      <summary><span class="caret" aria-hidden="true">▶</span> The same numbers as a table</summary>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>Day</th>${shown.map((s) => `<th class="r">${s.name}</th>`).join('')}</tr></thead>
        <tbody>${labels.map((d, k) => `<tr><td>${d}</td>${shown.map((s) => `<td class="r">${int(s.values[k])}</td>`).join('')}</tr>`).reverse().join('')}</tbody>
      </table></div>
    </details>`;
  host.querySelectorAll('.pf-chart').forEach((c, i) => lineChart(c, shown[i].values, labels, int, shown[i].name === 'Unaware'));
}

// The Analysis Table, made the first time the page opens. It covers everyone, whatever Book is set to.
let pivot;

export function renderPerformance(el) {
  pivot ||= createPerformancePivot();
  const book = ACCOUNTS.filter((a) => !ui.book || aeOf(a.owner) === ui.book);
  const bookKey = ui.book || 'all';

  const stages = stageHistory(book, bookKey);

  el.innerHTML = `
    <h1>SQL and MQL Performance</h1>
    ${whyHtml('performance')}
    ${pivot.view()}

    <h2 class="h2 q-h">Marketing Signals</h2>
    <p class="section-desc">What companies did with us before they became a marketing qualified lead (MQL), and how many moved on to a sales qualified lead (SQL).</p>
    ${leadStepsView(pivot.leads, load())}

    <h2 class="h2 q-h">How Deals Move from Stage to Stage</h2>
    <p class="section-desc">From Outreach sent on: the percentage of companies that move from each stage to the next, and where we win and lose the most.</p>
    ${funnelView(pivot.leads, load())}

    <h2 class="h2 q-h">Log of Tests and Results</h2>
    <p class="section-desc">What we tried to move more deals forward, and what happened. We can measure which tests make the biggest difference and where to invest our resources.</p>
    <div data-tests></div>

    <section class="pf-moves" aria-labelledby="pf-moves">
      <div class="section-head"><h2 id="pf-moves">Accounts by Stage</h2></div>
      <p class="section-desc">How many accounts are at each stage and how that has changed over the time period you pick.</p>
      ${period.view()}
      <div class="q-filters">
        <label class="q-filter"><span>Book</span>
          <select class="select small-sq" data-f="book"><option value="">Everyone</option>${ACCOUNT_OWNERS.map((r) => `<option ${r === ui.book ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
      </div>
      <div data-stages></div>
    </section>

    <div class="pf-row">
    <section class="pf-team">
    <h2 class="h2">GTM Team Activity</h2>
    <div class="pf-tools">
    ${teamPeriod.view()}
    <div class="pf-switches">
      <div class="seg small" role="group" aria-label="Activity">
        ${Object.entries(ACTIVITY).map(([k, l]) => `<button type="button" data-act="${k}" class="${k === ui.act ? 'on' : ''}" aria-pressed="${k === ui.act}">${l}</button>`).join('')}
      </div>
    </div>
    </div>
    <div class="pf-card pf-bars"><div class="pf-name">${ACTIVITY[ui.act]}</div><div data-bars></div></div>
    <div><details class="pf-table">
      <summary><span class="caret" aria-hidden="true">▶</span> ${ACTIVITY[ui.act]} as a table</summary>
      <div class="table-wrap" data-bars-table></div>
    </details></div>
    <p class="mx-foot">These are the same sequences that are counted in the Analysis Table, and on Enrichment and Sequencing, which also shows the rest of the team. Warm and cold show the number of accounts we reached out to, so an account that was called, emailed, or messaged several times only counts once in each bar. Warm means the account is above Unaware today, not on the day we reached out.</p>
    </section>

    <section>
    <h2 class="h2">Who We Are Meeting, by Influence</h2>
    <div class="pf-tools"><p class="section-desc">How many people we met each month, and their role in the decision.</p></div>
    <div class="pf-card pf-bars">
      <div class="pf-name">People met per month</div>
      <div data-met></div>
      <p class="mx-foot">Click a band to download the people in it.</p>
      <p class="mx-foot">${MONTHS[MONTHS.length - 1].name} is still in progress.</p>
    </div>
    <div></div>
    <p class="mx-foot">This chart counts people, so someone we met three times in a month only counts once. No seat means the person is not part of the Buying Committee or has not been reviewed yet. More than half of the people we meet have no seat, so the three roles do not show the full picture.</p>
    </section>

    <section>
    <h2 class="h2">Who We Are Meeting, by Role Title</h2>
    <div class="pf-tools"><p class="section-desc">The same people, by the job they do.</p></div>
    <div class="pf-card pf-bars">
      <div class="pf-name">People met per month</div>
      <div data-roles></div>
      <p class="mx-foot">Click a band to download the people in it.</p>
      <p class="mx-foot">${MONTHS[MONTHS.length - 1].name} is still in progress.</p>
    </div>
    <div></div>
    <p class="mx-foot">Close titles are counted together: Head of Engineering includes VPs and directors of engineering and the heads of dev, AI, and data, and Lead Engineer includes the other engineers. Other roles are mostly product, operations, and founders. The totals are the same as by influence.</p>
    </section>

    <section>
    <h2 class="h2">Meetings Booked, and What Earned Them</h2>
    <div class="pf-tools">
    <p class="section-desc">Pick a type of meeting, and what earned it.</p>
    <div class="pf-switches pf-meetings" data-meetings></div>
    </div>
    <div class="pf-card pf-bars">
      <div class="pf-name" data-disc-title></div>
      <div data-disc></div>
      <p class="mx-foot">Click a band to download the deals in it.</p>
      <p class="mx-foot">${MONTHS[MONTHS.length - 1].name} is still in progress.</p>
    </div>
    <div class="pf-grid three" data-disc-stats></div>
    <p class="mx-foot">These are the same companies as in How deals move from stage to stage, by the date each meeting was booked. ${EARLIER} includes the clients in Growth Operations. Implementation calls and reviews with signed clients are not included. A discovery meeting is the first meeting. It and the demo are one stage, First meeting and demo booked, so a company there has both, with the demo a day or two later. A demo is credited to whatever earned the discovery meeting. Signal-led means the account was already above Unaware when its discovery meeting was booked. Cold means it was not. Not scored yet means the account did not have a stage at that point. The stage is our own score, not the one in HubSpot. The Analysis Table only counts discovery meetings, and starts on 1 January 2025.</p>
    </section>
    </div>

    <h2 class="h2 q-h">Data Quality</h2>
    <p class="section-desc">Emails that bounced, duplicates to merge, and records with something missing or wrong, by month or by industry.</p>
    <div data-quality></div>
  `;

  pivot.bind(el);
  renderDataQuality(el.querySelector('[data-quality]'));
  bindTestLog(el.querySelector('[data-tests]'));

  openDeals(load()); // gives the person we talk to at each open deal the title they have on Mission Control
  const people = peopleMet(ui.book);
  const met = MONTHS.map((m, i) => ({ label: m.label, values: SEATS.map((_, k) => people[i].filter((p) => p.seat === k).length) }));
  bandChart(el.querySelector('[data-met]'), met, SEATS, 'People met per month by influence', (mi, si) => downloadCsv(`people-met-${MONTHS[mi].full.toLowerCase().replace(' ', '-')}-${SEATS[si].name.toLowerCase().replace(/ /g, '-')}.csv`,
    ['Person', 'Company', 'Seat', 'Month'], people[mi].filter((p) => p.seat === si).map((p) => [p.name, p.company, SEATS[si].name, MONTHS[mi].full])));
  const byRole = MONTHS.map((m, i) => ({ label: m.label, values: ROLES.map((r) => people[i].filter((p) => roleOf(p.title) === r).length) }));
  bandChart(el.querySelector('[data-roles]'), byRole, ROLES, 'People met per month by role title', (mi, ri) => downloadCsv(`people-met-${MONTHS[mi].full.toLowerCase().replace(' ', '-')}-${ROLES[ri].name.toLowerCase().replace(/ /g, '-')}.csv`,
    ['Person', 'Title', 'Company', 'Role', 'Month'], people[mi].filter((p) => roleOf(p.title) === ROLES[ri]).map((p) => [p.name, p.title, p.company, ROLES[ri].name, MONTHS[mi].full])));
  drawDiscovery(el);
  drawTeam(el);
  teamPeriod.bind(el.querySelector('.pf-team'), () => drawTeam(el));

  el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => { ui.act = b.dataset.act; renderPerformance(el); }));
  // The options are redrawn with the chart, so the one just used gets the keyboard back.
  const pick = (change, again) => { Object.assign(ui, change); drawDiscovery(el); el.querySelector(again).focus(); };
  const meetings = el.querySelector('[data-meetings]');
  meetings.addEventListener('click', (e) => {
    const b = e.target.closest('[data-meeting]');
    if (b) pick({ meeting: b.dataset.meeting }, `[data-meeting="${b.dataset.meeting}"]`);
  });
  meetings.addEventListener('change', (e) => { if (e.target.matches('[data-source]')) pick({ source: e.target.value }, '[data-source]'); });

  const charts = el.querySelector('[data-stages]');
  drawStages(charts, stages);
  period.bind(el.querySelector('.pf-moves'), () => drawStages(charts, stages));

  el.querySelectorAll('[data-f]').forEach((sel) => sel.addEventListener('change', () => {
    ui[sel.dataset.f] = sel.value;
    renderPerformance(el);
  }));
}

// One series: a 2px line, min and max on the y axis, first and last day on the x axis,
// a dot on today's value, and a crosshair with the value on hover.
function lineChart(host, values, labels, fmt, muted = false) {
  fit(host, (W) => lineChartAt(W, host, values, labels, fmt, muted));
}
function lineChartAt(W, host, values, labels, fmt, muted) {
  const H = 170, L = 46, R = 10, T = 10, B = 24;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const x = (i) => L + (values.length > 1 ? i / (values.length - 1) : 0.5) * (W - L - R);
  const y = (v) => T + (1 - (v - min) / span) * (H - T - B);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = values.length - 1;
  const stroke = muted ? 'var(--faint)' : 'var(--ink)';

  host.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="From ${fmt(values[0])} on ${labels[0]} to ${fmt(values[last])} on ${labels[last]}">
      <line x1="${L}" x2="${W - R}" y1="${y(max)}" y2="${y(max)}" class="pf-grid-line"/>
      <line x1="${L}" x2="${W - R}" y1="${y(min)}" y2="${y(min)}" class="pf-grid-line"/>
      <text x="${L - 8}" y="${y(max) + 4}" text-anchor="end" class="pf-axis">${fmt(max)}</text>
      <text x="${L - 8}" y="${y(min) + 4}" text-anchor="end" class="pf-axis">${fmt(min)}</text>
      <text x="${L}" y="${H - 4}" class="pf-axis">${labels[0]}</text>
      <text x="${W - R}" y="${H - 4}" text-anchor="end" class="pf-axis">${labels[last]}</text>
      <polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
      <circle cx="${x(last)}" cy="${y(values[last])}" r="4" fill="${stroke}" stroke="var(--card)" stroke-width="2"/>
      <g class="pf-hover" visibility="hidden">
        <line class="pf-cross" y1="${T}" y2="${H - B}"/>
        <circle r="4" fill="${stroke}" stroke="var(--card)" stroke-width="2"/>
      </g>
      <rect x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent" class="pf-hit"/>
    </svg>
    <div class="pf-tip" hidden></div>`;

  const svg = host.querySelector('svg');
  const g = host.querySelector('.pf-hover');
  const tip = host.querySelector('.pf-tip');
  const show = (clientX) => {
    const box = svg.getBoundingClientRect();
    const sx = ((clientX - box.left) / box.width) * W;
    const i = Math.max(0, Math.min(last, Math.round(((sx - L) / (W - L - R)) * last)));
    g.setAttribute('visibility', 'visible');
    g.querySelector('line').setAttribute('x1', x(i));
    g.querySelector('line').setAttribute('x2', x(i));
    g.querySelector('circle').setAttribute('cx', x(i));
    g.querySelector('circle').setAttribute('cy', y(values[i]));
    tip.hidden = false;
    tip.innerHTML = `<span>${labels[i]}</span> <b>${fmt(values[i])}</b>`;
    const px = (x(i) / W) * box.width;
    tip.style.left = `${Math.min(Math.max(px, 50), box.width - 50)}px`;
  };
  const hide = () => { g.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  const hit = host.querySelector('.pf-hit');
  hit.addEventListener('pointermove', (e) => show(e.clientX));
  hit.addEventListener('pointerleave', hide);
}

// ---- Meetings: people met by seat, and meetings by origin (see meetings.js), the last 12 months ----
const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - 11 + i, 1, 12);
  const name = d.toLocaleDateString('en-US', { month: 'short' });
  const full = `${name} ${d.getFullYear()}`;
  return { name, full, label: !i || !d.getMonth() ? full : name, first: dayNumber(isoDate(d)) };
});
// What the bar for everything older is called.
const EARLIER = `Before ${MONTHS[0].name === 'Jan' ? MONTHS[0].full.slice(4) : MONTHS[0].full}`;
// Ordered seats, darkest for the decision maker; one family of greys so the order reads.
const SEATS = [
  { name: 'Decision maker', color: '#0d0a08' },
  { name: 'Buyer', color: '#55524f' },
  { name: 'Influencer', color: '#c0bdba' },
  { name: 'No seat', color: '#e8e7e6' },
];
// The typical roles we sell to. A person is in the first one whose words are in their title.
const ROLES = [
  { name: 'CTO', color: '#4f8fdb', words: /\bCTO\b|Chief Technology/ },
  { name: 'Head of Engineering', color: '#d9711e', words: /(Head|VP|Director) of (Engineering|Dev|AI|Data)\b/ },
  { name: 'Security', color: '#4fa77a', words: /Security/ },
  { name: 'Lead Engineer', color: '#d9a343', words: /Engineer\b/ },
  { name: 'Head of Finance', color: '#d98fa0', words: /Finance/ },
  { name: 'Procurement', color: '#1f4e96', words: /Procurement/ },
  { name: 'Other roles', color: '#cfccc9', words: /./ },
];
const roleOf = (title) => ROLES.find((r) => r.words.test(title || 'None'));
const ORIGINS = [
  { name: 'Signal-led', color: '#1a1715' },
  { name: 'Cold', color: '#a6a3a0' },
  { name: 'Not scored yet', color: '#e8e7e6' },
];
// Which of those months a meeting was booked in, from 0. Anything earlier is -1.
const monthOf = (m) => MONTHS.findLastIndex((x) => m.day >= x.first);
const meetingsOf = (book) => allMeetings(load()).filter((m) => !book || m.book === book);

// Everyone who came to a meeting in each month, once each.
function peopleMet(book) {
  const months = MONTHS.map(() => new Map());
  for (const m of meetingsOf(book)) {
    if (monthOf(m) < 0) continue;
    for (const p of peopleAt(m)) {
      const key = `${m.company}|${p.name}`;
      const met = months[monthOf(m)];
      if (!met.has(key)) met.set(key, { ...p, company: m.company });
    }
  }
  return months.map((met) => [...met.values()]);
}

const SOURCE_NAMES = { 'LinkedIn message': 'LinkedIn messaging' };
const MEETINGS = { discovery: 'Discovery', demo: 'Demo', all: 'All meetings' };

// The options, the chart and the three figures, for the type of meeting and what earned it.
function drawDiscovery(el) {
  const ofType = meetingsOf(ui.book).filter((d) => ui.meeting === 'all' || d.type === ui.meeting);
  const picked = ofType.filter((d) => !ui.source || d.source === ui.source);
  const split = (list) => ORIGINS.map((_, si) => list.filter((d) => d.si === si).length);
  const nameOf = (s) => SOURCE_NAMES[s] || s;
  const option = (s, label) => `<option value="${s}" ${s === ui.source ? 'selected' : ''}>${label} (${ofType.filter((d) => !s || d.source === s).length.toLocaleString()})</option>`;
  el.querySelector('[data-meetings]').innerHTML = `
    <div class="seg small" role="group" aria-label="Type of meeting">
      ${Object.entries(MEETINGS).map(([k, l]) => `<button type="button" data-meeting="${k}" class="${k === ui.meeting ? 'on' : ''}" aria-pressed="${k === ui.meeting}">${l}</button>`).join('')}
    </div>
    <label class="q-filter"><span>Earned by</span>
      <select class="select small-sq" data-source>${option('', 'Everything')}${EARNED_BY.map((s) => option(s, nameOf(s))).join('')}</select></label>`;
  const title = ui.meeting === 'all' ? 'All meetings booked per month' : `${MEETINGS[ui.meeting]} meetings booked per month`;
  el.querySelector('[data-disc-title]').textContent = [title, nameOf(ui.source)].filter(Boolean).join(' · ');
  // The first bar is everything older, so the bars add up to every company that got this far.
  const cols = [{ label: EARLIER, m: -1 }, ...MONTHS.map((m, i) => ({ label: m.label, m: i }))].map((c) => ({ ...c, list: picked.filter((d) => monthOf(d) === c.m) }));
  const when = (c) => (c.m < 0 ? c.label : MONTHS[c.m].full);
  bandChart(el.querySelector('[data-disc]'), cols.map((c) => ({ label: c.label, values: split(c.list) })), ORIGINS, `${title} by origin`, (ci, si) => downloadCsv(
    `${['meetings', ui.meeting, when(cols[ci]), ORIGINS[si].name, nameOf(ui.source)].filter(Boolean).join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`,
    ['Deal', 'Meeting', 'Origin', 'Earned by', 'Booked on'], cols[ci].list.filter((d) => d.si === si).map((d) => [d.company, MEETINGS[d.type], ORIGINS[si].name, nameOf(d.source), isoDate(new Date(d.day * 86400000))])));
  const today = dayNumber(LAST_DAY);
  const last30 = split(picked.filter((d) => d.day > today - 30));
  const judged = last30[0] + last30[1];
  el.querySelector('[data-disc-stats]').innerHTML = `
    <div class="stat"><span>SIGNAL-LED</span><b>${last30[0]}</b><small>${judged ? `${Math.round((last30[0] / judged) * 100)}% of the ${judged} that could be judged` : 'none that could be judged'}</small></div>
    <div class="stat"><span>COLD</span><b>${last30[1]}</b><small>the account had no stage when it was booked</small></div>
    <div class="stat"><span>BOOKED IN THE LAST 30 DAYS</span><b>${last30[0] + last30[1] + last30[2]}</b><small>${last30[2]} with no stage to judge them by</small></div>`;
}

// Stacked monthly bars: one band per series, total on top, 2px surface gap between bands,
// legend below, and each band clickable.
function bandChart(host, cols, series, label, onBand) {
  fit(host, (W) => bandChartAt(W, host, cols, series, label, onBand));
}
function bandChartAt(W, host, cols, series, label, onBand) {
  const H = BAR_HEIGHT, L = 20, R = 4, T = 26, B = 44;
  const totals = cols.map((c) => c.values.reduce((a, b) => a + b, 0));
  const max = Math.max(1, ...totals);
  const slot = (W - L - R) / cols.length;
  const bw = Math.min(54, slot * 0.62);
  // Every other label when two next to each other would touch.
  const wide = (label) => Math.max(...label.split(' ').map((w) => w.length)) * 7.4;
  const every = cols.some((c, k) => k && (wide(c.label) + wide(cols[k - 1].label)) / 2 > slot) ? 2 : 1;
  const y = (v) => T + (1 - v / max) * (H - T - B);
  host.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
      <line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="pf-grid-line"/>
      <text x="${L - 8}" y="${H - B + 4}" text-anchor="end" class="pf-axis">0</text>
      ${cols.map((c, i) => {
        const cx = L + slot * i + slot / 2;
        let base = H - B;
        const bands = c.values.map((v, k) => {
          if (!v) return '';
          const h = (v / max) * (H - T - B);
          const top = base - h;
          const rect = `<rect class="pf-band" data-band="${i}|${k}" x="${cx - bw / 2}" y="${top + 1}" width="${bw}" height="${Math.max(1, h - 2)}" fill="${series[k].color}" tabindex="0" role="button" aria-label="${c.label}, ${series[k].name}: ${v}. Download"><title>${c.label} · ${series[k].name}: ${v}</title></rect>`;
          base = top;
          return rect;
        }).join('');
        return `<g>${bands}
          <text x="${cx}" y="${y(totals[i]) - 8}" text-anchor="middle" class="pf-bar-val">${totals[i]}</text>
          ${i % every ? '' : under(c.label, cx, H - 24)}</g>`;
      }).join('')}
    </svg>
    <div class="pf-legend">${series.map((x) => `<span><i style="background:${x.color}"></i>${x.name}</span>`).join('')}</div>`;
  host.querySelectorAll('[data-band]').forEach((b) => {
    const go = () => { const [mi, si] = b.dataset.band.split('|').map(Number); onBand(mi, si); };
    b.addEventListener('click', go);
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
}
