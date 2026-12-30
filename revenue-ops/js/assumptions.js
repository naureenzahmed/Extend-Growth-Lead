import { STATUSES } from '../../js/accountStatus.js';
// Assumptions on the home page, with the software stack. Each entry is one box; add more to ASSUMPTIONS to grow the list.

import { markIcon } from '../../js/sideMenu.js';
import { PLAN_NAMES } from './customer-list.js';

// Pricing: Extend charges for credits. Pay As You Go is the public price on extend.ai/pricing. Growth and Enterprise
// have custom prices there, so ASSUMPTION: Growth gets its maximum discount of 30%, and Enterprise its 50%.
// Change a number here and every page follows. If the new prices can't add up to the monthly figures in
// forecasting.js exactly, the workspaces come as close as they can.
export const CREDIT_PRICE = 0.01;
// ASSUMPTION: how many credits an average workspace uses in a month, which turns the price of a credit into the
// monthly price of a workspace.
export const CREDITS_PER_WORKSPACE = 150000;
// What each plan includes is what extend.ai/pricing says, in its order. Where its short lists and its comparison table
// disagree, we follow the table (js/pricingFeatures.js has all of it). These are ours: the free credits
// come first on every plan, and ASSUMPTIONS: least is the minimum commitment, in dollars of credits to use within 12 months (0 is none), and
// most is the maximum discount in percent, which the home page shows instead of a price.
const FREE_CREDITS = '10,000 free credits to get started';
export const PRICING = {
  payg: {
    of: 1, least: 0, rate: 'The public price', tag: 'Free', who: '10k credits ($100) free, then pay-as-you-go.',
    lead: 'Full product access',
    includes: [FREE_CREDITS, 'Parse API', 'Extract API', 'Classify API', 'Split API', 'Edit API', 'Verify API', 'Studio and Evals', 'Composer & Review Agent', 'Agentic OCR', 'Workflows', 'Chat support', 'EU Data Residency', 'Zero data retention, available on request', 'BAA, as an add-on'],
    after: `$${CREDIT_PRICE} per additional credit`,
    example: 1,
  },
  growth: {
    of: 0.7, most: 30, least: 1000, rate: '30% maximum discount', tag: 'Custom', who: 'For teams scaling their document volume.',
    lead: 'Everything in Pay As You Go, plus',
    includes: [FREE_CREDITS, 'Custom credit volume', 'Private Slack Channel support', 'Volume discounts available', 'Higher rate limits', 'Custom and zero data retention', 'HIPAA Compliance and BAA', 'Custom MSA, DPA, & SLAs'],
    after: 'Custom per-credit pricing',
  },
  enterprise: {
    of: 1 / 2, most: 50, least: 5000, rate: '50% maximum discount', tag: 'Custom', who: 'For organizations operating at scale.',
    lead: 'Everything in Growth, plus',
    includes: [FREE_CREDITS, 'BYOC (your VPC) and Hybrid deployments', 'Deployed engineering', 'SSO and SAML', 'Advanced RBAC', 'Multiple workspaces', 'Custom models', 'Custom rate limits', 'Dedicated support'],
    after: 'Custom per-credit pricing',
  },
};
export const PLANS = Object.keys(PRICING);
// None, $1,000 of credits within 12 months, $5,000 of credits within 12 months
export const commitmentOf = (plan) => (PRICING[plan].least ? `${money(PRICING[plan].least)} of credits within 12 months` : 'None');
export const creditPriceOf = (plan) => CREDIT_PRICE * PRICING[plan].of;
// What a workspace costs each month.
export const priceOf = (plan) => Math.round(creditPriceOf(plan) * CREDITS_PER_WORKSPACE);
// $0.01, $0.007, $0.005
export const creditText = (plan) => `$${Number(creditPriceOf(plan).toPrecision(3))}`;

// About how many workspaces a new client starts with: one for every 50 employees, and at least one. SAMPLE DATA.
export const EMPLOYEES_PER_WORKSPACE = 50;
export const firstWorkspaces = (employees) => Math.max(1, Math.round(employees / EMPLOYEES_PER_WORKSPACE));

// Partner referrals: a partner brings us one of its clients. Either the partner runs the client on its own plan,
// or the client signs up for Growth with us and the partner gets a part of what it pays in the first year.
// PLACEHOLDER: the percentage is made up.
export const REFERRAL = { commission: 0.2 };

// Software currently in the GTM stack, by type, and what each is for. The Admin page lists it too.
// Last is who owns our enterprise account: Eli, Jordan, or Darren. PLACEHOLDER: who owns which is made up.
export const STACK = {
  Prospecting: [
    ['Clay', 'Data enrichment, lead research, list building, and territory mapping', 'Eli'],
    ['LinkedIn Sales Navigator', 'Finding prospects and building lead lists', 'Jordan'],
    ['RB2B', 'Website visitors', 'Darren'],
  ],
  'Calls, meetings, and chat': [
    ['Nooks', 'Online calling and AI dialer', 'Jordan'],
    ['Fireflies', 'Calls', 'Eli'],
    ['Fathom', 'Calls', 'Darren'],
    ['Slack', 'Customer and internal chats', 'Eli'],
  ],
  'Customers and billing': [
    ['HubSpot', 'Deals and lifecycle management', 'Jordan'],
    ['PostHog', 'Signups and credit usage', 'Darren'],
    ['Orb', 'Billing', 'Eli'],
  ],
  'AI assistants': [
    ['Claude', 'AI assistant for research, writing, and analysis', 'Darren'],
    ['Codex', 'AI coding agent', 'Jordan'],
    ['Grokbot', 'AI assistant', 'Eli'],
  ],
};

