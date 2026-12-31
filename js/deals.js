import { ACCOUNTS, TODAY, committee, fitOf } from './data.js';
import { DEMO, KEY, STATUSES, SIGNED, WON, ODDS, statusOf } from './accountStatus.js';
import { companies } from './salesPivot.js';
import { rng } from './rng.js';
import { firstWorkspaces, priceOf } from '../revenue-ops/js/assumptions.js';

// Every company with a status on Mission Control is a deal, so Mission Control and Performance agree.

export const OPEN_STATUSES = STATUSES.filter((s) => !WON.includes(s));

// What a company would pay us in its first year: the monthly price on the home page for each workspace it starts
// with. The price is the one of the plan that fits it. A deal written by hand (missionData.js) has its own. A company that comes through a partner is on the partner's Enterprise plan.
export const yearlyPrice = (account, company) => account.acv ?? firstWorkspaces(company.employees) * priceOf(fitOf(account).key) * 12;

// "This week" is today and the six days before it.
export const WEEK = 7;
export const daysBack = (n) => { const d = new Date(TODAY); d.setDate(d.getDate() - n); return d; };

// A deal is at risk when any of these is true.
export const STUCK_DAYS = 30;
const LATE = new Set(OPEN_STATUSES.slice(OPEN_STATUSES.indexOf(DEMO) + 1));
const noDecisionMaker = (a) => committee(a).find((r) => r.key === 'dm').state === 'gap';
const risksOf = (a, status, days) => [
  days > STUCK_DAYS && 'Stuck in stage',
  a.kind === 'quiet' && 'Went quiet',
  LATE.has(status) && noDecisionMaker(a) && 'No decision maker',
].filter(Boolean);

// SAMPLE DATA: how many days ago a deal reached its stage, and the stage it came from.
// About one in six moved this week, and now and then one moves back.
function sampleMove(a, status) {
  // A signed client keeps its old name here, so the made up dates stay the same.
  const r = rng(`deal-${a.name}-${status === SIGNED ? 'Sale' : status}`);
  const recent = r() < 0.18;
  // A company at "API key generated" got there the day it created its key.
  const days = status === KEY && a.apiKey !== undefined ? a.apiKey : Math.max(a.stale || 0, recent ? Math.floor(r() * WEEK) : WEEK + Math.floor(r() ** 2.5 * 45));
  const at = STATUSES.indexOf(status);
  const back = OPEN_STATUSES.includes(STATUSES[at + 1]) && at > 0 && r() < 0.15;
  return { days, from: back ? STATUSES[at + 1] : STATUSES[at - 1] || null };
}

// The open ones are the Sales tab of Mission Control (openDeals.js).
// mem is what this browser remembers. A status picked on Mission Control counts as a move made today.
export function allDeals(mem) {
  const all = companies();
  return ACCOUNTS.flatMap((a, i) => {
    const status = statusOf(a, mem);
    const was = statusOf(a, {});
    if (!status && !was) return [];
    const picked = status !== was;
    const { days, from } = picked ? { days: 0, from: was || null } : sampleMove(a, status);
    const value = Math.round(yearlyPrice(a, all[i]));
    const open = OPEN_STATUSES.includes(status);
    return [{ a, status, from, days, picked, open, value, expected: status ? Math.round(value * ODDS[status]) : 0, risks: open ? risksOf(a, status, days) : [] }];
  });
}

// What kind of move it was: new, forward, back, won, or out when its status was taken away.
export function moveOf(d) {
  if (!d.status) return 'out';
  if (WON.includes(d.status) && !WON.includes(d.from)) return 'won';
  if (!d.from) return 'new';
  return STATUSES.indexOf(d.status) > STATUSES.indexOf(d.from) ? 'forward' : 'back';
}

// The stage a deal was at a month ago: the one it is at now, or the one it came from if it moved since. Null when it was not a deal yet.
export const MONTH = 30;
export const monthAgo = (d) => (d.days < MONTH ? d.from : d.status);

export const movedThisWeek = (deals) => deals.filter((d) => d.days < WEEK);
