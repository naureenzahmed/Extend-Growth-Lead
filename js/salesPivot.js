import { ACCOUNTS, AREAS, PLAN_LIST, SLOTS, STAGES, fitOf } from './data.js';
import { STAGE_RANK } from './shared.js';
import { rng } from './rng.js';
import { PERSONAS } from './missionData.js';
import { placeOf } from './companyPanel.js';
import { DIMENSIONS as FIELDS, wouldUse } from '../revenue-ops/js/workspaces-data.js';
import { createPivot } from '../revenue-ops/js/pivot.js';
import { firstWorkspaces, priceOf } from '../revenue-ops/js/assumptions.js';
import { PAID } from './pricingFeatures.js';
import { NO_SIGNAL, PRIORITIES, RANKED } from './buyingSignals.js';
import { fitPicked, pickedKey, weighing } from './companyFilters.js';

// The pivot table on Activity Mapping in Sales Operations: one record per company.
// Interest (stage in the code), size, industry and offering are the ones on the target list, and state is the one in the company panel.
// SAMPLE DATA: the rest is made up, starting from what the company would most likely use a workspace for.

const EMPLOYEES = { '1–10': [2, 10], '11–50': [11, 50], '51–200': [51, 200], '201+': [201, 600] };
// Warmer companies tend to have started looking more recently.
const RECENT = { Unaware: 1, Aware: 1.5, Engaged: 2.2, Hot: 3 };
const GOALS = FIELDS.goal.order;
// The use cases are the products on the Pricing Calculator, by its names and in its order. A company's is the one for its main goal.
const PRODUCT = { 'Parse documents': 'parse', 'Extract data': 'extract', 'Split files': 'split', 'Classify documents': 'classify', 'Fill forms': 'edit', 'Verify documents': 'verify' };
export const USE_CASES = Object.values(PAID).map((p) => p.name);
const FAVOURITE = Object.fromEntries(AREAS.map((a) => [a.name, a.goal]));
const SOURCES = FIELDS.source.order;
// How we reach out ourselves, on top of the marketing sources.
export const OUTBOUND = ['Email outbound', 'Cold call', 'LinkedIn message'];

export const LEAD_SOURCES = [...SOURCES, ...OUTBOUND];

// About half of the companies came from our own outreach: mostly email, then LinkedIn, then calls.
function outbound(name) {
  const x = rng(`lead-source-${name}`)();
  return x < 0.22 ? OUTBOUND[0] : x < 0.33 ? OUTBOUND[1] : x < 0.5 ? OUTBOUND[2] : null;
}

/* ---------- What the filters at the top of the page add. SAMPLE DATA ---------- */
const choose = (r, items) => { let x = r() * items.reduce((n, [, w]) => n + w, 0); return (items.find(([, w]) => (x -= w) < 0) || items[0])[0]; };
const band = (n, bands) => bands.find(([, most]) => n <= most)[0];

// How many engineers they have. Someone a partner would run it for has none (data.js), and everyone else has at least one.
const TEAMS = [['No engineers', 0], ['1 to 5 engineers', 5], ['6 to 20 engineers', 20], ['21 to 50 engineers', 50], ['Over 50 engineers', Infinity]];
const TECHNICAL = ['Business software', 'Developer tools', 'Fintech', 'Data and AI', 'Cybersecurity', 'Health tech', 'HR tech', 'Legal tech'];
function engineers(a, employees) {
  if (a.offering === 'partner') return 0;
  const r = rng(`engineers-${a.name}`)();
  return Math.max(1, Math.round(employees * (TECHNICAL.includes(a.area) ? 0.2 + r * 0.25 : 0.03 + r * 0.09)));
}

// How they are funded. The Timing Engine reads it too, so a funding round there is the one a company is at.
export const FUNDED = ['Pre-seed or seed', 'Series A', 'Series B', 'Series C or later', 'Public company', 'No outside funding'];
const FUNDED_BY_SIZE = [[10, [75, 0, 0, 0, 0, 25]], [50, [30, 45, 0, 0, 0, 25]], [200, [0, 25, 45, 10, 0, 20]], [Infinity, [0, 0, 20, 45, 20, 15]]];
export const fundingOf = (name, employees) => choose(rng(`funding-${name}`), FUNDED.map((f, i) => [f, FUNDED_BY_SIZE.find(([most]) => employees <= most)[1][i]]));
// The round a company would announce, or '' when it does not raise any.
export const roundOf = (name, employees) => ({ 'Pre-seed or seed': 'Seed round', 'Series A': 'Series A', 'Series B': 'Series B', 'Series C or later': 'Series C' }[fundingOf(name, employees)] || '');

