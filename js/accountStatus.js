import { rng } from './rng.js';

// The stages of a deal, earliest first. Every page uses this one list: the home page, Mission Control, Accounts, the Timing Engine and
// Performance. The home page also says what each one means (revenue-ops/js/assumptions.js).
export const FIRST = 'Active engagement', DEMO = 'Demo meeting', ACCOUNT = 'Created account', KEY = 'API key generated', SIGNED = 'Client signed and closed', ONBOARDING = 'Onboarding and account management';
export const STATUSES = [FIRST, DEMO, ACCOUNT, KEY, 'Pricing negotiations', 'Commitment to pay', SIGNED, ONBOARDING];
// From here on the deal is won, so it is no longer open.
export const WON = [SIGNED, ONBOARDING];

// What the stages used to be called, so one picked in this browser before the change still shows.
const RENAMED = {
  Sale: SIGNED, 'Signed contract': SIGNED, 'Discovery meeting': FIRST, 'Discovery / cold call': FIRST, 'First contact': FIRST, 'Active account': FIRST, 'Security meeting': DEMO,
  'Pricing meeting': ACCOUNT, 'Pilot meeting': ACCOUNT, 'Sign up': ACCOUNT, 'Contract review': 'Pricing negotiations', Negotiations: 'Pricing negotiations', 'Pricing and negotiations': 'Pricing negotiations', Onboarding: ONBOARDING,
};
export const newName = (stage) => RENAMED[stage] || stage;

// SAMPLE DATA: how likely an account is to be at each stage, by how interested it is. What is left has none yet.
const CHANCE = {
  Hot: [0.12, 0.14, 0.1, 0.16, 0.15, 0.13, 0.1, 0.1],
  Engaged: [0.3, 0.2, 0.1, 0.04, 0.08, 0.05, 0, 0.03],
  Aware: [0.15, 0.07, 0.03],
  Unaware: [],
};

// SAMPLE DATA: the chance that a deal at each stage ends in a signed client.
const CHANCES = [0.1, 0.25, 0.35, 0.45, 0.65, 0.8, 1, 1];
export const ODDS = Object.fromEntries(STATUSES.map((s, i) => [s, CHANCES[i]]));

// The status picked on the page, kept in this browser, or the sample one. Empty when there is none.
export function statusOf(a, mem) {
  const picked = mem.status?.[a.id];
  if (picked !== undefined) return newName(picked);
  if (a.status) return a.status; // written by hand in missionData.js
  let x = rng(`status-${a.name}`)();
  const status = STATUSES[CHANCE[a.stage].findIndex((c) => (x -= c) < 0)] || '';
  // A company is only at "API key generated" when it has a key, and one with a key is at least that far.
  if (status && a.apiKey !== undefined && STATUSES.indexOf(status) < STATUSES.indexOf(KEY)) return KEY;
  return status === KEY && a.apiKey === undefined ? ACCOUNT : status;
}
