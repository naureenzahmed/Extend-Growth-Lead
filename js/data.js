// Sample data, anonymized: software, finance, insurance, logistics and healthcare companies in the United States, named Company N, with made-up people. The GTM associates are in team.js. Replace with HubSpot data once connected.
import { PLAN_NAMES } from '../revenue-ops/js/customer-list.js';
import { GTM_LEADS, associateOf } from './team.js';
import { NEW_BUSINESS } from './missionData.js';
import { rng } from './rng.js';
import { anonName } from './names.js';

export const TODAY = new Date();
TODAY.setHours(12, 0, 0, 0);

// Employee bands, smallest first.
export const SIZES = ['1–10', '11–50', '51–200', '201+'];

export const STAGES = ['Hot', 'Engaged', 'Aware', 'Unaware'];

// What a company makes. share is how many of the sample companies do, and goal is what they would most often
// use us for, one of the goals in Growth Operations (workspaces-data.js).
export const AREAS = [
  { name: 'Business software', share: 0.22, goal: 'Extract data' },
  { name: 'Developer tools', share: 0.09, goal: 'Parse documents' },
  { name: 'Fintech', share: 0.11, goal: 'Extract data' },
  { name: 'Data and AI', share: 0.10, goal: 'Parse documents' },
  { name: 'Cybersecurity', share: 0.07, goal: 'Verify documents' },
  { name: 'Insurance', share: 0.07, goal: 'Extract data' },
  { name: 'Health tech', share: 0.06, goal: 'Extract data' },
  { name: 'HR tech', share: 0.04, goal: 'Classify documents' },
  { name: 'Logistics', share: 0.03, goal: 'Split files' },
  { name: 'Legal tech', share: 0.03, goal: 'Split files' },
  { name: 'Real estate', share: 0.07, goal: 'Split files' },
  { name: 'Accounting and tax', share: 0.06, goal: 'Classify documents' },
  { name: 'Healthcare', share: 0.05, goal: 'Fill forms' },
];
export const AREA_NAMES = AREAS.map((a) => a.name);

// How a company would work with us, which decides who we talk to there and the sequences they are in.
export const OFFERINGS = {
  brand: { name: 'Direct customer', short: 'Direct' },
  agency: { name: 'Partner', short: 'Partner' },
  partner: { name: 'Through a partner', short: 'Via partner' },
};

// The pricing plan that fits a company, at the prices on the home page. why is the reason it is matched to it.
const PLAN_BY_SIZE = { '1–10': 'payg', '11–50': 'growth', '51–200': 'growth', '201+': 'enterprise' };
const WHY = {
  payg: 'They are a small team, so they can start on their own and only pay for the credits they use.',
  growth: 'They have their own engineering team and enough documents to pay less for each credit.',
  enterprise: 'They are a large company, so they would need single sign-on, custom terms, and the lowest price per credit.',
  agency: 'They process documents for clients of their own, so each client would be a workspace.',
  big: 'Their contract would be large enough for custom terms and the lowest price per credit.',
  partner: 'They are small and have no engineering team, so one of our partners could run it for them on its own plan.',
};
export const PLAN_OPTIONS = Object.entries(PLAN_NAMES);
export const PLAN_LIST = Object.values(PLAN_NAMES);
export function fitOf(a) {
  if (a.contract) return { key: a.contract, name: PLAN_NAMES[a.contract], why: WHY.big }; // a deal written by hand
  const key = a.offering === 'brand' ? PLAN_BY_SIZE[a.size] : 'enterprise';
  return { key, name: PLAN_NAMES[key], why: WHY[a.offering === 'brand' ? key : a.offering] };
}

// SAMPLE DATA: whether a company processes documents for its clients, and whether a company has no engineering team,
// which is more common for small ones. That decides how it would work with us.
const FOR_CLIENTS = 0.16;
const NO_TEAM = { '1–10': 0.45, '11–50': 0.18, '51–200': 0.03, '201+': 0 };
const bestFit = (name, size) => (rng(`for-clients-${name}`)() < FOR_CLIENTS ? 'agency' : rng(`no-team-${name}`)() < NO_TEAM[size] ? 'partner' : 'brand');

