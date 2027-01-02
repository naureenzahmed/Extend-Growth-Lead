import { rng } from './rng.js';

// The stages of a deal, earliest first. Every page uses this one list: the home page, Mission Control, the Timing Engine and
// Deal Process. The home page also says what each one means (revenue-ops/js/assumptions.js).
export const OUTREACH = 'Outreach sent', REPLY = 'Positive reply', MEETING = 'First meeting and demo booked', PRICING = 'Pricing discussions and negotiations', COMMITMENT = 'Commitment to purchase', SIGNED = 'Closed won deal', ONBOARDING = 'Onboarding';
export const STATUSES = [OUTREACH, REPLY, MEETING, PRICING, COMMITMENT, SIGNED, ONBOARDING];
// From here on the deal is won, so it is no longer open.
export const WON = [SIGNED, ONBOARDING];

// What the stages used to be called, so one picked in this browser before the change still shows.
const RENAMED = {
  'Active engagement': REPLY, 'Discovery meeting': REPLY, 'Discovery / cold call': REPLY, 'First contact': REPLY, 'Active account': REPLY,
  'Demo meeting': MEETING, 'Security meeting': MEETING, 'Created account': MEETING, 'API key generated': MEETING, 'Pricing meeting': MEETING, 'Pilot meeting': MEETING, 'Sign up': MEETING,
  'Pricing negotiations': PRICING, 'Contract review': PRICING, Negotiations: PRICING, 'Pricing and negotiations': PRICING, 'Commitment to pay': COMMITMENT,
  Sale: SIGNED, 'Signed contract': SIGNED, 'Client signed and closed': SIGNED, 'Onboarding and account management': ONBOARDING,
};
export const newName = (stage) => RENAMED[stage] || stage;

// SAMPLE DATA: how likely an account is to be at each stage, by how interested it is. What is left has none yet.
const CHANCE = {
  Hot: [0.05, 0.07, 0.4, 0.15, 0.13, 0.1, 0.1],
  Engaged: [0.16, 0.14, 0.34, 0.08, 0.05, 0, 0.03],
  Aware: [0.09, 0.06, 0.1],
  Unaware: [],
};

// SAMPLE DATA: the chance that a deal at each stage ends in a signed client.
const CHANCES = [0.05, 0.15, 0.35, 0.65, 0.8, 1, 1];
export const ODDS = Object.fromEntries(STATUSES.map((s, i) => [s, CHANCES[i]]));

// The status picked on the page, kept in this browser, or the sample one. Empty when there is none.
export function statusOf(a, mem) {
  const picked = mem.status?.[a.id];
  if (picked !== undefined) return newName(picked);
  if (a.status) return a.status; // written by hand in missionData.js
  let x = rng(`status-${a.name}`)();
  const status = STATUSES[CHANCE[a.stage].findIndex((c) => (x -= c) < 0)] || '';
  // A company with an API key is already testing with us, so it is at least at the first meeting and demo.
  return status && a.apiKey !== undefined && STATUSES.indexOf(status) < STATUSES.indexOf(MEETING) ? MEETING : status;
}
