import { rng } from './rng.js';

// SAMPLE DATA: the deals written by hand. Replace with HubSpot data once connected.
// NEW_BUSINESS are companies we are still selling to. data.js adds them to the target list, so
// Mission Control and the Timing Engine all show the same ones. openDeals.js puts every open deal together.

// closes is how many days from today a deal should close, so the page never goes out of date. A negative one is late.
const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
// SAMPLE DATA: the testing score, a random number from 9 to 42 that stays the same for a company on every page.
export const testingOf = (company) => 9 + Math.floor(rng(`testing-${company}`)() * 34);
const slugOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

// status is the one on Mission Control. contract is the plan we expect them on, and persona is who we are selling to. points are the ones on the target list, visits are to our website in the last 30 days, seen is how many days ago the last one was, stale is the days
// since anything moved on the deal, and apiKey is how many days ago they created an API key.
const lead = (company, owner, acv, closes, status, more) => (
  { company, kind: 'New Business', owner, acv, contract: 'enterprise', close: day(closes), status, testing: testingOf(company), ...more, slug: slugOf(company) });
export const NEW_BUSINESS = [
  lead('Brightwell Freight', 'Jordan', 950000, 33, 'API key generated', { points: 26, stale: 2, color: '#6a6de0', area: 'Logistics', employees: 180, visits: 4, apiKey: 6, use: 'Bills of lading', persona: 'CTO' }),
  lead('Northgate Lending', 'Jordan', 820000, 184, 'API key generated', { points: 24, stale: 5, color: '#dd7430', area: 'Fintech', employees: 240, visits: 2, apiKey: 5, use: 'Loan document review', persona: 'Head of Engineering' }),
  lead('Ardent Health', 'Priya', 780000, 3, 'Active engagement', { points: 21, stale: 6, color: '#2a9a90', area: 'Healthcare', employees: 410, visits: 3, seen: 1, use: 'Patient intake forms', persona: 'Head of Data' }),
  lead('Corvid Title', 'Maya', 650000, -13, 'API key generated', { points: 19, stale: 4, color: '#9670cb', area: 'Real estate', employees: 90, visits: 1, apiKey: 24, use: 'Lease abstraction', persona: 'Head of AI' }),
  lead('Pallas Payroll', 'Maya', 600000, 49, 'Demo meeting', { points: 14, stale: 26, color: '#d96c8c', area: 'Accounting and tax', employees: 130, visits: 1, use: 'Tax form processing', persona: 'Head of Dev' }),
  lead('Larkspur Tax', 'Maya', 560000, -9, 'Commitment to pay', { points: 11, stale: 8, color: '#bd7436', area: 'Accounting and tax', employees: 45, visits: 2, use: 'Tax form processing', persona: 'CTO' }),
  lead('Stonebrook Legal', 'Ken', 480000, -28, 'Pricing negotiations', { points: 9, stale: 1, color: '#2f7bea', area: 'Legal tech', employees: 75, visits: 1, use: 'Contract review', persona: 'Lead Engineer' }),
  lead('Halden Bank', 'Priya', 450000, 63, 'Active engagement', { points: 22, stale: 13, color: '#3d6fc4', area: 'Fintech', employees: 900, visits: 2, use: 'Bank statement parsing', persona: 'Head of AI' }),
  lead('Osprey Claims', 'Ken', 380000, 94, 'Active engagement', { points: 12, stale: 31, color: '#9670cb', area: 'Insurance', employees: 110, visits: 1, seen: 4, use: 'Claims intake', persona: 'Head of Data' }),
];

// Deals with companies that are already customers. Their owner is the one in the Timing Engine too.
const deal = (company, kind, owner, acv, contract, closes, stage, persona, use, stale, color, more) => (
  { company, kind, owner, acv, contract, close: day(closes), stage, persona, use, testing: testingOf(company), stale, color, slug: slugOf(company), ...more });