// Who we talk to at a company: three roles for each offering.
const slot = (line, key, role, titles) => ({
  id: `${line}-${key}`,
  line,
  label: `${OFFERINGS[line].name}, ${role}`,
  email: `${OFFERINGS[line].name}, ${role.replace(/\b\w/g, (c) => c.toUpperCase())} Automated Sequence`,
  titles,
});

export const SLOTS = [
  slot('brand', 'dm', 'decision maker', ['Chief Technology Officer', 'VP of Engineering', 'VP of Product', 'Head of Engineering']),
  slot('brand', 'buyer', 'buyer', ['Director of Engineering', 'Head of Finance', 'Procurement Manager']),
  slot('brand', 'inf', 'influencer', ['Lead Engineer', 'AI Product Manager', 'Data Engineer', 'Security Engineer']),
  slot('agency', 'dm', 'decision maker', ['Chief Executive Officer', 'VP of Client Services', 'Head of Services', 'Managing Director']),
  slot('agency', 'buyer', 'buyer', ['Client Services Director', 'Operations Manager', 'Director of Engineering']),
  slot('agency', 'inf', 'influencer', ['Solutions Engineer', 'Implementation Manager', 'Machine Learning Engineer', 'Data Analyst']),
  slot('partner', 'dm', 'decision maker', ['Founder', 'Chief Executive Officer', 'Co-founder', 'Chief Operating Officer']),
  slot('partner', 'buyer', 'buyer', ['Operations Manager', 'Office Manager', 'Finance Manager']),
  slot('partner', 'inf', 'influencer', ['Operations Lead', 'Product Manager', 'Sales Manager', 'Security Engineer']),
];

export const REPS = GTM_LEADS;
export const ME = 'GTM Associate 2'; // who is signed in

// Each slot's LinkedIn sequence is owned by one GTM associate.
SLOTS.forEach((s, i) => {
  const role = { dm: 'DM', buyer: 'Buyer', inf: 'Influencer' }[s.id.split('-')[1]];
  s.linkedin = `ABM ${OFFERINGS[s.line].short} ${role} - ${REPS[i % REPS.length]}`;
});

// Small seeded random so the sample data is the same on every load.
let seed = 40;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));

const daysAgo = (n) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - n);
  return d;
};

// How likely we are to have found someone for each role, by kind of company. Roles are tried twice, since a
// company can have more than one person in the same role.
const FILL = AREAS.map((_, i) => SLOTS.map((s, j) => (j < 3 ? 0.32 : 0.18) + ((i * 7 + j * 5) % 9) / 30));
const SIZE_W = [0.3, 0.4, 0.22, 0.08];
const pickSize = () => {
  let r = rand();
  for (let i = 0; i < SIZE_W.length; i++) { r -= SIZE_W[i]; if (r <= 0) return SIZES[i]; }
  return SIZES[SIZES.length - 1];
};
const pickArea = () => {
  let r = rand();
  for (let i = 0; i < AREAS.length; i++) { r -= AREAS[i].share; if (r <= 0) return i; }
  return AREAS.length - 1;
};

// Addresses end in .example, which never belongs to anyone.
export const companyName = (n) => `Company ${n}`;
export const companyDomain = (n) => `techcompany${n}.example`;

// How far a past evaluation got, in order.
export const FURTHEST = ['was qualified', 'meeting booked', 'meeting happened', 'reached scoping', 'reached pricing', 'reached legal'];
const LOST_REASONS = [
  { label: 'Lost (SDR)', dated: true },
  { label: 'Lost (SDR): No budget this year', dated: true },
  { label: 'Lost (SDR): Went with incumbent', dated: true },
  { label: 'Lost (Nurture)', dated: true },
  { label: 'Lost - Right Contact Nurture', dated: false },
  { label: 'Lost - Ghosted / Canceled', dated: true },
];

