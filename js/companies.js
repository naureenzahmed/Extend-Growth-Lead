import { ACCOUNTS, ACCOUNT_BY_ID, NO_CONTACT, SLOTS, TODAY, bestContact } from './data.js';
import { EXPANSION, RENEWALS, customerDealsAt } from './missionData.js';
import { SIGNUPS, heardText } from './plgData.js';
import { aeOf, associateOf } from './team.js';
import { anonName } from './names.js';
import { rng } from './rng.js';
import { load } from './store.js';
import { remember, dateOf } from './accountPage.js';
import { pointsFor } from './points.js';
import { fromIso } from './queueDialogs.js';
import { activityText } from './companyPanel.js';
import { savedAbouts } from './companyStore.js';
import { ENGINEER_OF, everyAccount, planOf } from '../revenue-ops/js/timing-data.js';
import { usageOf } from '../revenue-ops/js/timing-usage.js';
import { lookupCustomer } from '../revenue-ops/js/app.js';

// The company database. Every page and pop-up that shows one company reads it from here, by name, so its owner, people,
// activities, points and visits are the same everywhere. It links the sources, which each keep their own part:
//   data.js          every account in the target list, with its people, points and visits
//   missionData.js   the deals written by hand, and the deals of existing customers
//   plgData.js       the companies that signed up by themselves
//   timing-data.js   signals, testing scores and the companies only the Timing Engine has
//   customer-list.js the clients in Growth Operations, who are customers in the Timing Engine too
//   companyStore.js  what people typed about a company
const DAY = 24;
const daysAgo = (n) => { const d = new Date(TODAY); d.setDate(d.getDate() - n); return d; };
const daysSince = (h) => Math.round((TODAY - new Date(dateOf(h)).setHours(12, 0, 0, 0)) / 864e5);

/* ---------- The lead: who to talk to, and why now ---------- */
const associateNow = (a) => savedAbouts()[a.name]?.lead || a.rep || (a.owner ? associateOf(a.owner) : '');
const stageOf = (points) => (points >= 25 ? 'Hot' : points >= 12 ? 'Engaged' : points >= 3 ? 'Aware' : 'Unaware'); // as in data.js
const SIGNUP_POINTS = { High: [16, 28], Medium: [8, 15], Check: [4, 8], Low: [0, 3], 'Not a fit': [0, 2] };

// The target list has the lead of every company with an open deal. SAMPLE DATA: the rest are made here, from what we know about them.
const made = new Map();
function makeLead(a, visits) {
  const { signup } = a;
  const id = `x-${a.slug}`;
  const r = rng(`lead-${a.name}`);
  const deals = customerDealsAt(a.name);
  const recent = visits.filter((v) => v.h <= 30 * DAY);
  const key = signup ? signup.keyH : a.signals.find((s) => s.what === 'created API key')?.h;
  const reached = Boolean(a.owner);
  const people = signup ? signup.contacts.map((c, i) => {
    const last = (type) => { const e = i ? null : signup.comms.find((x) => x.type === type); return e ? dateOf(e.h) : null; };
    return { id: `${id}-p${i}`, name: c.name, title: c.title, accountId: id, company: a.name, slotId: SLOTS[2].id, linkedin: true, fallback: false, sequenced: !i && signup.inSequence, lastEmail: last('sent'), lastLinkedin: last('message') };
  }) : a.added ? (a.pulled?.person ? [{ id: `${id}-p0`, ...a.pulled.person, accountId: id, company: a.name, slotId: SLOTS[0].id, linkedin: true, fallback: false, sequenced: false, lastEmail: null, lastLinkedin: null }] : []) : SLOTS.filter((s) => s.line === 'brand').map((s, i) => ({
    id: `${id}-${s.id}`, name: anonName(`${id}-${s.id}`), title: deals[i]?.persona || [a.client?.champion, a.client?.reportsTo][i] || s.titles[Math.floor(r() * s.titles.length)], accountId: id, company: a.name, slotId: s.id, linkedin: true, fallback: false,
    sequenced: reached && r() < 0.6, lastEmail: reached ? daysAgo(10 + Math.floor(r() * 50)) : null, lastLinkedin: reached ? daysAgo(10 + Math.floor(r() * 50)) : null,
  }));
  const lead = {
    id, name: a.name, customer: a.customer, signup, area: a.industry, offering: 'brand', size: a.size > 200 ? '201+' : a.size > 50 ? '51–200' : a.size > 10 ? '11–50' : '1–10',
    contract: a.customer ? planOf(a) : undefined, added: a.added, pulled: a.pulled, domain: a.pulled?.domain, kind: a.added ? 'cold' : 'intent', delta: 0, people, untouched: signup ? !signup.inSequence : !reached, apiKey: key === undefined ? undefined : daysSince(key),
    visits: recent.length, lastVisit: recent.length ? dateOf(recent[0].h) : null, highIntent: recent.filter((v) => v.page === 'Pricing page').length,
  };
  const [low, high] = a.added ? [0, 0] : signup ? SIGNUP_POINTS[signup.score] : [12, 28];
  // The most points, up to that, that add up from what this company did (points.js).
  let points = Math.max(low + Math.floor(r() * (high - low + 1)), key === undefined ? 0 : 6);
  while (points > 0 && !pointsFor(lead, points)) points -= 1;
  Object.assign(lead, { points, stage: stageOf(points) });
  ACCOUNT_BY_ID.set(id, lead);
  return lead;
}

