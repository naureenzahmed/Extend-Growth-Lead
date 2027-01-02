import { titleCase } from './titles.js';
import { targetNow } from './gtmPlan.js';
import { dropdown, wireDropdowns } from './dropdown.js';
import { whyHtml } from './why.js';
import { heardText } from './plgData.js';
import { HEARD, LAST_DAY, between, demand, monthTotal, ours, quarterStart } from './demand.js';
import { TODAY, bestContact } from './data.js';
import { dayNumber } from './period.js';
import { mqlLeads } from './history.js';
import { marketingSignalsView } from './leadSteps.js';
import { load } from './store.js';
import { localIso, openDialog } from './queueDialogs.js';
import { companyLink } from './companyPanel.js';
import { leadFor } from './companies.js';
import { HUBSPOT, stageHtml } from './shared.js';
import { everyAccount } from '../revenue-ops/js/timing-data.js';

// Marketing Performance: how marketing is doing against the quarter's goals, month by month, the funnel, and where signups come from.
// Every number is counted from the records of Sales Operations (demand.js), so the pages always match. SAMPLE DATA.
// ASSUMPTION: the goals of a quarter. Edit them here.
const GOALS = { get customers() { return targetNow(); }, pipeline: 1200000 }; // the new customers are the goal in the Hiring plan (gtmPlan.js)

const STEPS = 6; // how many months the charts of the goals show, with this one last

