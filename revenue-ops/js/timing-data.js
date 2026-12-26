// SAMPLE DATA for the Timing Engine: made-up companies and the signals they gave us. Replace with PostHog, website,
// job posting and HubSpot data once connected. The PLG tab starts with the companies in the PLG Inbox.
import { rng } from '../../js/rng.js';
import { DAY } from '../../js/accountPage.js';
import { COLORS, DOCS, SIGNUPS, colorOf as plgColor } from '../../js/plgData.js';
import { dealsAt } from '../../js/missionData.js';
import { firstWorkspaces, priceOf } from './assumptions.js';

export const PEOPLE = ['Maya', 'Jordan', 'Priya', 'Ken'];
const GROWTH = { Maya: 'Theo', Jordan: 'Sam', Priya: 'Ken', Ken: 'Priya' }; // who works with each owner

// The signals you can filter by, and what each one means.
export const SIGNALS = {
  'usage drop': 'They are using Extend a lot less than before',
  'usage spike (2x+)': 'Their usage at least doubled',
  'company visited the site': 'Someone at the company was on our website',
  'created evaluation set': 'A team uploaded documents to measure accuracy on',
  'multiple users active': 'Several people at the company are using Extend',
  'account reactivated': 'They came back after weeks of inactivity',
  'hiring for document AI': 'They posted jobs for document AI roles',
};
const [DROP, SPIKE, VISIT, EVALS, USERS, BACK, HIRING] = Object.keys(SIGNALS);
const FUNDING = 'funding round', RETURNED = 'returned to the site';
const STRENGTH = { [DROP]: 68, [SPIKE]: 72, [VISIT]: 41, [EVALS]: 50, [USERS]: 54, [BACK]: 45, [HIRING]: 48, [FUNDING]: 44, [RETURNED]: 36 };

// with is how many accounts have a signal, of all of them. most is the highest testing score of the generated ones.
export const TABS = {
  sales: { name: 'Sales', with: 84, all: 112, most: 7, stages: ['POC', 'Commercials', 'Discovery', 'Engaged', 'Meeting booked'], signals: [DROP, SPIKE, VISIT, EVALS, USERS, BACK, HIRING] },
  target: { name: 'Target', with: 640, all: 710, most: 5, stages: ['Discovery'], signals: [VISIT, VISIT, HIRING, HIRING, FUNDING, RETURNED] },
  nurture: { name: 'Nurture', with: 412, all: 493, most: 9, stages: ['Nurture'], signals: [VISIT, HIRING, BACK, BACK, RETURNED, DROP] },
  plg: { name: 'PLG', with: 1210, all: 2480, most: 9, stages: ['Signup'], signals: [DROP, SPIKE, VISIT, EVALS, USERS, BACK] },
  customers: { name: 'Customers', with: 188, all: 204, most: 9, stages: ['Customer'], signals: [DROP, SPIKE, EVALS, USERS, BACK, VISIT] },
  yc: { name: 'YC', with: 72, all: 72, most: 12, stages: ['Discovery', 'Engaged'], signals: [VISIT, EVALS, HIRING, USERS, SPIKE] },
};