// a is an account from everyAccount(). People found with Clay join the others once someone looks for them.
export function leadFor(a, visits = usageOf(a, []).visits) {
  // A company on the target list has its lead there.
  if (a.account) return Object.assign(a.account, { customer: a.customer });
  if (!made.has(a.name)) made.set(a.name, makeLead(a, visits));
  const lead = made.get(a.name);
  lead.owner = associateNow(a);
  if (a.signup) {
    const found = load().plg?.people?.[a.name] || 0;
    const mine = lead.people.slice(0, a.signup.contacts.length);
    lead.people = [...mine, ...a.signup.findable.slice(0, found).map((c, i) => ({ ...mine[0], ...c, id: `${lead.id}-f${i}`, slotId: SLOTS[1].id, fallback: true, sequenced: false, lastEmail: null, lastLinkedin: null }))];
  }
  lead.unsequenced = lead.people.filter((p) => !p.sequenced).length;
  return lead;
}

// Whether anyone at a company in the PLG Inbox is in a sequence, including one started from its page.
export const inSequence = (s, mem) => s.inSequence || s.contacts.some((_, i) => mem.enrolled?.[`x-${s.slug}-p${i}`]);

/* ---------- What happened there ---------- */
const low = (page) => (page.startsWith('Ext') ? page : page[0].toLowerCase() + page.slice(1));
function activitiesOf(lead, a, visits, mem) {
  const out = [];
  const add = (type, date, note) => out.push({ type, date, note });
  const say = (type, date, who) => add(type, date, activityText(type, { name: lead.name, lead: aeOf(lead.owner) || 'We', who }));
  const main = bestContact(lead)?.name;
  const { signup } = lead;
  if (signup) {
    signup.comms.forEach((c) => add({ sent: 'emailed', opened: 'opened', message: 'message' }[c.type], dateOf(c.h), `${c.text}.`));
    signup.tests.forEach((t) => add('tested', dateOf(t.h), t.type === 'feature' ? 'They tried a new feature.' : `They ran a test on ${signup.docs}.`));
    if (signup.signupH !== undefined) add('signedUp', dateOf(signup.signupH), `${main} signed up${signup.heard ? `, and heard about us via ${heardText(signup.heard)}` : ''}.`);
  } else {
    lead.people.forEach((p) => {
      if (p.lastEmail) say('emailed', p.lastEmail, p.name);
      if (p.lastLinkedin) say('message', p.lastLinkedin, p.name);
    });
  }
  const answered = { 'Opened an email': 'opened', 'Clicked an email': 'clicked', 'Replied to an email': 'replied' }[lead.activity?.what];
  if (answered) say(answered, daysAgo(lead.activity.daysAgo), main);
  if (lead.apiKey !== undefined) say('apiKey', daysAgo(lead.apiKey), lead.people.at(-1).name);
  if (a) visits.forEach((v) => add('viewed', dateOf(v.h), `Someone at ${lead.name} viewed our ${low(v.page)}.`));
  else if (lead.visits) add('viewed', lead.lastVisit, `The latest of ${lead.visits} ${lead.visits === 1 ? 'visit' : 'visits'} to our website in the last 30 days.`);
  // Sequences started on this site.
  lead.people.forEach((p) => Object.entries(mem.enrolled?.[p.id] || {}).forEach(([channel, on]) => say(channel === 'email' ? 'emailed' : 'message', fromIso(on), p.name)));
  return out;
}

/* ---------- One company, by name ---------- */
const BY_NAME = new Map([...ACCOUNTS, ...NO_CONTACT].map((a) => [a.name, a]));

// What the company panel and the company profile show. changed is called after people are found.
export function companyFacts(name, changed) {
  const a = everyAccount().find((x) => x.name === name);
  if (!a) return lookupCustomer(name);
  if (a.added) return { real: true, owner: savedAbouts()[name]?.lead || '' }; // nothing about it is made up
  const { visits } = usageOf(a, []);
  const lead = leadFor(a, visits);
  const mem = load();
  const left = a?.signup ? a.signup.findable.length - (mem.plg?.people?.[name] || 0) : 0;
  return {
    ...(a.client && { workspaces: lookupCustomer(name).workspaces }),
    owner: lead.owner, domain: lead.domain, activities: activitiesOf(lead, a, visits, mem),
    contacts: lead.people.map((p) => ({ name: p.name, role: p.title })),
    find: { left, run: () => { remember(load(), 'people', name, a.signup.findable.length); changed(left); } },
  };
}

// Everyone we know, with their job title and company, in every company on the list.
export const everyPerson = () => everyAccount().flatMap((a) => leadFor(a).people.map((p) => ({ name: p.name, title: p.title, company: a.name })));

// Someone picked another owner for a company, so it changes on every page. True when there was one to change.
export function setOwner(name, associate) {
  const ae = aeOf(associate);
  if (!ae) return false;
  if (BY_NAME.has(name)) { BY_NAME.get(name).owner = associate; return true; }
  const a = everyAccount().find((x) => x.name === name);
  if (!a) return false;
  a.owner = ae;
  if (a.rep) a.rep = associate;
  a.team = `${ae} + ${ENGINEER_OF[ae]}`;
  const signup = SIGNUPS.find((s) => s.name === name);
  if (signup) signup.owner = a.team;
  [...EXPANSION, ...RENEWALS].filter((d) => d.company === name).forEach((d) => { d.owner = ae; });
  return true;
}
// Owners changed in this browser before, and the job title of whoever we talk to at each company with a deal.
export function openDatabase() {
  Object.entries(savedAbouts()).forEach(([name, about]) => { if (about.lead) setOwner(name, about.lead); });
  everyAccount();
}
