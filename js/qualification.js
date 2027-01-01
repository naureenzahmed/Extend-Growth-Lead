import { ACCOUNTS, ROLES, SIZES, committee } from './data.js';
import { COMMITMENT, OUTREACH, SIGNED, STATUSES } from './accountStatus.js';
import { allDeals, noDecisionMaker } from './deals.js';
import { pastStage } from './funnel.js';
import { ACCOUNT_EXECUTIVES, aeOf } from './team.js';
import { blue } from './blues.js';
import { rng } from './rng.js';
import { shownCompanies } from './salesPivot.js';
import { load } from './store.js';

// Qualification, at the bottom of Activity Mapping: whether each deal has the budget, authority, need and timeline to buy, in all, by rep
// and by industry. The deals are the ones on Mission Control, at the same stages and with the same owners.
const BANT = ['Budget', 'Authority', 'Need', 'Timeline'];
const PIPELINES = { open: 'Open deals', won: 'Closed won', lost: 'Lost', all: 'All deals' };
const STAGES = STATUSES.slice(1, STATUSES.indexOf(COMMITMENT) + 1);
const SMALL = 10; // Below this many deals, show counts instead of a percentage.
const ui = { pipeline: 'open', rep: '', reached: '', size: '', show: 'qualification' }; // one set of filters for the whole section

/* ---------- Answers. SAMPLE DATA ----------
   Each one is 'yes', 'no', 'unclear' (something is written, but not a yes or a no) or 'blank' (nothing is written yet). The further a deal
   got, the more of them are a yes. Nobody has replied at Outreach sent, so there is nothing to write down. */
const FIRST = { Budget: 0.22, Authority: 0.37, Need: 0.86, Timeline: 0.14 }; // the chance of a yes at Positive reply
const CLOSER = [0, 0, 0.3, 0.6, 0.9, 1, 1]; // how much of the way to a certain yes each stage is
function answersOf(a, reached, lost) {
  const r = rng(`qualification-${a.name}`), at = STATUSES.indexOf(reached), won = at >= STATUSES.indexOf(SIGNED);
  const none = reached === OUTREACH || (r() < 0.1 && at < STATUSES.indexOf(COMMITMENT));
  return Object.fromEntries(BANT.map((b) => {
    const [x, y, z] = [r(), r(), r()];
    if (none) return [b, { v: 'blank' }];
    // Without a decision maker on the Buying Committee, nobody there can say yes. A signed deal had one.
    if (b === 'Authority' && !won && noDecisionMaker(a)) return [b, { v: 'no' }];
    if (b === 'Budget' && lost && a.history?.lost.includes('No budget')) return [b, { v: 'no' }];
    if (!won && x < 0.04) return [b, { v: 'unclear' }];
    return [b, { v: y < FIRST[b] + (1 - FIRST[b]) * CLOSER[at] * (lost ? 0.5 : 1) ? 'yes' : 'no', notes: z < 0.15 }];
  }));
}

// Every deal there is or was: the open and signed ones, and the lost ones with how far they got.
function everyDeal() {
  const deals = new Map(allDeals(load()).map((d) => [d.a, d]));
  return ACCOUNTS.flatMap((a) => {
    const d = deals.get(a), lost = !d?.status;
    if (!d && !a.history) return [];
    const reached = lost ? (a.history ? pastStage(a) : d.from || OUTREACH) : d.status;
    return [{ a, name: a.name, rep: aeOf(a.owner), pipeline: lost ? 'lost' : d.open ? 'open' : 'won', reached, answers: answersOf(a, reached, lost) }];
  });
}

const matches = (search, a) => (!ui.rep || aeOf(a.owner) === ui.rep) && (!ui.size || a.size === ui.size)
  && (!search || a.name.toLowerCase().includes(search) || aeOf(a.owner).toLowerCase().includes(search));
const isAnswered = (d) => BANT.some((b) => d.answers[b].v !== 'blank');

