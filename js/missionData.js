import { rng } from './rng.js';
import { CUSTOMERS } from '../revenue-ops/js/customer-list.js';
import { priceOf } from '../revenue-ops/js/assumptions.js';

// SAMPLE DATA: the deals written by hand. Replace with HubSpot data once connected.
// NEW_BUSINESS are companies we are still selling to. data.js adds them to the target list, so
// Mission Control and the Timing Engine all show the same ones. openDeals.js puts every open deal together.

// closes is how many days from today a deal should close, so the page never goes out of date. A negative one is late.
const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
// SAMPLE DATA: the testing score, a random number from 9 to 42 that stays the same for a company on every page.
export const testingOf = (company) => 9 + Math.floor(rng(`testing-${company}`)() * 34);
const slugOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

// status is the one on Mission Control. The ACV and plan are worked out from the employees, as for every other company (salesPivot.js), and persona is who we are selling to. points are the ones on the target list, visits are to our website in the last 30 days, seen is how many days ago the last one was, stale is the days
// since anything moved on the deal, and apiKey is how many days ago they created an API key.
const lead = (company, owner, closes, status, more) => (
  { company, kind: 'New Business', owner, close: day(closes), status, testing: testingOf(company), ...more, slug: slugOf(company) });
export const NEW_BUSINESS = [
  lead('Brightwell Freight', 'Jordan', 33, 'First meeting and demo booked', { points: 26, stale: 2, color: '#6a6de0', area: 'Logistics', employees: 180, visits: 4, apiKey: 6, persona: 'CTO' }),
  lead('Northgate Lending', 'Jordan', 70, 'First meeting and demo booked', { points: 24, stale: 5, color: '#dd7430', area: 'Fintech', employees: 240, visits: 2, apiKey: 5, persona: 'Head of Engineering' }),
  lead('Ardent Health', 'Priya', 75, 'Positive reply', { points: 21, stale: 6, color: '#2a9a90', area: 'Healthcare', employees: 410, visits: 3, seen: 1, persona: 'Head of Data' }),
  lead('Corvid Title', 'Maya', -13, 'First meeting and demo booked', { points: 19, stale: 4, color: '#9670cb', area: 'Real estate', employees: 90, visits: 1, apiKey: 24, persona: 'Head of AI' }),
  lead('Pallas Payroll', 'Maya', 49, 'First meeting and demo booked', { points: 14, stale: 26, color: '#d96c8c', area: 'Accounting and tax', employees: 130, visits: 1, persona: 'Head of Dev' }),
  lead('Larkspur Tax', 'Maya', 0, 'Commitment to purchase', { points: 11, stale: 8, color: '#bd7436', area: 'Accounting and tax', employees: 45, visits: 2, persona: 'CTO' }),
  lead('Stonebrook Legal', 'Ken', -28, 'Pricing discussions and negotiations', { points: 9, stale: 1, color: '#2f7bea', area: 'Legal tech', employees: 75, visits: 1, persona: 'Lead Engineer' }),
  lead('Halden Bank', 'Priya', 63, 'Positive reply', { points: 22, stale: 13, color: '#3d6fc4', area: 'Fintech', employees: 900, visits: 2, persona: 'Head of AI' }),
  lead('Osprey Claims', 'Ken', 94, 'Outreach sent', { points: 12, stale: 31, color: '#9670cb', area: 'Insurance', employees: 110, visits: 1, seen: 4, persona: 'Head of Data' }),
];

// Deals with companies that are already customers, who are the ones on the customer list in Growth Operations, with the owner they have there.
// Their use case is one of the products on the Pricing Calculator. workspaces is how many more an expansion or an upgrade would add, at the
// price of the plan they would be on. A renewal is for every workspace they have, so openDeals.js fills in its ACV.
const deal = (company, kind, workspaces, contract, closes, stage, persona, use, stale, color, more) => (
  { company, kind, owner: CUSTOMERS.find((c) => c.company === company).owner, acv: workspaces * priceOf(contract) * 12, contract, close: day(closes), stage, persona, use, testing: testingOf(company), stale, color, slug: slugOf(company), ...more });
