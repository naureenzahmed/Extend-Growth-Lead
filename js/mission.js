import { TODAY } from './data.js';
import { DEALS, FORECAST_ODDS, RENEWAL_ODDS, dealTitle, opened } from './missionData.js';
import { dropdown, wireDropdowns } from './dropdown.js';
import { whyHtml } from './why.js';

// Mission Control: every open deal, in three tabs. Clicking a column heading sorts by it, and clicking it
// again turns the order around. Clicking a deal opens the company's page.
const TABS = { sales: 'Sales', expansion: 'Expansion', renewals: 'Renewals' };
const NONE = 'none'; // the filter for deals where something is not filled in yet
const STALE_DAYS = 5; // from here on, the days are red
const TESTED = 10; // from here on, the testing score is highlighted

const OWNERS = ['Maya', 'Jordan', 'Priya', 'Ken'];
const FORECASTS = ['Commit', 'Best Case'];
const PERSONAS = ['Reformer', 'Guru'];
const USES = ['Extract', 'Back Office'];
const STAGES = { sales: ['Pre-POC', 'POC', 'Post-POC'], expansion: ['Initial', 'POC', 'Post-POC'], renewals: ['Onboarding', 'Active', 'Pre-renewal'] };
const DOT = { POC: 'amber', 'Pre-renewal': 'amber', 'Post-POC': 'purple', Onboarding: 'green', Active: 'green' };

