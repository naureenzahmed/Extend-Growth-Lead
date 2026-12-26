// Assumptions on the home page, with the software stack. Each entry is one box; add more to ASSUMPTIONS to grow the list.

import { markIcon } from '../../js/sideMenu.js';
import { PLAN_NAMES } from './customer-list.js';

// Pricing: Extend charges for credits. Pay As You Go is the public price on extend.ai/pricing. Growth and Enterprise
// have custom prices there, so ASSUMPTION: Growth pays 2/3 of it for each credit, and Enterprise pays 1/2.
// Change a number here and every page follows. If the new prices can't add up to the monthly figures in
// forecasting.js exactly, the workspaces come as close as they can.
export const CREDIT_PRICE = 0.01;
// ASSUMPTION: how many credits an average workspace uses in a month, which turns the price of a credit into the
// monthly price of a workspace.
export const CREDITS_PER_WORKSPACE = 150000;
// What each plan includes is from extend.ai/pricing. The free credits come first on every plan.
const FREE_CREDITS = '10,000 free credits to get started';
// ASSUMPTION: months is the shortest time a customer can sign up for. 0 means there is no minimum.
export const PRICING = {
  payg: {
    of: 1, months: 0, rate: 'The public price', who: 'For small teams that start on their own',
    includes: [FREE_CREDITS, 'Parse, Extract, Split, Classify, and Edit APIs', 'Agentic OCR', 'Composer and Review Agent', 'Studio and evals', 'Workflows', 'Zero data retention'],
    example: 1,
  },
  growth: {
    of: 2 / 3, months: 6, rate: '2/3 of the Pay As You Go price', who: 'For teams with more and more documents',
    includes: [FREE_CREDITS, 'Everything in Pay As You Go', 'Custom credit volume', 'Private Slack channel', 'Higher rate limits', 'Custom data retention', 'HIPAA compliance and BAA'],
    example: 4,
  },
  enterprise: {
    of: 1 / 2, months: 12, rate: '1/2 of the Pay As You Go price', who: 'For large companies and partners',
    includes: [FREE_CREDITS, 'Everything in Growth', 'Multiple workspaces', 'BYOC and hybrid deployments', 'Custom models', 'SSO, SAML, and advanced RBAC', 'Custom MSA, DPA, and SLAs', 'Dedicated support'],
    example: 20,
  },
};
export const PLANS = Object.keys(PRICING);
// None, 6 months, 1 year
export const commitmentOf = (plan) => { const m = PRICING[plan].months; return !m ? 'None' : m === 12 ? '1 year' : `${m} months`; };
export const creditPriceOf = (plan) => CREDIT_PRICE * PRICING[plan].of;
// What a workspace costs each month.
export const priceOf = (plan) => Math.round(creditPriceOf(plan) * CREDITS_PER_WORKSPACE);
// $0.01, $0.00667, $0.005
export const creditText = (plan) => `$${Number(creditPriceOf(plan).toPrecision(3))}`;

// About how many workspaces a new client starts with: one for every 50 employees, and at least one. SAMPLE DATA.
export const EMPLOYEES_PER_WORKSPACE = 50;
export const firstWorkspaces = (employees) => Math.max(1, Math.round(employees / EMPLOYEES_PER_WORKSPACE));

// Partner referrals: a partner brings us one of its clients. Either the partner runs the client on its own plan,
// or the client signs up for Growth with us and the partner gets a part of what it pays in the first year.
// PLACEHOLDER: the percentage is made up.
export const REFERRAL = { commission: 0.2 };

// Software currently in the GTM stack, and what each is for.
const STACK = [
  { name: 'HubSpot', use: 'Deals and lifecycle management' },
  { name: 'Clay', use: 'Data enrichment and lead research' },
  { name: 'LinkedIn Sales Navigator', use: 'Finding prospects and building lead lists' },
  { name: 'Nooks', use: 'Online calling and AI dialer' },
  { name: 'Sybill', use: 'Sales call notes and follow-ups' },
  { name: 'Fireflies', use: 'Calls' },
  { name: 'Fathom', use: 'Calls' },
  { name: 'Granola', use: 'Meeting notes' },
  { name: 'Slack', use: 'Customer and internal chats' },
  { name: 'Claude', use: 'AI assistant for research, writing, and analysis' },
  { name: 'Codex', use: 'AI coding agent' },
  { name: 'Grokbot', use: 'AI assistant' },
  { name: 'PostHog', use: 'Signups and credit usage' },
  { name: 'Orb', use: 'Billing' },
  { name: 'RB2B', use: 'Website visitors' },
];

// The sales process on the home page, in order. The stages are the ones on the Timing Engine's Sales tab.
// Weekly Pipeline, Accounts, and Performance have their own steps, in js/accountStatus.js.
const SALES_PROCESS = [
  { name: 'Engaged', what: 'The prospect replied to us or started testing Extend, so we know they are interested.' },
  { name: 'Meeting booked', what: 'The first call is on the calendar, with the right people from their team invited.' },
  { name: 'Discovery', what: 'Understand which documents slow them down, how many there are, and how they handle them today.' },
  { name: 'POC', what: 'Run a short proof of concept on their hardest documents, and agree on the accuracy that would make it a success.' },
  { name: 'Commercials', what: 'Agree on the plan, how many workspaces they need, the price, and the final terms.' },
];

