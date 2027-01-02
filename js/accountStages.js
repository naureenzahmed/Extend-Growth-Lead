import { ACCOUNTS, TODAY, isoDate } from './data.js';
import { lineChart } from './charts.js';
import { createPeriod, dayNumber } from './period.js';
import { rng } from './rng.js';
import { aeOf } from './team.js';

// "Accounts by Stage" on Deal Process and Logs of Tests: how many accounts are at each stage of interest, day by day.
// SAMPLE DATA: every day before today is made up.
const FIRST_DAY = '2025-01-01';
const LAST_DAY = isoDate(TODAY);
const DAYS = dayNumber(LAST_DAY) - dayNumber(FIRST_DAY);
const period = createPeriod({ storeKey: 'gtm-ops-performance-charts', today: LAST_DAY, first: FIRST_DAY, start: 'd30' });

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

export const accountStagesHtml = () => `
    <section class="pf-moves" aria-labelledby="pf-moves">
      <div class="section-head"><h2 id="pf-moves">Accounts by Stage</h2></div>
      <p class="section-desc">How many accounts are at each stage and how that has changed over the time period you pick.</p>
      ${period.view()}
      <div data-stages></div>
    </section>`;

// rep is the account owner picked on the page, or empty for everyone.
export function bindAccountStages(el, rep) {
  const stages = stageHistory(ACCOUNTS.filter((a) => !rep || aeOf(a.owner) === rep), rep || 'all');
  const charts = el.querySelector('[data-stages]');
  drawStages(charts, stages);
  period.bind(el.querySelector('.pf-moves'), () => drawStages(charts, stages));
}
