import { DEALS, BANT, DEAL_STAGES, REPS, ME } from './data.js';
import { shownCompanies } from './salesPivot.js';

const PIPELINES = { live: 'Live pipeline', won: 'Closed won', lost: 'Closed lost', all: 'All deals' };
const REACHED = { '': 'Any stage', ...Object.fromEntries(DEAL_STAGES.slice(1).map((s) => [s, `${s} or later`])) };
const SMALL = 10; // Below this many deals, show counts instead of a percentage.

const ui = { pipeline: 'live', book: 'everyone', reached: '' };

// companies has the ones that fit the filters at the top of the page, by name.
function deals(search, companies) {
  return DEALS.filter((d) => companies.has(d.name) && (ui.pipeline === 'all' || d.pipeline === ui.pipeline)
    && (ui.book === 'everyone' || d.rep === ME)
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

// The higher the rate, the darker the grey. Red is only for the rates that are very low.
const LOW = 25;
function heat(pct) {
  if (pct == null) return 'transparent';
  return pct < LOW ? 'rgba(200, 40, 62, 0.16)' : `rgba(28, 25, 23, ${((pct / 100) * 0.3).toFixed(2)})`;
}

function rateCell(list, el) {
  const t = tally(list, el);
  if (list.length < SMALL) return `<td class="r">${t.answered ? `${t.yes}/${t.answered}` : 'N/A'}</td>`;
  return `<td class="r" style="background:${heat(t.pct)}">${t.pct == null ? 'N/A' : `${t.pct}%`}</td>`;
}

// A section of Activity Mapping, so its headings start at h2.
export function renderQualification(el, { search }) {
  const companies = new Map(shownCompanies().map((c) => [c.name, c]));
  const list = deals(search, companies);
  const answered = list.filter((d) => BANT.some((b) => d.answers[b].v !== 'blank'));
  const tallies = BANT.map((b) => ({ el: b, ...tally(answered, b) }));

  const reps = REPS.map((r) => ({ r, d: answered.filter((x) => x.rep === r) })).filter((x) => x.d.length);
  const byArea = new Map();
  answered.forEach((d) => { const { area } = companies.get(d.name); byArea.set(area, [...(byArea.get(area) || []), d]); });
  const areas = [...byArea].map(([i, d]) => ({ i, d })).sort((x, y) => y.d.length - x.d.length);

  const sel = (key, label, options) => `
    <label class="q-filter"><span>${label}</span>
      <select class="select small-sq" data-f="${key}">
        ${Object.entries(options).map(([v, l]) => `<option value="${v}" ${ui[key] === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select></label>`;

  el.innerHTML = `
    <div class="section-head"><h2>Qualification</h2></div>
    <div class="q-filters">
      ${sel('pipeline', 'Deals', PIPELINES)}
      ${sel('book', 'Book', { everyone: 'Everyone', mine: 'My deals' })}
      ${sel('reached', 'Reached', REACHED)}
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

    <h3 class="h2 q-h">By industry</h3>
    <div class="table-wrap">
      <table class="data q-table">
        <thead><tr><th>Industry</th><th class="r">Qualified</th>${BANT.map((b) => `<th class="r">${b}</th>`).join('')}</tr></thead>
        <tbody>
          ${areas.length ? areas.map(({ i, d }) => `<tr><td>${i}</td><td class="r muted">${d.length}</td>${BANT.map((b) => rateCell(d, b)).join('')}</tr>`).join('') : '<tr><td colspan="6" class="empty-row">No deals match.</td></tr>'}
        </tbody>
      </table>
    </div>
    <p class="mx-foot">Fewer than ${SMALL} deals show the count instead of a percentage. A darker grey is a higher rate, and red is under ${LOW}%.</p>
  `;

  el.querySelectorAll('[data-f]').forEach((s) => s.addEventListener('change', () => { ui[s.dataset.f] = s.value; renderQualification(el, { search }); }));
}
