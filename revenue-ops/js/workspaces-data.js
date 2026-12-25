// SAMPLE DATA: made-up workspaces for the pivot table and the workspaces spreadsheet on Activity Mapping. A
// workspace is where a customer builds and runs one document workflow, or where a partner runs one for a
// client. Each one has a goal and a use, a size, a main document type, a market, a stage, who handles it, where
// it came from, how accurate its results are, what it costs and how long each step took.
// They are opened month by month so that the open workspaces times their monthly price are always exactly the
// revenue in the graph (forecasting.js), and they come out the same on every load that day.

import { GTM_LEADS, TEAM } from '../../js/team.js';
import { rng } from '../../js/rng.js';
import { monthlyRevenue } from './forecasting.js';
import { PLANS, priceOf } from './assumptions.js';
import { CUSTOMERS, PLAN_NAMES } from './customer-list.js';

// items are [value, weight, …]. Gives the whole item.
const pick = (r, items) => {
  let x = r() * items.reduce((s, i) => s + i[1], 0);
  return items.find((i) => (x -= i[1]) < 0) || items[items.length - 1];
};

// ---------- Categories ----------

// What a workspace is for, how common it is, how much its accuracy tends to grow compared to the others,
// and what it is mostly used for.
export const GOALS = [
  ['Extract data', 28, 1, [['Line items and tables', 40], ['Key fields', 35], ['Handwriting and checkboxes', 25]]],
  ['Parse documents', 24, 1.25, [['Context for agents', 40], ['Search and RAG', 35], ['Charts and figures', 25]]],
  ['Split files', 16, 0.85, [['Loan packets', 40], ['Mailroom batches', 40], ['Contract bundles', 20]]],
  ['Classify documents', 13, 0.8, [['Intake routing', 55], ['Document type tagging', 45]]],
  ['Verify documents', 11, 1.1, [['Tampering checks', 60], ['AI-generated fraud checks', 40]]],
  ['Fill forms', 8, 1.15, [['Application forms', 55], ['Form field detection', 45]]],
];
// Filling forms is mostly for the customers in form-heavy industries.
const FORM_HEAVY = ['Healthcare', 'Finance', 'Insurance', 'Consulting', 'Fintech', 'Health tech', 'Accounting and tax'];

// Pages processed each month, how common the size is, and the days to first results and from there to the goal.
const SIZES = [
  ['Up to 10k pages', 34, [1000, 10000], [12, 26], [35, 80]],
  ['10k–50k pages', 36, [10001, 50000], [16, 34], [45, 105]],
  ['50k–250k pages', 21, [50001, 250000], [22, 46], [60, 135]],
  ['Over 250k pages', 9, [250001, 1000000], [30, 62], [80, 170]],
];
const DOC_TYPES = [['Invoices and receipts', 28], ['Financial statements', 20], ['Contracts', 16], ['Medical records and claims', 13], ['IDs and tax forms', 10], ['Bills of lading', 8], ['Handwritten forms', 5]];
const MARKETS = [['United States', 62], ['United Kingdom', 10], ['Canada', 8], ['Germany', 6], ['France', 5], ['Australia', 5], ['Brazil', 4]];
export const SOURCES = [['Google Ads', 20], ['Events', 14], ['Partner referral', 24], ['Customer referral', 14], ['SEO / organic', 14], ['Social media', 8], ['Developer docs', 6]];
// Marketing cost per workspace signed, by source.
const SOURCE_COST = { 'Google Ads': 1500, Events: 2400, 'Partner referral': 300, 'Customer referral': 150, 'SEO / organic': 600, 'Social media': 900, 'Developer docs': 400 };

const STAGES = ['Setup', 'Baseline', 'First results', 'Schema tuning', 'Accuracy testing', 'Goal reached'];
export const DONE_STAGES = [STAGES[5]];
const ROLE_BY_STAGE = ['Onboarding specialist', 'Onboarding specialist', 'Solutions engineer', 'Deployed engineer', 'Evaluation specialist', 'Customer success manager'];