// The sales process on the home page. The stages are the ones every page uses (js/accountStatus.js), and this says what each one means.
const STAGE_MEANS = {
  'Active engagement': 'They responded and keep interacting with us, such as replying, visiting the website, or bringing in a colleague. Understand which documents slow them down and how they handle them today.',
  'Demo meeting': 'Show Extend on their own documents, with the right people in the meeting.',
  'Created account': 'They created an account and are testing on their own documents. Agree on the accuracy that would make it a success.',
  'API key generated': 'They created an API key, the strongest sign that someone there is about to build with us.',
  'Pricing negotiations': 'Agree on the plan, how many workspaces they need, the price, and the terms.',
  'Commitment to pay': 'They said yes to the price, and the decision maker confirmed it.',
  'Client signed and closed': 'The contract is signed, and the deal is closed.',
  'Onboarding and account management': 'Set up their first workspaces, train the team, and stay in touch so they keep growing with us.',
};

const money = (v) => '$' + Math.round(v).toLocaleString('en-US');
export const PRICE_TEXT = `${money(priceOf('payg'))} a month for each workspace on ${PLAN_NAMES.payg}, ${money(priceOf('growth'))} on ${PLAN_NAMES.growth}, and ${money(priceOf('enterprise'))} on ${PLAN_NAMES.enterprise}`;

// The checklist of what a plan includes, also on the Pricing Calculator.
export function includedHtml(plan) {
  const { lead, includes, after } = PRICING[plan];
  return `<p>${lead}:</p>
            <ul>${includes.map((i) => `<li>${i.replace('&', '&amp;')}</li>`).join('')}</ul>
            <p class="as-after">${after}</p>`;
}

// Pay As You Go shows its price and an example. The others have custom prices, so they show the maximum discount.
function planHtml(plan) {
  const { rate, tag, who, most, example } = PRICING[plan];
  const monthly = priceOf(plan) * example;
  return `
        <div class="as-plan">
          <h4><small>${tag}</small>${PLAN_NAMES[plan]}<span>${who}</span></h4>
          ${most ? `<p class="as-big">${most}% <span>maximum discount</span></p>` : `<p class="as-big">${creditText(plan)} <span>per credit</span></p>
          <p class="as-rate">${rate}</p>
          <p class="as-lead"><b>${money(priceOf(plan))} a month</b> for an average workspace</p>`}
          <p class="as-lead">Minimum commitment: <b>${commitmentOf(plan)}</b></p>
          <div class="as-includes">
            <span class="as-label">Included</span>
            ${includedHtml(plan)}
          </div>${example ? `
          <div class="as-example">
            <span class="as-label">Example</span>
            <dl>
              <div><dt>Customer with</dt><dd>${example} ${example === 1 ? 'workspace' : 'workspaces'}</dd></div>
              <div><dt>Credits a month</dt><dd>${(CREDITS_PER_WORKSPACE * example).toLocaleString('en-US')}</dd></div>
              <div><dt>Per month</dt><dd>${money(monthly)}</dd></div>
              <div class="as-total"><dt>Per year</dt><dd>${money(monthly * 12)}</dd></div>
            </dl>
          </div>` : ''}
        </div>`;
}

const box = (n, title, body) => `
    <article class="as-box as-wide" data-toc="${title}">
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
      <p class="as-lead">There are three plans, and all of them charge for credits. Pay As You Go is the public price on extend.ai. Growth and Enterprise have custom prices, with a maximum discount of ${PRICING.growth.most}% on Growth and ${PRICING.enterprise.most}% on Enterprise, and both have a minimum commitment to meet within 12 months.</p>
      <p class="as-lead">One workspace is one document workflow. We assume an average one uses ${CREDITS_PER_WORKSPACE.toLocaleString('en-US')} credits a month, and leave out the free credits.</p>
      <div class="as-plans">${PLANS.map(planHtml).join('')}</div>`);

const stackBox = (n) => box(n, 'Software stack', `
      <p class="as-lead">Click a tool to see who owns the account and ask for access.</p>
      <div class="as-types">${Object.entries(STACK).map(([type, tools]) => `<section><h4>${type}</h4><ul class="as-stack">${tools.map(([name, what]) => `<li><button type="button" data-tool="${name}" aria-haspopup="dialog"><b>${name}</b>${what}</button></li>`).join('')}</ul></section>`).join('')}</div>`);

const salesBox = (n) => box(n, 'Our sales process', `
      <ol class="as-stack as-steps">${STATUSES.map((s) => `<li><b>${s}</b>${STAGE_MEANS[s]}</li>`).join('')}</ol>
      <p class="as-flag">If there is a faster path to a signed client, take it. A prospect can skip any step they don’t need.</p>`);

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
