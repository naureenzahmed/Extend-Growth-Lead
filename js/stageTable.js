import { ODDS, STATUSES, WON } from './accountStatus.js';
import { moveOf } from './deals.js';

// Value by stage and what moved this week, at the top of Mission Control.
const sum = (list, key) => list.reduce((n, d) => n + d[key], 0);
const dealMoney = (v) => (Math.abs(v) >= 999500 ? `$${(v / 1e6).toFixed(2)}M` : Math.abs(v) >= 1000 ? `$${Math.round(v / 1000)}k` : `$${Math.round(v)}`);

// The stages are in accountStatus.js.
const stepLabel = (status) => `${STATUSES.indexOf(status) + 1}. ${status}`;
export const SALES_STEPS = STATUSES.map((status) => ({ status, label: stepLabel(status), odds: ODDS[status], won: WON.includes(status), has: (d) => d.status === status }));

// Every step: { label, odds, won, has }. Deals need value, expected and risks. Signed clients and the ones we onboard have their own rows but are
// left out of the total, as they are won.
export function stageTable(deals, steps = SALES_STEPS) {
  const rows = steps.map((s) => { const list = deals.filter(s.has); return { ...s, list, value: sum(list, 'value'), expected: sum(list, 'expected') }; });
  const open = rows.filter((r) => !r.won).flatMap((r) => r.list);
  const max = Math.max(1, ...rows.map((r) => r.value));
  const risky = (list) => list.filter((d) => d.risks.length).length;
  return `
    <div class="table-wrap">
      <table class="data wp-stages">
        <thead><tr><th>Stage</th><th class="r">Deals</th><th class="r">First-year value</th><th class="wp-bar-col"><span class="sr">Chart</span></th><th class="r">Chance of signing</th><th class="r">Expected revenue</th><th class="r">At risk</th></tr></thead>
        <tbody>${rows.map((r) => `
          <tr><td>${r.label}</td><td class="r">${r.list.length}</td><td class="r">${dealMoney(r.value)}</td>
            <td class="wp-bar-col"><i class="wp-bar" style="width:${(r.value / max) * 100}%"></i></td>
            <td class="r">${Math.round(r.odds * 100)}%</td><td class="r">${dealMoney(r.expected)}</td><td class="r">${r.won ? '<span class="dash">N/A</span>' : risky(r.list)}</td></tr>`).join('')}
        </tbody>
        <tfoot><tr><td>Total still open</td><td class="r">${open.length}</td><td class="r">${dealMoney(sum(open, 'value'))}</td><td class="wp-bar-col"></td><td></td><td class="r">${dealMoney(sum(open, 'expected'))}</td><td class="r">${risky(open)}</td></tr></tfoot>
      </table>
    </div>`;
}

// '5 forward, 11 new, 1 back'
export function movesText(moved) {
  const n = (kind) => moved.filter((d) => moveOf(d) === kind).length;
  return [[n('forward'), 'forward'], [n('new'), 'new'], [n('back'), 'back'], [n('won'), 'won'], [n('out'), 'left']].filter(([x]) => x).map(([x, l]) => `${x} ${l}`).join(', ');
}
