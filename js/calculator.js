import { CREDITS_PER_WORKSPACE, PLANS, PRICING, commitmentOf, creditPriceOf, creditText } from '../revenue-ops/js/assumptions.js';
import { PLAN_NAMES } from '../revenue-ops/js/customer-list.js';
import { whyHtml } from './why.js';

// Pricing Calculator: what a customer would pay on each plan. The prices are the ones on the home page
// (PRICING in revenue-ops/js/assumptions.js), so changing them there changes them here too.

// ASSUMPTION: the plan we suggest, by how many workspaces they need.
export const suggested = (workspaces) => (workspaces <= 1 ? 'payg' : workspaces < 10 ? 'growth' : 'enterprise');
const MOST_OFF = 50; // the highest extra discount that can be entered, in percent
const START = { company: '', workspaces: 4, credits: CREDITS_PER_WORKSPACE, off: 0, plan: '' };
const ui = { ...START };

const FIELDS = {
  workspaces: ['Workspaces', 'One workspace is one document workflow', 1, 1000, 1],
  credits: ['Credits a month, for each workspace', `An average workspace uses ${CREDITS_PER_WORKSPACE.toLocaleString('en-US')}`, 0, 100000000, 10000],
  off: ['Extra discount, in percent', `Growth and Enterprise only, up to ${MOST_OFF}`, 0, MOST_OFF, 1],
};
const money = (v) => `$${Math.round(v).toLocaleString('en-US')}`;
const count = (n, one) => `${n.toLocaleString('en-US')} ${n === 1 ? one : `${one}s`}`;

function quote(plan) {
  const credits = ui.workspaces * ui.credits;
  const list = credits * creditPriceOf(plan);
  const month = list * (1 - (plan === 'payg' ? 0 : ui.off / 100));
  return { credits, month, year: month * 12, saves: credits * creditPriceOf('payg') * 12 - month * 12 };
}

// The minimum commitment, and what it comes to: 6 months ($24,000 in total)
const commitment = (plan, q) => `${commitmentOf(plan)}${PRICING[plan].months ? ` (${money(q.month * PRICING[plan].months)} in total)` : ''}`;

function resultHtml() {
  const best = suggested(ui.workspaces);
  const plan = ui.plan || best;
  const q = quote(plan);
  return `
    <div class="pc-plans" role="group" aria-label="Plan">${PLANS.map((p) => {
      const x = quote(p);
      return `<button type="button" class="pc-plan ${p === plan ? 'on' : ''}" data-plan="${p}" aria-pressed="${p === plan}">
        <span class="pc-name">${PLAN_NAMES[p]}${p === best ? '<span class="plg-chip done">Suggested</span>' : ''}</span>
        <b>${money(x.month)}</b><span>a month</span>
        <span class="pc-year">${money(x.year)} a year</span>
        <span>${creditText(p)} per credit${p !== 'payg' && ui.off ? `, less ${ui.off}%` : ''}</span>
        <span>${PRICING[p].months ? `Minimum of ${commitmentOf(p)}` : 'No minimum commitment'}</span>
        <span class="pc-saves">${x.saves > 0.5 ? `Saves ${money(x.saves)} a year` : p === 'payg' ? 'The public price' : 'Same price'}</span></button>`;
    }).join('')}</div>
    <section class="plg-detail pc-quote">
      <h3>Quote</h3>
      <dl>
        <div><dt>Plan</dt><dd>${PLAN_NAMES[plan]}</dd></div>
        <div><dt>Usage</dt><dd>${count(ui.workspaces, 'workspace')}, ${count(q.credits, 'credit')} a month</dd></div>
        <div><dt>Monthly</dt><dd>${money(q.month)}</dd></div>
        <div><dt>Yearly</dt><dd><b>${money(q.year)}</b></dd></div>
        <div><dt>Minimum commitment</dt><dd>${commitment(plan, q)}</dd></div>
        <div><dt>Included</dt><dd>${PRICING[plan].includes.join(', ')}</dd></div>
      </dl>
      <button type="button" class="btn dark" data-copy>Copy quote</button>
    </section>`;
}

const quoteText = () => {
  const plan = ui.plan || suggested(ui.workspaces);
  const q = quote(plan);
  return [
    `Extend quote${ui.company.trim() ? ` for ${ui.company.trim()}` : ''}`,
    `Plan: ${PLAN_NAMES[plan]}`,
    `Usage: ${count(ui.workspaces, 'workspace')}, ${count(q.credits, 'credit')} a month`,
    `Price per credit: ${creditText(plan)}${plan !== 'payg' && ui.off ? `, less ${ui.off}%` : ''}`,
    `Monthly: ${money(q.month)}`, `Yearly: ${money(q.year)}`, `Minimum commitment: ${commitment(plan, q)}`, `Included: ${PRICING[plan].includes.join(', ')}`,
  ].join('\n');
};

export function renderCalculator(el, { toast }) {
  el.innerHTML = `
    <div class="plg pc">
      <h1>Pricing Calculator</h1>
      <p class="lede">Enter what a customer needs to see the price on each plan, then copy the quote.</p>
      ${whyHtml('calculator')}
      <div class="pc-cols">
        <form class="plg-detail fb-form" novalidate>
          <label class="q-field">Company (optional)<input class="q-input" name="company" maxlength="80" autocomplete="off" /></label>
          ${Object.entries(FIELDS).map(([k, [label, hint, min, max, step]]) => `
          <label class="q-field">${label}<input class="q-input" type="number" inputmode="numeric" name="${k}" min="${min}" max="${max}" step="${step}" value="${ui[k]}" /><small>${hint}</small></label>`).join('')}
          <button type="button" class="link-btn" data-reset>Start over</button>
        </form>
        <div class="pc-out" aria-live="polite"></div>
      </div>
      <p class="mx-foot">The prices are the ones on the home page. Pay As You Go is the public price on extend.ai. Growth and Enterprise are assumed to be 2/3 and 1/2 of it. The 10,000 free credits to get started are left out of the totals.</p>
    </div>`;
  const form = el.querySelector('form');
  const out = el.querySelector('.pc-out');
  form.company.value = ui.company;

  const draw = () => {
    out.innerHTML = resultHtml();
    out.querySelectorAll('[data-plan]').forEach((b) => b.addEventListener('click', () => {
      ui.plan = b.dataset.plan;
      draw();
      out.querySelector(`[data-plan="${ui.plan}"]`).focus({ preventScroll: true });
    }));
    out.querySelector('[data-copy]').addEventListener('click', () => navigator.clipboard.writeText(quoteText())
      .then(() => toast('Quote copied'), () => toast('The browser did not allow copying')));
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', ({ target }) => {
    if (target.name === 'company') { ui.company = target.value; return; }
    const [, , min, max] = FIELDS[target.name];
    ui[target.name] = Math.min(max, Math.max(min, Math.round(Number(target.value)) || 0));
    draw();
  });
  // A number outside the limits is put back inside them when you leave the box.
  form.addEventListener('change', ({ target }) => { if (FIELDS[target.name]) target.value = ui[target.name]; });
  el.querySelector('[data-reset]').addEventListener('click', () => { Object.assign(ui, START); renderCalculator(el, { toast }); });
  draw();
}
