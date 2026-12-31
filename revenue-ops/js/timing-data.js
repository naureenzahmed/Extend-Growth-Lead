// SAMPLE DATA for the Timing Engine: made-up companies and the signals they gave us. Replace with PostHog, website,
// job posting and HubSpot data once connected. The Sales tab is the open deals on Mission Control,
// and the PLG tab starts with the companies in the PLG Inbox, so a company is the same one everywhere.
import { rng } from '../../js/rng.js';
import { DAY, minutesAgo } from '../../js/accountPage.js';
import { COLORS, DOCS, SIGNUPS, colorOf as plgColor } from '../../js/plgData.js';
import { customerDealsAt } from '../../js/missionData.js';
import { OUTREACH, WON } from '../../js/accountStatus.js';
import { openDeals } from '../../js/openDeals.js';
import { companies, roundOf } from '../../js/salesPivot.js';
import { ACCOUNTS, NO_CONTACT, REPS, fitOf } from '../../js/data.js';
import { allDeals } from '../../js/deals.js';
import { ACCOUNT_EXECUTIVES as PEOPLE, aeOf } from '../../js/team.js';
import { CUSTOMERS } from './customer-list.js';
import { load } from '../../js/store.js';

export { PEOPLE };
export const GROWTH = { Maya: 'Theo', Jordan: 'Sam', Priya: 'Ken', Ken: 'Priya', Rohan: 'Theo' }; // who works with each owner

// The signals you can filter by, and what each one means.
export const SIGNALS = {
  'usage drop': 'They are using Extend a lot less than before',
  'usage spike (2x+)': 'Their usage at least doubled',
  'company visited the site': 'Someone at the company was on our website',
  'created API key': 'They are about to build with us, the strongest sign they want to buy',
  'created evaluation set': 'A team uploaded documents to measure accuracy on',
  'multiple users active': 'Several people at the company are using Extend',
  'account reactivated': 'They came back after weeks of inactivity',
  'hiring for document AI': 'They posted jobs for document AI roles',
};
export const [DROP, SPIKE, VISIT, API_KEY, EVALS, USERS, BACK, HIRING] = Object.keys(SIGNALS);
export const FUNDING = 'funding round', RETURNED = 'returned to the site';
const STRENGTH = { [DROP]: 68, [SPIKE]: 72, [API_KEY]: 76, [VISIT]: 41, [EVALS]: 50, [USERS]: 54, [BACK]: 45, [HIRING]: 48, [FUNDING]: 44, [RETURNED]: 36 };

// with is how many accounts of that kind have a signal. The ones in Sales, Target and Nurture are the companies on the target list, so those
// have no counts here. most is the highest testing score of the generated ones.
const SIGNED_UP = 'Signed up'; // for the ones who started by themselves, so nobody is selling to them yet
export const TABS = {
  sales: { name: 'Sales', signals: [EVALS, USERS, HIRING, BACK, SPIKE] }, // one for every open deal, so it has no counts here
  target: { name: 'Target', stages: ['Target'], signals: [VISIT, HIRING, FUNDING] },
  nurture: { name: 'Nurture', stages: ['Nurture'], signals: [VISIT, HIRING, FUNDING, DROP] },
  plg: { name: 'PLG', with: 1210, most: 9, stages: [SIGNED_UP], signals: [DROP, SPIKE, VISIT, API_KEY, EVALS, USERS, BACK] },
  customers: { name: 'Customers', with: 188, most: 9, stages: ['Customer'], signals: [DROP, SPIKE, EVALS, USERS, BACK, VISIT] },
  yc: { name: 'YC', with: 72, most: 12, stages: [OUTREACH], signals: [VISIT, API_KEY, EVALS, HIRING, USERS, SPIKE] },
};

/* ---------- Written by hand ---------- */
// The industries on the target list have other names than the ones in the PLG Inbox.
const AREA_DOCS = { 'Business software': DOCS.Software, 'Developer tools': 'technical manuals', 'Data and AI': 'research reports', Cybersecurity: 'identity documents', 'Health tech': DOCS.Healthcare, 'HR tech': 'employment forms', 'Legal tech': DOCS.Legal, 'Accounting and tax': DOCS.Accounting };
export const docsOf = (industry) => DOCS[industry] || AREA_DOCS[industry] || 'documents';