const money = (v) => '$' + Math.round(v).toLocaleString('en-US');
export const PRICE_TEXT = `${money(priceOf('payg'))} a month for each workspace on ${PLAN_NAMES.payg}, ${money(priceOf('growth'))} on ${PLAN_NAMES.growth}, and ${money(priceOf('enterprise'))} on ${PLAN_NAMES.enterprise}`;

function planHtml(plan) {
  const { rate, who, includes, example } = PRICING[plan];
  const monthly = priceOf(plan) * example;
  return `
        <div class="as-plan">
          <h4>${PLAN_NAMES[plan]}<span>${who}</span></h4>
          <p class="as-big">${creditText(plan)} <span>per credit</span></p>
          <p class="as-rate">${rate}</p>
          <p class="as-lead"><b>${money(priceOf(plan))} a month</b> for an average workspace</p>
          <p class="as-lead">Minimum commitment: <b>${commitmentOf(plan)}</b></p>
          <div class="as-includes">
            <span class="as-label">Included</span>
            <ul>${includes.map((i) => `<li>${i}</li>`).join('')}</ul>
          </div>
          <div class="as-example">
            <span class="as-label">Example</span>
            <dl>
              <div><dt>Customer with</dt><dd>${example} ${example === 1 ? 'workspace' : 'workspaces'}</dd></div>
              <div><dt>Credits a month</dt><dd>${(CREDITS_PER_WORKSPACE * example).toLocaleString('en-US')}</dd></div>
              <div><dt>Per month</dt><dd>${money(monthly)}</dd></div>
              <div class="as-total"><dt>Per year</dt><dd>${money(monthly * 12)}</dd></div>
            </dl>
          </div>
        </div>`;
}

const box = (n, title, body) => `
    <article class="as-box as-wide">
      <header class="as-head">
        <span class="as-num">${n}</span>
        <h3>${title}</h3>
      </header>
      ${body}
    </article>`;
const list = (items, cls = '') => `<ul class="as-stack ${cls}">${items.map(([name, what]) => `<li><b>${name}</b>${what}</li>`).join('')}</ul>`;

// What is made up on this site, and what we assume about how we sell.
const BASIS = [
  ['Numbers', 'These numbers are hypothetical.'],
  ['Customers', 'All numbers and customer names are placeholders.'],
  ['Prospects and users', 'All prospects and users are anonymized.'],
  ['Team', 'Team names are placeholders, and their numbers, hours, and responsibilities are made up and based on job titles.'],
  ['Outbound', 'Our current outbound strategy is mass outbound.'],
];
const basisBox = (n) => box(n, 'What the revenue numbers are based on', list(BASIS));

const pricingBox = (n) => box(n, 'Pricing model', `
      <p class="as-lead">There are three plans, and all of them charge for credits. Pay As You Go is the public price on extend.ai. Growth and Enterprise have custom prices, so we assume 2/3 and 1/2 of it.</p>
      <p class="as-lead">One workspace is one document workflow. We assume an average one uses ${CREDITS_PER_WORKSPACE.toLocaleString('en-US')} credits a month, and leave out the free credits.</p>
      <div class="as-plans">${PLANS.map(planHtml).join('')}</div>`);

const stackBox = (n) => box(n, 'Software currently in our stack', list(STACK.map((s) => [s.name, s.use || ''])));

const salesBox = (n) => box(n, 'Our sales process', `
      <ol class="as-stack as-steps">${SALES_PROCESS.map((s) => `<li><b>${s.name}</b>${s.what}</li>`).join('')}</ol>
      <p class="as-flag">If there is a faster path to a signed contract and onboarding, take it. A prospect can skip any step they don’t need.</p>`);

// The two ways a partner can bring us a client, also shown on Referral Tracking.
export const REFERRAL_ROWS = [
  { key: 'managed', name: 'The partner runs it', partner: 'Bills its client itself', pays: priceOf('enterprise'), what: `The client gets a workspace on the partner’s Enterprise plan, at ${money(priceOf('enterprise'))} a month. The partner bills the client itself.` },
  { key: 'direct', name: 'The client signs with us', partner: `${REFERRAL.commission * 100}% of the first year`, pays: priceOf('growth'), what: `The client signs up for the Growth plan, at ${money(priceOf('growth'))} a month for each workspace. The partner gets ${REFERRAL.commission * 100}% of the first year.` },
];

const ASSUMPTIONS = [basisBox, pricingBox, stackBox, salesBox];

export function assumptionsView() {
  return `
    <section class="card as-card" aria-labelledby="as-title">
      <div class="card-head">
        ${markIcon('notes')}
        <div>
          <h2 id="as-title">Assumptions</h2>
        </div>
      </div>
      <div class="as-list">${ASSUMPTIONS.map((b, i) => b(i + 1)).join('')}</div>
    </section>`;
}