/* ---------- Written by hand ---------- */
const row = (name, stage, owner, days, points, hot, what, detail, industry, size, more = {}) => ({ name, stage, owner, points, hot, industry, size, main: { what, detail, h: days * DAY }, ...more });
const BY_HAND = {
  sales: [
    row('Brightwell Freight', 'POC', 'Jordan', 1, 26, true, SPIKE, 'runs doubled this week', 'Logistics', 180, { color: '#6a6de0' }),
    row('Northgate Lending', 'Commercials', 'Jordan', 2, 24, true, EVALS, '60 sample loan files', 'Lending', 240, { color: '#dd7430' }),
    row('Ardent Health', 'Discovery', 'Priya', 1, 21, true, VISIT, 'pricing page, 3 visits', 'Healthcare', 410, { color: '#2a9a90' }),
    row('Corvid Title', 'POC', 'Priya', 3, 19, true, DROP, 'down 35% from last week', 'Real estate', 90, { color: '#9670cb', drop: 35 }),
    row('Meridale Insurance', 'Engaged', 'Maya', 2, 15, false, DROP, 'down 40% this week', 'Insurance', 320, { color: '#2c8073',
      drop: 40, customer: true,
      others: [{ what: USERS, detail: '5 users ran workflows', h: 7 * DAY, strength: 54 }, { what: EVALS, detail: '25 multi-policy PDFs', h: 11 * DAY, strength: 47 }],
      deals: [['Expansion', 'Engaged', 48000, 21, 2], ['Renewal', 'Onboarding', 120000, 66, 0]],
      calls: [
        [6, 'Customer Deal', 'Check-in on claims intake: volume dipped while their team rebuilt the upload flow', 'stalled'],
        [21, 'Technical', 'Walked through splitting multi-policy PDFs before extraction; asked for an eval set', 'positive advancing'],
        [39, 'Pricing', 'Discussed moving from pay as you go to an annual plan for the expansion', 'positive advancing'],
        [60, 'Customer Deal', 'Kickoff with the claims operations team and two engineers', 'positive advancing'],
      ],
      slack: "Usage dropped about 40% this week. Maya confirmed it's tied to their upload flow rebuild, not churn risk. Theo is sending the splitter guide so they can restart on the new flow.",
    }),
    row('Pallas Payroll', 'Commercials', 'Jordan', 4, 14, true, BACK, 'back after 37 quiet days', 'Accounting', 130, { color: '#d96c8c' }),
    row('Larkspur Tax', 'POC', 'Maya', 5, 11, true, DROP, 'first invoice paid, then quiet', 'Accounting', 45, { color: '#bd7436', drop: 90 }),
    row('Stonebrook Legal', 'Meeting booked', 'Ken', 6, 9, false, HIRING, '2 open roles', 'Legal', 75, { color: '#2f7bea' }),
  ],
  target: [
    row('Halden Bank', 'Discovery', 'Ken', 1, 22, true, HIRING, '3 open roles in ops', 'Fintech', 900, { color: '#3d6fc4' }),
    row('Fairmont Mutual', 'Discovery', 'Priya', 2, 18, true, VISIT, 'docs + pricing, 5 visits', 'Insurance', 650, { color: '#2a9a90' }),
    row('Kepler Logistics', 'Discovery', 'Jordan', 3, 16, true, FUNDING, 'Series B announced', 'Logistics', 140, { color: '#dd7430' }),
    row('Osprey Claims', 'Discovery', 'Maya', 4, 12, false, RETURNED, 'first visit in 60 days', 'Insurance', 110, { color: '#9670cb' }),
    row('Vantage Mortgage', 'Discovery', 'Ken', 5, 10, false, HIRING, '1 open role', 'Lending', 260, { color: '#6a6de0' }),
    row('Redfern Health', 'Discovery', 'Priya', 6, 7, false, VISIT, 'blog, 2 visits', 'Healthcare', 380, { color: '#d96c8c' }),
  ],
  customers: [
    row('Juniper Claims', 'Customer', 'Maya', 1, 31, true, SPIKE, 'new team onboarded', 'Insurance', 210, { color: '#2c8073' }),
    row('Copperline Insurance', 'Customer', 'Jordan', 1, 27, true, USERS, '6 users this week', 'Insurance', 340),
    row('Tidewater Logistics', 'Customer', 'Priya', 2, 20, false, DROP, 'down 25% this month', 'Logistics', 35, { drop: 25 }),
    row('Fennel Labs', 'Customer', 'Ken', 3, 17, true, EVALS, 'testing a new form type', 'Software', 9),
    row('Saltbox Studio', 'Customer', 'Maya', 4, 12, false, BACK, 'back after 21 quiet days', 'Design', 4),
    row('Lumen Ledger', 'Customer', 'Jordan', 2, 10, true, SPIKE, 'credits up 2.1x', 'Fintech', 48),
  ],
};

/* ---------- The rest, generated the same way on every load ---------- */
const FRONT = ['Ash', 'Bram', 'Cald', 'Dell', 'Elder', 'Farn', 'Grim', 'Hazel', 'Ivel', 'Jarrow', 'Kelm', 'Lind', 'Mar', 'Norl', 'Orrin', 'Pell', 'Quen', 'Rusk', 'Sorrel', 'Tarn', 'Ulver', 'Venn', 'Whin', 'Yarrow', 'Zell'];
const BACK_END = ['mere', 'combe', 'holt', 'stead', 'brook', 'wick', 'garth', 'fold', 'croft', 'ridge'];
const KINDS = [['Payments', 'Fintech'], ['Clinics', 'Healthcare'], ['Lending', 'Lending'], ['Mutual', 'Insurance'], ['Claims', 'Insurance'], ['Freight', 'Logistics'], ['Systems', 'Software'], ['Legal', 'Legal'], ['Title', 'Real estate'], ['Leasing', 'Real estate'], ['Payroll', 'Accounting'], ['Tax', 'Accounting']];

