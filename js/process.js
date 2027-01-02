import { ACCOUNT_OWNERS, SALES_HEAD, SDR } from './team.js';
import { COMMITMENT, MEETING, ONBOARDING, OUTREACH, PRICING as PRICE_STAGE, REPLY, SIGNED, STATUSES, WON, statusOf } from './accountStatus.js';
import { OPEN_STATUSES, STALE_DAYS, STUCK_DAYS, WEEK, allDeals, noDecisionMaker } from './deals.js';
import { openDeals, otherCompanies } from './openDeals.js';
import { lostAt, pathOf } from './meetings.js';
import { ACCOUNTS, TODAY, isoDate } from './data.js';
import { LAST_DAY } from './demand.js';
import { dayNumber } from './period.js';
import { load, save } from './store.js';
import { rng } from './rng.js';
import { SMALL } from './routes.js';
import { companyLink } from './companyPanel.js';
import { whyHtml } from './why.js';
import { CUSTOMERS } from '../revenue-ops/js/customers.js';
import { PLAN_NAMES } from '../revenue-ops/js/customer-list.js';
import { PRICING, commitmentOf } from '../revenue-ops/js/assumptions.js';

// Deal Process: how long each stage takes and where deals stall, the policies every rep follows, the deals that need attention, and the steps from a quote to booking
// onboarding, with the longer ones for enterprise deals. The deals, stages and days are the ones on Mission Control.

// ASSUMPTIONS: how many days a deal should stay at each stage, and what to do when it stays longer. Edit them here.
const GATES = {
  [OUTREACH]: [14, 'Try another channel or another person on the Buying Committee, then move it to nurture.'],
  [REPLY]: [7, 'Offer two meeting times and results on one of their own documents.'],
  [MEETING]: [14, 'Agree on the accuracy that counts as a success, and book the pricing call before the demo ends.'],
  [PRICE_STAGE]: [14, 'Bring in the decision maker, and a manager if the price is what holds it up.'],
  [COMMITMENT]: [7, 'Ask legal for one list of open points, and agree on a signing date.'],
};

// The policies. A person checks them, since no deal has the data for them yet.
const ofMax = (plan) => `${PRICING[plan].most}% on ${PLAN_NAMES[plan]}`;
const POLICIES = [
  { name: 'SDRs take all cold outbound', who: `SDR (${SDR})`, missed: 'The manager decides who takes the company from there', check: 'Who sent the first message' },
  { name: 'Account owners lead every discussion from the demo meeting until the contract is signed', who: 'Account owner, who is the account executive or someone in GTM', missed: 'The manager puts the account owner back in the lead that day', check: 'Who ran each meeting' },
  { name: 'We reach out to inbound interest within one business day', who: `Account owner, or the support lead for a self-serve signup of up to ${SMALL} people`, missed: 'A demo request or a new API key goes to the rep with the most open hours. For anything else, their manager is pinged on Slack', check: 'When they contacted us, and when we first replied' },
  { name: `No discount is over ${ofMax('growth')} or ${ofMax('enterprise')}, and a manager approves anything over half of that`, who: `Head of sales (${SALES_HEAD})`, missed: 'The quote is withdrawn and sent again', check: 'The discount on each quote' },
  { name: 'A quote goes out the same day as the pricing call', who: 'Account owner', missed: 'The manager asks what held it up at the next one-on-one', check: 'The dates of the call and the quote' },
  { name: 'Onboarding is booked the same day the deal closes', who: 'Account owner and forward deployed engineer', missed: 'The manager books it with the customer the next morning', check: 'The dates of the signature and the booking' },
];