// The steps between opening a workspace and reaching its first goal, in order, for the timeline on Activity
// Mapping by Workspaces. The first three add up to daysToInsights and the last three to daysToGoal. share:
// the part of that time each one takes, as a range. busy: how much contact there is in each day of it,
// compared to the others. stage: where the workspace is during that step.
export const TIMELINE = [
  { key: 'setup', part: 'daysToInsights', share: [0.2, 0.4], busy: 2.6, stage: 0 },
  { key: 'baseline', part: 'daysToInsights', share: [0.3, 0.5], busy: 0.7, stage: 1 },
  { key: 'insights', part: 'daysToInsights', share: [0.2, 0.35], busy: 1.8, stage: 2 },
  { key: 'plan', part: 'daysToGoal', share: [0.1, 0.2], busy: 2, stage: 3 },
  { key: 'content', part: 'daysToGoal', share: [0.35, 0.5], busy: 1.2, stage: 3 },
  { key: 'measuring', part: 'daysToGoal', share: [0.3, 0.5], busy: 0.6, stage: 4 },
];

// Contracts run for a year from the day the workspace opens, then renew.
export const RENEWALS = ['Under 30 days', '1–3 months', '3–6 months', '6–12 months'];
const renewalIn = (days) => RENEWALS[days < 30 ? 0 : days < 91 ? 1 : days < 182 ? 2 : 3];

// The people on Enrichment and Sequencing who aren't GTM associates, with how often each one gets a workspace.
const LEADS = TEAM.filter((t) => !GTM_LEADS.includes(t.name)).map((t, i) => [t.name, 12 - ((i * 4) % 7)]);

// Each lead runs a team of customer success managers, with enough of them that nobody has more open
// workspaces than this. ASSUMPTION: change the limit here.
export const MOST_WORKSPACES = 50;

const DAY = 864e5;
const today0 = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const monthLabel = (d) => d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
const months = monthlyRevenue();
const names = (list) => list.map(([name]) => name);

// ---------- Fields (the spreadsheet's filters; the pivot table picks from them in pivot.js) ----------

export const DIMENSIONS = {
  goal: { label: 'Goal', order: names(GOALS) },
  use: { label: 'Use', order: GOALS.flatMap((g) => names(g[3])) },
  plan: { label: 'Pricing plan', order: Object.values(PLAN_NAMES) },
  industry: { label: 'Customer industry', order: [...new Set(CUSTOMERS.map((c) => c.industry))].sort() },
  companySize: { label: 'Customer size', order: ['Startup', 'Mid-market', 'Enterprise'] },
  customer: { label: 'Customer', order: CUSTOMERS.map((c) => c.company).sort((a, b) => a.localeCompare(b)) },
  size: { label: 'Workspace size', order: names(SIZES) },
  docType: { label: 'Main document type', order: names(DOC_TYPES) },
  market: { label: 'Market', order: names(MARKETS) },
  stage: { label: 'Stage', order: STAGES },
  renewal: { label: 'Time to renewal', order: RENEWALS },
  role: { label: 'Handled by', order: [...new Set(ROLE_BY_STAGE)] },
  lead: { label: 'Workspace lead', order: names(LEADS) },
  source: { label: 'Marketing source', order: names(SOURCES) },
  month: { label: 'Month opened', order: months.map((m) => monthLabel(new Date(m.year, m.month, 1))) },
};

// The pivot table's values. of: worked out from the workspace, where it isn't stored on it. With the agg
// 'ratio' it gives [top, bottom], added up over the workspaces before dividing.
const done = (w) => DONE_STAGES.includes(w.stage);
export const MEASURES = {
  workspaces: { section: 'Workspaces', label: 'Number of workspaces', format: 'count', aggs: ['count'], plain: true, of: () => 1 },
  doneShare: { section: 'Workspaces', label: 'Share that reached their goal', format: 'percent', aggs: ['ratio'], plain: true, of: (w) => [done(w) ? 1 : 0, 1] },
  yearly: { section: 'Money', label: 'Yearly price', format: 'money', aggs: ['sum', 'average', 'min', 'max'] },
  billed: { section: 'Money', label: 'Billed so far', format: 'money', aggs: ['sum', 'average', 'min', 'max'] },
  marketingReturn: { section: 'Money', label: 'Billed per $1 of marketing', format: 'cents', aggs: ['ratio'], plain: true, of: (w) => [w.billed, w.marketingCost] },
  accuracy: { section: 'Results', label: 'Extraction accuracy (%)', format: 'number', aggs: ['average', 'min', 'max'] },
  lift: { section: 'Results', label: 'Points of accuracy gained', format: 'number', aggs: ['average', 'min', 'max'] },
  handsFree: { section: 'Results', label: 'Pages a month with no manual review', format: 'number', aggs: ['sum', 'average', 'min', 'max'] },
  daysToInsights: { section: 'Speed', label: 'Days to first results', format: 'number', aggs: ['average', 'min', 'max'] },
  daysToGoal: { section: 'Speed', label: 'Days from first results to goal', format: 'number', aggs: ['average', 'min', 'max'] },
  openDays: { section: 'Speed', label: 'Age of workspaces still working on their goal (days)', format: 'number', aggs: ['average', 'min', 'max'], of: (w) => (done(w) ? null : w.daysOpen) },
  responseHours: { section: 'Client service', label: 'Hours to reply to a client', format: 'number', aggs: ['average', 'min', 'max'] },
};

