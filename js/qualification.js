import { ACCOUNTS, DEALS, BANT, DEAL_STAGES, ME, ROLES, SIZES, committee } from './data.js';
import { ACCOUNT_EXECUTIVES, aeOf } from './team.js';
import { blue } from './blues.js';
import { shownCompanies } from './salesPivot.js';

const PIPELINES = { live: 'Live pipeline', won: 'Closed won', lost: 'Closed lost', all: 'All deals' };
const REACHED = { '': 'Any stage', ...Object.fromEntries(DEAL_STAGES.slice(1).map((s) => [s, `${s} or later`])) };
const SMALL = 10; // Below this many deals, show counts instead of a percentage.

const START = { pipeline: 'live', book: 'everyone', reached: '' };
const ui = { ...START }, byIndustry = { ...START, show: 'qualification', size: '' }; // Qualification and By Industry each have their own filters

// companies has the ones that fit the filters at the top of the page, by name.
function deals(search, companies, ui) {
  return DEALS.filter((d) => companies.has(d.name) && (ui.pipeline === 'all' || d.pipeline === ui.pipeline)
    && (ui.book === 'everyone' || aeOf(d.rep) === aeOf(ME))
    && (!ui.reached || DEAL_STAGES.indexOf(d.reached) >= DEAL_STAGES.indexOf(ui.reached))
    && (!search || d.name.toLowerCase().includes(search) || d.rep.toLowerCase().includes(search)));
}

function tally(list, el) {
  const t = { yes: 0, no: 0, unclear: 0, blank: 0, prose: 0 };
  list.forEach((d) => {
    const a = d.answers[el];
    t[a.v]++;
    if (a.prose) t.prose++;
  });
  t.answered = t.yes + t.no;
  t.pct = t.answered ? Math.round((t.yes / t.answered) * 100) : null;
  return t;
}

// The higher the rate, the darker the blue.
function heat(pct) {
  if (pct == null) return '';
  const { bg, text } = blue(pct / 100);
  return `background:${bg};color:${text}`;
}

function rateCell(list, el) {
  const t = tally(list, el);
  if (list.length < SMALL) return `<td class="r">${t.answered ? `${t.yes}/${t.answered}` : 'N/A'}</td>`;
  return `<td class="r" style="${heat(t.pct)}">${t.pct == null ? 'N/A' : `${t.pct}%`}</td>`;
}

const isAnswered = (d) => BANT.some((b) => d.answers[b].v !== 'blank');