const row = (name, stage, owner, days, points, hot, what, detail, industry, size, more = {}) => ({ name, stage, owner, points, hot, industry, size, main: { what, detail, h: days * DAY }, ...more });
const BY_HAND = {
  // What the companies with a deal in missionData.js did. Their owner, stage and testing score come from the deal.
  sales: [
    row('Brightwell Freight', '', '', 1, 0, true, SPIKE, 'runs doubled this week', '', 0, { others: [{ what: API_KEY, detail: 'first key', h: 6 * DAY }, { what: USERS, detail: '8 users ran workflows', h: 9 * DAY }, { what: HIRING, detail: '4 open roles', h: 9 * DAY }] }),
    row('Northgate Lending', '', '', 2, 0, true, EVALS, '60 sample loan files', '', 0, { others: [{ what: API_KEY, detail: 'first key', h: 5 * DAY }] }),
    row('Ardent Health', '', '', 1, 0, true, VISIT, 'pricing page, 3 visits', '', 0),
    row('Corvid Title', '', '', 3, 0, true, DROP, 'down 35% from last week', '', 0, { drop: 35, others: [{ what: USERS, detail: '3 users ran workflows', h: 10 * DAY }, { what: API_KEY, detail: 'first key', h: 24 * DAY }] }),
    row('Pallas Payroll', '', '', 4, 0, true, BACK, 'back after 37 quiet days', '', 0),
    row('Larkspur Tax', '', '', 5, 0, true, DROP, 'down 90% from last week', '', 0, { drop: 90 }),
    row('Stonebrook Legal', '', '', 6, 0, false, HIRING, '2 open roles', '', 0),
    row('Halden Bank', '', '', 1, 0, true, HIRING, '3 open roles in ops', '', 0),
    row('Osprey Claims', '', '', 4, 0, false, RETURNED, 'first visit in 60 days', '', 0),
  ],
  customers: [
    row('Juniper Claims', 'Customer', 'Maya', 1, 31, true, SPIKE, 'new team onboarded', 'Insurance', 210, { color: '#2c8073' }),
    row('Wexcombe Insurance', 'Customer', 'Jordan', 1, 27, true, USERS, '6 users this week', 'Insurance', 340),
    row('Selwick Logistics', 'Customer', 'Priya', 2, 20, false, DROP, 'down 25% this week', 'Logistics', 480, { drop: 25 }),
    row('Fairmont Mutual', 'Customer', 'Priya', 2, 18, true, VISIT, 'docs + pricing, 5 visits', 'Insurance', 650, { color: '#2a9a90' }),
    row('Ottermere Labs', 'Customer', 'Ken', 3, 17, true, EVALS, 'testing a new form type', 'Software', 90),
    row('Kepler Logistics', 'Customer', 'Jordan', 3, 16, true, FUNDING, 'Series B announced', 'Logistics', 240, { color: '#dd7430' }),
    row('Meridale Insurance', 'Customer', 'Maya', 2, 15, false, DROP, 'down 40% this week', 'Insurance', 320, { color: '#2c8073',
      drop: 40,
      others: [{ what: USERS, detail: '5 users ran workflows', h: 7 * DAY, strength: 54 }, { what: EVALS, detail: '25 multi-policy PDFs', h: 11 * DAY, strength: 47 }],
      calls: [
        [6, 'Customer Deal', 'Check-in on claims intake: volume dipped while their team rebuilt the upload flow', 'stalled'],
        [21, 'Technical', 'Walked through splitting multi-policy PDFs before extraction; asked for an eval set', 'positive advancing'],
        [39, 'Pricing', 'Discussed moving from pay as you go to an annual plan for the expansion', 'positive advancing'],
        [60, 'Customer Deal', 'Kickoff with the claims operations team and two engineers', 'positive advancing'],
      ],
      slack: "Usage dropped about 40% this week. Maya confirmed it's tied to their upload flow rebuild, not churn risk. Theo is sending the splitter guide so they can restart on the new flow.",
    }),
    row('Dapplewood Studio', 'Customer', 'Maya', 4, 12, false, BACK, 'back after 21 quiet days', 'Design', 24),
    row('Penhallow Ledger', 'Customer', 'Jordan', 2, 10, true, SPIKE, 'credits up 2.1x', 'Fintech', 48),
    row('Vantage Mortgage', 'Customer', 'Ken', 5, 10, false, HIRING, '1 open role', 'Lending', 260, { color: '#6a6de0' }),
    row('Redfern Health', 'Customer', 'Maya', 6, 7, false, VISIT, 'blog, 2 visits', 'Healthcare', 380, { color: '#d96c8c' }),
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
    case API_KEY: return { detail: ['first key', 'second key'][int(0, 1)] };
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
  const usage = [DROP, SPIKE, API_KEY, EVALS, USERS, BACK].includes(what);
  const points = Math.max(usage ? 2 : 0, Math.floor(r() ** 1.5 * (t.most + 1)));
  const { detail, drop } = detailOf(what, r, docsOf(industry));
  const hot = days < 15 && ([SPIKE, API_KEY].includes(what) || (what !== DROP && points >= t.most * 0.6));
  // Rohan has one in five, and the other owners share the rest.
  const others = PEOPLE.filter((p) => p !== 'Rohan'), first = pick(others);
  const owner = rng(`owner-${name}`)() < 0.2 ? 'Rohan' : first;
  return row(name, stage, tab === 'plg' ? '' : owner, days, points, hot, what, detail, industry, tab === 'yc' ? 2 + Math.floor(r() * 20) : 20 + Math.floor(r() ** 2 * 600), { drop });
}

// Fills in what follows from the rest: earlier signals, which way usage is going, and the order.
function finish(a, tab) {
  a.tab = tab;
  a.customer = a.customer || tab === 'customers';
  if (a.customer) a.points = customerDealsAt(a.name)[0]?.testing ?? a.points; // the same score as on Mission Control
  a.slug = a.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.team = a.owner ? `${a.owner} + ${GROWTH[a.owner]}` : '';
  const r = rng(`timing-more-${a.name}`);
  a.color = a.color || (SIGNUPS.find((s) => s.name === a.name) ? plgColor(SIGNUPS.find((s) => s.name === a.name)) : COLORS[Math.floor(r() * COLORS.length)]);
  if (!a.signals) {
    const left = [...new Set(TABS[tab].signals)].filter((w) => w !== a.main.what && ![DROP, SPIKE, BACK, API_KEY].includes(w));
    // One that just came back was quiet before, so it has no earlier signals.
    const others = a.others || Array.from({ length: [BACK, RETURNED].includes(a.main.what) ? 0 : Math.min(left.length, Math.floor(r() * 3)) }, () => {
      const what = left.splice(Math.floor(r() * left.length), 1)[0];
      return { what, detail: detailOf(what, r, docsOf(a.industry)).detail.replace('in a week', 'ran workflows'), h: a.main.h + DAY * (1 + Math.floor(r() * 8)) };
    });
    a.signals = [{ ...a.main, watch: a.main.what === DROP }, ...others].map((s) => ({ strength: STRENGTH[s.what] + Math.floor(r() * 7) - 3, ...s })).sort((x, y) => x.h - y.h);
    if (a.slug === 'meridale-insurance') a.signals[0].strength = 68;
  }
  // SAMPLE DATA: what happened in the last day, down to 5 minutes ago. API keys and visits that data.js gives a date keep it.
  if (!a.signup) {
    const soon = rng(`timing-soon-${a.name}`);
    for (const s of a.signals) if (s.h === DAY && !(a.account && [API_KEY, VISIT].includes(s.what))) s.h = minutesAgo(DAY * soon() ** 2.2) / 60;
    a.signals.sort((x, y) => x.h - y.h);
  }
  // An API key means they signed up.
  if (!a.customer && a.signals.some((s) => s.what === API_KEY) && ['plg', 'yc'].includes(tab)) a.stage = SIGNED_UP;
  a.drop = a.drop || 0;
  a.trend = a.signals.some((s) => s.what === SPIKE) ? 'up' : a.drop ? 'down' : 'flat';
  return a;
}

// A company in the PLG Inbox, as shown here. It has the same signals, testing score and owner in both places.
const fromInbox = (s) => ({
  name: s.name, stage: SIGNED_UP, owner: (s.owner || '').split(' + ')[0], points: s.points, hot: s.temp === 'Hot', industry: s.industry, size: s.size, color: plgColor(s),
  signup: s, signals: s.signals.map((x) => ({ ...x, what: x.what === 'company website visit' ? VISIT : x.what })),
});

// A company with an open deal. What it did fits what data.js says about it: its visits, its API key, and whether it went quiet.
const HAND = new Map(BY_HAND.sales.map((a) => [a.name, a]));
let sizes;
// The employees each company has on the target list. For one with nobody mapped yet, only its size range is known.
const sizeOf = (account) => { sizes ||= new Map(companies().map((c, i) => [ACCOUNTS[i].name, c.employees])); return sizes.get(account.name) ?? SIZE_OF[account.size]; };
const ours = new Map(); // its signals, which stay the same whatever happens to the deal
function fromDeal(deal) {
  const { account, company } = deal;
  if (!ours.has(company)) {
    const r = rng(`timing-${company}`);
    const visited = account.visits ? Math.max(1, Math.round((Date.now() - account.lastVisit) / 864e5)) : 0;
    const base = { name: company, industry: account.area, size: sizeOf(account), color: deal.color, account };
    let a = HAND.get(company);
    if (!a) {
      const seen = [];
      if (account.apiKey) seen.push({ what: API_KEY, detail: 'first key', h: account.apiKey * DAY });
      if (visited) seen.push({ what: VISIT, detail: `${account.highIntent ? 'pricing page' : 'blog'}, ${account.visits} ${account.visits === 1 ? 'visit' : 'visits'}`, h: visited * DAY });
      const left = [...TABS.sales.signals];
      const days = 1 + Math.floor(r() ** 1.6 * 16);
      let drop = 0;
      if (account.kind === 'quiet') { const d = detailOf(DROP, r); drop = d.drop; seen.push({ what: DROP, detail: d.detail, h: days * DAY, watch: true }); }
      else if (!seen.length || r() < 0.4) { const what = left[Math.floor(r() * (seen.length ? 3 : 5))]; seen.push({ what, detail: detailOf(what, r, docsOf(account.area)).detail, h: days * DAY }); }
      seen.sort((x, y) => x.h - y.h);
      a = { main: seen[0], others: seen.slice(1), drop, hot: ['Hot', 'Engaged'].includes(account.stage) || seen.some((s) => [SPIKE, API_KEY].includes(s.what)) };
    }
    ours.set(company, finish({ ...a, ...base }, 'sales'));
  }
  return Object.assign(ours.get(company), { stage: deal.status, owner: deal.owner, team: `${deal.owner} + ${GROWTH[deal.owner]}`, points: deal.testing, deal });
}
export const dealAccounts = () => openDeals(load()).sales.map(fromDeal);
const recent = (a) => a.signals[0]?.h <= 14 * DAY;

let made, quiet;
// The accounts in each tab. Sales is worked out again each time, since a status can be changed on Mission Control.
export function timingAccounts() {
  const { target, nurture, customers } = fromAccounts();
  const made = others();
  return { sales: dealAccounts().filter(recent), target: target.filter(recent), nurture: nurture.filter(recent), ...made, customers: [...made.customers, ...customers.filter(recent)] };
}
// Signups in the PLG Inbox without a signal in the last two weeks. They are not listed here, but they have the same page.
const quietSignups = () => (quiet ||= SIGNUPS.filter((s) => !s.signals.length).map((s) => finish(fromInbox(s), 'plg')));
// THE LIST OF COMPANIES. Every page in Sales Operations takes its companies from here or from the same sources, so a name always
// means the same company: Mission Control's deals, everyone on the target list, the PLG Inbox, our customers, and the ones added by hand.
export const everyAccount = () => {
  const known = [...dealAccounts(), ...Object.values(fromAccounts()).flat(), ...Object.values(others()).flat(), ...quietSignups()];
  const names = new Set(known.map((a) => a.name.toLowerCase()));
  return [...known, ...addedAccounts().filter((a) => !names.has(a.name.toLowerCase()))];
};
export const accountBySlug = (slug) => slug && everyAccount().find((a) => a.slug === slug);
// How many accounts gave us a signal, of how many.
export const countsOf = (tab, list, every) => ({ with: list.length, all: every.filter((a) => a.tab === tab).length });

// The companies that are not on the target list: customers, signups and YC companies. The clients in Growth Operations are customers here too.
function others() {
  if (made) return made;
  const used = new Set([...SIGNUPS.map((s) => s.name), ...Object.values(BY_HAND).flat().map((a) => a.name)]);
  const r = rng('timing-names');
  const pick = (l) => l[Math.floor(r() * l.length)];
  const newName = () => {
    for (;;) {
      const [end, industry] = pick(KINDS);
      const name = `${pick(FRONT)}${pick(BACK_END)} ${end}`;
      if (!used.has(name)) { used.add(name); return [name, industry]; }
    }
  };
  const first = { customers: () => [...BY_HAND.customers, ...CUSTOMERS.map(fromClient)], plg: () => SIGNUPS.filter((s) => s.signals.length).map(fromInbox), yc: () => [] };
  made = Object.fromEntries(Object.entries(first).map(([tab, known]) => {
    const start = known();
    const rest = Array.from({ length: TABS[tab].with - start.length }, () => generate(...newName(), tab));
    return [tab, [...start, ...rest].map((a) => finish(a, tab))];
  }));
  return made;
}

// A client in Growth Operations, with the plan and owner it has there.
const CLIENT_SIZE = { Enterprise: 400, 'Mid-market': 120, Startup: 30 };
const fromClient = (client, i) => {
  const rep = REPS[i % REPS.length];
  return { ...generate(client.company, client.industry, 'customers'), size: CLIENT_SIZE[client.size], client, rep, owner: aeOf(rep) };
};

// Every company on the target list without an open deal, in the tab its status and history there put it in: Customers once it signed,
// Nurture when it was lost before or went quiet, and Target when nothing has happened yet. A status changed on Mission Control moves it.
const SIZE_OF = { '1–10': 6, '11–50': 30, '51–200': 120, '201+': 400 };
const placed = new Map();
function fromAccounts() {
  const deals = new Map(allDeals(load()).map((d) => [d.a, d]));
  const out = { target: [], nurture: [], customers: [] };
  for (const account of [...ACCOUNTS, ...NO_CONTACT]) {
    const deal = deals.get(account);
    if (deal?.open) continue;
    const tab = deal && WON.includes(deal.status) ? 'customers' : account.history || account.kind === 'quiet' ? 'nurture' : 'target';
    const key = `${account.id} ${tab}`;
    if (!placed.has(key)) placed.set(key, finish(place(account, tab), tab));
    const owner = aeOf(account.owner);
    out[tab].push(Object.assign(placed.get(key), { owner, team: `${owner} + ${GROWTH[owner]}`, yearly: tab === 'customers' ? deal.value : undefined }));
  }
  return out;
}
// Its signals fit what data.js says about it. SAMPLE DATA: open roles and funding rounds, which need no visit from them.
function place(account, tab) {
  const r = rng(`timing-${account.name}`);
  const a = { name: account.name, stage: TABS[tab].stages[0], points: 0, hot: false, drop: 0, industry: account.area, size: sizeOf(account), account, signals: [] };
  const seen = (what, days, more) => a.signals.push({ what, h: days * DAY, strength: STRENGTH[what] + Math.floor(r() * 7) - 3, ...detailOf(what, r, docsOf(account.area)), ...more });
  const days = () => 1 + Math.floor(r() ** 1.6 * 14);
  if (tab === 'customers') { seen([USERS, EVALS, SPIKE][Math.floor(r() * 3)], days()); a.points = 3 + Math.floor(r() * 7); }
  if (account.apiKey !== undefined) seen(API_KEY, account.apiKey, { detail: 'first key' });
  if (account.visits) seen(VISIT, Math.max(1, Math.round((Date.now() - account.lastVisit) / 864e5)), { detail: `${account.highIntent ? 'pricing page' : 'blog'}, ${account.visits} ${account.visits === 1 ? 'visit' : 'visits'}` });
  if (account.kind === 'quiet' && r() < 0.6) { seen(DROP, days(), { watch: true }); a.drop = a.signals.at(-1).drop; a.points = 2 + Math.floor(r() * 8); }
  if (account.people.length && r() < (a.signals.length ? 0.3 : 0.45)) {
    const round = r() < 0.7 ? '' : roundOf(a.name, a.size); // the one for its company stage on Activity Mapping
    seen(round ? FUNDING : HIRING, days(), round && { detail: `${round} announced` });
  }
  a.signals.sort((x, y) => x.h - y.h);
  if (account.apiKey !== undefined) a.points = Math.max(a.points, 2);
  a.hot = a.signals.some((s) => [SPIKE, API_KEY].includes(s.what)) || account.highIntent > 0;
  return a;
}

// Companies added on the Pricing Calculator, and the ones pulled on Enrichment (pullCompanies.js). For the first we only know their
// names, so nothing about them is made up. The others have what was pulled: their industry, size, website and maybe a person.
const typed = new Map();
const addedAccounts = () => (load().addedCompanies || []).map((name, i) => {
  const pulled = load().pulled?.[name];
  if (!typed.has(name)) typed.set(name, finish({ name, stage: 'Target', owner: '', points: 0, hot: false, drop: 0, industry: pulled?.area || 'Industry not known', size: pulled?.employees || 0, signals: [], added: true, pulled }, 'target'));
  typed.get(name).slug ||= `added-${i + 1}`; // a name without any letters from a to z
  return typed.get(name);
});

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
  [API_KEY]: '{owner} is asking what they plan to build, and {growth} is sending the API guide.',
  [EVALS]: '{growth} is offering to go through the results with them.',
  [USERS]: '{owner} is finding out who leads the project.',
  [BACK]: '{owner} is asking what brought them back.',
  [HIRING]: '{owner} is reaching out to the hiring manager.',
  [FUNDING]: '{owner} is congratulating them and asking about their plans.',
  [RETURNED]: '{owner} is picking the conversation back up.',
};
// The plan a company is on, or would be: the one in Growth Operations or on the target list, or else the one for its size.
export const planOf = (a) => a.client?.plan || (a.account && a.customer ? fitOf(a.account).key : planFor(a.size));
export const planFor = (size) => (size > 200 ? 'enterprise' : size > 10 ? 'growth' : 'payg');