// ---------- Which customer opens a workspace, and when ----------

// How many workspaces a customer opens next to the others. Partners have one for each client, so they open more.
const PULL = { enterprise: 3.5, growth: 2, payg: 0.5 };
const pullOf = (c) => (c.type === 'partner' ? 8 : PULL[c.plan]) * (0.6 + rng(`pull-${c.company}`)() * 0.8);
const PULLS = CUSTOMERS.map((c) => [c, pullOf(c)]);

// The next customer joins once this many workspaces are open, so that all of them have joined by the time
// last year ends.
const JOINS_EVERY = 2.6;

// Whether some number of workspaces costs exactly this much a month, so that a month never ends up a little short.
const PRICES = PLANS.map(priceOf);
const STEP = PRICES.reduce(function gcd(a, b) { return b ? gcd(b, a % b) : a; });
const SURE = Math.max(...PRICES) ** 2 / STEP; // from here on, every step can be filled
const memo = new Map([[0, true]]);
function fillable(v) {
  if (v < 0 || v % STEP) return false;
  if (v >= SURE) return true;
  if (!memo.has(v)) memo.set(v, PRICES.some((p) => fillable(v - p)));
  return memo.get(v);
}

// Opens workspaces until the open ones cost as much each month as that month's revenue.
function opened() {
  const t = today0();
  const out = [];
  const started = new Set();
  let monthly = 0;
  for (const { year, month, revenue } of months) {
    // As close to the month as the prices allow, which is exactly it for the ones in assumptions.js.
    let target = revenue;
    while (target > monthly && !fillable(target - monthly)) target--;
    while (monthly < target) {
      const n = out.length;
      const r = rng(`opened-${n}`);
      // A price only fits when what is left can still be filled exactly.
      const left = target - monthly;
      const fits = ([c]) => fillable(left - priceOf(c.plan));
      let joined = PULLS.slice(0, 1 + Math.floor(n / JOINS_EVERY)).filter(fits);
      // If nobody who has joined fits, the next customer on a plan that does joins now.
      if (!joined.length) joined = [PULLS.find(fits)];
      const [customer] = joined.find(([c]) => !started.has(c)) || pick(r, joined);
      started.add(customer);
      monthly += priceOf(customer.plan);
      out.push({ n, customer, opened: new Date(year, month, 1 + Math.floor(r() * new Date(year, month + 1, 0).getDate())) });
    }
  }
  // This month is only open up to today.
  return out.filter((w) => w.opened <= t);
}

// ---------- Workspaces ----------

// Splits a whole number by weight. The parts are whole numbers that add back up to it.
function split(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let seen = 0, given = 0;
  return weights.map((w) => {
    seen += w;
    const part = Math.round((seen / sum) * total) - given;
    given += part;
    return part;
  });
}