function tally(list, b) {
  const t = { yes: 0, no: 0, unclear: 0, blank: 0, notes: 0 };
  list.forEach((d) => { t[d.answers[b].v] += 1; if (d.answers[b].notes) t.notes += 1; });
  t.answered = t.yes + t.no;
  t.pct = t.answered ? Math.round((t.yes / t.answered) * 100) : null;
  return t;
}

// The higher the rate, the darker the blue.
const heat = (pct) => { const { bg, text } = blue(pct / 100); return `background:${bg};color:${text}`; };
// How many of how many, as a percentage when there are enough.
function rateCell(yes, of, n) {
  if (!of) return '<td class="r">N/A</td>';
  if (n < SMALL) return `<td class="r">${yes}/${of}</td>`;
  const pct = Math.round((yes / of) * 100);
  return `<td class="r" ${pct ? `style="${heat(pct)}"` : ''}>${pct}%</td>`;
}
const answerCells = (list) => BANT.map((b) => { const t = tally(list, b); return rateCell(t.yes, t.answered, list.length); }).join('');

// What By industry can show. All but the first have a column for each role on the Buying Committee, with the share of companies where
// has(company, whether we found someone for that role) is true.
const NO_DEAL = 'It counts every company, with or without a deal, so only Rep and Company size above change it.';
const SHOW = {
  qualification: { name: 'Qualification', desc: 'How many of the deals in each industry have a clear yes.' },
  coverage: { name: 'Committee coverage', desc: `The share of companies where we found someone for each role on the Buying Committee. ${NO_DEAL}`, has: (a, found) => found },
  aware: { name: 'Aware or above', desc: `The share of companies with an interest of Aware, Engaged or Hot, and where we found someone for that role. ${NO_DEAL}`, has: (a, found) => found && a.stage !== 'Unaware' },
  gap: { name: 'Companies with a gap', desc: `The share of companies where we have not found anyone for each role yet. ${NO_DEAL}`, has: (a, found) => !found },
};

const selectHtml = (key, label, options) => `
      <label class="q-filter"><span>${label}</span>
        <select class="select small-sq" data-f="${key}">${options.map(([v, l]) => `<option value="${v}" ${ui[key] === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;

function industryHtml(answered, companies) {
  const show = SHOW[ui.show], deal = !show.has;
  const list = deal ? answered : companies.map((a) => ({ a, roles: committee(a) }));
  const byArea = new Map();
  list.forEach((x) => byArea.set(x.a.area, [...(byArea.get(x.a.area) || []), x]));
  const columns = deal ? BANT : ROLES.map((x) => x.name[0].toUpperCase() + x.name.slice(1));
  const rows = [...byArea].sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0])).map(([area, l]) => `<tr><td>${area}</td><td class="r muted">${l.length}</td>${deal ? answerCells(l)
    : ROLES.map((_, k) => rateCell(l.filter((x) => show.has(x.a, x.roles[k].state !== 'gap')).length, l.length, l.length)).join('')}</tr>`);
  return `
    <h3 class="h2 q-h">By industry</h3>
    <p class="section-desc">${show.desc}</p>
    <div class="q-filters">${selectHtml('show', 'Show', Object.entries(SHOW).map(([k, x]) => [k, x.name]))}</div>
    <div class="table-wrap">
      <table class="data q-table">
        <thead><tr><th>Industry</th><th class="r">${deal ? 'Deals with answers' : 'Companies'}</th>${columns.map((c) => `<th class="r">${c}</th>`).join('')}</tr></thead>
        <tbody>${rows.join('') || `<tr><td colspan="${columns.length + 2}" class="empty-row">No ${deal ? 'deals' : 'companies'} match.</td></tr>`}</tbody>
      </table>
    </div>`;
}

