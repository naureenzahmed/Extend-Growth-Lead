import { ACCOUNT_BY_ID } from './data.js';
import { COMPANY_ISSUES, markFixed, toFix } from './dataQuality.js';
import { companies } from './salesPivot.js';
import { companyLink } from './companyPanel.js';
import { downloadCsv } from './shared.js';
import { anyUsed, applyColumns, clearAll, columnsHead, columnsMenu, newState, wireColumns } from './columnMenus.js';

// Company data to fix, at the top of Enrichment, on Enrichment and Sequencing: one line for each thing that is wrong with a company, the same ones that
// Data Quality below it counts. Fixing one here takes it out of this month's count there, and fixed() is called so it is drawn again.
// The suggested values are the ones every other page already shows for the company. SAMPLE DATA.
const FEW = 10; // how many rows show before the list is opened
const ui = { show: 'open', all: false };
const cols = newState('p'); // what is picked under the column titles. What is wrong, above the table, changes the same picks

let sizes;
const employeesOf = (a) => { sizes ||= new Map(companies().map((c) => [c.name, c.employees])); return sizes.get(a.name); };
// What each line says is there now, what to change it to, and what its button is called.
const FIX = {
  duplicate: { now: () => 'Saved more than once', to: () => 'Keep the newest record and merge the others', go: 'Merge', done: 'Merged' },
  employees: { now: () => 'Empty', to: (a) => `${employeesOf(a).toLocaleString('en-US')} employees` },
  owner: { now: () => 'Empty', to: (a, ownerOf) => ownerOf(a) },
  industry: { now: () => 'Empty', to: (a) => a.area },
  domain: { now: () => 'Empty', to: (a) => a.domain },
  personal: { now: () => 'A personal email provider', to: (a) => a.domain },
};

// The columns, with how each one sorts and filters (columnMenus.js). Each line comes with the words it shows.
const words = (key) => (x, y) => x[key].localeCompare(y[key], undefined, { numeric: true });
const AZ = ['A to Z', 'Z to A'];
const byPriority = (x, y) => y.p - x.p || words('name')(x, y);
const then = (by) => (x, y) => by(x, y) || byPriority(x, y); // the same answer: the company that matters most first
const columnsOf = (every) => {
  const answers = (key) => () => [...new Set(every.map((x) => x[key]))].sort((a, b) => (a === 'None') - (b === 'None') || a.localeCompare(b)).map((v) => [v, v]);
  return {
    p: { name: 'Priority', down: true, ways: ['Highest first', 'Lowest first'], by: byPriority, range: 'points', read: (x) => x.p },
    name: { name: 'Company', ways: AZ, by: then(words('name')), text: true, read: (x) => x.name },
    wrong: { name: 'What is wrong', ways: AZ, by: then(words('wrong')), options: () => Object.entries(COMPANY_ISSUES), read: (x) => [x.key] },
    now: { name: 'Now', ways: AZ, by: then(words('now')), options: answers('now'), read: (x) => [x.now] },
    to: { name: 'Suggested fix', ways: AZ, by: then(words('to')), text: true, hint: 'Part of the fix', read: (x) => x.to },
    owner: { name: 'Owner', ways: AZ, by: then(words('owner')), options: answers('owner'), read: (x) => [x.owner] },
  };
};

