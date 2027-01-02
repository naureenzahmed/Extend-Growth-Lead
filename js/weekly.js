import { TODAY, fmtDate, isoDate } from './data.js';
import { ACCOUNT_OWNERS } from './team.js';
import { OPEN_STATUSES, WEEK, allDeals, moveOf } from './deals.js';
import { openDeals } from './openDeals.js';
import { NOW, planOf, quarterDate, quarterName, signedIn } from './gtmPlan.js';
import { companyLink } from './companyPanel.js';
import { downloadCsv } from './shared.js';
import { printPages } from './collateral.js';

// The weekly review on Mission Control, and the slide made from it. It is about every new business deal, whatever the page is filtered by,
// so the team always looks at the same numbers. The goal is the one in the Hiring plan on Team Bandwidth Management.
const money = (v) => (v >= 999500 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1000)}K`);
const sum = (list, of) => list.reduce((n, x) => n + of(x), 0);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const day = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const midnight = () => new Date().setHours(0, 0, 0, 0);
const DISCUSS = 5;

function review(mem) {
  const open = openDeals(mem).sales, all = allDeals(mem).filter((d) => d.status);
  const moved = Object.fromEntries(['new', 'forward', 'won', 'back'].map((k) => [k, all.filter((d) => d.days < WEEK && moveOf(d) === k)]));
  // The open deals a week ago: what they were at before anything that moved since.
  const before = sum(all.filter((d) => OPEN_STATUSES.includes(d.days < WEEK ? d.from : d.status)), (d) => d.value);
  const pipeline = sum(open, (d) => d.acv);
  const plan = planOf(), signed = signedIn(NOW), left = Math.ceil((quarterDate(NOW + 1) - midnight()) / 864e5);
  const late = (d) => d.close < midnight();
  const closing = (q) => open.filter((d) => !late(d) && d.close >= quarterDate(q) && d.close < quarterDate(q + 1));
  const quarter = (q, done) => { const due = closing(q); return { name: quarterName(q), goal: plan.target(q), signed: done, due, likely: done + sum(due, (d) => d.odds) }; };
  // What to talk about: deals that are past their close date or at risk, the ones worth the most first.
  const discuss = open.map((d) => ({ d, why: [late(d) && 'Past close date', ...d.risks].filter(Boolean) })).filter((x) => x.why.length).sort((a, b) => b.d.acv - a.d.acv);
  const reps = ACCOUNT_OWNERS.map((rep) => { const mine = open.filter((d) => d.owner === rep); return { rep, signed: signed.filter((c) => c.owner === rep).length, quota: plan.quota, deals: mine.length, pipeline: sum(mine, (d) => d.acv), weighted: sum(mine, (d) => d.expected), risk: discuss.filter((x) => x.d.owner === rep).length }; });
  // The year so far, against the goals of its four quarters together.
  const quarters = [0, 1, 2, 3].map((i) => NOW - (NOW % 4) + i);
  const year = { name: Math.floor(NOW / 4), signed: sum(quarters, (q) => signedIn(q).length), goal: sum(quarters, (q) => plan.target(q)) };
  return { year, open, pipeline, change: before ? Math.round(((pipeline - before) / before) * 100) : 0, weighted: sum(open, (d) => d.expected), moved, now: quarter(NOW, signed.length), next: quarter(NOW + 1, 0), left, discuss, reps };
}

const ASK = { 'Past close date': 'What is the new close date?', 'No decision maker': 'Who decides, and when do we meet them?', 'Stuck in stage': 'What is the next step, and by when?', 'Went quiet': 'Who else at the company can we contact?' };
const changeText = (r) => (r.change ? `${r.change > 0 ? 'Up' : 'Down'} ${Math.abs(r.change)}% from last week` : 'Same as last week');
const likelyText = (q) => (q.likely >= 10 ? Math.round(q.likely) : Number(q.likely.toFixed(1)));
const goalText = (r) => (r.now.signed >= r.now.goal ? 'We reached the goal' : `${r.now.goal - r.now.signed} short, with ${plural(r.left, 'day')} left`);
const MOVES = { new: ['New deals', 'entered the pipeline'], forward: ['Moved forward', 'to a later stage'], won: ['Signed', 'became customers'], back: ['Moved back', 'to an earlier stage'] };
const moveLines = (r) => Object.entries(MOVES).map(([k, [name, what]]) => ({ name, what, list: r.moved[k], value: sum(r.moved[k], (d) => d.value) }));

export const weeklyButton = '<button type="button" class="btn dark" data-weekly>Generate Weekly Review Slide in Numbers</button>';

export function weeklyHtml(mem) {
  const r = review(mem);
  const fact = (label, value, note) => `<div><dt>${label}</dt><dd><b>${value}</b><small>${note}</small></dd></div>`;
  return `
      <section class="wr">
        <h2 class="h2">Weekly Review</h2>
        <p class="section-desc">For the Monday meeting: what changed in the last 7 days, whether we will reach the goal, and which deals need help. The filters below don’t change it.</p>
        <dl class="mc-totals" aria-label="This week in numbers">
          ${fact(`Signed in ${r.now.name}`, `${r.now.signed} of ${r.now.goal}`, goalText(r))}
          ${fact(`Signed in ${r.year.name}`, `${r.year.signed} of ${r.year.goal}`, `${Math.round((r.year.signed / r.year.goal) * 100)}% of the goal for the year`)}
          ${fact(`Expected in ${r.next.name}`, `${likelyText(r.next)} of ${r.next.goal}`, `from ${plural(r.next.due.length, 'open deal')} due by then`)}
          ${fact('Open pipeline', money(r.pipeline), changeText(r))}
          ${fact('Weighted', money(r.weighted), 'ACV × chance of signing')}
          ${fact('Need help', plural(r.discuss.length, 'deal'), `At risk or past their close date, worth ${money(sum(r.discuss, (x) => x.d.acv))}`)}
        </dl>
        <div class="wr-two">
          <div><h3>What Changed This Week</h3><div class="table-wrap"><table class="data"><thead><tr><th>Change</th><th class="r">Deals</th><th class="r">Value</th></tr></thead>
            <tbody>${moveLines(r).map((m) => `<tr><td><b>${m.name}</b> <span class="muted">${m.what}</span></td><td class="r">${m.list.length}</td><td class="r">${money(m.value)}</td></tr>`).join('')}</tbody></table></div></div>
          <div><h3>By Rep</h3><div class="table-wrap"><table class="data"><thead><tr><th>Rep</th><th class="r">Signed / quota</th><th class="r">Open deals</th><th class="r">Pipeline</th><th class="r">Weighted</th><th class="r">Need help</th></tr></thead>
            <tbody>${r.reps.map((x) => `<tr><td><b>${x.rep}</b></td><td class="r">${x.signed} / ${x.quota}</td><td class="r">${x.deals}</td><td class="r">${money(x.pipeline)}</td><td class="r">${money(x.weighted)}</td><td class="r">${x.risk}</td></tr>`).join('')}</tbody></table></div></div>
        </div>
        <h3>Deals to Discuss</h3>
        <div class="table-wrap"><table class="data"><thead><tr><th>Company</th><th>Owner</th><th>Stage</th><th class="r">ACV</th><th class="r">Close</th><th>Why</th><th>Question for the meeting</th></tr></thead>
          <tbody>${r.discuss.slice(0, DISCUSS).map(({ d, why }) => `<tr><td><b>${companyLink(d.company)}</b></td><td>${d.owner}</td><td>${d.stage}</td><td class="r">${money(d.acv)}</td><td class="r">${day(d.close)}</td><td>${why.map((w) => `<span class="plg-chip surge">${w}</span>`).join(' ')}</td><td class="wr-ask">${ASK[why[0]]}</td></tr>`).join('') || '<tr><td colspan="7">No deals need help this week.</td></tr>'}</tbody></table></div>
        <p class="mx-foot">Sample data. Expected adds up the chance of signing of every open deal with a close date in that quarter. Change the goal in the Hiring plan on <a href="#revenue-bandwidth-hiring-plan">Team Bandwidth Management</a>.</p>
      </section>`;
}

/* ---------- The slide ---------- */
function slideHtml(r) {
  const big = (label, value, note) => `<div><span>${label}</span><b>${value}</b><small>${note}</small></div>`;
  return `<article class="cb-sheet cb-slide wr-slide"><div class="cb-in">
    <h2>Weekly Review <span>${fmtDate(TODAY)}</span></h2>
    <div class="wr-big">
      ${big(`Signed in ${r.now.name}`, `${r.now.signed} of ${r.now.goal}`, goalText(r))}
      ${big(`Expected in ${r.next.name}`, `${likelyText(r.next)} of ${r.next.goal}`, `From ${plural(r.next.due.length, 'open deal')}`)}
      ${big('Open pipeline', money(r.pipeline), changeText(r))}
      ${big('Weighted', money(r.weighted), 'ACV × chance of signing')}
    </div>
    <div class="wr-cols">
      <section><h3>What Changed This Week</h3><table>${moveLines(r).map((m) => `<tr><td>${m.name}</td><td>${m.list.length}</td><td>${money(m.value)}</td></tr>`).join('')}</table></section>
      <section><h3>Signed Against Quota</h3><table>${r.reps.map((x) => `<tr><td>${x.rep}</td><td>${x.signed} of ${x.quota}</td><td>${money(x.pipeline)} open</td></tr>`).join('')}</table></section>
      <section class="wide"><h3>Deals to Discuss</h3><table>${r.discuss.slice(0, DISCUSS).map(({ d, why }) => `<tr><td>${d.company}</td><td>${d.owner}</td><td>${money(d.acv)}</td><td>${why[0]}</td></tr>`).join('') || '<tr><td>None this week</td></tr>'}</table></section>
    </div>
    <footer><img src="img/extend-logo.png" alt="Extend" /><span>Sample data</span></footer>
  </div></article>`;
}
const csvRows = (r) => [
  ['This week', `Signed in ${r.now.name}`, r.now.signed, `Goal ${r.now.goal}`], ['This week', `Expected in ${r.next.name}`, likelyText(r.next), `Goal ${r.next.goal}`],
  ['This week', 'Open pipeline', r.pipeline, changeText(r)], ['This week', 'Weighted', r.weighted, 'ACV × chance of signing'],
  ...moveLines(r).map((m) => ['What changed', m.name, m.list.length, m.value]),
  ...r.reps.map((x) => ['Signed by rep', x.rep, x.signed, `Quota ${x.quota}`]), ...r.reps.map((x) => ['Open pipeline by rep', x.rep, x.pipeline, plural(x.deals, 'deal')]),
  ...r.discuss.slice(0, DISCUSS).map(({ d, why }) => ['Deals to discuss', d.company, d.acv, `${d.owner}: ${why.join(', ')}`]),
];

export function bindWeekly(el, mem) {
  el.querySelector('[data-weekly]').addEventListener('click', () => {
    const r = review(mem), html = slideHtml(r), name = `Weekly review ${isoDate(TODAY)}`;
    const box = Object.assign(document.createElement('dialog'), { className: 'q-dialog wr-dialog' });
    box.setAttribute('aria-labelledby', 'wr-title');
    box.innerHTML = `
      <div class="wr-head"><h2 id="wr-title">Weekly Review Slide</h2><button type="button" class="btn" data-close>Close</button></div>
      <div class="cb-view">${html}</div>
      <div class="wr-do"><button type="button" class="btn dark" data-pdf>Save as PDF</button><button type="button" class="btn" data-csv>Download for Numbers or Excel</button><small>The second one is a CSV file with every number on the slide.</small></div>`;
    document.body.append(box);
    const on = (attr, fn) => box.querySelector(`[${attr}]`).addEventListener('click', fn);
    on('data-close', () => box.close());
    on('data-pdf', () => printPages(html, '13.333in 7.5in', name));
    on('data-csv', () => downloadCsv(`${name.toLowerCase().replace(/ /g, '-')}.csv`, ['Section', 'What', 'Number', 'Note'], csvRows(r)));
    box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
    box.addEventListener('close', () => box.remove());
    box.showModal();
  });
}
