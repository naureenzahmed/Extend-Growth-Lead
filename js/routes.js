import { ACCOUNT_EXECUTIVES, GROWTH } from './team.js';
import { SIGNUPS } from './plgData.js';
import { load, save } from './store.js';
import { everyAccount } from '../revenue-ops/js/timing-data.js';
import { TEAM, committed } from '../revenue-ops/js/team.js';

// Routing: who gets each new lead. Team Bandwidth Management shows and changes it, and the Timing Engine uses it for leads nobody has yet.

// ASSUMPTIONS: the territories. Each industry on the target list belongs to one account executive.
const TERRITORIES = {
  'Business software': 'Rohan',
  'Data and AI': 'Jordan', 'Developer tools': 'Jordan',
  Fintech: 'Priya', Insurance: 'Priya',
  'Accounting and tax': 'Maya', Cybersecurity: 'Maya', 'Real estate': 'Maya',
  Healthcare: 'Ken', 'Health tech': 'Ken', 'HR tech': 'Ken', 'Legal tech': 'Ken', Logistics: 'Ken',
};
export const INDUSTRIES = Object.keys(TERRITORIES).sort();
// The PLG Inbox and the Timing Engine have other names for some industries.
const SAME = { Accounting: 'Accounting and tax', Design: 'Business software', Software: 'Business software', SaaS: 'Business software', Legal: 'Legal tech', Lending: 'Fintech', Finance: 'Fintech', Payments: 'Fintech' };
export const industryOf = (name) => (TERRITORIES[name] ? name : SAME[name] || 'Business software');

export const territories = () => ({ ...TERRITORIES, ...load().territories });
export function setTerritory(industry, rep) {
  const mem = load();
  mem.territories = industry ? { ...mem.territories, [industry]: rep } : undefined;
  save(mem);
}

// ASSUMPTIONS: a rep this busy, in percent of their hours, gets no new leads, and a signup this small stays self-serve.
export const FULL = 90;
export const SMALL = 10;
const hoursOf = (rep) => { const m = TEAM.find((x) => x.name === rep); return { share: Math.round((committed(m) / m.capacity) * 100), open: m.capacity - committed(m) }; };
export const loadOf = (rep) => hoursOf(rep).share;
// The rep with the most open hours, other than the one who can't take it.
export const backupFor = (rep) => ACCOUNT_EXECUTIVES.filter((x) => x !== rep).sort((a, b) => hoursOf(b).open - hoursOf(a).open)[0];

// Who gets a lead, and why. owner is who has the company already, and asked is true once they want to talk: a demo request or an API key.
export function routeOf({ owner, industry, size = 0, asked = true }) {
  if (owner) return { rep: owner, why: `${owner} already has this company, so it stays with them.` };
  const area = industryOf(industry), rep = territories()[area];
  if (!asked && size && size <= SMALL) return { rep, helper: GROWTH[rep], why: `Up to ${SMALL} people, so they stay self-serve and ${GROWTH[rep]} helps them get started. They go to ${rep} once they create an API key or ask for a demo.` };
  if (loadOf(rep) < FULL) return { rep, why: `${area} is ${rep}’s territory.` };
  const other = backupFor(rep);
  return { rep: other, why: `${area} is ${rep}’s territory, but ${rep} is at ${loadOf(rep)}% of their hours. ${other} has the most open hours.` };
}

// Signups that fit and have no owner yet, the most recent first. Small ones stay self-serve until they create an API key.
export const waiting = () => SIGNUPS.filter((s) => !s.owner && ['High', 'Medium'].includes(s.score)).map((s) => ({ s, to: routeOf({ ...s, asked: s.keyH !== undefined }) })).filter((x) => !x.to.helper).sort((a, b) => a.s.lastH - b.s.lastH);
// Gives signups their owner, here and on every page they are on.
export function assign(list) {
  const mem = load();
  mem.routed = { ...mem.routed, ...Object.fromEntries(list.map(({ s, to }) => [s.name, to.rep])) };
  save(mem);
  const accounts = new Map(everyAccount().map((a) => [a.name, a]));
  for (const { s, to } of list) {
    s.owner = `${to.rep} + ${GROWTH[to.rep]}`;
    const a = accounts.get(s.name);
    if (a) Object.assign(a, { owner: to.rep, team: s.owner });
  }
}