// ASSUMPTIONS: what makes an open deal need attention, and what the rep does about it.
const midnight = () => new Date().setHours(0, 0, 0, 0);
const CHECKS = [
  { key: 'stale', short: 'No recent activity', what: `Nothing has happened for ${STALE_DAYS} days or more. The rep contacts them today, or closes the deal.`, broken: (d) => d.stale >= STALE_DAYS },
  { key: 'over', short: 'Over the stage target', what: 'The deal has been at its stage longer than the target in Time at each stage, which also says what to do about it.', broken: (d) => d.days > GATES[d.status][0] },
  { key: 'late', short: 'Past close date', what: 'The close date has passed. The rep sets a new one and writes down why it moved.', broken: (d) => d.close < midnight() },
  { key: 'dm', short: 'No decision maker', what: 'We have had the first meeting and still do not know who decides. The rep finds out before we discuss the price.', broken: (d) => STATUSES.indexOf(d.status) >= STATUSES.indexOf(MEETING) && noDecisionMaker(d.account) },
];

// ASSUMPTIONS: the steps, who does each one, and how many days it should take, with 0 for the same day. link is the page that helps with it.
// The steps that happen during a stage have to fit within its target in GATES.
const FLOWS = {
  quote: {
    first: { [PRICE_STAGE]: [0, 2], [COMMITMENT]: [3, 4] },
    steps: [
      { name: 'Discount approved', who: 'Head of sales', what: 'Before the quote goes out, and only when the discount is over half of the maximum for the plan', days: 0 },
      { name: 'Quote sent', who: 'Account owner', what: 'The plan, workspaces, price per credit, and minimum commitment', days: 0, link: ['#sales-calculator', 'Pricing Calculator'] },
      { name: 'Contract sent', who: 'Account owner', what: 'Our standard contract, with the One Pager so they can share it', days: 2, link: ['#collateral-pager', 'One Pager'] },
      { name: 'Contract reviewed', who: 'Their legal team and ours', what: 'All changes in one round, on one list. For a large enterprise deal, that includes the main agreement (MSA) and service levels (SLA)', days: 4 },
      { name: 'Contract signed', who: 'Their decision maker', what: 'Signed online, and the deal moves to Closed won deal', days: 3 },
      { name: 'Onboarding booked', who: 'Account owner and forward deployed engineer', what: 'The first onboarding call, with what they bought, their goal for accuracy, who to talk to, and their dates', days: 0, link: ['#revenue-bandwidth', 'Team Bandwidth Management'] },
    ],
    has: (d) => [PRICE_STAGE, COMMITMENT, SIGNED].includes(d.status),
    none: 'No deals at Pricing discussions and negotiations, Commitment to purchase, or Closed won deal.',
  },
  enterprise: {
    first: { [MEETING]: [0, 1], [PRICE_STAGE]: [2, 3], [COMMITMENT]: [4, 4] },
    steps: [
      { name: 'Accuracy proven', who: 'Account owner and presales with their engineering team', what: 'Results on their own documents reach the accuracy we agreed on', days: 14 },
      { name: 'Security review', who: 'Solutions engineer with their security team', what: 'Their security questions answered, and whether it runs in our cloud or theirs', days: 10 },
      { name: 'Data and privacy terms', who: 'Legal, theirs and ours', what: 'How long we keep their data, the data processing agreement (DPA), and a BAA for health data', days: 5 },
      { name: 'Procurement', who: 'Account owner with their procurement team', what: 'We are set up as a vendor, with the purchase order and payment terms agreed', days: 7 },
      { name: 'Executive sign-off', who: 'Their executive and our head of sales', what: 'The person with the budget says yes while the contract is reviewed, and a signing date is set', days: 3 },
    ],
    // Large companies we expect on Enterprise. A small one that comes through a partner is on the partner's contract, so it skips this.
    has: (d) => d.contract === 'enterprise' && d.account.size === '201+' && STATUSES.indexOf(d.status) >= STATUSES.indexOf(MEETING),
    none: 'No open enterprise deals with a large company at First meeting and demo booked or later.',
  },
};

const PAGE = 10;
const ui = { rep: '', check: 'late', limit: PAGE };