// Committee roles, as shown on My accounts: decision maker, buyer, influencer.
export const ROLES = [
  { key: 'dm', short: 'DM', name: 'decision maker' },
  { key: 'buyer', short: 'B', name: 'buyer' },
  { key: 'inf', short: 'I', name: 'influencer' },
];
const roleOf = (slotId) => (slotId.endsWith('-dm') ? 'dm' : slotId.endsWith('-buyer') ? 'buyer' : 'inf');

// For each role: 'filled' (a direct match), 'fallback' (closest title we have) or 'gap'.
export function committee(account) {
  return ROLES.map((r) => {
    const inRole = account.people.filter((p) => roleOf(p.slotId) === r.key);
    if (!inRole.length) return { ...r, state: 'gap' };
    return { ...r, state: inRole.some((p) => !p.fallback) ? 'filled' : 'fallback' };
  });
}

// The person to call first: a decision maker if there is one, a direct match before a fallback.
export function bestContact(account) {
  const order = (p) => ['dm', 'buyer', 'inf'].indexOf(roleOf(p.slotId)) * 2 + (p.fallback ? 1 : 0);
  return [...account.people].sort((a, b) => order(a) - order(b))[0];
}

export const ACCOUNTS = [];
export const CONTACTS = [];
const ACCOUNT_COUNT = 1500;

let personN = 0;
for (let idx = 0; idx < ACCOUNT_COUNT; idx++) {
  const id = `a${idx}`;
  const name = companyName(idx + 1);
  const area = pickArea();
  const size = pickSize();
  const offering = bestFit(name, size);
  const roles = SLOTS.filter((s) => s.line === offering);
  const people = [];

  const addContact = (s) => {
    personN++;
    const sequenced = rand() < 0.25;
    const linkedin = rand() < 0.65;
    const lastEmail = rand() < 0.7 ? daysAgo(int(sequenced ? 10 : 200, sequenced ? 60 : 1100)) : null;
    const c = {
      id: `c${personN}`,
      name: anonName(`c${personN}`),
      title: pick(s.titles),
      accountId: id,
      company: name,
      slotId: s.id,
      linkedin,
      lastEmail,
      lastLinkedin: linkedin ? lastEmail : null,
      sequenced,
      fallback: rand() < 0.3,
    };
    people.push(c);
    CONTACTS.push(c);
  };

  [...roles, ...roles].forEach((s, j) => {
    if (rand() < FILL[area][j]) {
      addContact(s);
      if (rand() < 0.2) addContact(s);
    }
  });
  if (!people.length) addContact(pick(roles));

  const r = rand();
  const kind = r < 0.06 ? 'intent' : r < 0.14 ? 'quiet' : 'cold';
  const points = kind === 'intent' ? int(3, 28) : kind === 'quiet' ? int(0, 4) : (rand() < 0.08 ? int(3, 6) : 0);
  const stage = points >= 25 ? 'Hot' : points >= 12 ? 'Engaged' : points >= 3 ? 'Aware' : 'Unaware';

  const account = {
    id,
    name,
    area: AREAS[area].name,
    offering,
    size,
    owner: REPS[idx % REPS.length],
    kind,
    stage,
    points,
    people,
    unsequenced: people.filter((c) => !c.sequenced).length,
  };

  if (kind === 'intent') {
    account.visits = int(1, 7);
    account.lastVisit = daysAgo(int(1, 20));
    account.highIntent = int(0, 2);
    account.delta = rand() < 0.5 ? int(3, 10) : 0;
    account.deltaTag = pick(['website intent', 'pricing page', 'webinar signup', 'case study post liked on social media']);
    if (rand() < 0.2) { account.visits = 0; account.highIntent = 0; account.delta = 0; }
    // Recent points are part of the total, and what is left must be a score the rules allow (see points.js).
    if (account.delta && points - account.delta < 2) account.delta = points;
  } else if (kind === 'quiet') {
    account.wasStage = pick(['Engaged', 'Aware']);
    account.wasPoints = account.wasStage === 'Engaged' ? int(12, 20) : int(4, 11);
    account.wasDaysAgo = int(3, 40);
    account.drop = account.wasPoints - points;
    account.dropTags = rand() < 0.5 ? ['high-intent page', 'website intent'] : ['website intent'];
    account.wasQualified = rand() < 0.4;
  }
  account.domain = companyDomain(idx + 1);

  // A past evaluation that did not close, for about one account in eight.
  if (rand() < 0.12) {
    const furthest = pick(FURTHEST);
    const reason = pick(LOST_REASONS);
    account.history = {
      furthest,
      lost: reason.label,
      lostDate: reason.dated ? daysAgo(int(40, 640)) : null,
    };
  }

  // Something the account did recently with our email, if anything.
  if (kind !== 'cold' || account.history || rand() < 0.03) {
    if (rand() < 0.75) account.activity = { what: pick(['Opened an email', 'Opened an email', 'Clicked an email', 'Replied to an email']), daysAgo: int(0, 29) };
  }

  // Points but nothing recent behind them is not intent. An account that got somewhere before
  // went quiet; otherwise nobody has started on it. Uses idx, not rand(), so other accounts stay the same.
  if (kind === 'intent' && !account.visits) {
    if (points >= 12 || account.activity) {
      const now = idx % Math.min(5, points);
      Object.assign(account, {
        kind: 'quiet',
        points: now,
        stage: now >= 3 ? 'Aware' : 'Unaware',
        wasStage: stage,
        wasPoints: points,
        wasDaysAgo: 3 + ((idx * 7) % 38),
        drop: points - now,
        dropTags: ['website intent'],
        wasQualified: idx % 5 < 2,
      });
    } else {
      account.kind = 'cold';
    }
  }

  // Previous stage, for "moved up".
  if (account.delta) {
    const before = points - account.delta;
    account.prevStage = before >= 25 ? 'Hot' : before >= 12 ? 'Engaged' : before >= 3 ? 'Aware' : 'Unaware';
  }

  ACCOUNTS.push(account);
}

