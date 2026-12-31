// The companies on Incoming Users: every customer, and the companies on Mission Control signed or being onboarded
// and are starting next.
// SAMPLE DATA: everything about how they use our product is made up, including the people who start next and the
// setup steps. Nobody is named, only job titles.

import { rng } from '../../js/rng.js';
import { allDeals } from '../../js/deals.js';
import { companies } from '../../js/salesPivot.js';
import { ACCOUNTS, fitOf } from '../../js/data.js';
import { WON } from '../../js/accountStatus.js';
import { load } from '../../js/store.js';
import { firstWorkspaces, priceOf } from './assumptions.js';
import { PLAN_NAMES } from './customer-list.js';
import { CUSTOMERS } from './customers.js';
import { goalsOf } from './customer-workspaces.js';
import { titlesOf } from './company-users.js';

// What a company sets up to get the most out of our product, in order. [key, label, when done, when not done yet]
export const SETUP = [
  ['sso', 'Single sign-on', 'Everyone signs in with their work account', 'People still sign in with a password'],
  ['pages', 'Sample documents', 'The document types they care about are added', 'They are still choosing their documents'],
  ['domains', 'Document source', 'Their storage or inbox is connected, so documents come in on their own', 'No source is connected yet'],
  ['context', 'Extraction schema', 'The fields they need are set up', 'Their fields have not been set up yet'],
  ['content', 'First workflow live', 'They have a document workflow in production', 'Nothing is in production yet'],
  ['exports', 'API or webhooks', 'Results go to their own systems', 'They only look at results in our product'],
];

// Who starts next, at a customer of our own and at a partner.
const STARTS = {
  direct: ['Software Engineer', 'Document Operations Specialist', 'Data Engineer', 'Product Manager', 'Data Analyst', 'Compliance Analyst'],
  partner: ['Solutions Engineer', 'Implementation Manager', 'Machine Learning Engineer', 'Integration Engineer', 'Data Analyst'],
};
function incomingAt(name, type, groups, starts) {
  const r = rng(`incoming-${name}`);
  const titles = [...STARTS[type]];
  return Array.from({ length: groups }, () => ({ title: titles.splice(Math.floor(r() * titles.length), 1)[0], count: 1 + Math.floor(r() * 3), starts: starts + 7 * Math.floor(r() * 4) }))
    .sort((a, b) => a.starts - b.starts);
}
function setupAt(name, chance) {
  const r = rng(`setup-${name}`);
  // The first steps are done more often than the last ones.
  return Object.fromEntries(SETUP.map(([key], i) => [key, r() < chance - i * 0.1]));
}

export const countOf = (list) => list.reduce((s, x) => s + x.count, 0);
export const setupDone = (c) => SETUP.filter(([k]) => c.setup[k]).length;

const customers = () => CUSTOMERS.map((c) => ({
  company: c.company, website: c.site, plan: PLAN_NAMES[c.plan], industry: c.industry, size: c.size, customer: true, since: c.startDate,
  goals: goalsOf(c).map((g) => g.goal), workspaces: c.open, potential: c.potential * priceOf(c.plan) * 12,
  users: titlesOf(c).map(({ title, count }) => ({ title, count })),
  incoming: incomingAt(c.company, c.type, Math.floor(rng(`grows-${c.company}`)() * 3.2), 7),
  setup: setupAt(c.company, 1.15),
}));

// Read from the deals each time, since a status can be changed on Mission Control.
const starting = () => {
  const all = companies();
  return allDeals(load()).filter((d) => WON.includes(d.status)).map(({ a }) => {
    const at = all[ACCOUNTS.indexOf(a)];
    const plan = fitOf(a).key;
    const workspaces = firstWorkspaces(at.employees);
    return {
      company: a.name, website: '', plan: PLAN_NAMES[plan], industry: a.area, size: at.employees > 200 ? 'Enterprise' : at.employees > 50 ? 'Mid-market' : 'Startup', customer: false,
      goals: [at.goal], workspaces, potential: workspaces * priceOf(plan) * 12,
      users: [], incoming: incomingAt(a.name, a.offering === 'brand' ? 'direct' : 'partner', 2, 7), setup: setupAt(a.name, 0.45),
    };
  });
};
export const allCompanies = () => [...customers(), ...starting()];

// Filter options. Each has a test for a company.
export const USER_BANDS = [
  { id: 'u1', label: 'Under 15', test: (v) => v < 15 },
  { id: 'u2', label: '15–29', test: (v) => v >= 15 && v < 30 },
  { id: 'u3', label: '30 or more', test: (v) => v >= 30 },
];
export const DEAL_SIZES = [
  { id: 'd1', label: 'Under $500k', test: (v) => v < 5e5 },
  { id: 'd2', label: '$500k to $1.5M', test: (v) => v >= 5e5 && v < 15e5 },
  { id: 'd3', label: '$1.5M or more', test: (v) => v >= 15e5 },
];