function detailOf(what, r, docs) {
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const n = int(1, 4);
  switch (what) {
    case DROP: { const drop = 5 * int(4, 13); return { detail: `down ${drop}% in a week`, drop }; }
    case SPIKE: return { detail: ['runs doubled in a week', `credits up ${(2 + r() * 1.5).toFixed(1)}x`, 'new team onboarded'][int(0, 2)] };
    case VISIT: return { detail: `${['pricing page', 'docs + pricing', 'blog'][int(0, 2)]}, ${n} ${n === 1 ? 'visit' : 'visits'}` };
    case EVALS: return { detail: `${10 * int(2, 8)} ${docs}` };
    case USERS: return { detail: `${int(2, 8)} users in a week` };
    case BACK: return { detail: `back after ${int(15, 60)} quiet days` };
    case HIRING: return { detail: `${n} open ${n === 1 ? 'role' : 'roles'}` };
    case FUNDING: return { detail: `Series ${['A', 'B', 'C'][int(0, 2)]} announced` };
    default: return { detail: `first visit in ${int(30, 90)} days` };
  }
}

function generate(name, industry, tab) {
  const r = rng(`timing-${name}`);
  const pick = (l) => l[Math.floor(r() * l.length)];
  const t = TABS[tab];
  // The PLG Inbox lists everyone active in the last 90 days, so the other signups here were active before that.
  const days = tab === 'plg' ? 91 + Math.floor(r() * 200) : 1 + Math.floor(r() ** 1.6 * 14);
  const what = pick(t.signals), stage = pick(t.stages);
  const usage = [DROP, SPIKE, EVALS, USERS, BACK].includes(what);
  const points = Math.max(usage ? 2 : 0, Math.floor(r() ** 1.5 * (t.most + 1)));
  const { detail, drop } = detailOf(what, r, DOCS[industry]);
  const hot = days < 15 && (tab === 'sales' ? ['POC', 'Commercials', 'Discovery'].includes(stage) : what === SPIKE || (what !== DROP && points >= t.most * 0.6));
  return row(name, stage, tab === 'plg' ? '' : pick(PEOPLE), days, points, hot, what, detail, industry, tab === 'yc' ? 2 + Math.floor(r() * 20) : 20 + Math.floor(r() ** 2 * 600), { drop });
}

// Fills in what follows from the rest: earlier signals, which way usage is going, and the order.
function finish(a, tab) {
  a.tab = tab;
  a.customer = a.customer || tab === 'customers';
  a.slug = a.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.team = a.owner ? `${a.owner} + ${GROWTH[a.owner]}` : '';
  const r = rng(`timing-more-${a.name}`);
  a.color = a.color || (SIGNUPS.find((s) => s.name === a.name) ? plgColor(SIGNUPS.find((s) => s.name === a.name)) : COLORS[Math.floor(r() * COLORS.length)]);
  if (!a.signals) {
    const left = [...new Set(TABS[tab].signals)].filter((w) => w !== a.main.what && ![DROP, SPIKE, BACK].includes(w));
    // One that just came back was quiet before, so it has no earlier signals.
    const others = a.others || Array.from({ length: [BACK, RETURNED].includes(a.main.what) ? 0 : Math.min(left.length, Math.floor(r() * 3)) }, () => {
      const what = left.splice(Math.floor(r() * left.length), 1)[0];
      return { what, detail: detailOf(what, r, DOCS[a.industry]).detail.replace('in a week', 'ran workflows'), h: a.main.h + DAY * (1 + Math.floor(r() * 8)) };
    });
    a.signals = [{ ...a.main, watch: a.main.what === DROP }, ...others].map((s) => ({ strength: STRENGTH[s.what] + Math.floor(r() * 7) - 3, ...s })).sort((x, y) => x.h - y.h);
    if (a.slug === 'meridale-insurance') a.signals[0].strength = 68;
  }
  a.drop = a.drop || 0;
  a.trend = a.signals.some((s) => s.what === SPIKE) ? 'up' : a.drop ? 'down' : 'flat';
  return a;
}

// A company in the PLG Inbox, as shown here. It has the same signals, testing score and owner in both places.
const fromInbox = (s) => ({
  name: s.name, stage: 'Signup', owner: (s.owner || '').split(' + ')[0], points: s.points, hot: s.temp === 'Hot', industry: s.industry, size: s.size, color: plgColor(s),
  signals: s.signals.map((x) => ({ ...x, what: x.what === 'company website visit' ? VISIT : x.what })),
});