export const EXPANSION = [
  deal('Juniper Claims', 'Expansion', 'Maya', 100000, 'enterprise', 3, 'Commitment to pay', 'Head of Engineering', 'Claims intake', 3, '#2c8073'),
  deal('Wexcombe Insurance', 'Annual Upgrade', 'Jordan', 55000, 'enterprise', 2, 'Pricing negotiations', 'CTO', 'Claims intake', 5, '#bd7436'),
  deal('Ottermere Labs', 'Expansion', 'Ken', 54000, 'growth', 62, 'Demo meeting', 'Lead Engineer', 'Contract review', 9, '#9670cb'),
  deal('Meridale Insurance', 'Expansion', 'Maya', 48000, 'enterprise', 21, 'Active engagement', 'Head of Data', 'Claims intake', 6, '#2c8073', { steps: 2 }),
  deal('Penhallow Ledger', 'Annual Upgrade', 'Jordan', 30000, 'growth', 3, 'Commitment to pay', 'Head of Dev', 'Bank statement parsing', 2, '#6a6de0'),
  deal('Dapplewood Studio', 'Expansion', 'Maya', 17000, 'growth', 93, 'Active engagement', 'CTO', 'Invoice extraction', 14, '#a8a29c'),
];
export const RENEWALS = [
  deal('Selwick Logistics', 'Renewal', 'Priya', 600000, 'enterprise', 247, 'Onboarding and account management', 'Head of Engineering', 'Bills of lading', 4, '#2f7bea'),
  deal('Kepler Logistics', 'Renewal', 'Jordan', 500000, 'enterprise', 95, 'Pricing negotiations', 'CTO', 'Invoice extraction', 7, '#dd7430'),
  deal('Fairmont Mutual', 'Renewal', 'Priya', 430000, 'enterprise', -27, 'Onboarding and account management', 'Head of AI', 'Claims intake', 3, '#2a9a90'),
  deal('Vantage Mortgage', 'Renewal', 'Ken', 350000, 'enterprise', 198, 'Onboarding and account management', 'Head of Data', 'Loan document review', 12, '#6a6de0'),
  deal('Redfern Health', 'Renewal', 'Maya', 320000, 'enterprise', 169, 'Onboarding and account management', 'Head of Engineering', 'Patient intake forms', 6, '#d96c8c'),
  deal('Meridale Insurance', 'Renewal', 'Maya', 120000, 'enterprise', 66, 'Onboarding and account management', 'Head of Data', 'Claims intake', 6, '#2c8073'),
];

export const customerDealsAt = (company) => [...EXPANSION, ...RENEWALS].filter((d) => d.company === company);

// Who we are selling to.
export const PERSONAS = ['Head of Dev', 'Head of Engineering', 'CTO', 'Lead Engineer', 'Head of AI', 'Head of Data'];

// Examples of what they would use Extend for, by industry on the target list.
const USES_BY_AREA = {
  'Business software': ['Invoice extraction', 'Contract review'], 'Developer tools': ['Technical document search'], Fintech: ['Bank statement parsing', 'Loan document review'],
  'Data and AI': ['Technical document search', 'Invoice extraction'], Cybersecurity: ['ID verification'], Insurance: ['Claims intake'], 'Health tech': ['Patient intake forms'], 'HR tech': ['ID verification', 'Tax form processing'],
  Logistics: ['Bills of lading', 'Invoice extraction'], 'Legal tech': ['Contract review'], 'Real estate': ['Lease abstraction'], 'Accounting and tax': ['Tax form processing', 'Invoice extraction'], Healthcare: ['Patient intake forms'],
};
export const USES = [...new Set(Object.values(USES_BY_AREA).flat())].sort();
export const useOf = (company, area) => { const l = USES_BY_AREA[area]; return l[Math.floor(rng(`use-${company}`)() * l.length)]; };

// The forecast is the contract we think they will sign (the plan, by its key in customer-list.js) and how big it is.
// ACV sizes, smallest first: the name, and where the next one starts.
export const ACV_SIZES = [['Under $25K', 25000], ['$25K to $100K', 100000], ['$100K to $500K', 500000], ['$500K and up', Infinity]];
export const acvSize = (acv) => ACV_SIZES.find(([, under]) => acv < under)[0];

// The chance a renewal is signed, whatever its stage, for Weighted. ASSUMPTION: edit it here.
// New business and expansions use the chances of the stages (accountStatus.js).
export const RENEWAL_ODDS = 0.55;

// "Ardent Health | New Business", or "Kepler | Renewal 4/27" with the month it renews.
const FIRST_WORD = ['Brightwell', 'Northgate', 'Wexcombe', 'Meridale', 'Selwick', 'Kepler', 'Fairmont', 'Vantage', 'Redfern'];
const shortName = (name) => (FIRST_WORD.includes(name.split(' ')[0]) ? name.split(' ')[0] : name);
export const dealTitle = (d) => `${shortName(d.company)} | ${d.kind}${d.kind === 'Renewal' ? ` ${d.close.getMonth() + 1}/${String(d.close.getFullYear()).slice(2)}` : ''}`;

// The company opened from Mission Control, so Back on its page returns here.
export const opened = { slug: '' };
