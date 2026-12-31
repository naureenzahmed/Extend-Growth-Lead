import { ACCOUNTS, TODAY, bestContact, fitOf } from './data.js';
import { OUTREACH, ODDS, SIGNED, STATUSES } from './accountStatus.js';
import { allDeals, daysBack, yearlyPrice } from './deals.js';
import { companies } from './salesPivot.js';
import { pipelineOf } from './pipelineStatus.js';
import { EXPANSION, NEW_BUSINESS, PERSONAS, RENEWALS, RENEWAL_ODDS, testingOf } from './missionData.js';
import { aeOf } from './team.js';
import { rng } from './rng.js';
import { CUSTOMERS } from '../revenue-ops/js/customers.js';
import { priceOf } from '../revenue-ops/js/assumptions.js';

// Every open deal, in the three tabs of Mission Control. New business is every company with an open status on Mission Control,
// so a status changed on Mission Control changes it here and in the Timing Engine too.

const COLORS = ['#6a6de0', '#2a9a90', '#dd7430', '#9670cb', '#2f7bea', '#bd7436', '#d96c8c', '#4d8a57'];
const BY_HAND = new Map(NEW_BUSINESS.map((d) => [d.company, d]));

// The use case of a company, the same as on Activity Mapping.
let uses;
const useOf = (name) => { uses ||= new Map(companies().map((c) => [c.name, c.useCase])); return uses.get(name); };

// SAMPLE DATA: what data.js does not say about a deal. How many days until it closes depends on how far along it is.
const DAYS = [[60, 150], [50, 120], [30, 85], [10, 45], [3, 25]];
const CLOSES = Object.fromEntries(DAYS.map((days, i) => [STATUSES[i], days]));
function madeUp(a, status, days) {
  const r = rng(`mission-${a.name}`);
  const int = (x, y) => x + Math.floor(r() * (y - x + 1));
  const close = new Date(TODAY);
  close.setDate(close.getDate() + int(...CLOSES[status]));
  return {
    close,
    persona: PERSONAS[int(0, PERSONAS.length - 1)],
    use: useOf(a.name),
    testing: testingOf(a.name),
    stale: Math.min(days, a.activity?.daysAgo ?? days),
    color: COLORS[int(0, COLORS.length - 1)],
    slug: a.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    steps: int(0, 3),
  };
}

export function openDeals(mem) {
  // A renewal is for every workspace the customer has today, at the price of its plan.
  RENEWALS.forEach((d) => { d.acv ||= CUSTOMERS.find((c) => c.company === d.company).open * priceOf(d.contract) * 12; });
  const sales = allDeals(mem).filter((d) => d.open).map(({ a, status, from, days, value, expected, risks, picked }) => {
    const d = { ...madeUp(a, status, days), ...BY_HAND.get(a.name) };
    bestContact(a).title = d.persona; // the person we talk to there, on every page
    return { ...d, company: a.name, kind: 'New Business', owner: aeOf(a.owner), acv: value, value, expected, risks, from, days, contract: fitOf(a).key, odds: ODDS[status], status, stage: status, stale: picked ? 0 : d.stale, apiKey: a.apiKey, account: a };
  });
  const withOdds = (list, oddsOf) => list.map((d) => ({ ...d, odds: oddsOf(d), value: d.acv, expected: Math.round(d.acv * oddsOf(d)) }));
  return { sales, expansion: withOdds(EXPANSION, (d) => ODDS[d.stage]), renewals: withOdds(RENEWALS, () => RENEWAL_ODDS) };
}

// Every company without an open deal, as a row for Mission Control: signed, lost, or not a deal yet. idle marks them. The ACV of one
// that is not a deal is what it would pay us. Nothing is made up about a deal that does not exist, so those have no close date.
export function otherCompanies(mem) {
  const deals = new Map(allDeals(mem).map((d) => [d.a, d]));
  const all = companies();
  return ACCOUNTS.flatMap((a, i) => {
    const deal = deals.get(a);
    if (deal?.open) return [];
    const status = deal?.status || '';
    const value = deal ? deal.value : Math.round(yearlyPrice(a, all[i]));
    const touched = [a.activity && daysBack(a.activity.daysAgo), ...a.people.flatMap((p) => [p.lastEmail, p.lastLinkedin])].filter(Boolean);
    return [{
      company: a.name, kind: 'New Business', idle: true, pipeline: pipelineOf(a, deal, mem), account: a, apiKey: a.apiKey, owner: aeOf(a.owner),
      acv: value, value, expected: deal?.expected || 0, odds: ODDS[status] || 0, contract: fitOf(a).key, status, stage: status, from: deal?.from, days: deal?.days,
      close: status === SIGNED ? daysBack(deal.days) : null, persona: bestContact(a)?.title, use: all[i].useCase, testing: 0,
      stale: touched.length ? Math.max(0, Math.round((TODAY - Math.max(...touched)) / 864e5)) : null, color: madeUp(a, OUTREACH, 0).color, risks: [],
    }];
  });
}