// A section of Activity Mapping, so its headings start at h2.
export function renderQualification(el, { search }) {
  const names = new Set(shownCompanies().map((c) => c.name));
  const list = everyDeal().filter((d) => names.has(d.name) && matches(search, d.a) && (ui.pipeline === 'all' || d.pipeline === ui.pipeline)
    && (!ui.reached || STATUSES.indexOf(d.reached) >= STATUSES.indexOf(ui.reached)));
  const answered = list.filter(isAnswered);
  const reps = ACCOUNT_EXECUTIVES.map((r) => ({ r, d: answered.filter((x) => x.rep === r) })).filter((x) => x.d.length);
  const deals = (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'deal' : 'deals'}`;
  el.innerHTML = `
    <div class="section-head"><h2>Qualification</h2></div>
    <p class="section-desc">Whether each deal on Mission Control has the budget, authority, need, and timeline to buy.</p>
    <div class="q-filters">
      ${selectHtml('pipeline', 'Deals', Object.entries(PIPELINES))}
      ${selectHtml('rep', 'Rep', [['', 'Everyone'], ...ACCOUNT_EXECUTIVES.map((r) => [r, r])])}
      ${selectHtml('reached', 'Deal stage', [['', 'Any stage'], ...STAGES.map((s) => [s, `${s} or later`])])}
      ${selectHtml('size', 'Company size', [['', 'Any size'], ...SIZES.map((s) => [s, `${s} people`])])}
    </div>

    <h3 class="h2 q-h">Overall analytics</h3>
    <p class="section-desc" role="status">${list.length ? `${answered.length} of ${deals(list.length)} ${list.length === 1 ? 'has' : 'have'} answers.${list.some((d) => d.reached === OUTREACH) ? ' Deals at Outreach sent have none, since nobody has replied yet.' : ''}` : 'No deals match.'}</p>
    <div class="stat-row q-cards">
      ${BANT.map((b) => {
        const t = tally(answered, b), total = t.yes + t.no + t.unclear || 1;
        return `<div class="stat">
          <span>${b}</span>
          <b>${t.pct == null ? 'N/A' : `${t.pct}%`}</b>
          <div class="q-bar" role="img" aria-label="${t.yes} yes, ${t.no} no, ${t.unclear} unclear">
            <i class="yes" style="width:${(t.yes / total) * 100}%"></i><i class="no" style="width:${(t.no / total) * 100}%"></i><i class="unclear" style="width:${(t.unclear / total) * 100}%"></i>
          </div>
          <small>${t.yes} yes · ${t.no} no · ${t.unclear} unclear</small>
          <small class="it">${t.notes} read from notes</small>
        </div>`;
      }).join('')}
    </div>
    <div class="q-legend">
      <span><i class="yes"></i>yes</span><span><i class="no"></i>no</span><span><i class="unclear"></i>unclear: something is written, but not a yes or a no</span>
    </div>

    <h3 class="h2 q-h">By rep</h3>
    <div class="table-wrap">
      <table class="data q-table">
        <thead><tr><th>Rep</th><th class="r">Deals with answers</th>${BANT.map((b) => `<th class="r">${b}</th>`).join('')}<th class="r">Deals with an unclear answer</th></tr></thead>
        <tbody>${reps.map(({ r, d }) => {
          const n = d.filter((x) => BANT.some((b) => x.answers[b].v === 'unclear')).length;
          return `<tr><td>${r}</td><td class="r muted">${d.length}</td>${answerCells(d)}<td class="r">${n ? `<span class="q-count">${n}</span>` : ''}</td></tr>`;
        }).join('') || '<tr><td colspan="7" class="empty-row">No deals match.</td></tr>'}</tbody>
      </table>
    </div>
    ${industryHtml(answered, ACCOUNTS.filter((a) => names.has(a.name) && matches(search, a)))}

    <p class="mx-foot">Sample data. The percentages are the yes answers out of the yes and no answers. A row with fewer than ${SMALL} shows the count instead. Authority is a no while the Buying Committee has no decision maker. A darker blue is a higher rate.</p>
  `;

  el.querySelectorAll('[data-f]').forEach((s) => s.addEventListener('change', () => {
    ui[s.dataset.f] = s.value;
    renderQualification(el, { search });
    el.querySelector(`[data-f="${s.dataset.f}"]`).focus({ preventScroll: true });
  }));
}
