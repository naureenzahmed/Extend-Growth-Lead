import { companyLink } from '../../js/companyPanel.js';
import { ACCOUNTS } from '../../js/data.js';
import { yearlyPrice } from '../../js/deals.js';
import { NOW, isChanged, planOf, quarterDate, quarterName, savePlan, signedIn } from '../../js/gtmPlan.js';
import { openDeals } from '../../js/openDeals.js';
import { FULL, INDUSTRIES, SMALL, assign, loadOf, routeOf, setTerritory, territories, waiting } from '../../js/routes.js';
import { companies } from '../../js/salesPivot.js';
import { DEMO, limitOf, limitText } from '../../js/sla.js';
import { load } from '../../js/store.js';
import { ACCOUNT_EXECUTIVES, ENABLEMENT, GROWTH, MANAGERS, MANAGER_OF } from '../../js/team.js';
import { API_KEY, everyAccount } from './timing-data.js';

// The sections at the bottom of Team Bandwidth Management: Routing, Territories, Quotas and pay, and the Hiring plan.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v) => (v >= 999500 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1000)}K`);
const sum = (list, of) => list.reduce((n, x) => n + of(x), 0);
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const table = (heads, rows, none = '') => `<div class="table-scroll"><table class="tp-table"><thead><tr>${heads.map((h) => `<th scope="col" class="${h[0] === '#' ? 'num' : ''}">${h.replace('#', '')}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr class="${r.cls || ''}">${(r.cells || r).map((c, i) => (i ? `<td class="${heads[i][0] === '#' ? 'num' : ''}">${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('') || `<tr><td colspan="${heads.length}">${none}</td></tr>`}</tbody></table></div>`;
const card = (title, sub, body, side = '') => `<section class="card"><div class="card-head"><div><h2>${title}</h2><p class="sub">${sub}</p></div>${side}</div>${body}</section>`;
const options = (list, value) => list.map((x) => `<option ${x === value ? 'selected' : ''}>${esc(x)}</option>`).join('');
const kpi = (label, value) => `<div><span class="k-label">${label}</span><span class="k-val">${value}</span></div>`;

const FROM = { 'Asked for a demo': [true, DEMO], 'Created an API key': [true, API_KEY], 'Signed up on the website': [false, 'signed up'] };
const PAGE = 6;
const ui = { lead: { name: '', industry: 'Insurance', size: 500, from: 'Asked for a demo' }, all: false, last: false };

/* ---------- Routing ---------- */
function routingHtml() {
  const { lead } = ui, [asked, signal] = FROM[lead.from];
  const known = lead.name.trim() && everyAccount().find((a) => a.name.toLowerCase() === lead.name.trim().toLowerCase());
  const to = routeOf({ owner: known?.owner, industry: known?.industry || lead.industry, size: known?.size || lead.size, asked });
  const list = waiting();
  return card('Routing', 'Who gets each new lead. The first rule that fits decides', `
    <ol class="tp-rules">
      <li><b>We know the company</b>It goes to the rep who already has it, whatever the industry.</li>
      <li><b>A small signup</b>Up to ${SMALL} people stay self-serve, with help from GTM enablement, until they create an API key or ask for a demo.</li>
      <li><b>Everyone else</b>It goes to the rep whose territory the industry is in.</li>
      <li><b>That rep is full</b>At ${FULL}% of their hours or more, it goes to the rep with the most open hours.</li>
    </ol>
    <h3 class="tp-h">Try a lead</h3>
    <div class="tp-try">
      <label class="f-field"><span>Company (optional)</span><input data-lead="name" value="${esc(lead.name)}" placeholder="Company 12" autocomplete="off" /></label>
      <label class="f-field"><span>Industry</span><select data-lead="industry" ${known ? 'disabled' : ''}>${options(INDUSTRIES, lead.industry)}</select></label>
      <label class="f-field"><span>People</span><input type="number" min="1" data-lead="size" value="${lead.size}" ${known ? 'disabled' : ''} /></label>
      <label class="f-field"><span>What they did</span><select data-lead="from">${options(Object.keys(FROM), lead.from)}</select></label>
    </div>
    <p class="tp-answer" role="status"><b>${to.helper ? `Self-serve, with ${to.helper}` : `Goes to ${to.rep}`}</b> ${to.why} Reply within ${limitText(limitOf(signal))}.</p>
    <div class="tp-row"><h3 class="tp-h">Waiting for an owner (${list.length})</h3>${list.length ? '<button class="btn btn-small" type="button" data-assign-all>Route all of them</button>' : ''}</div>
    ${table(['Signup', 'Industry', '#People', 'Fit', 'Goes to', 'Why', ''], list.slice(0, ui.all ? undefined : PAGE).map(({ s, to: t }) => [companyLink(s.name), s.industry, s.size.toLocaleString('en-US'), s.score, `<b>${t.rep}</b>`, t.why, `<button class="btn btn-small" type="button" data-assign="${esc(s.name)}">Route to ${t.rep}</button>`]), 'Everyone has an owner.')}
    ${list.length > PAGE ? `<button class="btn btn-small tp-more" type="button" data-all>${ui.all ? 'Show fewer' : `Show all ${list.length}`}</button>` : ''}
    <p class="note">Sample data. These are the signups in the PLG Inbox that are a high or medium fit and have no owner. Routing one gives it that owner in the PLG Inbox and the Timing Engine, in this browser only.</p>`);
}

/* ---------- Territories ---------- */
function territoriesHtml() {
  const map = territories(), all = companies();
  const list = ACCOUNTS.map((a, i) => ({ rep: map[a.area], a, value: yearlyPrice(a, all[i]) })).filter((x) => x.rep);
  const deals = openDeals(load()).sales;
  const rows = ACCOUNT_EXECUTIVES.map((rep) => { const mine = list.filter((x) => x.rep === rep); return { rep, mine, areas: INDUSTRIES.filter((x) => map[x] === rep) }; });
  const most = Math.max(...rows.map((r) => r.mine.length)), least = Math.min(...rows.map((r) => r.mine.length));
  const top = rows.find((r) => r.mine.length === most), low = rows.find((r) => r.mine.length === least);
  const even = most <= list.length / rows.length * 1.2;
  return card('Territories', 'How the target list is split between the account executives, by industry', `
    ${table(['Rep', 'Industries', '#Companies', '', '#Over 200 people', '#First-year value', '#Open deals', '#Hours used'], rows.map((r) => [r.rep, r.areas.join(', ') || 'None', r.mine.length.toLocaleString('en-US'), `<i class="tp-bar" style="width:${(r.mine.length / most) * 100}%"></i>`, r.mine.filter((x) => x.a.size === '201+').length, money(sum(r.mine, (x) => x.value)), deals.filter((d) => d.owner === r.rep).length, `<span class="bw-fit ${loadOf(r.rep) < FULL ? 'yes' : 'no'}">${loadOf(r.rep)}%</span>`]))}
    <p class="tp-answer"><b>${even ? 'The split is even' : 'The split is uneven'}</b> ${top.rep} has the most, with ${plural(most, 'company', 'companies')}, and ${low.rep} the fewest, with ${least.toLocaleString('en-US')}.${even ? '' : ` Move an industry from ${top.rep} to ${low.rep}.`}</p>
    <div class="tp-row"><h3 class="tp-h">Change who has an industry</h3>${load().territories ? '<button class="btn btn-small" type="button" data-reset-areas>Back to the start</button>' : ''}</div>
    <div class="tp-areas">${INDUSTRIES.map((x) => `<label class="f-field"><span>${x} (${ACCOUNTS.filter((a) => a.area === x).length})</span><select data-area="${x}">${options(ACCOUNT_EXECUTIVES, map[x])}</select></label>`).join('')}</div>
    <ul class="tp-list">
      <li>Territories decide who gets new leads. Companies a rep already has stay with that rep, so nobody loses a deal.</li>
      <li>When someone new joins, whole industries move to them, and only the companies without an open deal.</li>
      <li>If two reps disagree, their managers decide the same day.</li>
    </ul>
    <p class="note">Sample data. The first-year value is what the companies would pay if all of them signed. Open deals are the ones each rep has on Mission Control today, in any industry.</p>`);
}

/* ---------- Quotas and pay ---------- */
// ASSUMPTIONS: pay for a full year. The commission is what someone earns at 100% of their target, and ABOVE is how much faster it goes after that.
const PAY = {
  'Account Executive': { base: 100000, commission: 100000, on: 'New customers they sign' },
  SDR: { base: 60000, commission: 30000, on: 'First meetings they book' },
  'GTM Enablement': { base: 110000, commission: 20000, on: 'New customers signed by the reps they work with' },
  'GTM Manager': { base: 140000, commission: 80000, on: 'New customers signed by their account executives' },
};
const ABOVE = 1.5;
const dollars = (v) => `$${Math.round(v).toLocaleString('en-US')}`;
const earned = (role, share) => (PAY[role].commission / 4) * (share <= 1 ? share : 1 + (share - 1) * ABOVE);

function quotasHtml() {
  const plan = planOf(), q = NOW - (ui.last ? 1 : 0), signed = signedIn(q);
  const person = (name, role, reps) => {
    const mine = signed.filter((c) => reps.includes(c.owner)), quota = plan.quota * reps.length, share = mine.length / quota;
    return [`${name}<small>${role}</small>`, mine.length, quota, `<i class="tp-meter"><i style="width:${Math.min(1, share) * 100}%"></i></i>`, `<b>${Math.round(share * 100)}%</b>`, dollars(sum(mine, (c) => c.value)), dollars(PAY[role].base + PAY[role].commission), dollars(earned(role, share)), reps.length === 1 && role === 'Account Executive' ? mine.map((c) => companyLink(c.company)).join(', ') || 'None yet' : reps.join(', ')];
  };
  const total = plan.quota * ACCOUNT_EXECUTIVES.length, goal = plan.target(q);
  return card('Quotas and pay', 'What each person has to reach this quarter, how close they are, and what they earn for it', `
    <div class="kpis">
      ${kpi('New customers signed', `${signed.length} <span class="k-unit">of ${goal}</span>`)}
      ${kpi('Team goal reached', `${Math.round((signed.length / goal) * 100)}%`)}
      ${kpi('All quotas together', total)}
      ${kpi('At or over quota', `${ACCOUNT_EXECUTIVES.filter((x) => signed.filter((c) => c.owner === x).length >= plan.quota).length} <span class="k-unit">of ${ACCOUNT_EXECUTIVES.length}</span>`)}
    </div>
    ${table(['Person', '#Signed', '#Quota', '', '#Reached', '#First-year value', '#Pay a year at 100%', '#Commission earned', 'Customers or reps that count'], [
      ...ACCOUNT_EXECUTIVES.map((x) => person(x, 'Account Executive', [x])),
      ...ENABLEMENT.map((x) => person(x, 'GTM Enablement', ACCOUNT_EXECUTIVES.filter((r) => GROWTH[r] === x))),
      ...MANAGERS.map((x) => person(x, 'GTM Manager', ACCOUNT_EXECUTIVES.filter((r) => MANAGER_OF[r] === x))),
    ])}
    <p class="tp-answer"><b>${total >= goal ? `Quotas cover the goal` : `Quotas are ${goal - total} short of the goal`}</b> The quotas add up to ${total} and the goal for ${quarterName(q)} is ${goal}${total > goal ? ', so we can still reach it if someone misses theirs' : ''}.</p>
    <h3 class="tp-h">How each role is paid</h3>
    ${table(['Role', '#Base a year', '#Commission a year at 100%', '#Total', 'Paid on', 'Above 100%'], Object.entries(PAY).map(([role, p]) => [role, dollars(p.base), dollars(p.commission), dollars(p.base + p.commission), p.on, `Commission goes ${ABOVE} times as fast`]))}
    <p class="note">Sample data. The quotas and pay are placeholders, not real salaries, so confirm them with finance before anyone sees them. Signed customers are the ones on Mission Control. We have no SDRs yet.</p>`,
  `<div class="tp-side"><label class="f-field"><span>Quarter</span><select data-quarter><option value="">${quarterName(NOW)}, this quarter</option><option value="1" ${ui.last ? 'selected' : ''}>${quarterName(NOW - 1)}, last quarter</option></select></label>
    <label class="f-field"><span>Quota for each account executive</span><input type="number" min="1" max="50" data-each="quota" data-at="quotas" value="${plan.quota}" /></label></div>`);
}

/* ---------- Hiring plan ---------- */
// ASSUMPTIONS: how many months before the quarter someone has to start, so they are up to speed when it begins, and the people each role can cover.
const LEAD = { 'Account Executive': 3, SDR: 1, 'GTM Enablement': 2, 'GTM Manager': 3 };
const COVERS = { 'GTM Enablement': 3, 'GTM Manager': 7 };
const HAVE = { 'Account Executive': ACCOUNT_EXECUTIVES.length, SDR: 0, 'GTM Enablement': ENABLEMENT.length, 'GTM Manager': MANAGERS.length };
const ROLE_NAMES = { 'Account Executive': ['account executive', 'Account executives (AEs)'], SDR: ['SDR', 'Sales development reps (SDRs)'], 'GTM Enablement': ['GTM enablement person', 'GTM enablement'], 'GTM Manager': ['GTM manager', 'GTM managers'] };

function needsOf(q, plan) {
  const target = plan.target(q), meetings = Math.ceil(target / (plan.close / 100)), booked = Math.max(0, meetings - plan.inbound);
  const ae = Math.ceil(target / plan.quota), sdr = Math.ceil(booked / plan.sdr);
  const enablement = Math.ceil(ae / COVERS['GTM Enablement']);
  return { q, target, meetings, booked, 'Account Executive': ae, SDR: sdr, 'GTM Enablement': enablement, 'GTM Manager': Math.ceil((ae + sdr + enablement) / COVERS['GTM Manager']) };
}

function hiringHtml() {
  const plan = planOf(), roles = Object.keys(HAVE);
  const quarters = [0, 1, 2, 3, 4].map((i) => needsOf(NOW + i, plan)), ahead = quarters.slice(1);
  // What is missing in each quarter ahead, on top of who we have and who joined for an earlier one.
  const hires = roles.flatMap((role) => { let have = HAVE[role]; return ahead.flatMap((n) => { const add = n[role] - have; if (add <= 0) return []; have = n[role]; return [{ role, add, q: n.q, by: quarterDate(n.q, -LEAD[role]) }]; }); }).sort((a, b) => a.by - b.by);
  const count = (role) => sum(hires.filter((h) => h.role === role), (h) => h.add);
  const people = (role, n) => (n === 1 ? ROLE_NAMES[role][0] : role === 'GTM Enablement' ? 'GTM enablement people' : `${ROLE_NAMES[role][0]}s`);
  const cost = sum(hires, (h) => h.add * (PAY[h.role].base + PAY[h.role].commission));
  const last = quarters.at(-1), when = (d) => (d <= new Date() ? 'Now' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }));
  const each = (key, label, max) => `<label class="f-field"><span>${label}</span><input type="number" min="${key === 'inbound' ? 0 : 1}" max="${max}" data-each="${key}" data-at="hiring" value="${plan[key]}" /></label>`;
  const row = (name, of, cls = '') => ({ cls, cells: [name, ...quarters.map(of)] });
  return card('Hiring plan', 'How many new customers we want each quarter, and who we need to get them', `
    <div class="kpis">
      ${kpi('New customers in the next 4 quarters', sum(ahead, (n) => n.target))}
      ${kpi('Account executives to hire', count('Account Executive'))}
      ${kpi('SDRs to hire', count('SDR'))}
      ${kpi('Added pay a year', money(cost))}
    </div>
    <div class="tp-row"><h3 class="tp-h">What we need each quarter</h3>${isChanged() ? '<button class="btn btn-small" type="button" data-reset-plan>Back to the start</button>' : ''}</div>
    ${table(['', ...quarters.map((n, i) => `#${quarterName(n.q)}${i ? '' : ', now'}`)], [
      row('New customers we want', (n) => `<input class="tp-num" type="number" min="1" max="500" data-target="${quarterName(n.q)}" value="${n.target}" aria-label="New customers we want in ${quarterName(n.q)}" />`, 'tp-first'),
      row('First meetings that takes', (n) => n.meetings),
      row('Companies ask us for', (n) => Math.min(plan.inbound, n.meetings)),
      row('SDRs have to book', (n) => n.booked),
      ...roles.map((role) => row(`${ROLE_NAMES[role][1]}<small>${HAVE[role] ? `${HAVE[role]} today` : 'None today'}</small>`, (n) => { const gap = n[role] - HAVE[role]; return `<b>${n[role]}</b><small class="${gap > 0 ? 'tp-gap' : ''}">${gap > 0 ? `${gap} more than today` : 'Enough today'}</small>`; }, role === roles[0] ? 'tp-line' : '')),
    ])}
    <p class="tp-answer"><b>To sign ${last.target} new customers in ${quarterName(last.q)}</b> we need ${plural(last.meetings, 'first meeting')}, ${plural(last['Account Executive'], 'account executive')}, and ${plural(last.SDR, 'SDR')}.</p>
    <h3 class="tp-h">Who to hire, and when</h3>
    ${table(['Start by', 'Hire', 'Ready for', 'Why'], hires.map((h) => [when(h.by), `${h.add} ${people(h.role, h.add)}`, quarterName(h.q), {
      'Account Executive': `Each one signs ${plural(plan.quota, 'new customer')} a quarter, and takes ${LEAD[h.role]} months to get up to speed.`,
      SDR: `Each one books ${plan.sdr} first meetings a quarter. Until they start, the account executives have to book these.`,
      'GTM Enablement': `One for every ${COVERS[h.role]} account executives.`,
      'GTM Manager': `One for every ${COVERS[h.role]} people on the team.`,
    }[h.role]]), 'The team we have today is enough.')}
    <h3 class="tp-h">What the plan is based on</h3>
    <div class="tp-try">${each('quota', 'New customers each AE signs a quarter', 50)}${each('sdr', 'First meetings each SDR books a quarter', 500)}${each('inbound', 'First meetings companies ask for a quarter', 5000)}${each('close', 'First meetings that end in a signed contract, in %', 100)}</div>
    <p class="note">Sample data. The first meetings companies ask for are the ones from the last 90 days, and the share that signs is from every first meeting on record, until you change them. The other numbers are assumptions. The goal for this quarter is also the one on Mission Control and Marketing Performance. Changes are saved in this browser only.</p>`);
}

const SECTIONS = { routing: routingHtml, territories: territoriesHtml, quotas: quotasHtml, hiring: hiringHtml };
export const teamPlanView = () => Object.entries(SECTIONS).map(([k, html]) => `<div data-plan="${k}">${html()}</div>`).join('');

export function bindTeamPlan(root, toast) {
  const main = root.querySelector('.main');
  // Redraws every section, since a change in one can change the others, then puts the keyboard back where it was.
  const redraw = (focus) => { Object.entries(SECTIONS).forEach(([k, html]) => { main.querySelector(`[data-plan="${k}"]`).innerHTML = html(); }); if (focus) main.querySelector(focus)?.focus({ preventScroll: true }); };
  main.addEventListener('change', (e) => {
    const { lead, area, quarter, each, at, target } = e.target.dataset, { value } = e.target;
    const number = () => (e.target.checkValidity() && value !== '' ? Math.round(Number(value)) : null);
    if (lead) { ui.lead[lead] = lead === 'size' ? number() || ui.lead.size : value; redraw(`[data-lead="${lead}"]`); }
    if (area) { setTerritory(area, value); redraw(`[data-area="${area}"]`); }
    if (quarter !== undefined) { ui.last = Boolean(value); redraw('[data-quarter]'); }
    // A number that can't be right is put back.
    if (each) { if (number() !== null) savePlan({ each: { [each]: number() } }); redraw(`[data-each="${each}"][data-at="${at}"]`); }
    if (target) { if (number() !== null) savePlan({ targets: { [target]: number() } }); redraw(`[data-target="${target}"]`); }
  });
  main.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const one = b.dataset.assign;
    if (one || 'assignAll' in b.dataset) {
      const list = waiting().filter((x) => !one || x.s.name === one);
      assign(list);
      toast(one ? `${one} now belongs to ${list[0].to.rep}` : `${plural(list.length, 'signup')} now ${list.length === 1 ? 'has' : 'have'} an owner`);
      redraw('[data-assign]');
    }
    if ('all' in b.dataset) { ui.all = !ui.all; redraw('[data-all]'); }
    if ('resetAreas' in b.dataset) { setTerritory(); redraw('[data-area]'); }
    if ('resetPlan' in b.dataset) { savePlan(); redraw('[data-target]'); }
  });
}
