import { dropdown, wireDropdowns } from './dropdown.js';
import { companyLink } from './companyPanel.js';
import { buyingFits, buyingOptions } from './buyingSignals.js';

// The filters at the top of Analysis Table Fields, on Activity Mapping in Sales Operations. They apply to the whole page except Market Analysis: Pull analytics, the Analysis Table,
// the correlations and By Stage. Each one is a field of a company in salesPivot.js, and says something the others don't:
// company size is left out because the engineering team, funding round and pages a month already follow from it.
const FILTERS = {
  useCase: ['Use case', 'All use cases'],
  area: ['Industry', 'All industries'],
  team: ['Engineering team size', 'Any engineering team size'],
  funding: ['Funding round', 'All funding rounds'],
  volume: ['Pages a month', 'Any number of pages'],
  setup: ['How they do it today', 'Any current setup'],
  buying: ['Buying signals'], // by priority or by one signal (buyingSignals.js)
};
const picked = Object.fromEntries(Object.keys(FILTERS).map((k) => [k, '']));

/* ---------- Weights ----------
   Every filter starts as Must match: a company that does not fit is left out. With any other weight it stays in and gets a match
   score instead: the weights of the filters it fits, out of the weights of all of them. The weights are set under the fields of the
   Analysis Table, for these filters and for the ones in the table, and are remembered in this browser. */
const WEIGHTS = { must: 'Must match', 3: 'High (3)', 2: 'Medium (2)', 1: 'Low (1)' };
const LEAST = [[0, 'Any score'], [25, '25%'], [50, '50%'], [75, '75%'], [100, '100%']];
const KEEP = 'gtm-ops-filter-weights';
let saved = { of: {}, least: 50 };
try { const s = JSON.parse(localStorage.getItem(KEEP)); if (s?.of) saved = { of: s.of, least: LEAST.some(([n]) => n === s.least) ? s.least : 50 }; } catch { /* start with none */ }
const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(saved)); } catch { /* storage off: this visit only */ } };
const weightOf = (rule) => Number(saved.of[rule.key]) || 0; // 0 is Must match
const isWeighted = (rules) => rules.some(weightOf);

// A rule is one filter in use: { key, label, fits(company) }.
const pageRules = () => Object.keys(FILTERS).filter((k) => picked[k]).map((k) => ({ key: k, label: FILTERS[k][0], fits: (c) => (k === 'buying' ? buyingFits(c.buying, picked[k]) : c[k] === picked[k]) }));
// The match score from 0 to 1, or null when the company is left out.
function scoreOf(c, rules) {
  let got = 0, all = 0;
  for (const rule of rules) {
    const w = weightOf(rule), fits = rule.fits(c);
    if (!w && !fits) return null;
    all += w;
    if (fits) got += w;
  }
  const score = all ? got / all : 1;
  return score * 100 + 1e-9 >= (all ? saved.least : 0) ? score : null;
}

let redrawPage = () => {}, filtersHtml = () => '';
const clear = () => Object.keys(picked).forEach((k) => { picked[k] = ''; });
// For the Analysis Table (createPivot in revenue-ops/js/pivot.js).
export const weighing = {
  rules: pageRules,
  scoreOf,
  filters: () => filtersHtml(),
  wire: (panel) => wireFilters(panel),
  panel: (rules) => `
      <div class="pv-weights">
        <span class="pv-zone-title">Filter weights</span>
        ${rules.length ? `<p class="pv-hint">Must match leaves out companies that don’t fit. The other weights keep them in, with a match score.</p>
        ${rules.map((r) => `<label class="pv-weight"><span>${r.label}</span><select data-weight="${r.key}">${Object.entries(WEIGHTS).map(([v, name]) => `<option value="${v}" ${(weightOf(r) || 'must') === (Number(v) || 'must') ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`).join('')}
        ${isWeighted(rules) ? `<label class="pv-weight least"><span>Lowest match score to show</span><select data-least>${LEAST.map(([n, name]) => `<option value="${n}" ${n === saved.least ? 'selected' : ''}>${name}</option>`).join('')}</select></label>` : ''}`
    : '<p class="pv-hint">Pick a filter above or in this table, then set how much it counts.</p>'}
      </div>`,
  // The companies that fit best, under the table.
  best: (list, rules) => {
    if (!isWeighted(rules) || !list.length) return '';
    const names = (c, fits) => rules.filter((r) => r.fits(c) === fits).map((r) => r.label).join(', ') || 'None';
    const top = [...list].sort((a, b) => b.match - a.match || b.points - a.points).slice(0, 10);
    return `
      <div class="pv-best">
        <h3>Best Matches</h3>
        <p class="pv-hint">The ${top.length === 1 ? 'company' : `${top.length} companies`} with the highest match score. When scores are the same, the one with more points comes first.</p>
        <div class="table-wrap"><table class="data">
          <thead><tr><th>Company</th><th class="r">Match score</th><th>Fits</th><th>Doesn’t fit</th></tr></thead>
          <tbody>${top.map((c) => `<tr><td>${companyLink(c.name)}</td><td class="r">${Math.round(c.match * 100)}%</td><td>${names(c, true)}</td><td class="muted">${names(c, false)}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>`;
  },
  // Weights count on the whole page, so all of it is drawn again. True when it did.
  change: (t) => {
    if (t.matches('[data-weight]')) saved.of[t.dataset.weight] = t.value;
    else if (t.matches('[data-least]')) saved.least = Number(t.value);
    else return false;
    keep();
    redrawPage(t.matches('[data-least]') ? '[data-least]' : `[data-weight="${t.dataset.weight}"]`);
    return true;
  },
  reset: () => { clear(); saved = { of: {}, least: 50 }; keep(); redrawPage('.pv-panel [data-reset]'); },
};

export const isPicked = () => Object.values(picked).some(Boolean);
export const pickedKey = () => JSON.stringify([picked, saved]);
export const fitPicked = (list) => { const rules = pageRules(); return list.filter((c) => scoreOf(c, rules) !== null); };

// fields are the groupings in salesPivot.js, shown and all how many companies match and how many there are.
export const companyFiltersView = (fields, shown, all) => `
    <section class="cf" aria-label="Filters for this page">
      <div class="cf-list">
        ${Object.entries(FILTERS).map(([k, [label, any]]) => dropdown(k, label, k === 'buying' ? buyingOptions : [['', any], ...fields[k].order.map((x) => [x, x])], picked[k], picked[k])).join('')}
        ${isPicked() ? '<button type="button" class="link-btn" data-clear-all>Clear filters</button>' : ''}
      </div>
      <p role="status">${isPicked() ? `${shown.toLocaleString('en-US')} of ${all.toLocaleString('en-US')} companies match. These filters also apply to Pull Analytics and By Stage.` : 'These filters also apply to Pull Analytics and By Stage.'}</p>
    </section>`;

// view gives the filters as HTML, and redraw(focus) draws the page again and puts the keyboard on focus. Call it before the table draws its fields.
export function bindCompanyFilters(view, redraw) {
  filtersHtml = view;
  redrawPage = redraw;
}

function wireFilters(panel) {
  const box = panel.querySelector('.cf');
  wireDropdowns(box, (key, value) => { picked[key] = value; redrawPage(`.cf [data-menu="${key}"]`); });
  box.querySelector('[data-clear-all]')?.addEventListener('click', () => { clear(); redrawPage('.cf [data-menu]'); });
}
