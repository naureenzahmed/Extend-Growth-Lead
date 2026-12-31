import { TODAY } from './data.js';
import { aeOf } from './team.js';
import { allDeals } from './deals.js';
import { allMeetings } from './meetings.js';
import { LAST_DAY, demand, quarterStart } from './demand.js';
import { load, save } from './store.js';
import { CUSTOMERS } from '../revenue-ops/js/customer-list.js';

// The plan: how many new customers we want each quarter, and what one person can do. Team Bandwidth Management changes it, and Mission
// Control's weekly review and Marketing Performance follow, so every page has the same goal. Changes are kept in this browser.

// A quarter is a number that goes up by one, so the next one is always + 1.
export const NOW = TODAY.getFullYear() * 4 + Math.floor(TODAY.getMonth() / 3);
export const quarterName = (q) => `Q${(q % 4) + 1} ${Math.floor(q / 4)}`;
export const quarterDate = (q, months = 0) => new Date(Math.floor(q / 4), (q % 4) * 3 + months, 1);

// ASSUMPTIONS: the new customers we want in each quarter. A later quarter uses the last one, and an earlier one the first.
const TARGETS = { 'Q4 2026': 8, 'Q1 2027': 10, 'Q2 2027': 12, 'Q3 2027': 16, 'Q4 2027': 20 };
const FIRST = 2026 * 4 + 3; // the first quarter in the list
// ASSUMPTIONS: quota is how many new customers an account executive signs in a quarter, and sdr how many first meetings an SDR books in one.
const EACH = { quota: 2, sdr: 24 };

// What the records say: the first meetings companies asked for in the last 90 days, and how many first meetings end in a signed contract.
function fromRecords() {
  const d = demand();
  const meetings = allMeetings(load()).filter((m) => m.type === 'discovery').length;
  return { inbound: d.demos.filter((x) => x.day > LAST_DAY - 90).length, close: Math.round((d.customers.length / meetings) * 100) };
}
export function planOf() {
  const mine = load().plan || {};
  return { ...EACH, ...fromRecords(), ...mine.each, target: (q) => mine.targets?.[quarterName(q)] ?? TARGETS[quarterName(q)] ?? Object.values(TARGETS).at(q < FIRST ? 0 : -1) };
}
export const targetNow = () => planOf().target(NOW);
export function savePlan(change) {
  const mem = load();
  mem.plan = change ? { targets: { ...mem.plan?.targets, ...change.targets }, each: { ...mem.plan?.each, ...change.each } } : undefined;
  save(mem);
}
export const isChanged = () => Boolean(load().plan);

// The customers signed in a quarter, with who signed them. They are the same ones as New customers on Marketing Performance.
export function signedIn(q) {
  const from = quarterStart(quarterDate(q)), to = quarterStart(quarterDate(q + 1));
  const deals = new Map(allDeals(load()).map((d) => [d.a.name, d]));
  return demand().customers.filter((c) => c.day >= from && c.day < to).map((c) => {
    const d = deals.get(c.company);
    return { company: c.company, day: c.day, owner: d ? aeOf(d.a.owner) : CUSTOMERS.find((x) => x.company === c.company)?.owner, value: d?.value || 0 };
  });
}