// Everything about a workspace that doesn't depend on the customer's contract. key keeps it the same on every load,
// and favourite is a goal that is more likely than the others.
function work(key, industry, back, favourite = null) {
  const r = rng(key);
  const between = ([a, b]) => a + r() * (b - a);
  const goals = GOALS.map((g) => [g, g[1] * (g[0] === favourite ? 2.5 : 1) * (g[0] === 'Fill forms' && !FORM_HEAVY.includes(industry) ? 0.15 : 1)]);
  const [goal, , grows, uses] = pick(r, goals)[0];
  const [use] = pick(r, uses);
  const [size, , pages, toInsights, toGoal] = pick(r, SIZES);
  const daysToInsights = Math.round(between(toInsights));
  const daysToGoal = Math.round(between(toGoal) * (goal === 'Split files' ? 0.75 : 1));
  const parts = (part, days) => split(days, TIMELINE.filter((s) => s.part === part).map((s) => between(s.share)));
  const lengths = [...parts('daysToInsights', daysToInsights), ...parts('daysToGoal', daysToGoal)];
  // About one in seven never gets past accuracy testing, since its accuracy hasn't improved enough.
  const stuck = r() < 0.15;
  let left = back;
  const at = lengths.findIndex((d) => (left -= d) < 0);
  const stage = at < 0 ? (stuck ? 4 : 5) : TIMELINE[at].stage;
  const reached = stage === 5;
  const full = daysToInsights + daysToGoal;

  const before = between([66, 84]);
  const gain = Math.max(0, between([6, 15]) * grows * (stuck ? 0.35 : 1));
  const progress = Math.max(0, Math.min(1, (back - daysToInsights) / daysToGoal));
  const lift = Math.min(99 - Math.round(before), Math.round(gain * progress));
  const accuracy = Math.round(before) + lift;
  const tracked = Math.round(between(pages));

  // Some clients write every few days and others hardly ever, so touchpoints vary a lot between workspaces
  // that have been open just as long.
  const active = reached ? full : back;
  const touchpoints = Math.round(1 + r() * 4 + (active / 12) * Math.exp(Math.log(0.4) + r() * Math.log(8)));
  const touches = split(touchpoints, lengths.map((d, k) => d * TIMELINE[k].busy * (0.6 + r() * 0.8) + 0.01));
  return {
    goal, use, size, pages: tracked,
    docType: pick(r, DOC_TYPES)[0], market: pick(r, MARKETS)[0], source: pick(r, SOURCES)[0],
    stage: STAGES[stage], role: ROLE_BY_STAGE[stage], lead: pick(r, LEADS)[0],
    before: Math.round(before), accuracy, lift,
    handsFree: stage < 2 ? null : Math.round(tracked * (accuracy / 100) * between([0.6, 0.95])),
    daysToInsights: back >= daysToInsights ? daysToInsights : null,
    daysToGoal: reached ? daysToGoal : null,
    touchpoints, responseHours: Math.round(Math.exp(Math.log(2) + r() * Math.log(14)) * 10) / 10,
    timeline: reached ? Object.fromEntries(TIMELINE.map(({ key: k }, i) => [k, { days: lengths[i], touchpoints: touches[i] }])) : null,
    costRange: between([0.7, 1.3]),
  };
}

function build() {
  const t = today0();
  const seq = {};
  return opened().sort((a, b) => a.opened - b.opened || a.n - b.n).map(({ n, customer, opened: day }) => {
    const back = Math.round((t - day) / DAY);
    const { costRange, ...about } = work(`workspace-${n}`, customer.industry, back);
    const price = priceOf(customer.plan);
    const year = day.getFullYear();
    seq[year] = (seq[year] || 0) + 1;
    customer.startDate ||= `${year}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    // Billed for every month it was open, the first one in full.
    const billedMonths = (t.getFullYear() - year) * 12 + t.getMonth() - day.getMonth() + 1;
    let renews = new Date(year + 1, day.getMonth(), day.getDate());
    while (renews <= t) renews = new Date(renews.getFullYear() + 1, renews.getMonth(), renews.getDate());
    const renewalDays = Math.round((renews - t) / DAY);
    return {
      id: `WS-${year}-${String(seq[year]).padStart(4, '0')}`,
      customer: customer.company, plan: PLAN_NAMES[customer.plan], industry: customer.industry, companySize: customer.size,
      opened: day, month: monthLabel(day), daysOpen: back, ...about,
      price, yearly: price * 12, billed: price * billedMonths, marketingCost: Math.round(SOURCE_COST[about.source] * costRange),
      renews, renewalDays, renewal: renewalIn(renewalDays),
    };
  }).reverse(); // newest first
}

// Our customers' workspaces, each one open and paid for every month.
export const RECORDS = build();

const byCustomer = new Map(CUSTOMERS.map((c) => [c.company, []]));
for (const w of RECORDS) byCustomer.get(w.customer).push(w);
export const workspacesOf = (c) => byCustomer.get(c.company);

// What a workspace was billed this year, up to this month or, with whole, up to December.
export function billedThisYear(w, whole = false) {
  const now = today0();
  const first = w.opened.getFullYear() < now.getFullYear() ? 0 : w.opened.getMonth();
  return w.price * ((whole ? 11 : now.getMonth()) - first + 1);
}

// What a company in Sales Operations would use us for, if it first looked for something like this back days ago.
// These companies aren't customers, so their workspaces are never counted.
export function wouldUse(name, area, favourite, back) {
  const day = new Date(today0() - back * DAY);
  return { ...work(`prospect-${name}`, area, back, favourite), month: monthLabel(day) };
}