// Deals, calls and the Slack summary. Days are before now.
export function detailsOf(a) {
  const r = rng(`timing-page-${a.name}`);
  const int = (x, y) => x + Math.floor(r() * (y - x + 1));
  const fill = (s) => s.replace('{docs}', docsOf(a.industry)).replace('{owner}', a.owner).replace('{growth}', GROWTH[a.owner]);
  const [main] = a.signals;
  // The same deals as on Mission Control. A customer whose renewal is far away has none open.
  const deals = a.deal ? [a.deal] : customerDealsAt(a.name);
  const said = CALLS[a.tab] || [];
  // The last call is the last time anything moved on the deal.
  let at = deals.length ? Math.min(...deals.map((d) => d.stale)) - 4 : (main?.h || 0) / DAY;
  const calls = a.calls || said.slice(said.length > 1 ? int(0, 2) : 0).map(([type, text], i) => {
    at += i || !deals.length ? int(4, 18) : 4;
    return [at, type, fill(text), i === 0 && (a.trend === 'down' || a.tab === 'nurture') ? 'stalled' : 'positive advancing'];
  });
  const slack = a.slack || (a.owner && main?.h <= 14 * DAY ? `${main.what[0].toUpperCase()}${main.what.slice(1)}: ${main.detail}. ${fill(NEXT[main.what] || '')}` : '');
  return { deals, calls, slack };
}