export const ACCOUNT_BY_ID = new Map(ACCOUNTS.map((a) => [a.id, a]));

// People already in HubSpot but not linked to their account, who would fill a slot the account is missing.
export const UNLINKED = [];
ACCOUNTS.forEach((a) => {
  const missing = SLOTS.filter((s) => s.line === a.offering && !a.people.some((p) => p.slotId === s.id));
  if (!missing.length || rand() > 0.12) return;
  const s = pick(missing);
  const n = rand() < 0.3 ? int(2, 3) : 1;
  for (let k = 0; k < n; k++) {
    personN++;
    UNLINKED.push({ id: `u${personN}`, name: anonName(`u${personN}`), title: pick(s.titles), accountId: a.id, slotId: s.id, engaged: rand() < 0.45 });
  }
});

// Target accounts with nobody mapped yet. Not in ACCOUNTS, which lists accounts with at least one contact.
export const NO_CONTACT = Array.from({ length: 420 }, (_, k) => {
  const n = ACCOUNT_COUNT + k + 1;
  const company = { id: `n${k}`, name: companyName(n), domain: companyDomain(n), area: AREAS[pickArea()].name, size: pickSize(), owner: REPS[n % REPS.length] };
  // Nothing has happened there yet, so they have no people, points or visits.
  return { ...company, offering: bestFit(company.name, company.size), kind: 'cold', stage: 'Unaware', points: 0, people: [], unsequenced: 0 };
});

// Contacts take their account's stage, so every view agrees.
CONTACTS.forEach((c) => { c.stage = ACCOUNT_BY_ID.get(c.accountId).stage; });

export const slotById = (id) => SLOTS.find((s) => s.id === id);