const dayOf = (y, m, d) => dayNumber(localIso(new Date(y, m, d)));
const dateAt = (day) => new Date(day * 864e5 + 432e5);
const short = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const monthName = (d) => d.toLocaleDateString('en-US', { month: 'short' });
const total = (list) => list.reduce((sum, x) => sum + x.value, 0);
const int = (n) => Math.round(n).toLocaleString('en-US');
const brief = (v) => (v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1000)}K`);
const ratio = (a, b) => (b ? `${((a / b) * 100).toFixed(1)}%` : 'N/A');

const FUNNEL = {
  visits: { name: 'Website visitors', note: 'Visits from companies we know, as on Online Engagement' },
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
    // The last months, each with everything since its own quarter started. Earlier quarters also count the deals lost since.
    // This quarter only has the ones on Mission Control.
    steps: Array.from({ length: STEPS }, (_, i) => {
      const month = monthAt(i - STEPS + 1), date = dateAt(month.from), start = quarterStart(date), now = start === first;
      const since = (from) => ({ customers: between(lists.customers, from, month.to).length, pipeline: total(between(now ? lists.pipeline : [...lists.pipeline, ...ours(d.lost)], from, month.to)) });
      return { ...month, ...since(start), added: since(month.from), now, quarter: `Q${Math.floor(date.getMonth() / 3) + 1}` };
    }),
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

const section = (n, title, side) => `<div class="mp-sec"><span aria-hidden="true">${n}</span><h2 class="h2">${titleCase(title)}</h2><div>${side}</div></div>`;
const goalHtml = (g, i, elapsed) => {
  const share = (g.now / g.goal) * 100;
  return `
    <article class="mp-card">
      <header><h3>${titleCase(g.name)}</h3><span>${g.target}</span></header>
      <p class="mp-big">${num(`goal${i}`, g.now, g.unit)}</p>
      <p class="mp-share">${share.toFixed(1)}% attained${g.more}</p>
      <div class="mp-track" role="img" aria-label="${share.toFixed(1)}% of the goal, with ${elapsed}% of the quarter gone"><i class="mp-grow" style="width:${Math.min(100, share)}%"></i><b style="left:${elapsed}%"></b></div>
      <div class="mp-ends"><span>${g.ends[0]}</span><span class="mp-mark" style="left:${Math.min(80, Math.max(20, elapsed))}%">Quarter elapsed ${elapsed}%</span><span>${g.ends[1]}</span></div>
    </article>`;
};
// A goal, building up over each quarter, with what every month added. The goal is only drawn across the quarter it is for.
const goalSteps = (g, steps) => {
  const show = g.unit ? brief : int;
  const top = Math.max(1, g.goal, ...steps.map((s) => s[g.key]));
  const quarters = [...new Set(steps.map((s) => s.quarter))].map((name) => steps.filter((s) => s.quarter === name));
  return `
    <article class="mp-card"><header><h3>${titleCase(g.name)}</h3><span>Past ${steps.length} months \u00b7 total since each quarter started</span></header>
      <div class="mp-quarters">${quarters.map((months) => `
        <div class="mp-quarter" style="flex:${months.length}">
          <div class="mp-cols">${months[0].now ? `<div class="mp-goal" style="bottom:${(g.goal / top) * 100}%"><span>${months[0].quarter} goal ${g.unit}${g.unit ? `${g.goal / 1e6}M` : g.goal}</span></div>` : ''}${months.map((s) => `
            <div class="mp-col"><b>${show(s[g.key])}</b><i class="mp-rise" style="height:${(s[g.key] / top) * 100}%"></i></div>`).join('')}</div>
          <div class="mp-names">${months.map((s) => `<div><span>${s.name}</span><small>+${show(s.added[g.key])}${s.soFar ? ' so far' : ''}</small></div>`).join('')}</div>
          <p>${months[0].quarter}</p>
        </div>`).join('')}</div>
    </article>`;
};

/* ---------- The funnel over the last 12 months: one line for each number ---------- */
const YEAR = 12;
// Told apart by colour-blind readers too, together with the names at the ends of the lines.
const COLORS = { visits: '#2a78d6', signups: '#d9711e', keys: '#2f8f62', demos: '#7b3fa0' };
const TICKS = [0, 1, 10, 100, 1000, 10000, 100000];
const KEYS = Object.keys(FUNNEL);

// Each month with its four numbers, and how much each one changed from the month before.
function funnelYear(lists) {
  const months = Array.from({ length: YEAR + 1 }, (_, i) => {
    const back = YEAR - i, m = monthAt(-back);
    return { ...m, title: dateAt(m.from).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), n: Object.fromEntries(KEYS.map((k) => [k, monthTotal(k, lists[k], m, back)])) };
  });
  return months.slice(1).map((m, i) => ({ ...m, change: Object.fromEntries(KEYS.map((k) => [k, m.soFar ? growth(lists[k], m) : months[i].n[k] ? m.n[k] / months[i].n[k] - 1 : null])) }));
}
const swatch = (k) => `<i class="mp-swatch" style="background:${COLORS[k]}"></i>`;
const yearHtml = (year) => `
    <article class="mp-card mp-year" data-toc="Funnel over the Past 12 Months"><header><h3>Funnel over the Past 12 Months</h3><span>By month \u00b7 point at a line to see its numbers</span></header>
      <div class="mp-plot"><div></div><div class="mp-tip" role="status" hidden></div></div>
      <div class="mp-legend" role="group" aria-label="Show one line">${KEYS.map((k) => `<button type="button" data-line="${k}">${swatch(k)}${FUNNEL[k].name}</button>`).join('')}</div>
      <p class="mp-note">Each line up the side is 10 times the one below it, so small and large numbers fit on one chart.</p>
      <details><summary>See the numbers as a table</summary>
        <div class="mp-scroll"><table><thead><tr><th scope="col">Month</th>${KEYS.map((k) => `<th scope="col">${FUNNEL[k].name}</th>`).join('')}</tr></thead>
          <tbody>${[...year].reverse().map((m) => `<tr><th scope="row">${m.title}${m.soFar ? ' so far' : ''}</th>${KEYS.map((k) => `<td>${int(m.n[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      </details>
    </article>`;

function drawYear(card, year) {
  const wrap = card.querySelector('.mp-plot'), [box, tip] = wrap.children;
  const H = 320, padL = 52, padT = 14, padB = 32;
  const most = Math.max(...year.flatMap((m) => KEYS.map((k) => m.n[k])));
  const ticks = TICKS.slice(0, TICKS.findIndex((t) => t >= most) + 1 || TICKS.length);
  const height = (v) => Math.log10(1 + v); // even steps for 10, 100, 1,000, and it can still show 0
  const y = (v) => padT + (H - padT - padB) * (1 - height(v) / height(Math.max(ticks.at(-1), most)));
  let width = 0, x, slot;

  const draw = () => {
    const W = Math.floor(wrap.clientWidth);
    if (!W || W === width) return;
    width = W;
    const last = year.at(-1), ends = KEYS.map((k) => y(last.n[k])).sort((a, b) => a - b);
    const named = W >= 700 && ends.every((v, i) => !i || v - ends[i - 1] >= 18); // otherwise only in the legend
    const right = W - (named ? 190 : 4);
    slot = (right - padL) / YEAR;
    x = (i) => padL + slot * (i + 0.5);
    box.innerHTML = `
    <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Website visitors, signups, API keys created, and inbound demo requests for each of the last 12 months">
      ${ticks.map((t) => `<line class="mp-grid" x1="${padL}" x2="${right}" y1="${y(t)}" y2="${y(t)}"/><text x="${padL - 10}" y="${y(t) + 5}" text-anchor="end">${int(t)}</text>`).join('')}
      ${year.map((m, i) => `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${slot < 34 ? m.name[0] : m.name}</text>`).join('')}
      ${KEYS.map((k) => `<g data-series="${k}"><path stroke="${COLORS[k]}" d="${year.map((m, i) => `${i ? 'L' : 'M'}${x(i)},${y(m.n[k])}`).join(' ')}"/>
        <circle cx="${x(YEAR - 1)}" cy="${y(last.n[k])}" r="4" fill="${COLORS[k]}"/>${named ? `<text class="mp-end" x="${x(YEAR - 1) + 14}" y="${y(last.n[k]) + 5}">${FUNNEL[k].name}</text>` : ''}</g>`).join('')}
      <circle class="mp-dot" r="6" hidden/>
    </svg>`;
    clear();
  };
  // One line stands out, and the others and their names in the legend fade.
  const pick = (key) => card.querySelectorAll('[data-series], [data-line]').forEach((el) => {
    const mine = (el.dataset.series || el.dataset.line) === key;
    el.classList.toggle('on', mine);
    el.classList.toggle('off', Boolean(key) && !mine);
  });
  const clear = () => { pick(''); tip.hidden = true; box.querySelector('.mp-dot')?.setAttribute('hidden', ''); };
  const show = (key, i) => {
    pick(key);
    const m = year[i], g = m.change[key], dot = box.querySelector('.mp-dot');
    dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(m.n[key])); dot.setAttribute('fill', COLORS[key]); dot.removeAttribute('hidden');
    tip.innerHTML = `<strong>${swatch(key)}${FUNNEL[key].name}</strong><div>${m.title}${m.soFar ? ' so far' : ''}</div><b>${int(m.n[key])}</b><small class="${tone(g)}">${g === null ? 'None the month before' : `${growthText(g)} from ${m.soFar ? 'the same days of ' : ''}${m.last}`}</small>`;
    tip.hidden = false;
    const left = x(i) > width / 2 ? x(i) - tip.offsetWidth - 16 : x(i) + 16;
    tip.style.left = `${Math.max(0, Math.min(left, width - tip.offsetWidth))}px`;
    tip.style.top = `${Math.max(0, Math.min(y(m.n[key]) - tip.offsetHeight / 2, H - tip.offsetHeight))}px`;
  };
  // The nearest line to the mouse. Rects are in zoomed pixels and the chart is not, so undo the site zoom.
  const point = (e) => {
    const r = wrap.getBoundingClientRect(), scale = r.width / wrap.offsetWidth || 1;
    const px = (e.clientX - r.left) / scale, py = (e.clientY - r.top) / scale;
    const at = Math.max(0, Math.min(YEAR - 1, (px - padL) / slot - 0.5)), a = Math.floor(at), b = Math.min(YEAR - 1, a + 1);
    const lineY = (k) => y(year[a].n[k]) + (y(year[b].n[k]) - y(year[a].n[k])) * (at - a);
    show(KEYS.reduce((best, k) => (Math.abs(lineY(k) - py) < Math.abs(lineY(best) - py) ? k : best)), Math.round(at));
  };
  wrap.addEventListener('pointermove', point);
  wrap.addEventListener('pointerdown', point);
  wrap.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') clear(); });
  card.querySelectorAll('[data-line]').forEach((b) => {
    const on = () => show(b.dataset.line, YEAR - 1);
    b.addEventListener('pointerenter', on); b.addEventListener('focus', on); b.addEventListener('click', on);
    b.addEventListener('pointerleave', clear); b.addEventListener('blur', clear);
  });
  draw();
  const seen = new ResizeObserver(() => { if (wrap.isConnected) draw(); else seen.disconnect(); });
  seen.observe(wrap);
}

const stat = (key, list, all, note, asOf) => {
  const month = monthAt(0), g = growth(all, month);
  return `
    <article class="mp-card"><header><h3>${titleCase(FUNNEL[key].name)}</h3><span>${asOf}</span></header>
      <p class="mp-big">${num(key, list.length)}</p>
      <p class="mp-change ${tone(g)}"><b>${growthText(g)}</b> ${month.name}${month.soFar ? ' so far' : ''} vs ${month.soFar ? 'the same days of ' : ''}${month.last}</p>
      <p class="mp-note">${note}</p></article>`;
};
const rate = (title, a, b, text) => `<article class="mp-card mp-rate"><h3>${titleCase(title)}</h3><p class="mp-big">${ratio(a, b)}</p><p class="mp-note">${text}</p></article>`;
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
  const year12 = funnelYear(lists);
  const p = periods[ui.period], asOf = `As of ${short(TODAY)}`;
  const top = Math.max(1, ...sources.map((x) => x.signups.length));
  const good = (list) => list.filter((x) => x.qualified).length;
  el.innerHTML = `
    <div class="plg mp">
      <div class="mp-top"><h1>Marketing Performance</h1><div><span>${year} ${quarterName}</span><button type="button" class="btn" data-refresh>Refresh data</button></div></div>
      <p class="lede">Company scorecard · awareness, demand, and growth</p>
      ${whyHtml('marketing-performance')}

      ${section('01', 'Progress month over month', `The funnel and the ${quarterName} goals`)}
      ${yearHtml(year12)}
      <div class="mp-goals mp-steps">${goals.map((g) => goalSteps(g, steps)).join('')}</div>

      ${section('02', `${quarterName} goal progress`, 'Quarter to date')}
      <div class="mp-goals">${goals.map((g, i) => goalHtml(g, i, elapsed)).join('')}</div>

      ${section('03', 'Funnel', dropdown('period', 'Period', Object.entries(periods).map(([k, x]) => [k, x.name]), ui.period))}
      <div class="mp-stats">${Object.keys(FUNNEL).map((k) => stat(k, p[k], lists[k], k === 'signups' ? `${int(good(p.signups))} qualified (high + medium)` : FUNNEL[k].note, asOf)).join('')}</div>
      <div class="mp-goals mp-rates">
        ${rate('Website visitors to signups', p.signups.length, p.visits.length, `${int(p.signups.length)} signups from ${int(p.visits.length)} website visitors`)}
        ${rate('Signups to customers', p.customers.length, p.signups.length, `${int(p.customers.length)} new ${p.customers.length === 1 ? 'customer' : 'customers'} for ${int(p.signups.length)} signups`)}
      </div>

      <article class="mp-card" data-toc="How Did You Hear About Us?">
        <header><h3>How Did You Hear About Us?</h3><span>Self-attributed · quarter to date · click a number to see the accounts</span></header>
        <div class="mp-scroll"><table>
          <thead><tr><th scope="col">Source</th><th scope="col" colspan="2">Signups</th><th scope="col">vs prior week</th><th scope="col">Inbound demos</th></tr></thead>
          <tbody>${sources.map(({ name, signups, demos, diff }) => `
            <tr><th scope="row">${name}</th><td>${opens('signups', name, signups.length)}<small>${good(signups)} qualified</small></td>
              <td class="mp-wide"><div class="mp-line mp-grow" style="width:${(signups.length / top) * 100}%"><i style="width:${(good(signups) / Math.max(1, signups.length)) * 100}%"></i></div></td>
              ${change(diff)}<td>${opens('demos', name, demos.length)}</td></tr>`).join('')}
            <tr class="mp-total"><th scope="row">Total</th><td>${opens('signups', 'All', quarter.signups.length)}<small>${good(quarter.signups)} qualified</small></td><td class="mp-wide"></td>${change(sources.reduce((n, x) => n + x.diff, 0))}<td>${opens('demos', 'All', quarter.demos.length)}</td></tr></tbody>
        </table></div>
      </article>
      <p class="mx-foot">Sample data, as of ${TODAY.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. Every number is counted from the same accounts and deals as Sales Operations. New customers are the closed won deals on Mission Control, whoever earned them. Pipeline is the first-year value of the deals there that marketing earned and that started this quarter. Earlier quarters on the 6-month chart also count deals that were lost since. API keys and demo requests leave out the ones our own calls, emails, and LinkedIn messages earned. Each signup and API key is on record for about the last 100 days; the months before that on the 12-month chart are made-up totals.</p>

      ${section('04', 'Marketing signals', 'Every company on record')}
      <p class="section-desc">What companies did with us before they became a marketing qualified lead (MQL), and how many moved on to a sales qualified lead (SQL).</p>
      ${marketingSignalsView(mqlLeads(), load())}
    </div>`;

  drawYear(el.querySelector('.mp-year'), year12);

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
    const from = name === 'All' ? '' : name === 'Did not say' ? ' that did not say how they heard about us' : ` from ${heardText(name)}`;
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
