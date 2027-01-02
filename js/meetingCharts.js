import { bandChart } from './charts.js';
import { TODAY, isoDate } from './data.js';
import { allMeetings, peopleAt, EARNED_BY } from './meetings.js';
import { dayNumber } from './period.js';
import { downloadCsv } from './shared.js';
import { load } from './store.js';

// On Deal Process and Logs of Tests: who we are meeting, by influence and by role title, and the meetings booked and what
// earned them (meetings.js).
const ui = { source: '', meeting: 'discovery' };

// The last 12 months.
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
const meetingsOf = (rep) => allMeetings(load()).filter((m) => !rep || m.book === rep);

// Everyone who came to a meeting in each month, once each.
function peopleMet(rep) {
  const months = MONTHS.map(() => new Map());
  for (const m of meetingsOf(rep)) {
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
function drawDiscovery(el, rep) {
  const ofType = meetingsOf(rep).filter((d) => ui.meeting === 'all' || d.type === ui.meeting);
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
  const today = dayNumber(isoDate(TODAY));
  const last30 = split(picked.filter((d) => d.day > today - 30));
  const judged = last30[0] + last30[1];
  el.querySelector('[data-disc-stats]').innerHTML = `
    <div class="stat"><span>SIGNAL-LED</span><b>${last30[0]}</b><small>${judged ? `${Math.round((last30[0] / judged) * 100)}% of the ${judged} that could be judged` : 'none that could be judged'}</small></div>
    <div class="stat"><span>COLD</span><b>${last30[1]}</b><small>the account had no stage when it was booked</small></div>
    <div class="stat"><span>BOOKED IN THE LAST 30 DAYS</span><b>${last30[0] + last30[1] + last30[2]}</b><small>${last30[2]} with no stage to judge them by</small></div>`;
}

export const meetingsHtml = () => `
    <div class="pf-row">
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
    <p class="mx-foot">These are the same companies as in How Deals Move from Stage to Stage on Mission Control, by the date each meeting was booked. ${EARLIER} includes the clients in Growth Operations. Implementation calls and reviews with signed clients are not included. A discovery meeting is the first meeting. It and the demo are one stage, First meeting and demo booked, so a company there has both, with the demo a day or two later. A demo is credited to whatever earned the discovery meeting. Signal-led means the account was already above Unaware when its discovery meeting was booked. Cold means it was not. Not scored yet means the account did not have a stage at that point. The stage is our own score, not the one in HubSpot.</p>
    </section>
    </div>`;

// rep is the account owner picked on the page, or empty for everyone.
export function bindMeetings(el, rep) {
  const people = peopleMet(rep);
  const met = MONTHS.map((m, i) => ({ label: m.label, values: SEATS.map((_, k) => people[i].filter((p) => p.seat === k).length) }));
  bandChart(el.querySelector('[data-met]'), met, SEATS, 'People met per month by influence', (mi, si) => downloadCsv(`people-met-${MONTHS[mi].full.toLowerCase().replace(' ', '-')}-${SEATS[si].name.toLowerCase().replace(/ /g, '-')}.csv`,
    ['Person', 'Company', 'Seat', 'Month'], people[mi].filter((p) => p.seat === si).map((p) => [p.name, p.company, SEATS[si].name, MONTHS[mi].full])));
  const byRole = MONTHS.map((m, i) => ({ label: m.label, values: ROLES.map((r) => people[i].filter((p) => roleOf(p.title) === r).length) }));
  bandChart(el.querySelector('[data-roles]'), byRole, ROLES, 'People met per month by role title', (mi, ri) => downloadCsv(`people-met-${MONTHS[mi].full.toLowerCase().replace(' ', '-')}-${ROLES[ri].name.toLowerCase().replace(/ /g, '-')}.csv`,
    ['Person', 'Title', 'Company', 'Role', 'Month'], people[mi].filter((p) => roleOf(p.title) === ROLES[ri]).map((p) => [p.name, p.title, p.company, ROLES[ri].name, MONTHS[mi].full])));
  drawDiscovery(el, rep);

  // The options are redrawn with the chart, so the one just used gets the keyboard back.
  const pick = (change, again) => { Object.assign(ui, change); drawDiscovery(el, rep); el.querySelector(again).focus(); };
  const meetings = el.querySelector('[data-meetings]');
  meetings.addEventListener('click', (e) => {
    const b = e.target.closest('[data-meeting]');
    if (b) pick({ meeting: b.dataset.meeting }, `[data-meeting="${b.dataset.meeting}"]`);
  });
  meetings.addEventListener('change', (e) => { if (e.target.matches('[data-source]')) pick({ source: e.target.value }, '[data-source]'); });
}
