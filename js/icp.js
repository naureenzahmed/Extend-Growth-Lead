import { titleCase } from './titles.js';
import { companies } from './salesPivot.js';
import { companyLink, openCompany } from './companyPanel.js';
import { downloadCsv } from './shared.js';
import { everyAccount } from '../revenue-ops/js/timing-data.js';

// How well a company fits our ideal customer profile (ICP), out of 100, and the list of companies on the right that shows it.
// It is worked out from what the pivot table on Activity Mapping knows about each company.
// ASSUMPTION: what our ideal customer looks like, and how much each part counts. Edit it here.
const PARTS = [
  { name: 'Industry', most: 30, of: (c) => (DOCUMENT_HEAVY.includes(c.area) ? 30 : 12), text: (c) => c.area },
  { name: 'Company size', most: 20, of: (c) => (c.employees > 50 ? 20 : c.employees > 10 ? 14 : 4), text: (c) => `${c.employees.toLocaleString('en-US')} ${c.employees === 1 ? 'person' : 'people'}` },
  { name: 'Pages a month', most: 25, of: (c) => ({ 'Over 500,000 pages': 25, '150,000 to 500,000 pages': 20, '50,000 to 150,000 pages': 12 })[c.volume] || 4, text: (c) => c.volume },
  { name: 'Engineering team', most: 25, of: (c) => ({ 'No engineers': 0, '1 to 5 engineers': 12 })[c.team] ?? 25, text: (c) => c.team },
];
const DOCUMENT_HEAVY = ['Fintech', 'Insurance', 'Healthcare', 'Health tech', 'Logistics', 'Real estate', 'Accounting and tax', 'Legal tech'];
export const STRONG = 75;
const BANDS = [['Strong fit', STRONG, 'green'], ['Good fit', 50, 'amber'], ['Low fit', 0, 'grey']];

let byName;
export function icpFit(name) {
  const c = (byName ??= new Map(companies().map((x) => [x.name, x]))).get(name);
  const parts = PARTS.map((p) => ({ name: p.name, text: p.text(c), points: p.of(c), most: p.most }));
  const score = parts.reduce((n, p) => n + p.points, 0);
  const [band, , color] = BANDS.find(([, least]) => score >= least);
  return { score, band, color, parts };
}

// Opens the list. rows is [{ name, count }], and what is the name of the count, such as 'interactions'.
export function openIcpList({ title, sub, rows, what }) {
  const list = rows.map((r) => ({ ...r, ...icpFit(r.name) })).sort((a, b) => b.score - a.score || b.count - a.count);
  const pages = new Map(everyAccount().map((a) => [a.name, a.slug])); // the account page a deal on Mission Control opens
  const dlg = document.createElement('dialog');
  dlg.className = 'ci-panel icp-panel';
  dlg.setAttribute('aria-labelledby', 'icp-title');
  let band = '';
  const shown = () => list.filter((c) => !band || c.band === band);
  const pill = (name, label, n) => `<button type="button" class="icp-pill" data-band="${name}" aria-pressed="${band === name}">${label} <b>${n.toLocaleString('en-US')}</b></button>`;
  dlg.innerHTML = `
    <div class="ci-head"><div><h2 id="icp-title">${titleCase(title)}</h2><p>${sub}</p></div><button type="button" class="ci-close" aria-label="Close">×</button></div>
    <div class="icp-pills" role="group" aria-label="ICP fit"></div>
    <div class="icp-top"><span>Best fit first. Click a company to see its details.</span><button type="button" class="btn" data-csv>Export CSV</button></div>
    <ul class="icp-list"></ul>
    <details class="icp-how"><summary>How ICP Fit Is Worked Out</summary>
      <p>Each company gets a score out of 100: ${PARTS.map((p) => `${p.name.toLowerCase()} (${p.most})`).join(', ')}. The best score goes to companies in industries that handle many documents, with over 50 people, over 500,000 pages a month, and at least 6 engineers. ${BANDS[0][1]} or more is a strong fit, and ${BANDS[1][1]} or more is a good fit.</p></details>
    <p class="mx-foot">Sample data. The scoring is a starting point until our ideal customer profile is confirmed.</p>`;
  const draw = () => {
    dlg.querySelector('.icp-pills').innerHTML = pill('', 'All', list.length) + BANDS.map(([name]) => pill(name, name, list.filter((c) => c.band === name).length)).join('');
    dlg.querySelector('.icp-list').innerHTML = shown().map((c) => `
      <li data-row="${c.name}"><div class="icp-line">${companyLink(c.name)}<span class="icp-score"><b>${c.score}%</b><span class="icp-band ${c.color}">${c.band}</span></span></div>
        <div class="icp-bar"><i class="${c.color}" style="width:${c.score}%"></i></div>
        <p>${c.parts.map((p) => p.text).join(' · ')}</p><p class="icp-end">${c.count.toLocaleString('en-US')} ${c.count === 1 ? what.replace(/s$/, '') : what}${pages.has(c.name) ? `<a href="#sales-timing-${pages.get(c.name)}">Account page</a>` : ''}</p></li>`).join('') || '<li>No companies here.</li>';
  };
  const close = () => dlg.close();
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('.ci-close')) return close();
    const pressed = e.target.closest('[data-band]');
    if (pressed) { band = pressed.dataset.band; draw(); dlg.querySelector(`[data-band="${band}"]`).focus(); return undefined; }
    if (e.target.closest('[data-csv]')) return downloadCsv('companies-by-icp-fit.csv', ['Company', 'ICP fit', 'Score out of 100', ...PARTS.map((p) => p.name), what[0].toUpperCase() + what.slice(1)], shown().map((c) => [c.name, c.band, c.score, ...c.parts.map((p) => p.text), c.count]));
    // The name opens the company by itself. The rest of its row does the same.
    const row = e.target.closest('[data-row]');
    if (row && !e.target.closest('[data-company], a')) openCompany(row.dataset.row);
    return undefined;
  });
  window.addEventListener('hashchange', close);
  dlg.addEventListener('close', () => { window.removeEventListener('hashchange', close); dlg.remove(); });
  draw();
  document.body.appendChild(dlg);
  dlg.showModal();
  dlg.querySelector('.ci-close').focus();
}
