import { ACCOUNT_BY_ID } from './data.js';
import { COMPANY_ISSUES, markFixed, toFix } from './dataQuality.js';
import { companies } from './salesPivot.js';
import { companyLink } from './companyPanel.js';
import { downloadCsv } from './shared.js';

// Company data to fix, at the top of Enrichment, on Enrichment and Sequencing: one line for each thing that is wrong with a company, the same ones that
// Data quality on SQL and MQL Performance counts. Fixing one here takes it out of this month's count there.
// The suggested values are the ones every other page already shows for the company. SAMPLE DATA.
const PAGE = 25;
const ui = { show: 'open', issue: '', limit: PAGE };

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

export function renderDataFixes(el, { search, toast, priority, ownerOf }) {
  const every = toFix().map((x) => { const a = ACCOUNT_BY_ID.get(x.id); return { ...x, a, fix: FIX[x.key], p: priority(a) }; });
  const count = (fixed) => every.filter((x) => x.fixed === fixed).length;
  const rows = every.filter((x) => x.fixed === (ui.show === 'fixed') && (!ui.issue || x.key === ui.issue) && (!search || x.a.name.toLowerCase().includes(search)))
    .sort((x, y) => y.p - x.p || x.a.name.localeCompare(y.a.name, undefined, { numeric: true }));
  const open = every.filter((x) => !x.fixed);

  el.innerHTML = `
    <p class="section-desc">Every line is something missing or wrong in a company’s record, with a suggested fix. The companies that matter most come first.</p>
    <div class="q-top">
      <div><span id="df-show">Lines</span>
        <div class="seg small" role="group" aria-labelledby="df-show">${[['open', 'To fix', count(false)], ['fixed', 'Fixed', count(true)]].map(([k, name, n]) => `<button type="button" data-df-show="${k}" aria-pressed="${ui.show === k}" class="${ui.show === k ? 'on' : ''}">${name} (${n.toLocaleString('en-US')})</button>`).join('')}</div></div>
      <label><span>What is wrong</span><select class="select small-sq" data-df-issue><option value="">Everything</option>${Object.entries(COMPANY_ISSUES).map(([k, name]) => `<option value="${k}" ${ui.issue === k ? 'selected' : ''}>${name} (${open.filter((x) => x.key === k).length})</option>`).join('')}</select></label>
      <button class="btn" type="button" data-df-csv>Export CSV</button>
    </div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>Priority</th><th>Company</th><th>What is wrong</th><th>Now</th><th>Suggested fix</th><th>Owner</th><th></th></tr></thead>
        <tbody>${rows.slice(0, ui.limit).map((x) => `
          <tr>
            <td class="prio">${x.p}</td>
            <td><span class="co"><b>${companyLink(x.a.name)}</b></span></td>
            <td><span class="chip grey tiny">${COMPANY_ISSUES[x.key]}</span></td>
            <td class="muted">${x.fixed ? x.fix.done || 'Fixed' : x.fix.now(x.a)}</td>
            <td>${x.fix.to(x.a, ownerOf)}</td>
            <td>${x.key === 'owner' && !x.fixed ? '<span class="muted">None</span>' : ownerOf(x.a)}</td>
            <td class="r"><button class="btn mini" type="button" data-df="${x.key}|${x.id}" aria-label="${x.fixed ? 'Undo' : x.fix.go || 'Fix'}: ${COMPANY_ISSUES[x.key]}, ${x.a.name}">${x.fixed ? 'Undo' : x.fix.go || 'Fix'}</button></td>
          </tr>`).join('') || `<tr><td colspan="7" class="empty-row">${ui.show === 'fixed' ? 'Nothing fixed yet.' : 'Nothing to fix.'}</td></tr>`}</tbody>
      </table>
      ${rows.length > ui.limit ? `<div class="table-foot"><button class="btn" type="button" data-df-more>Show ${Math.min(PAGE, rows.length - ui.limit)} more</button></div>` : ''}
    </div>
    <p class="mx-foot">Sample data. These are the company rows of Data quality on SQL and MQL Performance, so a line fixed here also leaves the count for this month there. Companies without any contacts are not repeated here, since they are under “No contacts at all” in Fill In What Is Missing.</p>`;

  const redraw = (focus) => { renderDataFixes(el, { search, toast, priority, ownerOf }); el.querySelector(focus)?.focus({ preventScroll: true }); };
  el.querySelectorAll('[data-df-show]').forEach((b) => b.addEventListener('click', () => { ui.show = b.dataset.dfShow; ui.limit = PAGE; redraw(`[data-df-show="${ui.show}"]`); }));
  el.querySelector('[data-df-issue]').addEventListener('change', (e) => { ui.issue = e.target.value; ui.limit = PAGE; redraw('[data-df-issue]'); });
  el.querySelector('[data-df-more]')?.addEventListener('click', () => { ui.limit += PAGE; redraw('[data-df-more]'); });
  const buttons = [...el.querySelectorAll('[data-df]')];
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    const x = rows[i];
    markFixed(x.key, x.id, !x.fixed);
    toast(x.fixed ? `${x.a.name} is back in the lines to fix` : `${x.a.name}: ${x.key === 'duplicate' ? 'duplicates merged' : 'fixed'} (sample data, not written to HubSpot)`);
    redraw();
    el.querySelectorAll('[data-df]')[Math.min(i, el.querySelectorAll('[data-df]').length - 1)]?.focus({ preventScroll: true }); // the line that took its place
  }));
  el.querySelector('[data-df-csv]').addEventListener('click', () => downloadCsv(`company-data-${ui.show === 'fixed' ? 'fixed' : 'to-fix'}.csv`, ['Priority', 'Company', 'What is wrong', 'Now', 'Suggested fix', 'Owner'],
    rows.map((x) => [x.p, x.a.name, COMPANY_ISSUES[x.key], x.fixed ? x.fix.done || 'Fixed' : x.fix.now(x.a), x.fix.to(x.a, ownerOf), x.key === 'owner' && !x.fixed ? '' : ownerOf(x.a)])));
}