export const EXPANSION = [
  deal('Customer 32', 'Expansion', 11, 'enterprise', 3, 'Commitment to purchase', 'Head of Engineering', 'Extract', 3, '#2c8073'),
  deal('Customer 17', 'Annual Upgrade', 6, 'enterprise', 2, 'Pricing discussions and negotiations', 'CTO', 'Extract', 5, '#bd7436'),
  deal('Customer 3', 'Expansion', 4, 'growth', 62, 'First meeting and demo booked', 'Lead Engineer', 'Parse', 9, '#9670cb'),
  deal('Customer 12', 'Expansion', 4, 'growth', 21, 'Positive reply', 'Head of Data', 'Extract', 6, '#2c8073', { steps: 2 }),
  deal('Customer 7', 'Annual Upgrade', 2, 'growth', 3, 'Commitment to purchase', 'Head of Dev', 'Parse', 2, '#6a6de0'),
  deal('Customer 22', 'Expansion', 1, 'growth', 93, 'Outreach sent', 'CTO', 'Extract', 14, '#a8a29c'),
];
export const RENEWALS = [
  deal('Customer 2', 'Renewal', 0, 'enterprise', 247, 'Onboarding', 'Head of Engineering', 'Split', 4, '#2f7bea'),
  deal('Customer 30', 'Renewal', 0, 'enterprise', 95, 'Pricing discussions and negotiations', 'CTO', 'Extract', 7, '#dd7430'),
  deal('Customer 31', 'Renewal', 0, 'enterprise', -27, 'Onboarding', 'Head of AI', 'Extract', 3, '#2a9a90'),
  deal('Customer 28', 'Renewal', 0, 'enterprise', 198, 'Onboarding', 'Head of Data', 'Classify', 12, '#6a6de0'),
  deal('Customer 16', 'Renewal', 0, 'enterprise', 169, 'Onboarding', 'Head of Engineering', 'Edit', 6, '#d96c8c'),
  deal('Customer 12', 'Renewal', 0, 'growth', 66, 'Onboarding', 'Head of Data', 'Extract', 6, '#2c8073'),
];

export const customerDealsAt = (company) => [...EXPANSION, ...RENEWALS].filter((d) => d.company === company);

// Who we are selling to.
export const PERSONAS = ['Head of Dev', 'Head of Engineering', 'CTO', 'Lead Engineer', 'Head of AI', 'Head of Data'];

// The forecast is the contract we think they will sign (the plan, by its key in customer-list.js) and how big it is.
// ACV sizes, smallest first: the name, and where the next one starts.
export const ACV_SIZES = [['Under $25K', 25000], ['$25K to $100K', 100000], ['$100K to $500K', 500000], ['$500K and up', Infinity]];
export const acvSize = (acv) => ACV_SIZES.find(([, under]) => acv < under)[0];

// The chance a renewal is signed, whatever its stage, for Weighted. ASSUMPTION: edit it here.
// New business and expansions use the chances of the stages (accountStatus.js).
export const RENEWAL_ODDS = 0.55;

// "Ardent Health | New Business", or "Customer 30 | Renewal 4/27" with the month it renews.
const FIRST_WORD = ['Brightwell', 'Northgate'];
const shortName = (name) => (FIRST_WORD.includes(name.split(' ')[0]) ? name.split(' ')[0] : name);
export const dealTitle = (d) => `${shortName(d.company)} | ${d.kind}${d.kind === 'Renewal' ? ` ${d.close.getMonth() + 1}/${String(d.close.getFullYear()).slice(2)}` : ''}`;

// The company opened from Mission Control, so Back on its page returns here.
export const opened = { slug: '' };
