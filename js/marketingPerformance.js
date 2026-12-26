import { dropdown, wireDropdowns } from './dropdown.js';
import { whyHtml } from './why.js';

// Marketing Performance: how marketing is doing against the quarter's goals, the funnel, and where signups come from.
// SAMPLE DATA: one fixed picture of the quarter, as of AS_OF. Replace with PostHog and HubSpot data once connected.
const AS_OF = new Date(2026, 10, 9);
const QUARTER = { name: 'Q4', year: 2026, from: new Date(2026, 9, 1), to: new Date(2027, 0, 1) };
const GOALS = [
  { name: 'New PLG customers', target: '250 paying customers target', now: 112, goal: 250, unit: '', ends: ['0', '250'], more: ' · 112 paying customers / 250' },
  { name: 'Marketing-generated sales pipeline', target: '$10M target', now: 4836000, goal: 10000000, unit: '$', ends: ['$0', '$10M'], more: '' },
];
// Week starting, signups, and how many of them scored High or Medium.
const WEEKS = [['Sep 28', 148, 35], ['Oct 5', 472, 95], ['Oct 12', 446, 91], ['Oct 19', 318, 62], ['Oct 26', 296, 57], ['Nov 2', 312, 62], ['Nov 9', 38, 8]];
const LAST_FULL = 5; // the last complete week in WEEKS
const PERIODS = {
  quarter: { name: 'Quarter to date', visitors: 48200, signups: 2140, qualified: 410, demos: 86 },
  week: { name: 'Last complete week', visitors: 5640, signups: WEEKS[LAST_FULL][1], qualified: WEEKS[LAST_FULL][2], demos: 12 },
};
// Source, signups, qualified signups, change from the week before, and demo requests. Quarter to date.
const SOURCES = [['X', 470, 68, 14, 5], ['Google', 266, 66, 3, 20], ['AEO', 228, 26, -9, 15], ['LinkedIn', 194, 48, 7, 8], ['Referrals', 103, 29, 0, 10], ['Events', 26, 7, 4, 3]];

const DAY = 864e5;
const elapsed = Math.floor(((AS_OF - QUARTER.from) / DAY + 1) / ((QUARTER.to - QUARTER.from) / DAY) * 100); // counts today
const observed = `Observed · ${AS_OF.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
const int = (n) => Math.round(n).toLocaleString('en-US');
const most = Math.max(...WEEKS.map((w) => w[1])), top = Math.max(...SOURCES.map((s) => s[1]));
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
const goalHtml = (g, i) => {
  const share = (g.now / g.goal) * 100;
  return `
    <article class="mp-card">
      <header><h3>${g.name}</h3><span>${g.target}</span></header>
      <p class="mp-big">${num(`goal${i}`, g.now, g.unit)}</p>
      <p class="mp-share">${share.toFixed(1)}% attained${g.more}</p>
      <div class="mp-track" role="img" aria-label="${share.toFixed(1)}% of the goal, with ${elapsed}% of the quarter gone"><i class="mp-grow" style="width:${share}%"></i><b style="left:${elapsed}%"></b></div>
      <div class="mp-ends"><span>${g.ends[0]}</span><span class="mp-mark" style="left:${elapsed}%">Quarter elapsed ${elapsed}%</span><span>${g.ends[1]}</span></div>
    </article>`;
};
const stat = (key, title, value, note) => `
    <article class="mp-card"><header><h3>${title}</h3><span>${observed}</span></header><p class="mp-big">${num(key, value)}</p><p class="mp-note">${note}</p></article>`;
const change = (n) => `<td class="${n > 0 ? 'up' : n < 0 ? 'down' : ''}">${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}</td>`;

export function renderMarketingPerformance(el, { toast }) {
  const p = PERIODS[ui.period];
  el.innerHTML = `
    <div class="plg mp">
      <div class="mp-top"><h1>Marketing Performance</h1><div><span>${QUARTER.year} ${QUARTER.name}</span><button type="button" class="btn" data-refresh>Refresh data</button></div></div>
      <p class="lede">Company scorecard · awareness, demand, and growth</p>
      ${whyHtml('marketing-performance')}

      ${section('01', `${QUARTER.name} goal progress`, 'Quarter to date')}
      <div class="mp-goals">${GOALS.map(goalHtml).join('')}</div>

      ${section('02', 'Funnel', dropdown('period', 'Period', Object.entries(PERIODS).map(([k, x]) => [k, x.name]), ui.period))}
      <div class="mp-stats">
        ${stat('visitors', 'Website visitors', p.visitors, 'Unique visitors · PostHog')}
        ${stat('signups', 'PLG signups', p.signups, `${num('qualified', p.qualified)} qualified (high + medium)`)}
        ${stat('demos', 'Inbound demo requests', p.demos, 'Website form submitters')}
      </div>

      <article class="mp-card">
        <header><h3>Weekly PLG demand</h3><span class="mp-key"><i></i>Qualified<i class="other"></i>Other signups</span></header>
        <ol class="mp-weeks ${ui.period}">${WEEKS.map(([week, all, good], i) => `
          <li class="${i === LAST_FULL ? 'last' : ''}" title="Week of ${week}: ${all} signups, ${good} qualified">
            <div class="mp-plot"><b>${all}</b><div class="mp-bar mp-rise" style="height:${(all / most) * 100}%"><i style="height:${(good / all) * 100}%"></i></div></div>
            <span>${week}</span><span class="mp-hide">, ${good} qualified</span></li>`).join('')}</ol>
      </article>

      <article class="mp-card">
        <header><h3>How did you hear about us?</h3><span>Self-attributed · quarter to date</span></header>
        <div class="mp-scroll"><table>
          <thead><tr><th scope="col">Source</th><th scope="col" colspan="2">PLG signups</th><th scope="col">vs prior week</th><th scope="col">Inbound demos</th></tr></thead>
          <tbody>${SOURCES.map(([name, all, good, diff, demos]) => `
            <tr><th scope="row">${name}</th><td>${all}<small>${good} qualified</small></td>
              <td class="mp-wide"><div class="mp-line mp-grow" style="width:${(all / top) * 100}%"><i style="width:${(good / all) * 100}%"></i></div></td>
              ${change(diff)}<td>${demos}</td></tr>`).join('')}</tbody>
        </table></div>
      </article>
      <p class="mx-foot">Sample data, as of ${AS_OF.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. Not everyone says how they heard about us, so the sources add up to fewer than all signups.</p>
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
    for (const key of ['visitors', 'signups', 'qualified', 'demos']) count(at(key), Number(at(key).dataset.value), PERIODS[period][key]);
    const button = el.querySelector('[data-menu="period"]');
    button.textContent = PERIODS[period].name;
    button.setAttribute('aria-label', `Period: ${PERIODS[period].name}`);
    el.querySelectorAll('[data-option]').forEach((x) => x.setAttribute('aria-checked', String(x.dataset.value === period)));
    button.nextElementSibling.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.focus({ preventScroll: true });
  });
  el.querySelector('[data-refresh]').addEventListener('click', () => { play(); toast('Up to date (sample data)'); });
  play();
}