export function renderDataFixes(el, { search, toast, priority, ownerOf, fixed }) {
  const every = toFix().map((x) => { const a = ACCOUNT_BY_ID.get(x.id); const fix = FIX[x.key];
    return { ...x, a, fix, p: priority(a), name: a.name, wrong: COMPANY_ISSUES[x.key], now: x.fixed ? fix.done || 'Fixed' : fix.now(a), to: fix.to(a, ownerOf), owner: x.key === 'owner' && !x.fixed ? 'None' : ownerOf(a) };
  });
  const lines = every.filter((x) => x.fixed === (ui.show === 'fixed'));
  const COLUMNS = columnsOf(lines), filtered = anyUsed(cols, COLUMNS), issue = cols.picks.wrong || [];
  const count = (fixed) => every.filter((x) => x.fixed === fixed).length;
  const rows = applyColumns(lines.filter((x) => !search || x.name.toLowerCase().includes(search)), COLUMNS, cols);

  el.innerHTML = `
    <p class="section-desc">Every line is something missing or wrong in a company’s record, with a suggested fix. The companies that matter most come first.</p>
    <div class="q-top">
      <div><span id="df-show">Lines</span>
        <div class="seg small" role="group" aria-labelledby="df-show">${[['open', 'To fix', count(false)], ['fixed', 'Fixed', count(true)]].map(([k, name, n]) => `<button type="button" data-df-show="${k}" aria-pressed="${ui.show === k}" class="${ui.show === k ? 'on' : ''}">${name} (${n.toLocaleString('en-US')})</button>`).join('')}</div></div>
      <label><span>What is wrong</span><select class="select small-sq" data-df-issue><option value="">Everything</option>${Object.entries(COMPANY_ISSUES).map(([k, name]) => `<option value="${k}" ${issue.length === 1 && issue[0] === k ? 'selected' : ''}>${name} (${lines.filter((x) => x.key === k).length})</option>`).join('')}${issue.length > 1 ? `<option value="many" selected>${issue.length} picked</option>` : ''}</select></label>
      <button class="btn" type="button" data-df-csv>Export CSV</button>
      ${filtered ? `<p class="df-count" role="status">${rows.length.toLocaleString('en-US')} of ${lines.length.toLocaleString('en-US')} lines <button type="button" class="link-btn" data-df-clear>Clear filters</button></p>` : ''}
    </div>
    <div class="cm-box"><div class="table-wrap">
      <table class="data">
        ${columnsHead(COLUMNS, cols).replace('</tr></thead>', '<th></th></tr></thead>')}
        <tbody>${(ui.all ? rows : rows.slice(0, FEW)).map((x) => `
          <tr>
            <td class="prio">${x.p}</td>
            <td><span class="co"><b>${companyLink(x.a.name)}</b></span></td>
            <td><span class="chip grey tiny">${x.wrong}</span></td>
            <td class="muted">${x.now}</td>
            <td>${x.to}</td>
            <td>${x.owner === 'None' ? '<span class="muted">None</span>' : x.owner}</td>
            <td class="r"><button class="btn mini" type="button" data-df="${x.key}|${x.id}" aria-label="${x.fixed ? 'Undo' : x.fix.go || 'Fix'}: ${COMPANY_ISSUES[x.key]}, ${x.a.name}">${x.fixed ? 'Undo' : x.fix.go || 'Fix'}</button></td>
          </tr>`).join('') || `<tr><td colspan="7" class="empty-row">${filtered && lines.length ? 'No lines match. Try fewer filters.' : ui.show === 'fixed' ? 'Nothing fixed yet.' : 'Nothing to fix.'}</td></tr>`}</tbody>
      </table>
      ${rows.length > FEW ? `<div class="table-foot"><button class="btn" type="button" data-df-more aria-expanded="${ui.all}">${ui.all ? 'Show less' : `And ${(rows.length - FEW).toLocaleString('en-US')} more`}</button></div>` : ''}
    </div>${columnsMenu(COLUMNS, cols)}</div>
    <p class="mx-foot">Sample data. These are the company rows of Data Quality below, so a line fixed here also leaves the count for this month there. Companies without any contacts are not repeated here, since they are counted in “No contacts at all” at the top of Enrichment.</p>`;

  const redraw = (focus) => {
    const across = el.querySelector('.table-wrap').scrollLeft; // on a phone the table scrolls sideways
    renderDataFixes(el, { search, toast, priority, ownerOf, fixed });
    el.querySelector('.table-wrap').scrollLeft = across;
    el.querySelector(focus)?.focus({ preventScroll: true });
  };
  wireColumns(el, COLUMNS, cols, redraw);
  el.querySelector('[data-df-clear]')?.addEventListener('click', () => { clearAll(cols); redraw('[data-df-issue]'); });
  el.querySelectorAll('[data-df-show]').forEach((b) => b.addEventListener('click', () => { ui.show = b.dataset.dfShow; ui.all = false; clearAll(cols); redraw(`[data-df-show="${ui.show}"]`); }));
  el.querySelector('[data-df-issue]').addEventListener('change', (e) => { if (e.target.value !== 'many') cols.picks.wrong = e.target.value ? [e.target.value] : []; redraw('[data-df-issue]'); });
  el.querySelector('[data-df-more]')?.addEventListener('click', () => {
    ui.all = !ui.all;
    redraw('[data-df-more]');
    if (!ui.all) el.scrollIntoView({ block: 'start' }); // the list closed above where the page was scrolled to
  });
  const buttons = [...el.querySelectorAll('[data-df]')];
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    const x = rows[i];
    markFixed(x.key, x.id, !x.fixed);
    fixed();
    toast(x.fixed ? `${x.a.name} is back in the lines to fix` : `${x.a.name}: ${x.key === 'duplicate' ? 'duplicates merged' : 'fixed'} (sample data, not written to HubSpot)`);
    redraw();
    el.querySelectorAll('[data-df]')[Math.min(i, el.querySelectorAll('[data-df]').length - 1)]?.focus({ preventScroll: true }); // the line that took its place
  }));
  el.querySelector('[data-df-csv]').addEventListener('click', () => downloadCsv(`company-data-${ui.show === 'fixed' ? 'fixed' : 'to-fix'}.csv`, ['Priority', 'Company', 'What is wrong', 'Now', 'Suggested fix', 'Owner'],
    rows.map((x) => [x.p, x.name, x.wrong, x.now, x.to, x.owner === 'None' ? '' : x.owner])));
}
