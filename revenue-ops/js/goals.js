// Workspace goals, on Activity Mapping by Workspaces: what our customers use their workspaces for, compared
// to what the companies on our target list would use one for. A goal that is rarer with our customers than with
// the companies we could sell to is a gap.
// SAMPLE DATA: both sides are made up. The workspaces are the ones in the spreadsheet, and the companies are
// the ones in the Analysis Table in Sales Operations.

import { titleCase } from '../../js/titles.js';
import { RECORDS, GOALS } from './workspaces-data.js';
import { companies } from '../../js/salesPivot.js';

const DESC = {
  'Extract data': 'Pulling structured data out of documents into any schema, such as line items and key fields.',
  'Parse documents': 'Turning unstructured documents into clean context that agents and search can use.',
  'Split files': 'Breaking long files with many documents in them into individual ones.',
  'Classify documents': 'Sorting documents into set categories, so each one goes to the right place.',
  'Verify documents': 'Catching tampering and AI-generated fraud before an agent acts on a document.',
  'Fill forms': 'Finding the fields on a form and filling them in.',
};

const money = (v) => '$' + (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.round(v / 1000) + 'k');
const num = (v) => v.toLocaleString('en-US');
const pct = (v) => `${v.toFixed(v < 10 ? 1 : 0)}%`;
const points = (v) => { const n = Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0); return `${n} ${n === '1.0' ? 'point' : 'points'}`; };
const sum = (list, of) => list.reduce((s, x) => s + of(x), 0);

function goalRows() {
  const all = companies();
  return GOALS.map(([name]) => {
    const list = RECORDS.filter((w) => w.goal === name);
    const timed = list.filter((w) => w.daysToGoal != null);
    const wanted = all.filter((c) => c.goal === name).length;
    const ours = (list.length / RECORDS.length) * 100;
    const market = (wanted / all.length) * 100;
    return {
      name, count: list.length, monthly: sum(list, (w) => w.price), wanted, ours, market, points: ours - market,
      accuracy: sum(list, (w) => w.accuracy) / list.length,
      days: timed.length ? sum(timed, (w) => w.daysToInsights + w.daysToGoal) / timed.length : null,
    };
  }).sort((a, b) => b.monthly - a.monthly);
}

// Where we are above the companies we could sell to, where we are below, and the biggest gap.
function summaryHtml(rows) {
  const above = rows.filter((g) => g.points >= 0).sort((a, b) => b.points - a.points);
  const below = rows.filter((g) => g.points < 0).sort((a, b) => a.points - b.points);
  const low = below[0];
  const box = (title, list, cls) => `
      <div class="ct-box">
        <h3>${titleCase(title)} <span class="ct-n">${list.length} of ${rows.length} goals</span></h3>
        <ul>${list.map((g) => `<li><span>${g.name}</span><b class="${cls}">${g.points < 0 ? '−' : '+'}${points(g.points)}</b></li>`).join('') || '<li>None</li>'}</ul>
      </div>`;
  return `
    <div class="ct-sum" role="group" aria-label="Summary of how we compare with the companies on our target list">
      ${box('More common with our customers', above, 'up')}
      ${box('More common with prospects', below, 'down')}
      ${low ? `<div class="ct-box ct-most">
        <h3>Our Biggest Gap</h3>
        <p class="ct-name">${low.name}</p>
        <p class="ct-gap">${points(low.points)} below</p>
        <p>${pct(low.market)} of the companies on our target list would use us for this, but it is only ${pct(low.ours)} of our workspaces.</p>
      </div>` : ''}
    </div>
    <p class="ct-from ct-how">Points are the difference between each goal’s share of our workspaces and its share of the ${num(companies().length)} companies on our target list.</p>`;
}

function boxHtml(g, widest, total) {
  const bar = (label, v, cls) => `<div class="ct-bar"><span>${label}</span><i aria-hidden="true"><i class="${cls}" style="width:${(v / widest) * 100}%"></i></i><b>${pct(v)}</b></div>`;
  const share = Math.round((g.monthly / total) * 100);
  const under = g.points < 0;
  return `
    <article class="ind-box ws-type">
      <div class="ind-top"><h3>${titleCase(g.name)}</h3></div>
      <p class="ct-desc">${DESC[g.name]}</p>
      <dl class="ind-stats">
        <div><dt>Open workspaces</dt><dd>${num(g.count)}</dd></div>
        <div><dt>Monthly revenue</dt><dd>${money(g.monthly)}</dd></div>
        <div><dt>Average accuracy</dt><dd>${pct(g.accuracy)}</dd></div>
        <div><dt>Typical time to reach the goal</dt><dd>${g.days == null ? 'None yet' : `${Math.round(g.days)} days`}</dd></div>
      </dl>
      <div class="ind-meter" title="Share of monthly revenue">
        <span style="width:${share}%"></span>
      </div>
      <p class="ind-foot">${share}% of monthly revenue</p>
      <div class="ct-market">
        <div class="ct-market-head"><h4>Compared with Prospects</h4><span class="ct-tag${under ? ' under' : ''}">${points(g.points)} ${under ? 'below' : 'above'}</span></div>
        ${bar('Share of our workspaces', g.ours, 'ours')}
        ${bar('Share of prospects', g.market, 'mkt')}
        <p class="ct-from">${num(g.wanted)} companies on our target list would mainly use us for this.</p>
      </div>
    </article>`;
}

export function goalsView() {
  const rows = goalRows();
  const widest = Math.max(...rows.flatMap((g) => [g.ours, g.market]));
  const total = sum(rows, (g) => g.monthly);
  return `
    <section class="card">
      <div class="card-head">
        <div>
          <h2>Workspace Goals</h2>
          <p class="sub">What our customers use their workspaces for, compared to what the companies on our target list would use one for, with the most revenue first</p>
        </div>
      </div>
      ${summaryHtml(rows)}
      <div class="ind-grid">${rows.map((g) => boxHtml(g, widest, total)).join('')}</div>
      <p class="note">Sample data. Each workspace and each company is counted once, under its main goal.</p>
    </section>`;
}