const money = (v) => (v >= 999500 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1000)}K`);
const sum = (list, of) => list.reduce((n, x) => n + of(x), 0);
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const median = (list) => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length ? Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
const NONE = '<span class="dash">N/A</span>';

/* ---------- Time at each stage ---------- */
// How long every deal on record took at each stage it finished, and from the first outreach to a signed contract.
// They are the same days as in Meetings booked on SQL and MQL Performance.
function finished(mem) {
  const gaps = OPEN_STATUSES.map(() => []), whole = [];
  const add = (stage, day, company) => {
    const { days, dayOf } = pathOf(stage, day, company);
    gaps.forEach((list, i) => { if (days[i + 1] !== undefined) list.push(days[i + 1] - days[i]); });
    if (WON.includes(stage)) whole.push(dayOf(SIGNED) - days[0]);
  };
  allDeals(mem).filter((d) => d.status).forEach((d) => add(d.status, LAST_DAY - d.days, d.a.name));
  ACCOUNTS.forEach((a) => { const past = a.history && !statusOf(a, mem) && lostAt(a); if (past) add(past.stage, past.day, a.name); });
  CUSTOMERS.forEach((c) => add(ONBOARDING, dayNumber(c.startDate) - 14, c.company));
  return { usual: gaps.map(median), whole: median(whole), signed: whole.length };
}

function gatesHtml(deals, mem) {
  const { usual, whole, signed } = finished(mem);
  const rows = OPEN_STATUSES.map((stage, i) => {
    const here = deals.filter((d) => d.status === stage), [target, fix] = GATES[stage];
    const over = here.filter((d) => d.days > target);
    return { stage, here, over, target, fix, usual: usual[i], wait: here.length ? sum(here, (d) => d.days) / here.length : null };
  });
  const over = rows.flatMap((r) => r.over);
  const worst = rows.filter((r) => r.over.length).sort((a, b) => b.wait / b.target - a.wait / a.target)[0];
  const top = Math.max(1, ...rows.map((r) => r.wait || 0));
  const stat = (label, value, note) => `<div class="stat"><span>${label}</span><b>${value}</b><small>${note}</small></div>`;
  return `
    <div class="stat-row fn-stats">
      ${stat('Where deals stall the most', worst ? worst.stage : 'Nowhere', worst ? `Waiting ${plural(Math.round(worst.wait), 'day')} on average, and the target is ${worst.target}` : 'Every deal is within its target')}
      ${stat('Over the target', `${over.length} of ${deals.length}`, `open ${deals.length === 1 ? 'deal has' : 'deals have'} been at a stage too long`)}
      ${stat('Value held up', money(sum(over, (d) => d.acv)), 'First-year value of those deals')}
      ${stat('First outreach to signed', whole === null ? 'N/A' : plural(whole, 'day'), `The usual time for the whole team, from ${plural(signed, 'signed client')}`)}
    </div>
    <div class="table-wrap"><table class="data fn-table pr-gates">
      <thead><tr><th>Stage</th><th class="r">Target</th><th class="r">Usual time when it moves on</th><th class="r">Open deals here</th><th class="r">Waiting so far, on average</th><th class="wp-bar-col"><span class="sr">Chart</span></th><th class="r">Over the target</th><th class="r">Value held up</th><th>What to do about it</th></tr></thead>
      <tbody>${rows.map((r) => `
        <tr class="${r === worst ? 'fn-low' : ''}"><td>${r.stage}${r === worst ? ' <span class="chip bad tiny">Stalls the most</span>' : ''}</td><td class="r">${plural(r.target, 'day')}</td><td class="r">${r.usual === null ? NONE : plural(r.usual, 'day')}</td>
          <td class="r">${r.here.length}</td><td class="r">${r.wait === null ? NONE : `<b>${plural(Math.round(r.wait), 'day')}</b>`}</td>
          <td class="wp-bar-col"><i class="wp-bar" style="width:${((r.wait || 0) / top) * 100}%"></i></td>
          <td class="r">${r.over.length}</td><td class="r">${r.over.length ? money(sum(r.over, (d) => d.acv)) : NONE}</td><td class="pr-text">${r.over.length ? r.fix : 'Nothing, every deal is within the target.'}</td></tr>`).join('')}
      </tbody></table></div>
    <p class="mx-foot">Sample data. The open deals and how long they have been at their stage are the ones on Mission Control. The usual time is the middle one of all the deals that finished the stage, won or lost, for the whole team. The targets are a starting point.</p>`;
}

/* ---------- Policies ---------- */
const policiesHtml = () => `
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Policy</th><th>Who is accountable</th><th>When it is missed</th><th>What the manager checks</th></tr></thead>
      <tbody>${POLICIES.map((p) => `<tr><td class="pr-text"><b>${p.name}</b></td><td class="pr-text">${p.who}</td><td class="pr-text">${p.missed}</td><td class="pr-text">${p.check}</td></tr>`).join('')}</tbody></table></div>
    <p class="mx-foot">${SDR} is our only SDR, so account owners help with cold outbound until we hire more. When we need them is in the <a href="#revenue-bandwidth">hiring plan</a>. One business day is the longest anyone who contacts us should wait. The <a href="#sales-timing-slas">SLAs</a> on the Timing Engine aim for faster, such as 1 hour for a demo request.</p>`;

/* ---------- Deals to check ---------- */
function checksHtml(deals, everyone) {
  const share = (list) => (list.length ? `${Math.round((list.filter((d) => !CHECKS.some((p) => p.broken(d))).length / list.length) * 100)}%` : 'N/A');
  const picked = CHECKS.find((p) => p.key === ui.check);
  const list = deals.filter(picked.broken).sort((a, b) => b.acv - a.acv);
  return `
    <h3 class="h2 q-h">By rep</h3>
    <p class="section-desc">How many of each rep’s open deals have nothing to fix, and what to go over at their next one-on-one.</p>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Rep</th><th class="r">Open deals</th><th class="r">Nothing to fix</th>${CHECKS.map((p) => `<th class="r">${p.short}</th>`).join('')}</tr></thead>
      <tbody>${ACCOUNT_OWNERS.filter((x) => !ui.rep || x === ui.rep).map((rep) => {
        const own = everyone.filter((d) => d.owner === rep);
        return `<tr><td>${rep}</td><td class="r">${own.length}</td><td class="r"><b>${share(own)}</b></td>${CHECKS.map((p) => `<td class="r">${own.filter(p.broken).length}</td>`).join('')}</tr>`;
      }).join('')}
      ${ui.rep ? '' : `<tr class="pr-total"><td><b>Total</b></td><td class="r">${everyone.length}</td><td class="r"><b>${share(everyone)}</b></td>${CHECKS.map((p) => `<td class="r">${everyone.filter(p.broken).length}</td>`).join('')}</tr>`}</tbody></table></div>
    <h3 class="h2 q-h">Deals to fix</h3>
    <div class="seg small pr-seg" role="group" aria-label="What to fix">${CHECKS.map((p) => `<button type="button" data-check="${p.key}" class="${p.key === ui.check ? 'on' : ''}" aria-pressed="${p.key === ui.check}">${p.short} (${deals.filter(p.broken).length})</button>`).join('')}</div>
    <p class="section-desc">${picked.what}</p>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Company</th><th>Owner</th><th>Stage</th><th class="r">Days at this stage</th><th class="r">Days since anything happened</th><th class="r">Close date</th><th class="r">First-year value</th></tr></thead>
      <tbody>${list.slice(0, ui.limit).map((d) => `<tr><td><b>${companyLink(d.company)}</b></td><td>${d.owner}</td><td>${d.status}</td><td class="r">${d.days}</td><td class="r">${d.stale}</td><td class="r">${d.close.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td><td class="r">${money(d.acv)}</td></tr>`).join('') || '<tr><td colspan="7" class="empty-row">No deals to fix here.</td></tr>'}</tbody></table></div>
    ${list.length > ui.limit ? `<button class="btn" type="button" data-more>Show all ${list.length}</button>` : ''}
    <p class="mx-foot">Sample data. The deals are the open ones on Mission Control. It marks a deal at risk a little later: after ${STUCK_DAYS} days at a stage, or with no decision maker once we discuss the price.</p>`;
}

/* ---------- The steps of a deal ---------- */
const DONE = 'All done';
// The step a deal is at and how many days it has been there. SAMPLE DATA until someone picks one, which is kept in this browser.
function stepOf(kind, d, mem) {
  const saved = mem.process?.[`${kind}-${d.account.id}`];
  const { steps, first } = FLOWS[kind], at = [...steps.map((s) => s.name), DONE].indexOf(saved?.step);
  if (at >= 0) return { at, days: Math.max(0, LAST_DAY - dayNumber(saved.since)) };
  // A signed deal only has onboarding left to book, and the ones signed over a week ago have it booked.
  if (d.status === SIGNED) return { at: d.days > WEEK ? steps.length : steps.length - 1, days: d.days };
  const r = rng(`process-${kind}-${d.company}`), [low, high] = first[d.status];
  return { at: low + Math.floor(r() * (high - low + 1)), days: Math.min(d.days, Math.floor(r() * 16)) };
}

function flowHtml(kind, deals, mem) {
  const { steps, has, none } = FLOWS[kind];
  const rows = deals.filter(has).map((d) => ({ d, ...stepOf(kind, d, mem) })).sort((a, b) => b.d.acv - a.d.acv);
  const at = steps.map((_, i) => rows.filter((r) => r.at === i));
  return `
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Step</th><th>Who does it</th><th>What has to happen</th><th class="r">Target</th><th class="r">Deals here</th><th class="r">Waiting so far, on average</th><th class="r">Over the target</th></tr></thead>
      <tbody>${steps.map((s, i) => { const late = at[i].filter((r) => r.days > s.days).length; return `
        <tr><td><b>${i + 1}. ${s.name}</b></td><td class="pr-text">${s.who}</td><td class="pr-text">${s.what}${s.link ? `<br /><a href="${s.link[0]}">${s.link[1]}</a>` : ''}</td><td class="r">${s.days ? plural(s.days, 'day') : 'Same day'}</td>
          <td class="r">${at[i].length}</td><td class="r">${at[i].length ? plural(Math.round(sum(at[i], (r) => r.days) / at[i].length), 'day') : NONE}</td><td class="r">${late ? `<span class="chip bad tiny">${late}</span>` : '0'}</td></tr>`; }).join('')}
      </tbody></table></div>
    <h3 class="h2 q-h">Where each deal is</h3>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Company</th><th>Owner</th><th>Stage</th><th class="r">First-year value</th><th>Now at</th><th class="r">Days at this step</th><th>Status</th><th>Next</th></tr></thead>
      <tbody>${rows.map(({ d, at: i, days }) => { const s = steps[i], late = s && days > s.days; return `
        <tr><td><b>${companyLink(d.company)}</b></td><td>${d.owner}</td><td>${d.status}</td><td class="r">${money(d.acv)}</td>
          <td><select class="select mini" data-step="${d.account.id}" data-kind="${kind}" aria-label="Step ${d.company} is at">${[...steps.map((x) => x.name), DONE].map((name, k) => `<option value="${k}" ${k === i ? 'selected' : ''}>${name}</option>`).join('')}</select></td>
          <td class="r">${s ? days : NONE}</td><td><span class="chip ${!s ? 'teal' : late ? 'bad' : 'grey'} tiny nowrap">${!s ? 'Done' : late ? `${plural(days - s.days, 'day')} over` : 'On track'}</span></td>
          <td>${s ? steps[i + 1]?.name || DONE : NONE}</td></tr>`; }).join('') || `<tr><td colspan="8" class="empty-row">${none}</td></tr>`}</tbody></table></div>`;
}

export function renderProcess(el, { search, toast }) {
  const mem = load();
  const found = (d) => !search || d.company.toLowerCase().includes(search), theirs = (d) => !ui.rep || d.owner === ui.rep;
  const everyone = openDeals(mem).sales.filter(found), deals = everyone.filter(theirs);
  const signed = otherCompanies(mem).filter((d) => d.status === SIGNED && found(d) && theirs(d)); // onboarding still has to be booked
  el.innerHTML = `
    <h1>Deal Process</h1>
    ${whyHtml('process')}
    <div class="pr-reps"><div class="seg small" role="group" aria-label="Rep">${['', ...ACCOUNT_OWNERS].map((x) => `<button type="button" data-rep="${x}" class="${x === ui.rep ? 'on' : ''}" aria-pressed="${x === ui.rep}">${x || 'Everyone'}</button>`).join('')}</div>
      <p class="section-desc">The rep applies to the deals on this page. The policies, targets, and usual times are the same for the whole team.</p></div>

    <h2 class="h2">Time at each stage</h2>
    <p class="section-desc">How long deals wait at each stage compared to the target, and what to do where they stall.</p>
    ${gatesHtml(deals, mem)}

    <h2 class="h2 q-h">Sales policies</h2>
    <p class="section-desc">The rules every deal follows, who answers for each one, and what happens when it is missed.</p>
    ${policiesHtml()}

    <h2 class="h2 q-h">Deals to check</h2>
    <p class="section-desc">The open deals that need attention, by rep and by what is wrong.</p>
    ${checksHtml(deals, everyone)}

    <h2 class="h2 q-h">Quote to close</h2>
    <p class="section-desc">Every step from the quote to booking onboarding, for the deals at Pricing discussions and negotiations, Commitment to purchase, or Closed won deal.</p>
    ${flowHtml('quote', [...deals, ...signed], mem)}
    <p class="mx-foot">Sample data, until you pick a step. Your changes are saved in this browser only. The minimum commitment is ${['growth', 'enterprise'].map((k) => `${commitmentOf(k)} on ${PLAN_NAMES[k]}`).join(', and ')}.</p>

    <h2 class="h2 q-h">Enterprise process</h2>
    <p class="section-desc">The extra steps a large company needs before it can sign, on top of the ones in Quote to close. To stay within the stage targets, start the security review while we prove the accuracy.</p>
    ${flowHtml('enterprise', deals, mem)}
    <p class="mx-foot">Sample data, until you pick a step. These are the open deals with companies of 201 or more people that we expect on Enterprise, from First meeting and demo booked on. Small companies that come through a partner are on the partner’s contract, so they skip these steps.</p>`;

  const redraw = (focus) => { renderProcess(el, { search, toast }); el.querySelector(focus)?.focus({ preventScroll: true }); };
  el.querySelectorAll('[data-rep]').forEach((b) => b.addEventListener('click', () => { Object.assign(ui, { rep: b.dataset.rep, limit: PAGE }); redraw(`[data-rep="${ui.rep}"]`); }));
  el.querySelectorAll('[data-check]').forEach((b) => b.addEventListener('click', () => { Object.assign(ui, { check: b.dataset.check, limit: PAGE }); redraw(`[data-check="${ui.check}"]`); }));
  el.querySelector('[data-more]')?.addEventListener('click', () => { ui.limit = Infinity; redraw(`[data-check="${ui.check}"]`); });
  el.querySelectorAll('[data-step]').forEach((s) => s.addEventListener('change', () => {
    const now = load(), { step: id, kind } = s.dataset;
    now.process = { ...now.process, [`${kind}-${id}`]: { step: s.selectedOptions[0].text, since: isoDate(TODAY) } };
    save(now);
    toast(`${[...deals, ...signed].find((d) => d.account.id === id).company} moved to ${s.selectedOptions[0].text}`);
    redraw(`[data-step="${id}"][data-kind="${kind}"]`);
  }));
}