let made;
export function timingAccounts() {
  if (made) return made;
  const used = new Set([...SIGNUPS.map((s) => s.name), ...Object.values(BY_HAND).flat().map((a) => a.name)]);
  const isCustomer = new Set(BY_HAND.customers.map((a) => a.name));
  const r = rng('timing-names');
  const pick = (l) => l[Math.floor(r() * l.length)];
  const newName = () => {
    for (;;) {
      const [end, industry] = pick(KINDS);
      const name = `${pick(FRONT)}${pick(BACK_END)} ${end}`;
      if (!used.has(name)) { used.add(name); return [name, industry]; }
    }
  };
  made = Object.fromEntries(Object.entries(TABS).map(([tab, t]) => {
    const first = tab === 'plg' ? SIGNUPS.filter((s) => s.signals.length && !isCustomer.has(s.name)).map(fromInbox) : BY_HAND[tab] || [];
    const rest = Array.from({ length: t.with - first.length }, () => generate(...newName(), tab));
    return [tab, [...first, ...rest].map((a) => finish(a, tab))];
  }));
  return made;
}
export const accountBySlug = (slug) => slug && Object.values(timingAccounts()).flat().find((a) => a.slug === slug);

// Who to contact first: a high testing score counts for more the more recent the signal is.
export const priority = (a, signal) => (a.points * 30) / (30 + signal.h / DAY);

/* ---------- The company page ---------- */
const CALLS = {
  sales: [['Discovery', 'Talked through how they handle {docs} today and where it slows them down'], ['Technical', 'Ran a sample of their {docs} and reviewed the results together'], ['Pricing', 'Went over the three plans and how many credits they would use'], ['Technical', 'Answered their security questions and agreed on what the trial has to prove']],
  customers: [['Customer Deal', 'Check-in on how {docs} are going and what to add next'], ['Technical', 'Helped them raise accuracy on their hardest {docs}'], ['Pricing', 'Talked about moving to a plan with a lower price per credit'], ['Customer Deal', 'Kickoff with their operations team']],
  nurture: [['Discovery', 'Interested, but {docs} are not a priority for them this quarter']],
  yc: [['Discovery', 'Founder walked us through how the product uses {docs}']],
};
const NEXT = {
  [DROP]: '{owner} is asking what changed, and {growth} is sending the setup guide.',
  [SPIKE]: '{owner} is offering a call about what they will need as they grow.',
  [VISIT]: '{owner} is following up on what they were looking at.',
  [EVALS]: '{growth} is offering to go through the results with them.',
  [USERS]: '{owner} is finding out who leads the project.',
  [BACK]: '{owner} is asking what brought them back.',
  [HIRING]: '{owner} is reaching out to the hiring manager.',
  [FUNDING]: '{owner} is congratulating them and asking about their plans.',
  [RETURNED]: '{owner} is picking the conversation back up.',
};
const planFor = (size) => (size > 200 ? 'enterprise' : size > 10 ? 'growth' : 'payg');

// Deals, calls and the Slack summary. Days are before now, and after now for when a deal closes.
export function detailsOf(a) {
  const r = rng(`timing-page-${a.name}`);
  const int = (x, y) => x + Math.floor(r() * (y - x + 1));
  const fill = (s) => s.replace('{docs}', DOCS[a.industry]).replace('{owner}', a.owner).replace('{growth}', GROWTH[a.owner]);
  const year = firstWorkspaces(a.size) * priceOf(planFor(a.size)) * 12;
  const [main] = a.signals;
  // The deals on Mission Control come first, so a company has the same ones in both places.
  const listed = dealsAt(a.name).map((d) => [d.kind, d.stage, d.acv, (d.close - Date.now()) / 864e5, 0, d.owner]);
  const deals = a.deals || (listed.length ? listed : a.customer ? [...(a.trend !== 'down' && r() < 0.6 ? [['Expansion', 'Engaged', Math.round((year * 0.4) / 1000) * 1000, int(14, 60), int(0, 3)]] : []), ['Renewal', 'Onboarding', year, int(40, 200), 0]]
    : a.tab === 'sales' ? [['New business', a.stage, year, int(14, 90), int(0, 3)]] : []);
  const said = CALLS[a.tab] || [];
  let at = main.h / DAY;
  const calls = a.calls || said.slice(said.length > 1 ? int(0, 2) : 0).map(([type, text], i) => {
    at += int(4, 18);
    return [at, type, fill(text), i === 0 && (a.trend === 'down' || a.tab === 'nurture') ? 'stalled' : 'positive advancing'];
  });
  const slack = a.slack || (a.owner && main.h <= 14 * DAY ? `${main.what[0].toUpperCase()}${main.what.slice(1)}: ${main.detail}. ${fill(NEXT[main.what] || '')}` : '');
  return { deals, calls, slack };
}