export function fmtDate(d) {
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

// Deals, each with a qualification answer for budget, authority, need and timeline.
// Each answer is 'yes', 'no', 'unclear' (something written, but not a yes or a no) or 'blank' (nothing written yet).
export const BANT = ['Budget', 'Authority', 'Need', 'Timeline'];
export const DEAL_STAGES = ['Positive reply', 'First meeting and demo booked', 'Pricing discussions and negotiations', 'Commitment to purchase']; // how far these deals got, from the stages in accountStatus.js
const BANT_YES = { Budget: 0.22, Authority: 0.37, Need: 0.86, Timeline: 0.14 };
const REP_TILT = [-0.06, 0.02, -0.08, 0.2, 0.05, -0.02, 0.08];

export const DEALS = Array.from({ length: 420 }, (_, k) => {
  const a = ACCOUNTS[int(0, ACCOUNTS.length - 1)];
  const repIdx = int(0, REPS.length - 1);
  const r = rand();
  const pipeline = r < 0.6 ? 'live' : r < 0.75 ? 'won' : 'lost';
  const stageRoll = rand();
  const reached = DEAL_STAGES[stageRoll < 0.45 ? 0 : stageRoll < 0.72 ? 1 : stageRoll < 0.9 ? 2 : 3];
  const waiting = rand() < 0.14;
  const answers = {};
  BANT.forEach((el) => {
    if (waiting) { answers[el] = { v: 'blank' }; return; }
    const u = rand();
    if (u < 0.02) { answers[el] = { v: 'unclear' }; return; }
    const pYes = Math.max(0.02, Math.min(0.97, BANT_YES[el] + REP_TILT[repIdx] * (el === 'Need' ? 0.3 : 1) + (pipeline === 'won' ? 0.25 : 0)));
    answers[el] = { v: rand() < pYes ? 'yes' : 'no', prose: rand() < 0.15 };
  });
  return {
    id: `d${k}`,
    name: a.name,
    rep: REPS[repIdx],
    area: rand() < 0.08 ? null : a.area,
    pipeline,
    reached,
    answers,
  };
});

// The companies with a deal written by hand (missionData.js). They come last, so the sample data above stays the same.
NEW_BUSINESS.forEach((d, k) => {
  const r = rng(`account-${d.company}`);
  const id = `m${k}`;
  const stage = d.points >= 25 ? 'Hot' : d.points >= 12 ? 'Engaged' : 'Aware';
  const contacted = daysAgo(Math.max(1, d.stale));
  const people = SLOTS.filter((s) => s.line === 'brand').map((s) => ({
    id: `${id}-${s.id}`, name: anonName(`${id}-${s.id}`), title: s.titles[Math.floor(r() * s.titles.length)], accountId: id, company: d.company, slotId: s.id,
    linkedin: true, lastEmail: contacted, lastLinkedin: contacted, sequenced: r() < 0.6, fallback: false, stage,
  }));
  const slug = d.company.toLowerCase().replace(/[^a-z0-9]/g, '');
  const account = {
    id, name: d.company, area: d.area, offering: 'brand', size: d.employees > 200 ? '201+' : d.employees > 50 ? '51–200' : '11–50', employees: d.employees,
    owner: associateOf(d.owner), kind: 'intent', stage, points: d.points, people, unsequenced: people.filter((c) => !c.sequenced).length,
    visits: d.visits, lastVisit: daysAgo(d.seen || 2 + Math.floor(r() * 9)), highIntent: Math.min(2, d.visits - 1), delta: 0, domain: `${slug}.example`,
    activity: { what: 'Replied to an email', daysAgo: Math.min(29, Math.max(1, d.stale)) },
    status: d.status, acv: d.acv, contract: d.contract, stale: d.stale, apiKey: d.apiKey,
  };
  ACCOUNTS.push(account);
  ACCOUNT_BY_ID.set(id, account);
  CONTACTS.push(...people);
});

// Creating an API key is the strongest sign a company wants to buy: someone there is about to build with us.
// SAMPLE DATA: which of the companies showing intent did, and how many days ago. Every page reads it from here.
export const API_KEY = 'API key created';
ACCOUNTS.forEach((a) => {
  if (a.acv || a.kind !== 'intent' || a.points < 12) return;
  const r = rng(`api-key-${a.name}`);
  if (r() > 0.45) return;
  a.apiKey = 1 + Math.floor(r() * (a.delta ? 14 : 28));
  if (a.delta) a.deltaTag = API_KEY;
});
