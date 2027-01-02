import { ACCOUNT_OWNERS } from './team.js';
import { SIZES, STAGES, TODAY, bestContact, fmtDate, isoDate } from './data.js';
import { COMMITMENT, MEETING, ONBOARDING, PRICING, STATUSES, WON } from './accountStatus.js';
import { OPEN_STATUSES, STALE_DAYS, STUCK_DAYS, WEEK, daysBack, moveOf, movedThisWeek } from './deals.js';
import { SALES_STEPS, movesText, stageTable } from './stageTable.js';
import { ACV_SIZES, PERSONAS, RENEWAL_ODDS, acvSize, dealTitle, opened } from './missionData.js';
import { openDeals, otherCompanies } from './openDeals.js';
import { USE_CASES } from './salesPivot.js';
import { PIPELINE, isLateStage } from './pipelineStatus.js';
import { load, save } from './store.js';
import { createPeriod, dayNumber } from './period.js';
import { everyAccount } from '../revenue-ops/js/timing-data.js';
import { currentPlan } from '../revenue-ops/js/timing-usage.js';
import { PLAN_NAMES } from '../revenue-ops/js/customer-list.js';
import { dropdown, wireDropdowns } from './dropdown.js';
import { whyHtml } from './why.js';
import { peekOnHover } from './companyPanel.js';
import { bindRoles, committeePills, coverage, needsEnrichment } from './accounts.js';
import { openEnrich } from './enrichDialog.js';
import { activityText, downloadCsv, historyHtml, historyShort, stageHtml } from './shared.js';
import { actionsHtml, bindActions, isSnoozed } from './leadActions.js';
import { fromIso } from './queueDialogs.js';
import { analyticsBox, bindAnalytics } from './analytics.js';
import { leadFor } from './companies.js';
import { bindWeekly, weeklyButton, weeklyHtml } from './weekly.js';
import { mqlLeads } from './history.js';
import { funnelView } from './funnel.js';
import { buyingSignalsView } from './leadSteps.js';
import { PRIORITIES, buyingFits, buyingOptions, howText } from './buyingSignals.js';
import { buyingCell, buyingOf, buyingText, byBuying, rankTable } from './buying.js';
import { LAST_DAY, between, demand, ours, quarterStart } from './demand.js';
import { fullPanel } from '../revenue-ops/js/full-panel.js'; // last, as it needs the ones above loaded first

// Mission Control: every open deal, in three tabs. Clicking a column heading sorts by it, and clicking it
// again turns the order around. Clicking a deal opens the company's page, and
// resting the mouse on its name opens the company panel (companyPanel.js).
const TABS = { sales: 'Sales', expansion: 'Expansion', renewals: 'Renewals' };
const NONE = 'none'; // the filter for deals where something is not filled in yet
const PAGE = 25;
const TESTED = 25; // from here on, the testing score is highlighted

const CONTRACTS = Object.keys(PLAN_NAMES);
const DOT = { [MEETING]: 'amber', [PRICING]: 'purple', [COMMITMENT]: 'purple', [ONBOARDING]: 'green' };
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
  close: ['Close', (d) => d.close?.getTime() ?? null, false],
  stage: ['Stage', (d) => (d.stage ? STATUSES.indexOf(d.stage) : null), false],
  buying: ['Buying signal', (d) => d.buying.points || null, true],
  persona: ['Persona', (d) => d.persona || null, false],
  use: ['Use case', (d) => d.use || null, false],
  testing: ['Testing', (d) => d.testing, true],
  stale: ['Stale', (d) => d.stale, true],
  // The rest are about the company. Interest is how warm it is, as Stage is the one of the deal.
  area: ['Industry', (d) => d.lead.area || null, false],
  people: ['Company size', (d) => SIZES.indexOf(d.lead.size), true],
  interest: ['Interest', (d) => d.lead.points, true],
  why: ['Why now', (d) => d.lead.apiKey ?? d.lead.activity?.daysAgo ?? null, false],
  contact: ['Best contact', (d) => bestContact(d.lead)?.name || null, false],
  committee: ['Buying Committee', (d) => coverage(d.lead), true],
  history: ['History', (d) => d.lead.history?.furthest || null, false],
};
const chat = { chat: [], draft: '' }; // Pull analytics
// The filters, all off. pipeline is the pipeline status (pipelineStatus.js), and without one the Sales tab has the open deals. The last
// row is about the company: its industry, size (people) and recent activity.
const NO_FILTERS = {
  pipeline: '', owner: '', stage: '', contract: '', size: '', persona: '', use: '', flag: '', buying: '',
  area: '', people: '', engagement: '',
};
const ui = { tab: 'sales', sort: 'acv', down: true, limit: PAGE, ...NO_FILTERS };
const ENGAGEMENT = { active: 'Active in 30 days', quiet: 'No recent activity' };
// A customer's visits to our website count as activity, since we have no emails with them here.
const isActive = (lead) => Boolean(lead.activity || (lead.customer && lead.visits));
const fitsCompany = (lead) => (!ui.area || lead.area === ui.area) && (!ui.people || lead.size === ui.people)
  && (!ui.engagement || (ui.engagement === 'active') === isActive(lead));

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
// None of it is about companies without an open deal, which are idle, except that a deal can be signed this week.
const isLate = (d) => !d.idle && d.close < midnight();
const isStale = (d) => !d.idle && d.stale >= STALE_DAYS;
const hasMoved = (d) => (d.status || d.idle ? d.days : d.stale) < WEEK;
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
const thisQuarter = (d) => Boolean(d.close) &&  quarterOf(d.close) === quarterOf(TODAY);
const dash = '<span class="mc-none" aria-label="Not set">—</span>';