const filters = (ui) => [['pipeline', 'Deals', PIPELINES], ['book', 'Book', { everyone: 'Everyone', mine: 'My deals' }], ['reached', 'Reached', REACHED]].map(([key, label, options]) => `
    <label class="q-filter"><span>${label}</span>
      <select class="select small-sq" data-f="${key}">
        ${Object.entries(options).map(([v, l]) => `<option value="${v}" ${ui[key] === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select></label>`).join('');
const wireFilters = (el, ui, redraw) => el.querySelectorAll('[data-f]').forEach((s) => s.addEventListener('change', () => {
  ui[s.dataset.f] = s.value;
  redraw();
  el.querySelector(`[data-f="${s.dataset.f}"]`).focus({ preventScroll: true });
}));

// What the By Industry table can show. All but the first have a column for each role on the Buying Committee, with the share of
// companies where has(company, whether we found someone for that role) is true.
const SHOW = {
  qualification: { name: 'Qualification', desc: 'How many of the deals in each industry have a clear yes, for the companies that match the filters above.' },
  coverage: { name: 'Committee coverage', desc: 'The share of companies where we found someone for each role on the Buying Committee.', has: (a, found) => found },
  engaged: { name: 'Engaged in 30 days', desc: 'The share of companies that did something with us in the last 30 days, and where we found someone for that role.', has: (a, found) => found && a.activity?.daysAgo <= 30 },
  aware: { name: 'Aware or above', desc: 'The share of companies that are Aware, Engaged or Hot, and where we found someone for that role.', has: (a, found) => found && a.stage !== 'Unaware' },
  gap: { name: 'Accounts with a gap', desc: 'The share of companies where we have not found anyone for each role yet.', has: (a, found) => !found },
};
const accountOf = new Map(ACCOUNTS.map((a) => [a.name, a]));

// By Industry, right under the pivot table: the same rates as in Qualification, or how well we cover the Buying Committee.
export function renderByIndustry(el, { search }) {
  const ui = byIndustry, show = SHOW[ui.show], deal = !show.has;
  const companies = new Map(shownCompanies().filter((c) => !ui.size || accountOf.get(c.name).size === ui.size).map((c) => [c.name, c]));
  const list = deal ? deals(search, companies, ui).filter(isAnswered)
    : [...companies.keys()].filter((name) => !search || name.toLowerCase().includes(search)).map((name) => ({ name, a: accountOf.get(name), roles: committee(accountOf.get(name)) }));
  const byArea = new Map();
  list.forEach((x) => { const { area } = companies.get(x.name); byArea.set(area, [...(byArea.get(area) || []), x]); });
  // Each cell: how many of how many, as a percentage when there are enough.
  const rate = (yes, of, n) => ({ yes, of, pct: n >= SMALL && of ? Math.round((yes / of) * 100) : null });
  const rows = [...byArea].sort((x, y) => y[1].length - x[1].length).map(([area, l]) => ({
    area, n: l.length,
    cells: deal ? BANT.map((b) => { const t = tally(l, b); return rate(t.yes, t.answered, l.length); })
      : ROLES.map((_, k) => rate(l.filter((x) => show.has(x.a, x.roles[k].state !== 'gap')).length, l.length, l.length)),
  }));
  const shown = rows.flatMap((x) => x.cells.map((c) => c.pct)).filter((p) => p !== null);
  const top = Math.max(0, ...shown);
  const cell = ({ yes, of, pct }) => {
    if (pct === null) return `<td class="r">${of ? `${yes}/${of}` : 'N/A'}</td>`;
    return `<td class="r" style="${pct ? heat((pct / top) * 100) : ''}">${pct}%</td>`;
  };
  const columns = deal ? BANT : ROLES.map((x) => x.name[0].toUpperCase() + x.name.slice(1));
  el.innerHTML = `
    <div class="section-head"><h2>By Industry</h2></div>
    <p class="section-desc">${show.desc}</p>
    <div class="q-top">
      <div><span id="q-size">Company size</span>
        <div class="seg small" role="group" aria-labelledby="q-size">${['', ...SIZES].map((x) => `<button type="button" data-size="${x}" aria-pressed="${ui.size === x}" class="${ui.size === x ? 'on' : ''}">${x || 'All'}</button>`).join('')}</div></div>
      <label><span>Show</span>
        <select class="select small-sq" data-f="show">${Object.entries(SHOW).map(([k, x]) => `<option value="${k}" ${ui.show === k ? 'selected' : ''}>${x.name}</option>`).join('')}</select></label>
    </div>
    ${deal ? `<div class="q-filters">${filters(ui)}</div>` : ''}
    ${top ? `<div class="q-key"><span>None</span>${[0, 0.25, 0.5, 0.75, 1].map((t) => `<i style="background:${t ? blue(t).bg : 'var(--card)'}"></i>`).join('')}<span>${top}% highest</span></div>` : ''}
    <div class="table-wrap">
      <table class="data q-table">
        <thead><tr><th>Industry</th><th class="r">${deal ? 'Qualified' : 'Companies'}</th>${columns.map((c) => `<th class="r">${c}</th>`).join('')}</tr></thead>
        <tbody>
          ${rows.map((x) => `<tr><td>${x.area}</td><td class="r muted">${x.n}</td>${x.cells.map(cell).join('')}</tr>`).join('') || `<tr><td colspan="${columns.length + 2}" class="empty-row">No ${deal ? 'deals' : 'companies'} match.</td></tr>`}
        </tbody>
      </table>
    </div>
    <p class="mx-foot">Sample data. ${deal ? 'The percentages only include the deals with a yes or no answer. ' : ''}Fewer than ${SMALL} ${deal ? 'deals' : 'companies'} show the count instead of a percentage. The darkest blue is the highest percentage in the table.</p>`;
  const redraw = () => renderByIndustry(el, { search });
  wireFilters(el, ui, redraw);
  el.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => { ui.size = b.dataset.size; redraw(); el.querySelector(`[data-size="${ui.size}"]`).focus({ preventScroll: true }); }));
}

// A section of Activity Mapping, so its headings start at h2.
export function renderQualification(el, { search }) {
  const companies = new Map(shownCompanies().map((c) => [c.name, c]));
  const list = deals(search, companies, ui);
  const answered = list.filter(isAnswered);
  const tallies = BANT.map((b) => ({ el: b, ...tally(answered, b) }));

  const reps = ACCOUNT_EXECUTIVES.map((r) => ({ r, d: answered.filter((x) => aeOf(x.rep) === r) })).filter((x) => x.d.length);
  el.innerHTML = `
    <div class="section-head"><h2>Qualification</h2></div>
    <div class="q-filters">
      ${filters(ui)}
    </div>

    <h3 class="h2 q-h">Overall analytics</h3>
    <div class="stat-row q-cards">
      ${tallies.map((t) => {
        const total = t.yes + t.no + t.unclear || 1;
        return `<div class="stat">
          <span>${t.el}</span>
          <b>${t.pct == null ? 'N/A' : `${t.pct}%`}</b>
          <div class="q-bar" role="img" aria-label="${t.yes} established, ${t.no} not established, ${t.unclear} written but not an answer">
            <i class="yes" style="width:${(t.yes / total) * 100}%"></i><i class="no" style="width:${(t.no / total) * 100}%"></i><i class="unclear" style="width:${(t.unclear / total) * 100}%"></i>
          </div>
          <small>${t.yes} yes · ${t.no} no · ${t.unclear} no answer</small>
          <small class="it">${t.prose} read from prose</small>
        </div>`;
      }).join('')}
    </div>
    <div class="q-legend">
      <span><i class="yes"></i>established</span><span><i class="no"></i>not established</span><span><i class="unclear"></i>written, but not an answer</span>
      <span>Percentages only include the deals with a yes or no answer.</span>
    </div>

    <h3 class="h2 q-h">By rep</h3>
    <p class="section-desc" style="max-width:860px">We only count the responses with clear positive or negative interest.</p>
    <div class="table-wrap">
      <table class="data q-table">
        <thead><tr><th>Rep</th><th class="r">Qualified</th>${BANT.map((b) => `<th class="r">${b}</th>`).join('')}<th class="r">Needs a verdict</th></tr></thead>
        <tbody>
          ${reps.length ? reps.map(({ r, d }) => {
            const n = d.filter((x) => BANT.some((b) => x.answers[b].v === 'unclear')).length;
            return `<tr><td>${r}</td><td class="r muted">${d.length}</td>${BANT.map((b) => rateCell(d, b)).join('')}<td class="r">${n ? `<span class="q-count">${n}</span>` : ''}</td></tr>`;
          }).join('') : '<tr><td colspan="7" class="empty-row">No deals match.</td></tr>'}
        </tbody>
      </table>
    </div>

    <p class="mx-foot">Fewer than ${SMALL} deals show the count instead of a percentage. A darker blue is a higher rate.</p>
  `;

  wireFilters(el, ui, () => renderQualification(el, { search }));
}
