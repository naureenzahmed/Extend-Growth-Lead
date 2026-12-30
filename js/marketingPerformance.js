import { dropdown, wireDropdowns } from './dropdown.js';
import { whyHtml } from './why.js';
import { rng } from './rng.js';

// Marketing Performance: how marketing is doing against the quarter's goals, the funnel, and where signups come from.
// SAMPLE DATA: every number is worked out from today's date, so the page moves on by itself: a new day adds signups, a new
// week a bar, and a new quarter starts from zero. Replace dayOf() with PostHog and HubSpot data once connected.
const GOALS = { customers: 250, pipeline: 10000000 };
const WEEKS = 8; // how many weeks the chart shows, with the one we are in last
// Of all signups, the share from each source, how many of those are qualified, and the share of demo requests.
const SOURCES = [['X', 0.22, 0.145, 0.06], ['Google', 0.124, 0.25, 0.23], ['AEO', 0.107, 0.115, 0.17], ['LinkedIn', 0.091, 0.25, 0.09], ['Referrals', 0.048, 0.28, 0.12], ['Events', 0.012, 0.27, 0.03]];

const DAY = 864e5;
const date = (d, add = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + add);
const short = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// What happened on one day. The same day always gets the same numbers, and weekends are quieter.
function dayOf(d) {
  const r = rng(`marketing-${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
  const busy = [0, 6].includes(d.getDay()) ? 0.45 : 1.15;
  const signups = Math.round(busy * (36 + r() * 26));
  const qualified = Math.round(signups * (0.15 + r() * 0.09));
  const sources = SOURCES.map(([, share]) => Math.round(signups * share * (0.6 + r() * 0.8)));
  return {
    signups, qualified, sources, keys: Math.round(signups * (0.2 + r() * 0.1)), visitors: Math.round(signups * (20 + r() * 5)), demos: Math.round(busy * r() * 4.2),
    customers: signups * (0.04 + r() * 0.02), pipeline: qualified * (7500 + r() * 6000),
  };
}
const EMPTY = { signups: 0, qualified: 0, keys: 0, visitors: 0, demos: 0, customers: 0, pipeline: 0 };
function between(from, to) {
  const all = { ...EMPTY, sources: SOURCES.map(() => 0) };
  for (let d = date(from); d <= to; d = date(d, 1)) {
    const x = dayOf(d);
    for (const k of Object.keys(EMPTY)) all[k] += x[k];
    x.sources.forEach((n, i) => { all.sources[i] += n; });
  }
  all.customers = Math.floor(all.customers);
  all.pipeline = Math.round(all.pipeline / 1000) * 1000;
  return all;
}

// Everything on the page, as of now.
function snapshot() {
  const now = date(new Date());
  const q = Math.floor(now.getMonth() / 3);
  const from = new Date(now.getFullYear(), q * 3, 1), to = new Date(now.getFullYear(), q * 3 + 3, 1);
  const quarter = between(from, now);
  const monday = date(now, -((now.getDay() + 6) % 7));
  const weeks = Array.from({ length: WEEKS }, (_, i) => { const start = date(monday, (i - WEEKS + 1) * 7); return { start, ...between(start, i === WEEKS - 1 ? now : date(start, 6)) }; });
  const [before, last] = weeks.slice(-3);
  return {
    now, weeks, name: `Q${q + 1}`, year: now.getFullYear(),
    elapsed: Math.floor((Math.round((now - from) / DAY) + 1) / Math.round((to - from) / DAY) * 100), // counts today
    periods: { quarter: { name: 'Quarter to date', ...quarter }, week: { name: 'Last complete week', ...last } },
    goals: [
      { name: 'New PLG customers', target: `${GOALS.customers} paying customers target`, now: quarter.customers, goal: GOALS.customers, unit: '', ends: ['0', String(GOALS.customers)], more: ` · ${quarter.customers} paying customers / ${GOALS.customers}` },
      { name: 'Marketing-generated sales pipeline', target: `$${GOALS.pipeline / 1e6}M target`, now: quarter.pipeline, goal: GOALS.pipeline, unit: '$', ends: ['$0', `$${GOALS.pipeline / 1e6}M`], more: '' },
    ],
    sources: SOURCES.map(([name, , good, demos], i) => [name, quarter.sources[i], Math.round(quarter.sources[i] * good), last.sources[i] - before.sources[i], Math.round(quarter.demos * demos)]),
  };
}

const LAST_FULL = WEEKS - 2; // the last complete week
const int = (n) => Math.round(n).toLocaleString('en-US');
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
const stat = (observed, key, title, value, note) => `
    <article class="mp-card"><header><h3>${title}</h3><span>${observed}</span></header><p class="mp-big">${num(key, value)}</p><p class="mp-note">${note}</p></article>`;
const change = (n) => `<td class="${n > 0 ? 'up' : n < 0 ? 'down' : ''}">${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}</td>`;

export function renderMarketingPerformance(el, { toast }) {
  const { now, name: quarterName, year, elapsed, weeks, periods, goals, sources } = snapshot();
  const p = periods[ui.period], observed = `As of ${short(now)}`;
  const most = Math.max(...weeks.map((w) => w.signups)), top = Math.max(1, ...sources.map((x) => x[1]));
  el.innerHTML = `
    <div class="plg mp">
      <div class="mp-top"><h1>Marketing Performance</h1><div><span>${year} ${quarterName}</span><button type="button" class="btn" data-refresh>Refresh data</button></div></div>
      <p class="lede">Company scorecard · awareness, demand, and growth</p>
      ${whyHtml('marketing-performance')}

      ${section('01', `${quarterName} goal progress`, 'Quarter to date')}
      <div class="mp-goals">${goals.map((g, i) => goalHtml(g, i, elapsed)).join('')}</div>

      ${section('02', 'Funnel', dropdown('period', 'Period', Object.entries(periods).map(([k, x]) => [k, x.name]), ui.period))}
      <div class="mp-stats">
        ${stat(observed, 'visitors', 'Website visitors', p.visitors, 'Unique visitors · PostHog')}
        ${stat(observed, 'signups', 'PLG signups', p.signups, `${num('qualified', p.qualified)} qualified (high + medium)`)}
        ${stat(observed, 'keys', 'API keys created', p.keys, 'By new signups, the strongest sign they want to buy')}
        ${stat(observed, 'demos', 'Inbound demo requests', p.demos, 'Website form submitters')}
      </div>

      <article class="mp-card" data-toc="Weekly PLG demand">
        <header><h3>Weekly PLG demand</h3><span class="mp-key"><i></i>Qualified<i class="other"></i>Other signups</span></header>
        <ol class="mp-weeks ${ui.period}">${weeks.map(({ start, signups: all, qualified: good }, i) => { const week = short(start); return `
          <li class="${i === LAST_FULL ? 'last' : ''}" title="Week of ${week}: ${all} signups, ${good} qualified">
            <div class="mp-plot"><b>${all}</b><div class="mp-bar mp-rise" style="height:${(all / most) * 100}%"><i style="height:${(good / Math.max(1, all)) * 100}%"></i></div></div>
            <span>${week}</span><span class="mp-hide">, ${good} qualified</span></li>`; }).join('')}</ol>
      </article>

      <article class="mp-card" data-toc="How did you hear about us?">
        <header><h3>How did you hear about us?</h3><span>Self-attributed · quarter to date</span></header>
        <div class="mp-scroll"><table>
          <thead><tr><th scope="col">Source</th><th scope="col" colspan="2">PLG signups</th><th scope="col">vs prior week</th><th scope="col">Inbound demos</th></tr></thead>
          <tbody>${sources.map(([name, all, good, diff, demos]) => `
            <tr><th scope="row">${name}</th><td>${all}<small>${good} qualified</small></td>
              <td class="mp-wide"><div class="mp-line mp-grow" style="width:${(all / top) * 100}%"><i style="width:${(good / Math.max(1, all)) * 100}%"></i></div></td>
              ${change(diff)}<td>${demos}</td></tr>`).join('')}</tbody>
        </table></div>
      </article>
      <p class="mx-foot">Sample data, as of ${now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. Not everyone says how they heard about us, so the sources add up to fewer than all signups.</p>
    </div>`;

  const at = (key) => el.querySelector(`[data-num="${key}"]`);
  const play = () => {
    const root = el.querySelector('.mp');
    root.classList.remove('play');
    void root.offsetWidth; // starts the bars again
    root.classList.add('play');
    el.querySelectorAll('[data-num]').forEach((x) => count(x, 0, Number(x.dataset.value)));
  };
  // Changing the period moves the numbers from the old ones to the new ones, and fades the other weeks.
  wireDropdowns(el, (_, period) => {
    ui.period = period;
    el.querySelector('.mp-weeks').className = `mp-weeks ${period}`;
    for (const key of ['visitors', 'signups', 'qualified', 'keys', 'demos']) count(at(key), Number(at(key).dataset.value), periods[period][key]);
    const button = el.querySelector('[data-menu="period"]');
    button.textContent = periods[period].name;
    button.setAttribute('aria-label', `Period: ${periods[period].name}`);
    el.querySelectorAll('[data-option]').forEach((x) => x.setAttribute('aria-checked', String(x.dataset.value === period)));
    button.nextElementSibling.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.focus({ preventScroll: true });
  });
  el.querySelector('[data-refresh]').addEventListener('click', () => {
    renderMarketingPerformance(el, { toast });
    el.querySelector('[data-refresh]').focus({ preventScroll: true });
    toast(`Up to date as of ${short(new Date())} (sample data)`);
  });
  play();
}