// Why now, or for a customer with nothing newer, their visits to our website.
const whyNow = (lead) => activityText(lead) || (lead.customer && lead.visits ? `${lead.visits} website ${lead.visits === 1 ? 'visit' : 'visits'}, last on ${fmtDate(lead.lastVisit)}` : 'None yet');
// A snoozed company stays in the table, so the totals never leave out a deal.
function enrollment(lead, mem) {
  if (isSnoozed(mem, lead.id)) return `<span class="done-note">Snoozed${mem.snoozed[lead.id].includes('-') ? ` until ${fmtDate(fromIso(mem.snoozed[lead.id]))}` : ''}</span> <button class="link-btn" type="button" data-wake="${lead.id}">Bring it back</button>`;
  const p = bestContact(lead);
  return p ? actionsHtml(lead, p, mem, { small: true }) : dash;
}

// The stage of a Sales deal can be changed here, for every page. Existing customers have no stage of their own to change.
const stageCell = (d) => `<i class="${DOT[d.stage] || ''}"></i>${d.account
  ? `<select class="select mini" data-stage="${d.lead.id}" aria-label="Stage of ${d.company}">${['', ...STATUSES].map((s) => `<option value="${s}" ${s === d.stage ? 'selected' : ''}>${s || 'No stage'}</option>`).join('')}</select>` : d.stage}`;

function rowHtml(d, mem) {
  const { lead } = d;
  const p = bestContact(lead);
  return `
    <tr data-co="${d.company}">
      <td><div class="mc-deal"><span class="plg-face sq" style="background:${d.color}" aria-hidden="true">${d.company[0]}</span>
        <div><a class="mc-name" href="#sales-timing-${d.slug}" data-open="${d.slug}">${dealTitle(d)}</a><span>${d.owner}${d.apiKey ? ' · <em class="plg-chip key" title="They created an API key, one of the strongest signs they want to buy">API key</em>' : ''}</span>${lead.domain ? `<span>${lead.domain}</span>` : ''}</div></div></td>
      <td class="mc-acv">${money(d.acv)}</td>
      <td class="mc-forecast">${d.plan ? `<span class="plg-chip ${d.plan}">${PLAN_NAMES[d.plan]}</span>` : '<span class="mc-none">None yet</span>'}</td>
      <td class="mc-forecast"><span class="plg-chip ${d.contract}">${PLAN_NAMES[d.contract]}</span><small>${acvSize(d.acv)}</small></td>
      <td class="mc-close ${thisQuarter(d) ? 'soon' : ''}">${d.close ? shortDate(d.close) : dash}${isLate(d) ? '<span class="plg-chip surge">Past close date</span>' : ''}</td>
      <td class="mc-stage">${stageCell(d)}${reasonHtml(d)}</td>
      <td class="mc-buying">${buyingCell(d.buying)}</td>
      <td>${d.persona ? `<span class="mc-tag persona">${d.persona}</span>` : dash}</td>
      <td>${d.use ? `<span class="mc-tag extract">${d.use}</span>` : dash}</td>
      <td class="mc-mid"><span class="mc-test ${d.testing >= TESTED ? 'high' : ''}">${d.testing}</span></td>
      <td class="mc-stale ${isStale(d) ? 'old' : ''}" ${d.stale === null ? `>${dash}` : `aria-label="${d.stale} days since anything moved">-${d.stale}d`}</td>
      <td>${lead.area || dash}</td>
      <td>${lead.size} people</td>
      <td>${stageHtml(lead)}</td>
      <td class="mc-why">${whyNow(lead)}</td>
      <td>${p ? `<span class="co"><b>${p.name}</b><span>${p.title}${p.fallback ? ' <span class="role fallback">Fallback</span>' : ''}</span></span>` : dash}</td>
      <td>${committeePills(lead)}</td>
      <td>${historyHtml(lead)}</td>
      <td><div class="actions">${enrollment(lead, mem)}</div></td>
    </tr>`;
}

