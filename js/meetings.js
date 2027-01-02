import { ACCOUNTS, TODAY, isoDate } from './data.js';
import { MEETING, STATUSES, statusOf } from './accountStatus.js';
import { aeOf } from './team.js';
import { allDeals } from './deals.js';
import { pastStage } from './funnel.js';
import { dayNumber } from './period.js';
import { LEAD_SOURCES } from './salesPivot.js';
import { rng } from './rng.js';
import { CUSTOMERS } from '../revenue-ops/js/customers.js';

// Every discovery meeting, which is the first one, and demo we ever had: one of each for every company that reached First meeting and demo booked,
// with the demo a day or two later. They are the same companies "How deals move from stage to stage" counts, so the totals always match.

// What can earn a meeting, and how often it does: the lead sources in the Analysis Table on Activity Mapping,
// plus people who looked around the website or signed up on it.
const EARNED = { 'Email outbound': 20, 'LinkedIn message': 15, 'Cold call': 13, 'Website signup page': 12, 'Google Ads': 9, 'SEO / organic': 7, 'Website visit': 6, 'Social media': 5, 'Partner referral': 5, 'Customer referral': 4, Events: 2, 'Developer docs': 2 };
export const EARNED_BY = [...new Set([...Object.keys(EARNED), ...LEAD_SOURCES])];
const ALL_EARNED = EARNED_BY.reduce((sum, s) => sum + (EARNED[s] || 1), 0);

const LAST = dayNumber(isoDate(TODAY));
const SCORED_FROM = LAST - 68; // nothing could be judged before this

// SAMPLE DATA: the days between stages, what earned them, and where the account stood. day is when the
// company reached its furthest stage, and each stage before that was up to 18 days earlier. TOOK is the fewest and most days
// a deal takes at each stage before it moves on. Deal Process and Logs of Tests shows the usual time.
const TOOK = [[1, 11], [0, 7], [3, 18], [2, 13], [0, 9], [3, 10]];
export function pathOf(stage, day, company) {
  const r = rng(`meetings-${company}`);
  let x = r() * ALL_EARNED;
  const source = EARNED_BY.find((s) => (x -= EARNED[s] || 1) < 0) || EARNED_BY[0];
  const origin = r();
  const days = [day];
  for (let i = STATUSES.indexOf(stage); i > 0; i--) { const [low, high] = TOOK[i - 1]; days.unshift(days[0] - low - Math.floor(r() * (high - low + 1))); }
  const si = days[0] < SCORED_FROM || origin > 0.5 ? 2 : origin < 0.22 ? 0 : 1; // signal-led, cold, not scored yet
  return { r, source, si, days, dayOf: (s) => days[STATUSES.indexOf(s)] };
}
function upTo(stage, day, lead) {
  const { r, source, si, dayOf } = pathOf(stage, day, lead.company);
  const first = dayOf(MEETING);
  if (first === undefined) return [];
  return [['discovery', first], ['demo', first + 1 + Math.floor(r() * 2)]].filter(([, d]) => d <= LAST).map(([type, d]) => ({ ...lead, type, day: d, si, source, last: day }));
}

// The furthest stage a lost deal reached, and the day it got there. Null when it never got that far.
export function lostAt(a) {
  const stage = pastStage(a);
  if (!STATUSES.includes(stage)) return null;
  const r = rng(`closed-${a.name}`);
  const closed = a.history.lostDate ? dayNumber(isoDate(new Date(a.history.lostDate))) : LAST - 30 - Math.floor(r() * 610);
  return { stage, day: closed - 5 - Math.floor(r() * 20) };
}

// mem is what this browser remembers, so a status picked on Mission Control counts here too.
let cache = { key: null, list: [] };
export function allMeetings(mem) {
  const key = JSON.stringify(mem.status || {});
  if (cache.key === key) return cache.list;
  const deals = new Map(allDeals(mem).map((d) => [d.a, d]));
  const list = ACCOUNTS.flatMap((a) => {
    const lead = { company: a.name, account: a, book: aeOf(a.owner) };
    const status = statusOf(a, mem);
    if (status) return upTo(status, LAST - deals.get(a).days, lead);
    if (!a.history) return [];
    const past = lostAt(a);
    return past ? upTo(past.stage, past.day, lead) : [];
  });
  // The clients in Growth Operations went through every stage before they started.
  for (const c of CUSTOMERS) list.push(...upTo(STATUSES[STATUSES.length - 1], dayNumber(c.startDate) - 14, { company: c.company, account: null, book: '' }));
  cache = { key, list };
  return list;
}

// Who came to a meeting, and the seat each person has: 0 decision maker, 1 buyer, 2 influencer, 3 no seat.
const SEAT = { dm: 0, buyer: 1, inf: 2 };
export function peopleAt(m) {
  if (!m.account) return [];
  const r = rng(`attended-${m.company}-${m.type}`);
  const came = m.account.people.filter(() => r() < 0.6).map((p) => ({ name: p.name, title: p.title, seat: r() < 0.62 ? 3 : SEAT[p.slotId.split('-').pop()] ?? 2 }));
  return came.length ? came : [{ name: m.account.people[0].name, title: m.account.people[0].title, seat: 3 }];
}
