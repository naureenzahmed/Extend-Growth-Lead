import { dropdown, wireDropdowns } from './dropdown.js';
import { whyHtml } from './why.js';
import { HEARD, LAST_DAY, between, demand, ours, quarterStart } from './demand.js';
import { TODAY, bestContact } from './data.js';
import { dayNumber } from './period.js';
import { localIso, openDialog } from './queueDialogs.js';
import { companyLink } from './companyPanel.js';
import { leadFor } from './companies.js';
import { stageHtml } from './shared.js';
import { everyAccount } from '../revenue-ops/js/timing-data.js';

// Marketing Performance: how marketing is doing against the quarter's goals, month by month, the funnel, and where signups come from.
// Every number is counted from the records of Sales Operations (demand.js), so the pages always match. SAMPLE DATA.
// ASSUMPTION: the goals of a quarter. Edit them here.
const GOALS = { customers: 8, pipeline: 3000000 };
// PLACEHOLDER: opens HubSpot itself. Put the address of our own list of signups here once HubSpot is connected.
const HUBSPOT = 'https://app.hubspot.com/';
const MONTHS = 3; // how many months the funnel charts show, with this one last

const dayOf = (y, m, d) => dayNumber(localIso(new Date(y, m, d)));
const dateAt = (day) => new Date(day * 864e5 + 432e5);
const short = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const monthName = (d) => d.toLocaleDateString('en-US', { month: 'short' });
const total = (list) => list.reduce((sum, x) => sum + x.value, 0);
const int = (n) => Math.round(n).toLocaleString('en-US');
const brief = (v) => (v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1000)}K`);
const ratio = (a, b) => (b ? `${((a / b) * 100).toFixed(1)}%` : 'N/A');

const FUNNEL = {
  visits: { name: 'Website visitors', note: 'Visits from companies we know, as on Landing Page Interactions' },
  signups: { name: 'Signups', note: '' },
  keys: { name: 'API keys created', note: 'From marketing' },
  demos: { name: 'Inbound demo requests', note: 'From marketing' },
};

// The months a chart shows: the first and last day of each, and the same days of the month before. This month only counts up to today.
function monthAt(offset) {
  const [y, m] = [TODAY.getFullYear(), TODAY.getMonth() + offset];
  const from = dayOf(y, m, 1), end = dayOf(y, m + 1, 0), to = Math.min(end, LAST_DAY);
  const before = dayOf(y, m - 1, 1), beforeEnd = dayOf(y, m, 0);
  return { name: monthName(new Date(y, m, 1)), from, to, soFar: to < end, future: from > LAST_DAY, last: monthName(new Date(y, m - 1, 1)), before: [before, to === end ? beforeEnd : Math.min(beforeEnd, before + to - from)] };
}
const growth = (list, month) => { const now = between(list, month.from, month.to).length, was = between(list, ...month.before).length; return was ? now / was - 1 : null; };
const growthText = (g) => (g === null ? 'N/A' : `${g > 0 ? '+' : g < 0 ? '−' : ''}${Math.abs(Math.round(g * 100))}%`);
const tone = (g) => (g > 0 ? 'up' : g < 0 ? 'down' : '');

// Everything on the page, as of now.
function snapshot() {
  const d = demand();
  const lists = { visits: d.visits, signups: d.signups, keys: ours(d.keys), demos: ours(d.demos), customers: d.customers, pipeline: ours(d.pipeline) };
  const first = quarterStart(), q = Math.floor(TODAY.getMonth() / 3);
  const next = dayOf(TODAY.getFullYear(), q * 3 + 3, 1);
  const monday = LAST_DAY - ((TODAY.getDay() + 6) % 7);
  const within = (from, to) => Object.fromEntries(Object.entries(lists).map(([k, list]) => [k, between(list, from, to)]));
  const quarter = within(first, LAST_DAY), week = within(monday - 7, monday - 1), before = within(monday - 14, monday - 8);
  const heard = (list, name) => list.filter((x) => x.heard === name);
  return {
    lists, quarter, name: `Q${q + 1}`, year: TODAY.getFullYear(),
    elapsed: Math.floor(((LAST_DAY - first + 1) / (next - first)) * 100), // counts today
    periods: { quarter: { name: 'Quarter to date', ...quarter }, week: { name: 'Last complete week', ...week } },
    goals: [
      { key: 'customers', name: 'New customers', target: `${GOALS.customers} new customers target`, now: quarter.customers.length, goal: GOALS.customers, unit: '', ends: ['0', String(GOALS.customers)], more: ` · ${ours(quarter.customers).length} from marketing` },
      { key: 'pipeline', name: 'Marketing-generated sales pipeline', target: `$${GOALS.pipeline / 1e6}M target`, now: total(quarter.pipeline), goal: GOALS.pipeline, unit: '$', ends: ['$0', `$${GOALS.pipeline / 1e6}M`], more: ` · ${quarter.pipeline.length} deals` },
    ],
    // The months of this quarter, each with everything since the quarter started.
    steps: [0, 1, 2].map((i) => { const month = monthAt(i - (TODAY.getMonth() % 3)); return { ...month, customers: between(lists.customers, first, month.to).length, pipeline: total(between(lists.pipeline, first, month.to)) }; }),
    sources: HEARD.map((name) => ({ name, signups: heard(quarter.signups, name), demos: heard(quarter.demos, name), diff: heard(week.signups, name).length - heard(before.signups, name).length })),
  };
}

const ui = { period: 'quarter' };

// A number that counts up. It holds its final value from the start, so it is right even where nothing moves.
const num = (key, value, unit = '') => `<span data-num="${key}" data-value="${value}" data-unit="${unit}">${unit}${int(value)}</span>`;
const running = new WeakMap();
function count(el, from, to) {
  cancelAnimationFrame(running.get(el));
  el.dataset.value = to;
  const show = (v) => { el.textContent = el.dataset.unit + int(v); };
  show(to);
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let start;
  const step = (t) => {
    start ??= t;
    const x = Math.min(1, (t - start) / 900);
    show(from + (to - from) * (1 - (1 - x) ** 3));
    if (x < 1) running.set(el, requestAnimationFrame(step));
  };
  running.set(el, requestAnimationFrame(step));
}

const section = (n, title, side) => `<div class="mp-sec"><span aria-hidden="true">${n}</span><h2 class="h2">${title}</h2><div>${side}</div></div>`;
const goalHtml = (g, i, elapsed) => {
  const share = (g.now / g.goal) * 100;
  return `
    <article class="mp-card">
      <header><h3>${g.name}</h3><span>${g.target}</span></header>
      <p class="mp-big">${num(`goal${i}`, g.now, g.unit)}</p>
      <p class="mp-share">${share.toFixed(1)}% attained${g.more}</p>
      <div class="mp-track" role="img" aria-label="${share.toFixed(1)}% of the goal, with ${elapsed}% of the quarter gone"><i class="mp-grow" style="width:${Math.min(100, share)}%"></i><b style="left:${elapsed}%"></b></div>
      <div class="mp-ends"><span>${g.ends[0]}</span><span class="mp-mark" style="left:${Math.min(80, Math.max(20, elapsed))}%">Quarter elapsed ${elapsed}%</span><span>${g.ends[1]}</span></div>
    </article>`;
};
// One chart of columns: { label, value, text, note, tone }, where a value of null is still to come. line is a goal to draw across it.
const columns = (list, line) => {
  const top = Math.max(1, line?.value || 0, ...list.map((c) => c.value || 0));
  return `<div class="mp-cols">${line ? `<div class="mp-goal" style="bottom:${(line.value / top) * 100}%"><span>${line.text}</span></div>` : ''}${list.map((c) => `
      <div class="mp-col">${c.value === null ? '' : `<b>${c.text}</b><i class="mp-rise" style="height:${(c.value / top) * 100}%"></i>`}</div>`).join('')}</div>
    <div class="mp-names">${list.map((c) => `<div><span>${c.label}</span><small class="${c.tone || ''}">${c.note}</small></div>`).join('')}</div>`;
};
// A goal, building up over the quarter, with what each month added.
const goalSteps = (g, steps) => {
  const show = g.unit ? brief : int;
  return `
    <article class="mp-card"><header><h3>${g.name}</h3><span>Total since the quarter started</span></header>
      ${columns(steps.map((s, i) => ({ label: s.name, value: s.future ? null : s[g.key], text: show(s[g.key]), note: s.future ? 'To come' : `+${show(s[g.key] - (i ? steps[i - 1][g.key] : 0))}${s.soFar ? ' so far' : ''}`, tone: '' })), { value: g.goal, text: `Goal ${g.unit}${g.unit ? `${g.goal / 1e6}M` : g.goal}` })}
    </article>`;
};
// One number of the funnel, month by month. The first month has nothing before it on the chart to compare with.
const funnelMonths = (key, list) => `
    <article class="mp-card"><header><h3>${FUNNEL[key].name}</h3><span>By month</span></header>
      ${columns(Array.from({ length: MONTHS }, (_, i) => monthAt(i - MONTHS + 1)).map((m, i) => { const n = between(list, m.from, m.to).length, g = i ? growth(list, m) : null; return { label: m.name, value: n, text: int(n), note: `${i ? growthText(g) : ' '}${m.soFar ? ' so far' : ''}`, tone: tone(g) }; }))}
    </article>`;

const stat = (key, list, all, note, asOf) => {
  const month = monthAt(0), g = growth(all, month);
  return `
    <article class="mp-card"><header><h3>${FUNNEL[key].name}</h3><span>${asOf}</span></header>
      <p class="mp-big">${num(key, list.length)}</p>
      <p class="mp-change ${tone(g)}"><b>${growthText(g)}</b> ${month.name}${month.soFar ? ' so far' : ''} vs ${month.soFar ? 'the same days of ' : ''}${month.last}</p>
      <p class="mp-note">${note}</p></article>`;
};
const rate = (title, a, b, text) => `<article class="mp-card mp-rate"><h3>${title}</h3><p class="mp-big">${ratio(a, b)}</p><p class="mp-note">${text}</p></article>`;
const change = (n) => `<td class="${tone(n)}">${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}</td>`;
// A number that opens the companies behind it.
const opens = (kind, name, n) => (n ? `<button type="button" class="mp-open" data-list="${kind}|${name}" aria-haspopup="dialog" aria-label="${n} ${kind === 'signups' ? 'signups' : 'inbound demos'}, ${name}: see the accounts">${n}</button>` : '0');

// The companies behind a number, with the same details as in Sales Operations. A name opens the company panel.
function openAccounts(title, list, when) {
  const accounts = new Map(everyAccount().map((a) => [a.name, a]));
  const { dlg } = openDialog({
    title, who: `${int(list.length)} ${list.length === 1 ? 'account' : 'accounts'}, quarter to date`, wide: true,
    body: `
      <p class="mp-hub"><a class="btn dark" href="${HUBSPOT}" target="_blank" rel="noopener">Open in HubSpot ↗</a><span>Opens HubSpot. It goes straight to this list once HubSpot is connected.</span></p>
      <div class="table-wrap mp-accounts"><table class="data">
        <thead><tr><th>Company</th><th>Owner</th><th>Industry</th><th>Company size</th><th>Interest</th><th>Best contact</th><th>${when}</th><th><span class="sr">Account page</span></th></tr></thead>
        <tbody>${[...list].sort((x, y) => y.day - x.day).map((x) => {
          const a = accounts.get(x.company), lead = a && leadFor(a), p = lead && bestContact(lead);
          return `<tr><td><b>${companyLink(x.company)}</b></td><td>${a?.owner || 'None yet'}</td><td>${lead?.area || a?.industry || ''}</td><td>${lead ? `${lead.size} people` : ''}</td><td>${lead ? stageHtml(lead) : ''}</td>
            <td>${p ? `<span class="co"><b>${p.name}</b><span>${p.title}</span></span>` : ''}</td><td class="nowrap">${short(dateAt(x.day))}</td><td>${a ? `<a href="#sales-timing-${a.slug}">Account page</a>` : ''}</td></tr>`;
        }).join('')}</tbody>
      </table></div>
      <p class="mx-foot">Sample data. These are the same accounts as in Sales Operations.</p>`,
  });
  dlg.classList.add('mp-dialog');
}

// from has the numbers shown before, when only the period changed.
export function renderMarketingPerformance(el, { toast, from }) {
  const { lists, quarter, name: quarterName, year, elapsed, periods, goals, steps, sources } = snapshot();
  const p = periods[ui.period], asOf = `As of ${short(TODAY)}`;
  const top = Math.max(1, ...sources.map((x) => x.signups.length));
  const good = (list) => list.filter((x) => x.qualified).length;
  el.innerHTML = `
    <div class="plg mp">
      <div class="mp-top"><h1>Marketing Performance</h1><div><span>${year} ${quarterName}</span><button type="button" class="btn" data-refresh>Refresh data</button></div></div>
      <p class="lede">Company scorecard · awareness, demand, and growth</p>
      ${whyHtml('marketing-performance')}

      ${section('01', 'Progress month over month', `${quarterName} goals and the funnel`)}
      <div class="mp-goals mp-steps">${goals.map((g) => goalSteps(g, steps)).join('')}</div>
      <div class="mp-stats mp-steps">${Object.keys(FUNNEL).map((k) => funnelMonths(k, lists[k])).join('')}</div>

      ${section('02', `${quarterName} goal progress`, 'Quarter to date')}
      <div class="mp-goals">${goals.map((g, i) => goalHtml(g, i, elapsed)).join('')}</div>

      ${section('03', 'Funnel', dropdown('period', 'Period', Object.entries(periods).map(([k, x]) => [k, x.name]), ui.period))}
      <div class="mp-stats">${Object.keys(FUNNEL).map((k) => stat(k, p[k], lists[k], k === 'signups' ? `${int(good(p.signups))} qualified (high + medium)` : FUNNEL[k].note, asOf)).join('')}</div>
      <div class="mp-goals mp-rates">
        ${rate('Website visitors to signups', p.signups.length, p.visits.length, `${int(p.signups.length)} signups from ${int(p.visits.length)} website visitors`)}
        ${rate('Signups to customers', p.customers.length, p.signups.length, `${int(p.customers.length)} new ${p.customers.length === 1 ? 'customer' : 'customers'} for ${int(p.signups.length)} signups`)}
      </div>

      <article class="mp-card" data-toc="How did you hear about us?">
        <header><h3>How did you hear about us?</h3><span>Self-attributed · quarter to date · click a number to see the accounts</span></header>
        <div class="mp-scroll"><table>
          <thead><tr><th scope="col">Source</th><th scope="col" colspan="2">Signups</th><th scope="col">vs prior week</th><th scope="col">Inbound demos</th></tr></thead>
          <tbody>${sources.map(({ name, signups, demos, diff }) => `
            <tr><th scope="row">${name}</th><td>${opens('signups', name, signups.length)}<small>${good(signups)} qualified</small></td>
              <td class="mp-wide"><div class="mp-line mp-grow" style="width:${(signups.length / top) * 100}%"><i style="width:${(good(signups) / Math.max(1, signups.length)) * 100}%"></i></div></td>
              ${change(diff)}<td>${opens('demos', name, demos.length)}</td></tr>`).join('')}
            <tr class="mp-total"><th scope="row">Total</th><td>${opens('signups', 'All', quarter.signups.length)}<small>${good(quarter.signups)} qualified</small></td><td class="mp-wide"></td>${change(sources.reduce((n, x) => n + x.diff, 0))}<td>${opens('demos', 'All', quarter.demos.length)}</td></tr></tbody>
        </table></div>
      </article>
      <p class="mx-foot">Sample data, as of ${TODAY.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. Every number is counted from the same accounts and deals as Sales Operations. New customers are the closed won deals on Mission Control, whoever earned them. Pipeline is the first-year value of the deals there that marketing earned and that started this quarter. API keys and demo requests leave out the ones our own calls, emails, and LinkedIn messages earned.</p>
    </div>`;

  const play = () => {
    const root = el.querySelector('.mp');
    root.classList.remove('play');
    void root.offsetWidth; // starts the bars again
    root.classList.add('play');
    el.querySelectorAll('[data-num]').forEach((x) => count(x, 0, Number(x.dataset.value)));
  };
  // Changing the period moves the numbers from the old ones to the new ones.
  wireDropdowns(el, (_, period) => {
    const old = Object.fromEntries([...el.querySelectorAll('[data-num]')].map((x) => [x.dataset.num, Number(x.dataset.value)]));
    ui.period = period;
    renderMarketingPerformance(el, { toast, from: old });
    el.querySelector('[data-menu="period"]').focus({ preventScroll: true });
  });
  el.querySelectorAll('[data-list]').forEach((b) => b.addEventListener('click', () => {
    const [kind, name] = b.dataset.list.split('|');
    const list = quarter[kind].filter((x) => name === 'All' || x.heard === name);
    const from = name === 'All' ? '' : name === 'Did not say' ? ' that did not say how they heard about us' : ` from ${name}`;
    openAccounts(`${kind === 'signups' ? 'Signups' : 'Inbound demo requests'}${from}`, list, kind === 'signups' ? 'Signed up' : 'Demo booked');
  }));
  el.querySelector('[data-refresh]').addEventListener('click', () => {
    renderMarketingPerformance(el, { toast });
    el.querySelector('[data-refresh]').focus({ preventScroll: true });
    toast(`Up to date as of ${short(new Date())} (sample data)`);
  });
  if (from) el.querySelectorAll('[data-num]').forEach((x) => count(x, from[x.dataset.num] ?? 0, Number(x.dataset.value)));
  else play();
}