// Companies without a deal are called companies, and signed ones deals.
const noDeals = () => ['untouched', 'call'].includes(ui.pipeline);
const noun = (n) => (noDeals() ? (n === 1 ? 'company' : 'companies') : n === 1 ? 'deal' : 'deals');
const nounFor = (n) => `${n.toLocaleString('en-US')} ${noun(n)}`;

// For links from other pages: every open deal, whatever was filtered last.
export function goToDeals() {
  Object.assign(ui, NO_FILTERS, { tab: 'sales', limit: PAGE });
  location.hash = '#sales-mission';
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
  const deals = (n) => nounFor(n);
  const item = (label, value, note) => `<div><dt>${label}</dt><dd><b>${value}</b><small>${note}</small></dd></div>`;
  const common = (label, of) => { const t = top(of); return item(label, t ? t.name : dash, t ? `${t.n} of ${deals(rows.length)}` : `No ${noun(0)}`); };
  const use = top((d) => d.use || 'Not set', true);
  return `
      <dl class="mc-totals" aria-label="Totals for the table below">
        ${item('Total ACV', money(sum(rows, (d) => d.acv)), deals(rows.length))}
        ${item('Top use case', use ? use.name : dash, use ? `${money(use.acv)}, ${deals(use.n)}` : `No ${noun(0)}`)}
        ${common('Most common persona', (d) => d.persona || 'Not set')}
        ${common('Most common plan', (d) => PLAN_NAMES[d.plan] || 'None yet')}
        ${common('Most common stage', (d) => d.stage || 'No stage')}
      </dl>`;
}

// The open deals that are the most ready to buy, whatever the page is filtered by.
const READY = 5;
function buyingSection(deals, accounts) {
  const ranked = deals.map((d) => ({ name: d.company, owner: d.owner, more: `${d.stage}, ${money(d.acv)}`, b: buyingOf(accounts.get(d.slug)) })).filter((x) => x.b.level).sort((x, y) => byBuying(x.b, y.b));
  const n = (level) => ranked.filter((x) => x.b.level === level).length;
  return `
      <section class="wr">
        <h2 class="h2">Buying Signals</h2>
        <p class="section-desc">The open deals most ready to buy, ranked by priority: ${Object.keys(PRIORITIES).map((p) => `${n(p)} ${p.toLowerCase()}`).join(', ')}. The filters below don’t change it.</p>
        ${rankTable(ranked.slice(0, READY), 'Stage and ACV', 'No open deals have a buying signal from the last 30 days.')}
        <p class="mx-foot">Sample data. ${howText} See what each signal is worth on <a href="#sales-process-buying-signal-benchmarks">Deal Process and Logs of Tests</a>. To rank every deal, sort the table below by Buying signal.</p>
      </section>`;
}