// Each column: its heading, what it sorts by, and whether its first click puts the highest first.
// Anything not filled in stays at the bottom, whichever way the list is sorted.
const order = (list) => (value) => (value ? list.indexOf(value) : null);
const COLUMNS = {
  deal: ['Deal', (d) => dealTitle(d), false],
  acv: ['ACV', (d) => d.acv, true],
  forecast: ['Forecast', (d) => order(FORECASTS)(d.forecast), false],
  close: ['Close', (d) => d.close.getTime(), false],
  stage: ['Stage', (d) => STAGES[ui.tab].indexOf(d.stage), false],
  persona: ['Persona', (d) => d.persona || null, false],
  use: ['Use case', (d) => d.use || null, false],
  testing: ['Testing', (d) => d.testing, true],
  stale: ['Stale', (d) => d.stale, true],
};
const ui = { tab: 'sales', sort: 'acv', down: true, owner: '', stage: '', forecast: '', persona: '', use: '' };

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
    <tr>
      <td><div class="mc-deal"><span class="plg-face sq" style="background:${d.color}" aria-hidden="true">${d.company[0]}</span>
        <div><a class="mc-name" href="#sales-timing-${d.slug}" data-open="${d.slug}">${dealTitle(d)}</a><span>${d.owner}</span></div></div></td>
      <td class="mc-acv">${money(d.acv)}</td>
      <td>${d.forecast ? `<span class="plg-chip ${d.forecast === 'Commit' ? 'done' : 'surge mc-best'}">${d.forecast}</span>` : '<span class="plg-chip" aria-label="No forecast">–</span>'}</td>
      <td class="mc-close ${thisQuarter(d) ? 'soon' : ''}">${shortDate(d.close)}</td>
      <td class="mc-stage"><i class="${DOT[d.stage] || ''}"></i>${d.stage}</td>
      <td>${d.persona ? `<span class="mc-tag ${d.persona.toLowerCase()}">${d.persona}</span>` : dash}</td>
      <td>${d.use ? `<span class="mc-tag ${d.use === 'Extract' ? 'extract' : 'office'}">${d.use}</span>` : dash}</td>
      <td class="mc-mid"><span class="mc-test ${d.testing >= TESTED ? 'high' : ''}">${d.testing}</span></td>
      <td class="mc-stale ${d.stale >= STALE_DAYS ? 'old' : ''}" aria-label="${d.stale} days since anything happened">-${d.stale}d</td>
    </tr>`;
}

export function renderMission(el, { search, toast }) {
  opened.slug = '';
  const is = (key, value) => !ui[key] || (ui[key] === NONE ? !value : ui[key] === value);
  const rows = DEALS[ui.tab]
    .filter((d) => is('owner', d.owner) && is('stage', d.stage) && is('forecast', d.forecast) && is('persona', d.persona) && is('use', d.use)
      && (!search || d.company.toLowerCase().includes(search)))
    .sort(compare);
  const odds = ui.tab === 'renewals' ? RENEWAL_ODDS : FORECAST_ODDS;
  const filtered = ['owner', 'stage', 'forecast', 'persona', 'use'].some((k) => ui[k]);
  const card = (label, value, note, cls = '') => `<div class="mc-card ${cls}"><span>${label}</span><b>${value}</b><small>${note}</small></div>`;
  const menu = (key, label, all, list, none) => dropdown(key, label, [['', all], ...list.map((x) => [x, x]), ...(none ? [[NONE, none]] : [])], ui[key], ui[key]);

  el.innerHTML = `
    <div class="plg mc">
      <h1>Mission Control</h1>
      <p class="mc-count" role="status">${rows.length} active ${rows.length === 1 ? 'deal' : 'deals'}</p>
      ${whyHtml('mission')}
      <div class="mc-cards">
        ${card('Open pipeline', money(sum(rows, (d) => d.acv)), '')}
        ${card('Weighted', money(sum(rows, (d) => d.acv * odds[d.forecast])), 'ACV × forecast %', 'main-one')}
        ${card('Commit', money(sum(rows.filter((d) => d.forecast === 'Commit'), (d) => d.acv)), '90% deals')}
        ${card(`Closing Q${Math.floor(TODAY.getMonth() / 3) + 1}`, money(sum(rows.filter(thisQuarter), (d) => d.acv)), 'by close date')}
      </div>
      <div class="tm"><div class="tm-tabs mc-tabs" role="group" aria-label="Kind of deal">
        ${Object.entries(TABS).map(([k, name]) => `<button type="button" data-tab="${k}" class="${ui.tab === k ? 'on' : ''}" aria-pressed="${ui.tab === k}">${name} <span>${DEALS[k].length}</span></button>`).join('')}
      </div></div>
      <div class="mc-filters">
        ${menu('owner', 'Owner', 'All owners', OWNERS)}
        ${menu('stage', 'Stage', 'All stages', STAGES[ui.tab])}
        ${menu('forecast', 'Forecast', 'All forecasts', FORECASTS, 'No forecast')}
        ${menu('persona', 'Persona', 'All personas', PERSONAS, 'No persona')}
        ${menu('use', 'Use case', 'All use cases', USES, 'No use case')}
        ${filtered ? '<button type="button" class="link-btn" data-clear>Clear filters</button>' : ''}
      </div>
      <div class="table-wrap mc-table">
        <table>
          <thead><tr>${Object.entries(COLUMNS).map(([k, [name]]) => {
            const on = ui.sort === k;
            return `<th scope="col" class="mc-h-${k}" ${on ? `aria-sort="${ui.down ? 'descending' : 'ascending'}"` : ''}><button type="button" data-sort="${k}" class="${on ? 'on' : ''}">${name}<i aria-hidden="true">${on ? (ui.down ? '▾' : '▴') : ''}</i></button></th>`;
          }).join('')}</tr></thead>
          <tbody>${rows.map(rowHtml).join('') || '<tr><td colspan="9" class="empty-row">No deals match.</td></tr>'}</tbody>
        </table>
      </div>
      <p class="mx-foot">Sample data. ACV is what a deal pays in a year. Close dates in this quarter are bold. Stale is the days since anything happened on a deal, and turns red at ${STALE_DAYS}.</p>
    </div>`;

  // Redraws, then puts the keyboard and the table back where they were.
  const redraw = (focus) => {
    const left = el.querySelector('.mc-table').scrollLeft;
    renderMission(el, { search, toast });
    el.querySelector('.mc-table').scrollLeft = left;
    if (focus) el.querySelector(focus)?.focus({ preventScroll: true });
  };
  const set = (change, focus) => { Object.assign(ui, change); redraw(focus); };
  const on = (attr, fn) => el.querySelectorAll(`[${attr}]`).forEach((b) => b.addEventListener('click', () => fn(b.getAttribute(attr))));
  // Each tab has its own stages, so that filter starts over.
  on('data-tab', (tab) => set({ tab, stage: '' }, `[data-tab="${tab}"]`));
  on('data-sort', (k) => set({ sort: k, down: ui.sort === k ? !ui.down : COLUMNS[k][2] }, `[data-sort="${k}"]`));
  on('data-clear', () => set({ owner: '', stage: '', forecast: '', persona: '', use: '' }, '[data-menu="owner"]'));
  on('data-open', (slug) => { opened.slug = slug; });
  wireDropdowns(el, (key, value) => set({ [key]: value }, `[data-menu="${key}"]`));
}
