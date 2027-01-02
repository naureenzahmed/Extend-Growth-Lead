import { stackedBars } from './charts.js';
import { TODAY, isoDate } from './data.js';
import { history } from './history.js';
import { bars, createPeriod, dayNumber } from './period.js';
import { ACCOUNT_OWNERS, aeOf } from './team.js';

// "GTM Team Activity" on Team Bandwidth Management: the sequences each account owner started, and the accounts they reached out to.
const period = createPeriod({ storeKey: 'gtm-ops-performance-team', today: isoDate(TODAY), first: '2025-01-01', start: 'd30' });
const ui = { act: 'emails', rep: '' };
const ACTIVITY = { emails: 'Email sequences', linkedin: 'LinkedIn sequences', warm: 'Warm accounts touched', cold: 'Cold accounts touched' };
// One colour per person, in fixed order (validated: CVD and normal-vision separation pass on white).
const REP_COLORS = ['#4f8fdb', '#d9711e', '#4fa77a', '#d9a343', '#d98fa0', '#1f4e96', '#9a8ad8', '#ec4647', '#581378'];
const repColor = (rep) => REP_COLORS[ACCOUNT_OWNERS.indexOf(rep) % REP_COLORS.length];
let made;
const rows = () => (made ||= history().map((h) => ({ ...h, lead: aeOf(h.lead) })));

// What each person did in each stretch of days, for the GTM team activity chart: sequences started, or
// for warm and cold the accounts reached out to at all, counted once per stretch.
const OUTREACH = new Set(['dials', 'emails', 'linkedin']);
function teamActivity(act, stretches) {
  const counts = stretches.map(() => ACCOUNT_OWNERS.map(() => 0));
  const at = new Map();
  stretches.forEach(([from, to], i) => { for (let d = dayNumber(from); d <= dayNumber(to); d++) at.set(d, i); });
  const touched = act === 'warm' || act === 'cold';
  for (const { lead, stage, events } of rows()) {
    if (touched && (stage !== 'Unaware') !== (act === 'warm')) continue;
    let hits = events.filter((e) => at.has(e.day) && (touched ? OUTREACH.has(e.what) : e.what === act)).map((e) => at.get(e.day));
    if (touched) hits = new Set(hits);
    for (const i of hits) counts[i][ACCOUNT_OWNERS.indexOf(lead)] += 1;
  }
  return counts;
}

// The bars and their table, for the activity and period picked.
function drawTeam(el) {
  const { per, list } = bars(period.range());
  const reps = ui.rep ? [ui.rep] : ACCOUNT_OWNERS;
  const counts = teamActivity(ui.act, list.map((b) => b.range));
  const cols = list.map((b, i) => ({ label: b.label, values: reps.map((r) => counts[i][ACCOUNT_OWNERS.indexOf(r)]) }));
  stackedBars(el.querySelector('[data-bars]'), cols, reps, `${ACTIVITY[ui.act]} by ${per.toLowerCase()}`, repColor);
  el.querySelector('[data-bars-table]').innerHTML = `<table class="data"><thead><tr><th>${per}</th>${reps.map((r) => `<th class="r">${r}</th>`).join('')}<th class="r">Total</th></tr></thead>
    <tbody>${cols.map((c) => `<tr><td>${c.label}</td>${c.values.map((v) => `<td class="r">${v}</td>`).join('')}<td class="r">${c.values.reduce((a, b) => a + b, 0)}</td></tr>`).join('')}</tbody></table>`;
}

const innerHtml = () => `
      <div class="card-head">
        <div>
          <h2>GTM Team Activity</h2>
          <p class="sub">What each account owner has sent, and how many accounts they reached out to</p>
        </div>
        <label class="f-field"><span>Book</span>
          <select data-ta-rep><option value="">Everyone</option>${ACCOUNT_OWNERS.map((r) => `<option ${r === ui.rep ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
      </div>
      ${period.view()}
      <div class="ta-acts" role="group" aria-label="Activity">${Object.entries(ACTIVITY).map(([k, l]) => `<button type="button" class="btn btn-small ${k === ui.act ? 'dark' : ''}" data-act="${k}" aria-pressed="${k === ui.act}">${l}</button>`).join('')}</div>
      <div class="pf-name">${ACTIVITY[ui.act]}</div>
      <div data-bars></div>
      <details class="pf-table">
        <summary><span class="caret" aria-hidden="true">▶</span> ${ACTIVITY[ui.act]} as a table</summary>
        <div class="table-scroll" data-bars-table></div>
      </details>
      <p class="note">Sample data. These are the same sequences as on Enrichment and Sequencing, which also shows the rest of the team. Warm and cold show the number of accounts we reached out to, so an account that was called, emailed, or messaged several times only counts once in each bar. Warm means the account is above Unaware today, not on the day we reached out.</p>`;

export const teamActivityHtml = () => '<section class="card ta" data-team-activity></section>';

export function bindTeamActivity(root) {
  const el = root.querySelector('[data-team-activity]');
  const draw = (focus) => {
    el.innerHTML = innerHtml();
    drawTeam(el);
    period.bind(el, () => drawTeam(el));
    el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => { ui.act = b.dataset.act; draw(`[data-act="${ui.act}"]`); }));
    el.querySelector('[data-ta-rep]').addEventListener('change', (e) => { ui.rep = e.target.value; draw('[data-ta-rep]'); });
    if (focus) el.querySelector(focus)?.focus({ preventScroll: true });
  };
  draw();
}