export function renderMission(el, { search, toast }) {
  opened.slug = '';
  const mem = load();
  const is = (key, value) => !ui[key] || (ui[key] === NONE ? !value : ui[key] === value);
  const everyDeal = openDeals(mem);
  const others = otherCompanies(mem);
  const DEALS = Object.fromEntries(Object.entries(everyDeal).map(([k, list]) => [k, list.filter(inPeriod)]));
  // The plan each company is on today, the same one as under Billing on its page.
  const accounts = new Map();
  for (const a of everyAccount()) { accounts.set(a.slug, a); if (a.account) accounts.set(a.account, a); }
  for (const d of [...Object.values(DEALS).flat(), ...others]) {
    const a = accounts.get(d.idle ? d.account : d.slug);
    if (d.idle) { d.slug = a.slug; d.testing = a.points; } // the testing score in the Timing Engine
    d.plan = a ? currentPlan(a) : '';
    d.buying = buyingOf(a || { name: d.company, signals: [] }); // the same as in the Timing Engine
    d.lead = d.account || leadFor(a); // who to talk to there and why now, the same as on its page
    d.risks ||= [isLate(d) && 'Past close date', isStale(d) && 'Stale', a?.trend === 'down' && 'Usage dropped'].filter(Boolean);
  }
  // Every filter except the ones about the stage: the stage itself, the pipeline status and what needs attention.
  const fits = (d) => is('owner', d.owner) && is('contract', d.contract) && is('size', acvSize(d.acv)) && is('persona', d.persona) && is('use', d.use) && (!ui.buying || buyingFits(d.buying, ui.buying)) && fitsCompany(d.lead)
    && (!search || d.company.toLowerCase().includes(search));
  const inGroup = (status) => !ui.pipeline || (ui.pipeline === 'won' ? WON.includes(status) : OPEN_STATUSES.includes(status) && ui.pipeline === (isLateStage(status) ? 'late' : 'early'));
  const listed = ['', 'early', 'late'].includes(ui.pipeline) ? DEALS[ui.tab].filter((d) => inGroup(d.stage))
    : others.filter((d) => d.pipeline === ui.pipeline && (d.pipeline !== 'won' || inPeriod(d)));
  const matching = listed.filter((d) => is('stage', d.stage) && fits(d));
  const rows = matching.filter((d) => !ui.flag || FLAGS[ui.flag][1](d)).sort(compare);
  const filtered = Object.keys(NO_FILTERS).some((k) => ui[k]);
  const areas = [...new Set(listed.map((d) => d.lead.area).concat(ui.area))].filter(Boolean).sort();
  // Signed deals are not open, but they count in the table and in what moved, unless a filter
  // is on that says nothing about them.
  const sales = ui.tab === 'sales';
  const signed = others.filter((d) => d.pipeline === 'won');
  const openRows = rows.filter((d) => !d.idle);
  const closed = ui.pipeline === 'won' ? rows : !sales || ['pipeline', 'stage', 'persona', 'use', 'flag', 'buying'].some((k) => ui[k]) ? [] : signed.filter((d) => inPeriod(d) && fits(d));
  // For the change from past month: every deal that matches, now or a month ago. What needs attention is only known for today.
  const history = sales && !ui.flag && !ui.buying && !noDeals() && ui.pipeline !== 'lost' && {
    deals: [...everyDeal.sales.map((d) => ({ ...d, lead: d.account })), ...others.filter((d) => d.days !== undefined)].filter(fits),
    shows: (status) => is('stage', status) && inGroup(status),
  };
  const moved = [...openRows.filter(hasMoved), ...movedThisWeek(closed)];
  const late = openRows.filter(isLate);
  const risky = openRows.filter((d) => d.risks.length).length;
  const how = sales ? movesText(moved) : '';
  const pipelineNote = `${openRows.length} open ${openRows.length === 1 ? 'deal' : 'deals'}<br />${moved.length} moved this week${how ? `: ${how}` : ''}<br />${risky} ${risky === 1 ? 'deal' : 'deals'} at risk`;
  const steps = sales ? SALES_STEPS.filter((s) => !s.won || closed.length)
    : SALES_STEPS.filter((s) => stagesOf(ui.tab).includes(s.status)).map((s) => ({ ...s, won: false, odds: ui.tab === 'renewals' ? RENEWAL_ODDS : s.odds, has: (d) => d.stage === s.status }));
  const card = (label, value, note, cls = '') => `<div class="mc-card ${cls}"><span>${label}</span><b>${value}</b><small>${note}</small></div>`;
  // The same numbers as on Marketing Performance, for the quarter to date, whatever deals are shown below.
  const asked = demand();
  const [keys, demos] = [asked.keys, asked.demos].map((list) => between(list, quarterStart(), LAST_DAY));
  const menu = (key, label, all, list, none) => dropdown(key, label, [['', all], ...list.map((x) => [x, x]), ...(none ? [[NONE, none]] : [])], ui[key], ui[key]);

  el.innerHTML = `
    <div class="plg mc">
      <div class="wr-top"><h1>Mission Control</h1>${weeklyButton}</div>
      <p class="mc-count" role="status">${ui.pipeline ? `${nounFor(rows.length)} · ${PIPELINE[ui.pipeline]}` : `${rows.length} active ${noun(rows.length)}`}</p>
      ${whyHtml('mission')}
      <div class="mc-cards">
        ${card('Open pipeline', money(sum(openRows, (d) => d.acv)), pipelineNote)}
        ${card('Weighted', money(sum(openRows, (d) => Math.round(d.acv * d.odds))), 'ACV × chance of signing', 'main-one')}
        ${card('Enterprise', money(sum(openRows.filter((d) => d.contract === 'enterprise'), (d) => d.acv)), `${openRows.filter((d) => d.contract === 'enterprise').length} expected contracts`)}
        ${card('Closing this quarter', money(sum(openRows.filter((d) => thisQuarter(d) && !isLate(d)), (d) => d.acv)), `by close date${late.length ? `<br />${late.length} more, worth ${money(sum(late, (d) => d.acv))}, past ${late.length === 1 ? 'its' : 'their'} close date` : ''}`)}
        ${card('API keys created', keys.length.toLocaleString('en-US'), `this quarter<br />${ours(keys).length} from marketing`)}
        ${card('Inbound demo requests', demos.length.toLocaleString('en-US'), `this quarter<br />${ours(demos).length} from marketing`)}
      </div>
      ${weeklyHtml(mem)}
      ${buyingSection(everyDeal.sales, accounts)}
      ${period.view()}
      <section class="mc-stages">
        <h2 class="h2">Value by Stage</h2>
        ${stageTable([...openRows, ...closed], steps, history)}
      </section>
      <h2 class="h2 mc-h2">Account Analytics</h2>
      ${totalsHtml(rows)}
      <div class="tm"><div class="tm-tabs mc-tabs" role="group" aria-label="Kind of deal">
        ${Object.entries(TABS).map(([k, name]) => `<button type="button" data-tab="${k}" class="${ui.tab === k ? 'on' : ''}" aria-pressed="${ui.tab === k}">${name} <span>${DEALS[k].length}</span></button>`).join('')}
      </div></div>
      <div class="mc-flags" role="group" aria-label="Needs attention"><span>Needs attention</span>
        ${Object.entries(FLAGS).map(([k, [name, test]]) => `<button type="button" class="plg-pill ${ui.flag === k ? 'on' : ''}" data-flag="${k}" aria-pressed="${ui.flag === k}">${matching.filter(test).length} ${name}</button>`).join('')}</div>
      <div class="mc-filters">
        ${sales ? dropdown('pipeline', 'Pipeline status', [['', 'All open deals'], ...Object.entries(PIPELINE)], ui.pipeline, ui.pipeline) : ''}
        ${menu('owner', 'Owner', 'All owners', ACCOUNT_OWNERS)}
        ${menu('stage', 'Stage', 'All stages', stagesOf(ui.tab))}
        ${dropdown('contract', 'Forecast: contract type', [['', 'All contract types'], ...CONTRACTS.map((k) => [k, PLAN_NAMES[k]])], ui.contract, ui.contract)}
        ${menu('size', 'Forecast: ACV size', 'All ACV sizes', ACV_SIZES.map(([name]) => name))}
        ${menu('persona', 'Persona', 'All personas', PERSONAS)}
        ${menu('use', 'Use case', 'All use cases', USE_CASES)}
        ${dropdown('buying', 'Buying signals', buyingOptions, ui.buying, ui.buying)}
        ${menu('area', 'Industry', 'All industries', areas)}
        ${dropdown('people', 'Company size', [['', 'All company sizes'], ...SIZES.map((s) => [s, `${s} people`])], ui.people, ui.people)}
        ${dropdown('engagement', 'Recent activity', [['', 'Any activity'], ...Object.entries(ENGAGEMENT)], ui.engagement, ui.engagement)}
        ${filtered ? '<button type="button" class="link-btn" data-clear>Clear filters</button>' : ''}
        <span class="mc-do"><button type="button" class="btn" data-export>Export CSV</button><button type="button" class="btn dark" data-enrich ${rows.length ? '' : 'disabled'}>Enrich</button></span>
      </div>
      ${analyticsBox(chat)}
      <div class="table-wrap mc-table">
        <table>
          <thead><tr>${Object.entries(COLUMNS).map(([k, [name]]) => {
            const on = ui.sort === k;
            return `<th scope="col" class="mc-h-${k}" ${on ? `aria-sort="${ui.down ? 'descending' : 'ascending'}"` : ''}><button type="button" data-sort="${k}" class="${on ? 'on' : ''}">${name}<i aria-hidden="true">${on ? (ui.down ? '▾' : '▴') : ''}</i></button></th>`;
          }).join('')}<th scope="col" class="mc-h-enroll">Enrollment</th></tr></thead>
          <tbody>${rows.slice(0, ui.limit).map((d) => rowHtml(d, mem)).join('') || '<tr><td colspan="20" class="empty-row">No ${noun(0)} match. Try a longer time period or fewer filters.</td></tr>'}</tbody>
        </table>
      </div>
      ${rows.length > ui.limit ? `<button class="btn more" type="button" data-more>Show ${Math.min(PAGE, rows.length - ui.limit)} more</button>` : ''}
      <p class="mx-foot">Sample data. The time period shows the Sales deals that reached their stage in it, and the customer deals where something last moved in it. ACV is what a deal pays in a year. Close dates in this quarter are bold. Stale is the days since anything moved on a deal, and turns red at ${STALE_DAYS}. The Sales tab starts with every open deal. Pipeline status puts every company with at least one contact in one group. No outreach done means nobody there was emailed or messaged. Need to call outbound means we wrote to them, but there is no deal yet. In pipeline is an open deal up to First meeting and demo booked, and late stage is one at Pricing discussions and negotiations or Commitment to purchase. Closed won deal is signed, and lost pipeline is a past deal that did not close. For companies without a deal, ACV is what they would pay us, and the time period does not apply. In Value by Stage, “Total still open” is the open pipeline at the top of the page. The last row also adds signed clients and the ones we onboard. Change from past month compares the first-year value at each stage with 30 days ago. It counts every deal that matches the filters, whatever the time period, and assumes a deal that moved since then was at the stage it came from. “New” means there was nothing at that stage. Existing customers have no stage history, so theirs says N/A. A Sales deal moved this week when it changed stage in the last ${WEEK} days, and is at risk when it has been in the same stage for more than ${STUCK_DAYS} days, when the company went quiet, or when it is at pricing or later and we have no decision maker. Existing customers moved when anything on the deal did, and are at risk when the close date has passed, the deal is stale, or their usage dropped. Pull analytics answers from the companies in the table. Use case is what they would mainly use Extend for, by the names on the Pricing Calculator. Interest is how warm a company is, with its points. Click a role in the Buying Committee to see who it is. A dashed outline means nobody has been found yet. A snoozed company stays in the table. Changing the stage of a Sales deal moves it to another pipeline status when it is signed or has no stage. Picking a stage for a company without a deal makes it one. Export CSV has everything that matches the filters. Current plan is what a company is on today, the same as under Billing on its page, and “None yet” means it has not used any credits. Forecast is the contract we think they will sign and its ACV size. The top use case is the one with the most ACV, and the most common plan is the current one. Weighted is each deal’s ACV times its chance of signing, so for Sales it is the same as expected revenue there.</p>

      <section class="mc-more">
        <h2 class="h2">How Deals Move from Stage to Stage</h2>
        <p class="section-desc">From Outreach sent on: the percentage of companies that move from each stage to the next, and where we win and lose the most.</p>
        ${funnelView(mqlLeads(), mem)}
      </section>
      <section class="mc-more">
        <h2 class="h2">Buying Signals That Lead to Meetings</h2>
        <p class="section-desc">What companies did that shows they may be ready to buy, and how many of them booked a first meeting and demo.</p>
        ${buyingSignalsView(mqlLeads(), mem)}
      </section>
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
  on('data-tab', (tab) => set({ tab, pipeline: '', stage: stagesOf(tab).includes(ui.stage) ? ui.stage : '', flag: '', area: DEALS[tab].some((d) => d.lead.area === ui.area) ? ui.area : '' }, `[data-tab="${tab}"]`));
  on('data-sort', (k) => set({ sort: k, down: ui.sort === k ? !ui.down : COLUMNS[k][2] }, `[data-sort="${k}"]`));
  on('data-flag', (k) => set({ flag: ui.flag === k ? '' : k }, `[data-flag="${k}"]`));
  on('data-more', () => { ui.limit += PAGE; redraw(); });
  on('data-clear', () => set(NO_FILTERS, `[data-menu="${sales ? 'pipeline' : 'owner'}"]`));
  // Clicking anywhere on a row opens the company, except on something with a click of its own.
  el.querySelectorAll('.mc-table tr[data-co]').forEach((r) => r.addEventListener('click', (e) => {
    if (!e.target.closest('a, button, select') && !getSelection().toString()) r.querySelector('.mc-name').click();
  }));
  el.querySelectorAll('[data-stage]').forEach((s) => s.addEventListener('change', () => {
    const d = rows.find((x) => x.lead.id === s.dataset.stage);
    mem.status = { ...mem.status, [d.lead.id]: s.value };
    save(mem);
    toast(s.value ? `${d.company} moved to ${s.value}` : `${d.company} has no stage, so it is no longer a deal`);
    redraw(`[data-stage="${d.lead.id}"]`);
  }));
  on('data-export', () => downloadCsv(`mission-control-${ui.tab}.csv`,
    ['Deal', 'Company', 'Domain', 'Pipeline status', 'Owner', 'Industry', 'Company size', 'ACV', 'Current plan', 'Forecast', 'ACV size', 'Close', 'Stage', 'Buying priority', 'Buying signals', 'Persona', 'Use case', 'Testing', 'Days stale', 'Risks', 'Interest', 'Points', 'Why now', 'Best contact', 'Title', 'Buying Committee roles filled', 'History'],
    rows.map((d) => {
      const { lead } = d, p = bestContact(lead);
      return [dealTitle(d), d.company, lead.domain, sales ? PIPELINE[d.pipeline || (isLateStage(d.stage) ? 'late' : 'early')] : '', d.owner, lead.area, lead.size, d.acv, PLAN_NAMES[d.plan] || 'None yet', PLAN_NAMES[d.contract], acvSize(d.acv), d.close ? isoDate(d.close) : '', d.stage, d.buying.level || 'None', buyingText(d.buying), d.persona, d.use, d.testing, d.stale, d.risks.join(', '),
        lead.stage, lead.points, whyNow(lead), p?.name, p?.title, `${coverage(lead)} of 3`, lead.history ? `${historyShort(lead.history)}, ${lead.history.furthest}` : ''];
    })));
  // Enrich works on the companies in the table, as filtered.
  on('data-enrich', () => {
    const leads = [...new Set(rows.map((d) => d.lead))];
    openEnrich([
      { key: 'gaps', label: 'Warm accounts with information gaps', accounts: leads.filter(needsEnrichment) },
      { key: 'shown', label: 'The companies shown on the page', accounts: leads.slice(0, ui.limit) },
      { key: 'all', label: `Every company in ${TABS[ui.tab]}${filtered || search ? ', as filtered' : ''}`, accounts: leads },
    ], (s) => toast(`${s.found.toLocaleString()} new details for ${s.accounts.toLocaleString()} ${s.accounts === 1 ? 'account' : 'accounts'} added to HubSpot (sample data, nothing sent)`));
  });
  bindRoles(el, { mem, toast, redraw: () => redraw() });
  bindActions(el, { mem, toast, redraw: () => redraw(), personFor: bestContact, doneText: (a) => `${a.name} marked done` });
  on('data-wake', (id) => { delete mem.snoozed[id]; save(mem); redraw(); });
  const stageAt = new Map(rows.map((d) => [d.lead.id, d.stage]));
  bindAnalytics(el, chat, {
    accounts: rows.map((d) => d.lead), from: 'in the table below', redraw: () => redraw(),
    groups: {
      stage: { words: /\bstages?\b|\bsales cycle\b|\bfunnel\b/, name: 'deal stage', list: STATUSES, of: (a) => stageAt.get(a.id), ordered: true },
      interest: { words: /\binterest(ed)?\b/, name: 'interest', list: [...STAGES].reverse(), of: (a) => a.stage, ordered: true },
    },
  });
  // Resting the mouse on a company's row opens its panel on the right, with what is on its full page.
  peekOnHover(el.querySelector('.mc-table'), (row) => row.dataset.co, fullPanel(toast, { changed: () => redraw(), mission: true }));
  el.querySelectorAll('a[data-open]').forEach((a) => a.addEventListener('click', () => { opened.slug = a.dataset.open; }));
  bindWeekly(el, mem);
  period.bind(el, () => set({}, '.pd [data-preset].dark, .pd [data-open="from"]'));
  wireDropdowns(el, (key, value) => set({ [key]: value, ...(key === 'pipeline' && { stage: '' }), ...(key === 'stage' && { pipeline: '' }) }, // a stage is in only one pipeline status
    `[data-menu="${key}"]`));
}
