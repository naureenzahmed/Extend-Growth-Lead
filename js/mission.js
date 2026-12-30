import { TODAY, fitOf, isoDate } from './data.js';
import { ONBOARDING, STATUSES } from './accountStatus.js';
import { OPEN_STATUSES, STUCK_DAYS, WEEK, allDeals, daysBack, moveOf, movedThisWeek } from './deals.js';
import { SALES_STEPS, movesText, stageTable } from './stageTable.js';
import { aeOf } from './team.js';
import { ACV_SIZES, PERSONAS, RENEWAL_ODDS, USES, acvSize, dealTitle, opened } from './missionData.js';
import { openDeals } from './openDeals.js';
import { load } from './store.js';
import { createPeriod, dayNumber } from './period.js';
import { everyAccount } from '../revenue-ops/js/timing-data.js';
import { currentPlan } from '../revenue-ops/js/timing-usage.js';
import { PLAN_NAMES } from '../revenue-ops/js/customer-list.js';
import { dropdown, wireDropdowns } from './dropdown.js';
import { whyHtml } from './why.js';
import { peekOnHover } from './companyPanel.js';

// Mission Control: every open deal, in three tabs. Clicking a column heading sorts by it, and clicking it
// again turns the order around. Clicking a deal opens the company's page, and
// resting the mouse on its name opens the company panel (companyPanel.js).
const TABS = { sales: 'Sales', expansion: 'Expansion', renewals: 'Renewals' };
const NONE = 'none'; // the filter for deals where something is not filled in yet
const STALE_DAYS = 14; // two weeks without anything moving, and the deal is flagged
const PAGE = 25;
const TESTED = 25; // from here on, the testing score is highlighted

const OWNERS = ['Maya', 'Jordan', 'Priya', 'Ken'];
const CONTRACTS = Object.keys(PLAN_NAMES);
const DOT = { 'Demo meeting': 'amber', 'Created account': 'amber', 'API key generated': 'amber', 'Pricing negotiations': 'purple', 'Commitment to pay': 'purple', [ONBOARDING]: 'green' };
// Renewals are with customers, so theirs can also be at the last stage. The other tabs only have open stages.
const stagesOf = (tab) => (tab === 'renewals' ? [...OPEN_STATUSES, ONBOARDING] : OPEN_STATUSES);

// Each column: its heading, what it sorts by, and whether its first click puts the highest first.
// Anything not filled in stays at the bottom, whichever way the list is sorted.
const order = (list) => (value) => (value ? list.indexOf(value) : null);
const COLUMNS = {
  deal: ['Deal', (d) => dealTitle(d), false],
  acv: ['ACV', (d) => d.acv, true],
  plan: ['Current plan', (d) => (d.plan ? CONTRACTS.indexOf(d.plan) : null), true],
  forecast: ['Forecast', (d) => CONTRACTS.indexOf(d.contract), true],
  close: ['Close', (d) => d.close.getTime(), false],
  stage: ['Stage', (d) => STATUSES.indexOf(d.stage), false],
  persona: ['Persona', (d) => d.persona || null, false],
  use: ['Use case', (d) => d.use || null, false],
  testing: ['Testing', (d) => d.testing, true],
  stale: ['Stale', (d) => d.stale, true],
};
const ui = { tab: 'sales', sort: 'acv', down: true, owner: '', stage: '', contract: '', size: '', persona: '', use: '', flag: '', limit: PAGE };

// The time period picks the deals that got to their stage in it. Existing customers have no stage history, so theirs count by
// the last day anything moved. It starts at 60 days, which covers every open deal.
const LAST = isoDate(TODAY);
const period = createPeriod({ storeKey: 'gtm-ops-mission-period', today: LAST, first: '2025-01-01', start: 'd60' });
const inPeriod = (d) => {
  const day = dayNumber(LAST) - (d.status ? d.days : d.stale);
  const [from, to] = period.range().map(dayNumber);
  return day >= from && day <= to;
};

// What needs someone's attention: a close date that has passed, nothing moving for a while, a move this week, or a risk.
// Sales deals moved when they changed stage, and are at risk for the reasons in deals.js. Existing customers have no
// stage history, so theirs moved when anything did, and are at risk when late, stale, or using Extend less.
const midnight = () => new Date().setHours(0, 0, 0, 0);
const isLate = (d) => d.close < midnight();
const isStale = (d) => d.stale >= STALE_DAYS;
const hasMoved = (d) => (d.status ? d.days : d.stale) < WEEK;
const FLAGS = { late: ['past close date', isLate], stale: ['stale', isStale], moved: ['moved this week', hasMoved], risk: ['at risk', (d) => d.risks.length > 0] };
const MOVE_NAMES = { new: 'New deal', forward: 'Moved forward', back: 'Moved back' };
// With one of the last two filters on, each row says why it is there.
const reasonHtml = (d) => (ui.flag === 'risk' ? d.risks.map((x) => `<span class="plg-chip surge">${x}</span>`).join('')
  : ui.flag === 'moved' ? `<span class="plg-chip">${d.status ? `${MOVE_NAMES[moveOf(d)]}, ${shortDate(daysBack(d.days))}` : `Moved ${shortDate(daysBack(d.stale))}`}</span>` : '');

