import { TODAY, fitOf } from './data.js';
import { ODDS } from './accountStatus.js';
import { allDeals } from './deals.js';
import { CUSTOMER_ODDS, EXPANSION, NEW_BUSINESS, PERSONAS, RENEWALS, testingOf, useOf } from './missionData.js';
import { aeOf } from './team.js';
import { rng } from './rng.js';

// Every open deal, in the three tabs of Mission Control. New business is every company with an open status on Accounts,
// the same deals Weekly Pipeline counts, so a status changed on Accounts changes it here and in the Timing Engine too.

// What each status on Accounts is called on Mission Control, and in the Timing Engine.
const MISSION_STAGE = { 'Discovery / cold call': 'Pre-POC', 'Demo meeting': 'Pre-POC', 'Pilot meeting': 'POC', 'Pricing and negotiations': 'Post-POC' };
export const TIMING_STAGE = { 'Discovery / cold call': 'Discovery', 'Demo meeting': 'Meeting booked', 'Pilot meeting': 'POC', 'Pricing and negotiations': 'Commercials' };
const COLORS = ['#6a6de0', '#2a9a90', '#dd7430', '#9670cb', '#2f7bea', '#bd7436', '#d96c8c', '#4d8a57'];
const BY_HAND = new Map(NEW_BUSINESS.map((d) => [d.company, d]));

// SAMPLE DATA: what Accounts does not say about a deal. How many days until it closes depends on how far along it is.
const CLOSES = { 'Discovery / cold call': [60, 150], 'Demo meeting': [40, 100], 'Pilot meeting': [20, 60], 'Pricing and negotiations': [4, 35] };
function madeUp(a, status, days) {
  const r = rng(`mission-${a.name}`);
  const int = (x, y) => x + Math.floor(r() * (y - x + 1));
  const close = new Date(TODAY);
  close.setDate(close.getDate() + int(...CLOSES[status]));
  return {
    close,
    persona: PERSONAS[int(0, PERSONAS.length - 1)],
    use: useOf(a.name, a.area),
    testing: testingOf(a.name),
    stale: Math.min(days, a.activity?.daysAgo ?? days),
    color: COLORS[int(0, COLORS.length - 1)],
    slug: a.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    steps: int(0, 3),
  };
}

export function openDeals(mem) {
  const sales = allDeals(mem).filter((d) => d.open).map(({ a, status, days, value, picked }) => {
    const d = { ...madeUp(a, status, days), ...BY_HAND.get(a.name) };
    return { ...d, company: a.name, kind: 'New Business', owner: aeOf(a.owner), acv: value, contract: fitOf(a).key, odds: ODDS[status], status, stage: MISSION_STAGE[status], stale: picked ? 0 : d.stale, apiKey: a.apiKey, account: a };
  });
  const withOdds = (list) => list.map((d) => ({ ...d, odds: CUSTOMER_ODDS[d.stage] }));
  return { sales, expansion: withOdds(EXPANSION), renewals: withOdds(RENEWALS) };
}