// Pages a month, around the 150,000 a workspace that the prices assume (assumptions.js).
const VOLUMES = [['Under 50,000 pages', 49999], ['50,000 to 150,000 pages', 150000], ['150,000 to 500,000 pages', 500000], ['Over 500,000 pages', Infinity]];
const pagesOf = (name, employees) => firstWorkspaces(employees) * 150000 * 4 ** (rng(`pages-${name}`)() * 2 - 1.2);

// What they process documents with now. Without engineers, they can't have built it themselves.
export const SETUPS = ['By hand', 'OCR software', 'Built in house', 'General AI model'];
const setupOf = (name, team) => choose(rng(`setup-${name}`), SETUPS.map((s, i) => [s, team ? [30, 28, 20, 22][i] : [60, 40, 0, 0][i]]));

export const VOLUME_NAMES = VOLUMES.map(([v]) => v);
// The same details for a company that is not on the target list yet (pullCompanies.js).
export const profileOf = (a, employees) => ({ state: placeOf(a.name), funding: fundingOf(a.name, employees), volume: band(pagesOf(a.name, employees), VOLUMES), setup: setupOf(a.name, engineers(a, employees)) });

// What a company would pay us in its first year: the monthly price on the home page for each workspace it starts
// with. The price is the one of the plan that fits it. A company that comes through a partner is on the partner's Enterprise plan.
export const yearlyPrice = (account, company) => firstWorkspaces(company.employees) * priceOf(fitOf(account).key) * 12;
// The same as the ACV on Mission Control, for one month.
const SPEND = [['Under $1,000', 999], ['$1,000 to $1,999', 1999], ['$2,000 to $4,999', 4999], ['$5,000 to $9,999', 9999], ['$10,000 or more', Infinity]];

// The job title of the buyer on the Buying Committee. A direct match comes before the closest title we have.
const NO_BUYER = 'No buyer found yet';
const isBuyer = (s) => s.id.endsWith('-buyer');
const TITLES = [...new Set([...SLOTS.filter(isBuyer).flatMap((s) => s.titles), ...PERSONAS])];
function buyerOf(a) {
  const buyers = a.people.filter((p) => p.slotId.endsWith('-buyer'));
  return (buyers.find((p) => !p.fallback) || buyers[0])?.title || NO_BUYER;
}

// In the same order as ACCOUNTS.
let cache;
export function companies() {
  cache ||= ACCOUNTS.map((a) => {
    const r = rng(`pivot-${a.name}`);
    const state = placeOf(a.name);
    const like = wouldUse(a.name, a.area, FAVOURITE[a.area], Math.floor(r() ** RECENT[a.stage] * 700));
    const [low, high] = EMPLOYEES[a.size];
    const employees = a.employees ?? Math.round(low + r() * (high - low));
    const team = engineers(a, employees);
    return {
      name: a.name,
      area: a.area,
      useCase: PAID[PRODUCT[like.goal]].name, // the same as on Mission Control
      team: band(team, TEAMS),
      funding: fundingOf(a.name, employees),
      volume: band(pagesOf(a.name, employees), VOLUMES),
      setup: setupOf(a.name, team),
      goal: like.goal,
      use: like.use,
      docType: like.docType,
      offering: fitOf(a).name,
      stage: a.stage,
      points: a.points,
      state,
      // Each goal has a source that brings in more of it.
      source: outbound(a.name) || (r() < 0.35 ? SOURCES[GOALS.indexOf(like.goal) % SOURCES.length] : like.source),
      month: like.month,
      companies: 1,
      employees,
      spend: band(Math.round(yearlyPrice(a, { employees }) / 12), SPEND),
      revenue: Math.round(employees * (150 + r() * 200)) * 1000,
    };
  });
  cache.forEach((c, i) => { c.state = placeOf(ACCOUNTS[i].name); c.buyer = buyerOf(ACCOUNTS[i]); }); // these can change on other pages
  return cache;
}