function compare(x, y) {
  const value = COLUMNS[ui.sort][1];
  const [a, b] = [value(x), value(y)];
  if (a === null || b === null) return (a === null) - (b === null) || y.acv - x.acv;
  const by = typeof a === 'string' ? a.localeCompare(b) : a - b;
  return (ui.down ? -by : by) || y.acv - x.acv;
}

const sum = (list, value) => list.reduce((n, d) => n + value(d), 0);
const money = (v) => (v >= 999500 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1000)}K`);
const shortDate = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const quarterOf = (d) => d.getFullYear() * 4 + Math.floor(d.getMonth() / 3);
const thisQuarter = (d) => quarterOf(d.close) === quarterOf(TODAY);
const dash = '<span class="mc-none" aria-label="Not set">—</span>';

function rowHtml(d) {
  return `
    <tr data-co="${d.company}">
      <td><div class="mc-deal"><span class="plg-face sq" style="background:${d.color}" aria-hidden="true">${d.company[0]}</span>
        <div><a class="mc-name" href="#sales-timing-${d.slug}" data-open="${d.slug}">${dealTitle(d)}</a><span>${d.owner}${d.apiKey ? ' · <em class="plg-chip key" title="They created an API key, the strongest sign they want to buy">API key</em>' : ''}</span></div></div></td>
      <td class="mc-acv">${money(d.acv)}</td>
      <td class="mc-forecast">${d.plan ? `<span class="plg-chip ${d.plan}">${PLAN_NAMES[d.plan]}</span>` : '<span class="mc-none">None yet</span>'}</td>
      <td class="mc-forecast"><span class="plg-chip ${d.contract}">${PLAN_NAMES[d.contract]}</span><small>${acvSize(d.acv)}</small></td>
      <td class="mc-close ${thisQuarter(d) ? 'soon' : ''}">${shortDate(d.close)}${isLate(d) ? '<span class="plg-chip surge">Past close date</span>' : ''}</td>
      <td class="mc-stage"><i class="${DOT[d.stage] || ''}"></i>${d.stage}${reasonHtml(d)}</td>
      <td>${d.persona ? `<span class="mc-tag persona">${d.persona}</span>` : dash}</td>
      <td>${d.use ? `<span class="mc-tag extract">${d.use}</span>` : dash}</td>
      <td class="mc-mid"><span class="mc-test ${d.testing >= TESTED ? 'high' : ''}">${d.testing}</span></td>
      <td class="mc-stale ${isStale(d) ? 'old' : ''}" aria-label="${d.stale} days since anything moved">-${d.stale}d</td>
    </tr>`;
}

// The totals of the deals in the list below, so they follow the tab, the time period, every filter and the search.
// The top use case is the one worth the most. The others are the most common, and a tie goes to the one worth more.
function totalsHtml(rows) {
  const top = (of, byValue) => {
    const groups = new Map();
    for (const d of rows) {
      const name = of(d);
      const g = groups.get(name) || { name, n: 0, acv: 0 };
      groups.set(name, { name, n: g.n + 1, acv: g.acv + d.acv });
    }
    return [...groups.values()].sort((a, b) => (byValue ? b.acv - a.acv : b.n - a.n || b.acv - a.acv))[0];
  };
  const deals = (n) => `${n} ${n === 1 ? 'deal' : 'deals'}`;
  const item = (label, value, note) => `<div><dt>${label}</dt><dd><b>${value}</b><small>${note}</small></dd></div>`;
  const common = (label, of) => { const t = top(of); return item(label, t ? t.name : dash, t ? `${t.n} of ${deals(rows.length)}` : 'No deals'); };
  const use = top((d) => d.use || 'Not set', true);
  return `
      <dl class="mc-totals" aria-label="Totals for the deals below">
        ${item('Total ACV', money(sum(rows, (d) => d.acv)), deals(rows.length))}
        ${item('Top use case', use ? use.name : dash, use ? `${money(use.acv)}, ${deals(use.n)}` : 'No deals')}
        ${common('Most common persona', (d) => d.persona || 'Not set')}
        ${common('Most common plan', (d) => PLAN_NAMES[d.plan] || 'None yet')}
        ${common('Most common stage', (d) => d.stage)}
      </dl>`;
}

export function renderMission(el, { search, toast }) {
  opened.slug = '';
  const is = (key, value) => !ui[key] || (ui[key] === NONE ? !value : ui[key] === value);
  const DEALS = Object.fromEntries(Object.entries(openDeals(load())).map(([k, list]) => [k, list.filter(inPeriod)]));
  // The plan each company is on today, the same one as under Billing on its page.
  const accounts = new Map(everyAccount().map((a) => [a.slug, a]));
  for (const d of Object.values(DEALS).flat()) {
    const a = accounts.get(d.slug);
    d.plan = a ? currentPlan(a) : '';
    d.risks ||= [isLate(d) && 'Past close date', isStale(d) && 'Stale', a?.trend === 'down' && 'Usage dropped'].filter(Boolean);
  }
  const matching = DEALS[ui.tab]
    .filter((d) => is('owner', d.owner) && is('stage', d.stage) && is('contract', d.contract) && is('size', acvSize(d.acv)) && is('persona', d.persona) && is('use', d.use)
      && (!search || d.company.toLowerCase().includes(search)));
  const rows = matching.filter((d) => !ui.flag || FLAGS[ui.flag][1](d)).sort(compare);
  const filtered = ['owner', 'stage', 'contract', 'size', 'persona', 'use', 'flag'].some((k) => ui[k]);
  // Signed deals are not open, but they count in the table and in what moved, unless a filter
  // is on that says nothing about them.
  const sales = ui.tab === 'sales';
  const closed = !sales || ['stage', 'persona', 'use', 'flag'].some((k) => ui[k]) ? [] : allDeals(load())
    .filter((d) => !d.open && d.status && inPeriod(d) && is('owner', aeOf(d.a.owner)) && is('contract', fitOf(d.a).key) && is('size', acvSize(d.value)) && (!search || d.a.name.toLowerCase().includes(search)));
  const moved = [...rows.filter(hasMoved), ...movedThisWeek(closed)];
  const risky = rows.filter((d) => d.risks.length).length;
  const how = sales ? movesText(moved) : '';
  const pipelineNote = `${rows.length} open ${rows.length === 1 ? 'deal' : 'deals'}<br />${moved.length} moved this week${how ? `: ${how}` : ''}<br />${risky} ${risky === 1 ? 'deal' : 'deals'} at risk`;
  const steps = sales ? SALES_STEPS.filter((s) => !s.won || closed.length)
    : SALES_STEPS.filter((s) => stagesOf(ui.tab).includes(s.status)).map((s) => ({ ...s, won: false, odds: ui.tab === 'renewals' ? RENEWAL_ODDS : s.odds, has: (d) => d.stage === s.status }));
  const card = (label, value, note, cls = '') => `<div class="mc-card ${cls}"><span>${label}</span><b>${value}</b><small>${note}</small></div>`;
  const menu = (key, label, all, list, none) => dropdown(key, label, [['', all], ...list.map((x) => [x, x]), ...(none ? [[NONE, none]] : [])], ui[key], ui[key]);

  el.innerHTML = `
    <div class="plg mc">
      <h1>Mission Control</h1>
      <p class="mc-count" role="status">${rows.length} active ${rows.length === 1 ? 'deal' : 'deals'}</p>
      ${whyHtml('mission')}
      <div class="mc-cards">
        ${card('Open pipeline', money(sum(rows, (d) => d.acv)), pipelineNote)}
        ${card('Weighted', money(sum(rows, (d) => Math.round(d.acv * d.odds))), 'ACV × chance of signing', 'main-one')}
        ${card('Enterprise', money(sum(rows.filter((d) => d.contract === 'enterprise'), (d) => d.acv)), `${rows.filter((d) => d.contract === 'enterprise').length} expected contracts`)}
        ${card('Closing this quarter', money(sum(rows.filter(thisQuarter), (d) => d.acv)), 'by close date')}
      </div>
      ${period.view()}
      <section class="mc-stages">
        <h2 class="h2">Value by Stage</h2>
        ${stageTable([...rows, ...closed], steps)}
      </section>
      <h2 class="h2 mc-h2">PLG Inbox</h2>
      ${totalsHtml(rows)}
      <div class="tm"><div class="tm-tabs mc-tabs" role="group" aria-label="Kind of deal">
        ${Object.entries(TABS).map(([k, name]) => `<button type="button" data-tab="${k}" class="${ui.tab === k ? 'on' : ''}" aria-pressed="${ui.tab === k}">${name} <span>${DEALS[k].length}</span></button>`).join('')}
      </div></div>
      <div class="mc-flags" role="group" aria-label="Needs attention"><span>Needs attention</span>
        ${Object.entries(FLAGS).map(([k, [name, test]]) => `<button type="button" class="plg-pill ${ui.flag === k ? 'on' : ''}" data-flag="${k}" aria-pressed="${ui.flag === k}">${matching.filter(test).length} ${name}</button>`).join('')}</div>
      <div class="mc-filters">
        ${menu('owner', 'Owner', 'All owners', OWNERS)}
        ${menu('stage', 'Stage', 'All stages', stagesOf(ui.tab))}
        ${dropdown('contract', 'Forecast: contract type', [['', 'All contract types'], ...CONTRACTS.map((k) => [k, PLAN_NAMES[k]])], ui.contract, ui.contract)}
        ${menu('size', 'Forecast: ACV size', 'All ACV sizes', ACV_SIZES.map(([name]) => name))}
        ${menu('persona', 'Persona', 'All personas', PERSONAS)}
        ${menu('use', 'Use case', 'All use cases', USES)}
        ${filtered ? '<button type="button" class="link-btn" data-clear>Clear filters</button>' : ''}
      </div>
      <div class="table-wrap mc-table">
        <table>
          <thead><tr>${Object.entries(COLUMNS).map(([k, [name]]) => {
            const on = ui.sort === k;
            return `<th scope="col" class="mc-h-${k}" ${on ? `aria-sort="${ui.down ? 'descending' : 'ascending'}"` : ''}><button type="button" data-sort="${k}" class="${on ? 'on' : ''}">${name}<i aria-hidden="true">${on ? (ui.down ? '▾' : '▴') : ''}</i></button></th>`;
          }).join('')}</tr></thead>
          <tbody>${rows.slice(0, ui.limit).map(rowHtml).join('') || '<tr><td colspan="10" class="empty-row">No deals match. Try a longer time period or fewer filters.</td></tr>'}</tbody>
        </table>
      </div>
      ${rows.length > ui.limit ? `<button class="btn more" type="button" data-more>Show ${Math.min(PAGE, rows.length - ui.limit)} more</button>` : ''}
      <p class="mx-foot">Sample data. The time period shows the Sales deals that reached their stage in it, and the customer deals where something last moved in it. ACV is what a deal pays in a year. Close dates in this quarter are bold. Stale is the days since anything moved on a deal, and turns red at ${STALE_DAYS}. The Sales tab is every company with an open status on Accounts. Signed clients and the ones we onboard are in the table, but not in the total, because they are already won. A Sales deal moved this week when it changed stage in the last ${WEEK} days, and is at risk when it has been in the same stage for more than ${STUCK_DAYS} days, when the company went quiet, or when it is past the demo meeting and we have no decision maker. Existing customers moved when anything on the deal did, and are at risk when the close date has passed, the deal is stale, or their usage dropped. Current plan is what a company is on today, the same as under Billing on its page, and “None yet” means it has not used any credits. Forecast is the contract we think they will sign and its ACV size. The top use case is the one with the most ACV, and the most common plan is the current one. Weighted is each deal’s ACV times its chance of signing, so for Sales it is the same as expected revenue there.</p>
    </div>`;

  // Redraws, then puts the keyboard and the table back where they were.
  const redraw = (focus) => {
    const left = el.querySelector('.mc-table').scrollLeft;
    renderMission(el, { search, toast });
    el.querySelector('.mc-table').scrollLeft = left;
    if (focus) el.querySelector(focus)?.focus({ preventScroll: true });
  };
  const set = (change, focus) => { Object.assign(ui, { limit: PAGE }, change); redraw(focus); };
  const on = (attr, fn) => el.querySelectorAll(`[${attr}]`).forEach((b) => b.addEventListener('click', () => fn(b.getAttribute(attr))));
  on('data-tab', (tab) => set({ tab, stage: stagesOf(tab).includes(ui.stage) ? ui.stage : '', flag: '' }, `[data-tab="${tab}"]`));
  on('data-sort', (k) => set({ sort: k, down: ui.sort === k ? !ui.down : COLUMNS[k][2] }, `[data-sort="${k}"]`));
  on('data-flag', (k) => set({ flag: ui.flag === k ? '' : k }, `[data-flag="${k}"]`));
  on('data-more', () => { ui.limit += PAGE; redraw(); });
  on('data-clear', () => set({ owner: '', stage: '', contract: '', size: '', persona: '', use: '', flag: '' }, '[data-menu="owner"]'));
  // Only the Deal column opens the panel. The rest of the row is on the way to it.
  peekOnHover(el.querySelector('.mc-table'), (e) => {
    const row = e.target.closest('tr[data-co]');
    return row && e.clientX < row.cells[0].getBoundingClientRect().right ? row.dataset.co : '';
  });
  el.querySelectorAll('a[data-open]').forEach((a) => a.addEventListener('click', () => { opened.slug = a.dataset.open; }));
  period.bind(el, () => set({}, '.pd [data-preset].dark, .pd [data-open="from"]'));
  wireDropdowns(el, (key, value) => set({ [key]: value }, `[data-menu="${key}"]`));
}
