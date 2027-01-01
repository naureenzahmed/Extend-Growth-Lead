import { blue } from './blues.js';
import { allDeals } from './deals.js';
import { shownCompanies } from './salesPivot.js';
import { SALES_STEPS } from './stageTable.js';
import { load } from './store.js';

// By Stage, on Activity Mapping in Sales Operations: the deals in Value by Stage on Mission Control, laid out like the tables under
// Qualification. The filters at the top of the page apply, and there is no time period, so every deal counts.
const sum = (list, key) => list.reduce((n, d) => n + d[key], 0);
const money = (v) => `$${Math.round(v).toLocaleString('en-US')}`;
const share = (v) => `${Math.round(v * 100)}%`;
const atRisk = (list) => list.filter((d) => d.risks.length).length;

// Each column: its heading, the number, how it is written, and the most it can be. Without a most, the darkest cell is the highest one.
const COLUMNS = [
  ['Deals', (r) => r.list.length, (v) => v],
  ['First-year value', (r) => sum(r.list, 'value'), money],
  ['Chance of signing', (r) => r.odds, share, 1],
  ['Expected revenue', (r) => sum(r.list, 'expected'), money],
  ['At risk', (r) => (r.won || !r.list.length ? null : atRisk(r.list) / r.list.length), share, 1],
];

export function stageHeat(search) {
  const names = new Set(shownCompanies().map((c) => c.name));
  const deals = allDeals(load()).filter((d) => d.status && names.has(d.a.name) && (!search || d.a.name.toLowerCase().includes(search)));
  const rows = SALES_STEPS.map((s) => ({ ...s, list: deals.filter(s.has) }));
  const tops = COLUMNS.map(([, of, , most]) => most || Math.max(1, ...rows.map(of)));
  const cell = (r, [, of, show], i) => {
    const v = of(r);
    if (v === null) return '<td class="r muted">N/A</td>';
    const { bg, text } = blue(v / tops[i]);
    return `<td class="r" ${v ? `style="background:${bg};color:${text}"` : ''}>${show(v)}</td>`;
  };
  const rowHtml = (r) => `<tr><td>${r.label}</td>${COLUMNS.map((c, i) => cell(r, c, i)).join('')}</tr>`;
  const open = deals.filter((d) => d.open);
  const total = (label, list) => `<tr class="sh-total"><td>${label}</td><td class="r">${list.length}</td><td class="r">${money(sum(list, 'value'))}</td><td></td><td class="r">${money(sum(list, 'expected'))}</td><td class="r">${open.length ? share(atRisk(open) / open.length) : 'N/A'}</td></tr>`;
  return `
    <section class="sh">
      <div class="section-head"><h2>By Stage</h2></div>
      <p class="section-desc">Every deal on the Sales tab of Mission Control, plus the signed ones, for the companies that match the filters above.</p>
      <div class="table-wrap">
        <table class="data q-table">
          <thead><tr><th>Deal stage</th>${COLUMNS.map(([name]) => `<th class="r">${name}</th>`).join('')}</tr></thead>
          <tbody>${rows.filter((r) => !r.won).map(rowHtml).join('')}${total('Total still open', open)}${rows.filter((r) => r.won).map(rowHtml).join('')}</tbody>
          <tfoot>${total('Total, open and signed', deals)}</tfoot>
        </table>
      </div>
      <p class="mx-foot">Sample data. A darker blue is a higher number in its column. At risk is the share of open deals with at least one risk, for the same reasons as on Mission Control.</p>
    </section>`;
}