// The ones that fit the filters at the top of the page.
export const shownCompanies = () => fitPicked(companies());

const { use, docType, month } = FIELDS;

// The fields, listed under the same kind of headings as the pivot table in Growth Operations.
const KIND = 'What they need';
const PROGRESS = 'Progress';
const WHERE = 'Who and where';

// The groupings, shared with Pull analytics on the same page (companyAnalytics.js).
export const COMPANY_DIMENSIONS = {
  useCase: { section: KIND, label: 'Use case', order: USE_CASES },
  use: { ...use, label: 'Task', section: KIND, within: true }, // each task belongs to one use case
  docType: { ...docType, section: KIND },
  volume: { section: KIND, label: 'Pages a month', order: VOLUMES.map(([v]) => v) },
  setup: { section: KIND, label: 'How they do it today', order: SETUPS },
  offering: { section: PROGRESS, label: 'Best-fit plan', order: PLAN_LIST },
  stage: { section: PROGRESS, label: 'Interest', order: [...STAGES].sort((a, b) => STAGE_RANK[a] - STAGE_RANK[b]) },
  spend: { section: PROGRESS, label: 'Average spend a month', order: SPEND.map(([s]) => s) },
  source: { section: PROGRESS, label: 'Lead source', order: LEAD_SOURCES },
  month: { ...month, section: PROGRESS, label: 'Month of buying signal' },
  priority: { section: PROGRESS, label: 'Buying priority', order: [...Object.keys(PRIORITIES).map((p) => `${p} priority`), NO_SIGNAL] }, // these two come from buying.js
  signal: { section: PROGRESS, label: 'Strongest buying signal', order: [...RANKED.map((x) => x.what), NO_SIGNAL] },
  buyer: { section: WHERE, label: 'Buyer title', order: [...TITLES, NO_BUYER] },
  area: { section: WHERE, label: 'Industry', order: AREAS.map((a) => a.name) },
  team: { section: WHERE, label: 'Engineering team size', order: TEAMS.map(([t]) => t) },
  funding: { section: WHERE, label: 'Funding round', order: FUNDED },
  state: { section: WHERE, label: 'State', order: [...new Set(companies().map((c) => c.state))].sort() },
};

const STORE = 'gtm-ops-sales-pivot-2';
// A layout saved before the buyer title and average spend filters were added gets them too, once.
try {
  const saved = JSON.parse(localStorage.getItem(STORE));
  if (saved && !saved.hasBuyer) localStorage.setItem(STORE, JSON.stringify({ ...saved, hasBuyer: true, filterFields: [...new Set([...(saved.filterFields || []), 'buyer', 'spend'])] }));
} catch { /* storage blocked: the starting layout has them */ }

export const salesPivot = createPivot({
  storeKey: STORE, // a new name, since layouts saved before had Goal, which is now Use case
  records: shownCompanies,
  everything: companies,
  recordsKey: pickedKey,
  weighing,
  dimensions: COMPANY_DIMENSIONS,

  measures: {
    companies: { section: 'Companies', label: 'Number of companies', format: 'count', aggs: ['count'], plain: true },
    employees: { section: 'Companies', label: 'Headcount', format: 'number', aggs: ['sum', 'average', 'min', 'max'] },
    revenue: { section: 'Money', label: 'Estimated revenue', format: 'money', aggs: ['sum', 'average', 'min', 'max'] },
    match: { section: 'Match', label: 'Match score', format: 'percent', aggs: ['average', 'min', 'max'] }, // from the filter weights
  },
  start: { hasBuyer: true, filterFields: ['buyer', 'spend', 'state', 'source'], rows: ['useCase'], cols: ['stage'], value: { measure: 'companies', agg: 'count' } },
  title: 'Analysis Table',
  fieldsTitle: 'Analysis Table fields',
  totalsChoice: false,
  noun: 'companies',
  intro: 'Slice companies by what they would use us for, the pricing plan that fits them, how far along they are, and who and where they are',
  note: 'Sample data. Estimated revenue is each company’s own revenue for one year. Average spend a month is what a company would pay us, from its ACV on Mission Control. Buyer title is the buyer on the Buying Committee. A match score is the weights of the filters a company fits, out of the weights of all of them.',
  linkedExample: 'task and use case',
  linked: new Set(['use|useCase', 'offering|spend']),
});
