// SAMPLE DATA for the PLG Inbox: made-up companies that signed up by themselves. Replace with PostHog and HubSpot data once connected.
// Everything on the inbox and on the account page is worked out from what is here, so the two always agree.
import { rng } from './rng.js';
import { load } from './store.js';
import { ACCOUNT_OWNERS, ENGINEER_OF } from './team.js';
import { anonName } from './names.js';
import { DAY, dateOf } from './accountPage.js';

export const SCORES = ['High', 'Medium', 'Check', 'Low', 'Not a fit'];
export const OWNERS = ACCOUNT_OWNERS.map((ae) => `${ae} + ${ENGINEER_OF[ae]}`); // the account owner, then the forward deployed engineer who works with them

// What each use case is called in a sentence, and the documents each industry works with.
const DOING = { extract: 'extracting data from', parse: 'parsing', classify: 'classifying', split: 'splitting', verify: 'verifying' };
const USES = Object.keys(DOING);
const CARES = ['accuracy', 'latency', 'cost efficiency', 'complex layouts', 'long tables'];
const STARTS = ['AI-assisted code', 'API', 'Dashboard'];
const HEARD = ['LinkedIn', 'X', 'Google', 'Claude', 'Other'];
// The other ways are our own outreach, so marketing did not earn those signups. Each one is also how to say it in a sentence.
const REACHED = { 'Cold call': 'a cold call', 'LinkedIn message': 'a LinkedIn message', 'Email message': 'an email message' };
export const HEARD_FROM_US = Object.keys(REACHED);
export const heardText = (heard) => REACHED[heard] || heard;
const heardBy = (name, heard) => { const r = rng(`plg-heard-${name}`); return r() < 0.35 ? HEARD_FROM_US[Math.floor(r() * HEARD_FROM_US.length)] : heard; };
export const DOCS = {
  Fintech: 'bank statements', Healthcare: 'patient intake forms', Lending: 'loan applications', Insurance: 'claims forms',
  Logistics: 'bills of lading', Software: 'vendor contracts', Design: 'client briefs', Legal: 'court filings', 'Real estate': 'lease agreements', Accounting: 'invoices',
};
const TITLES = ['Software Engineer', 'AI Product Manager', 'Data Engineer', 'Operations Lead', 'Head of Engineering', 'Solutions Engineer'];
const FOUND = ['VP of Engineering', 'Director of Document Operations', 'Chief Technology Officer'];
export const COLORS = ['#6a6de0', '#2a9a90', '#dd7430', '#9670cb', '#2f7bea', '#bd7436', '#d96c8c', '#4d8a57'];
const REQUESTS = [
  ['Feature request', 'Citations for multi-page tables'], ['Feature request', 'Confidence score for every field'], ['Feature request', 'Bulk upload from a shared drive'],
  ['Defect', 'Rotated scans lose the last column'], ['Defect', 'Handwritten dates read in the wrong order'], ['Feature request', 'Export results straight to a spreadsheet'],
];

// Tests: a run is 2 points, and trying a new feature is 6. The testing score is their total.
const POINTS = { run: 2, feature: 6 };
export const TEST_NAMES = { run: 'Test run', feature: 'Tried a new feature' };
export const COMM_NAMES = { sent: 'Email sent', opened: 'Email opened', message: 'LinkedIn message' };

const within = (list, from, to) => list.filter((e) => e.h >= from * DAY && e.h < to * DAY);

function finish(a) {
  a.points = a.tests.reduce((sum, e) => sum + POINTS[e.type], 0);
  a.temp = a.points >= 12 ? 'Hot' : a.points >= 5 ? 'Warm' : 'Cold';
  // A surge: at least twice as many tests in the last 7 days as in the 7 before, and at least 4.
  a.week = within(a.tests, 0, 7).length;
  a.weekBefore = within(a.tests, 7, 14).length;
  a.surge = a.weekBefore > 0 && a.week >= 4 && a.week >= a.weekBefore * 2;
  a.inSequence = a.comms.length > 0;
  a.slug = a.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.docs = DOCS[a.industry];
  // SAMPLE DATA: who created an API key, after signing up and before the first test. Those who start with the API all did.
  const start = a.tests.at(-1);
  if (a.keyH === undefined && start && (a.start === 'API' || (a.score === 'High' && rng(`plg-key-${a.name}`)() < 0.5))) a.keyH = (start.h + Math.max(start.h, a.signupH)) / 2;
  a.steps = [['Questionnaire', a.uses.length > 0], ['Setup', a.tests.length > 0], ['Doc uploaded', a.tests.length > 0], ['First run', a.tests.length > 0], ['API key', a.keyH !== undefined]];
  const r = rng(`plg-more-${a.name}`);
  a.credits = a.credits ?? within(a.tests, 0, 30).reduce((sum) => sum + 80 + Math.floor(r() * 400), 0);
  a.contacts = Array.from({ length: a.users }, (_, i) => ({ name: anonName(`plg-${a.name}-${i}`), title: TITLES[Math.floor(r() * TITLES.length)], how: 'Signed up' }));
  a.findable = FOUND.map((title, i) => ({ name: anonName(`plg-found-${a.name}-${i}`), title, how: 'Found with Clay' }));
  a.feedback = a.feedback || (a.tests.length && r() < 0.35 ? [{ id: `EXT-${1043 + Math.floor(r() * 400)}`, what: REQUESTS[Math.floor(r() * REQUESTS.length)] }] : []);
  a.visits = a.visits || (a.tests.length > 1 && a.lastH < 12 * DAY && r() < 0.5 ? { h: a.lastH + r() * DAY, n: 1 + Math.floor(r() * 4) } : null);
  a.signals = signalsOf(a);
  return a;
}

// What happened in the last 14 days, newest first. strength is out of 100.
function signalsOf(a) {
  const list = [];
  const add = (h, what, detail, strength) => { if (h < 14 * DAY) list.push({ h, what, detail, strength }); };
  const first = a.tests.at(-1);
  if (a.surge) add(a.lastH, 'usage spike (2x+)', 'processor runs doubled this week', 72);
  if (a.users > 1 && a.tests.length > 1) add(a.tests[1].h, 'multiple users active', `${a.users} teammates running workflows`, 64);
  if (a.keyH !== undefined) add(a.keyH, 'created API key', 'first key', 76);
  const feature = a.tests.find((e) => e.type === 'feature');
  if (feature) add(feature.h, 'created evaluation set', `${a.samples} sample documents uploaded`, 58);
  if (a.visits) add(a.visits.h, 'company website visit', `pricing page, ${a.visits.n} ${a.visits.n === 1 ? 'visit' : 'visits'}`, 41);
  if (a.quietDays) add(first.h, 'account reactivated', `back after ${a.quietDays} quiet days`, 35);
  else if (first) add(first.h, 'first test run', a.docs, 30);
  if (a.signupH !== undefined) add(a.signupH, 'signed up', `via ${heardText(a.heard) || 'the website'}`, 20);
  return list.sort((x, y) => x.h - y.h);
}

/* ---------- The first eight, written by hand ---------- */
// Tests and messages are hours ago, newest first.
const t = (type, ...hours) => hours.map((h) => ({ type, h }));
const tests = (...groups) => groups.flat().sort((x, y) => x.h - y.h);
const comm = (h, type, text) => ({ h, type, text });
const FIRST = [
  { name: 'Lumen Ledger', score: 'High', lastH: 0.25, signupH: 33.3 * DAY, quietDays: 21, users: 3, owner: OWNERS[0], industry: 'Fintech', size: 48, samples: 40,
    uses: ['extract', 'classify', 'parse'], cares: ['accuracy', 'latency'], start: 'AI-assisted code', heard: 'LinkedIn', credits: 12400, keyH: 73,
    tests: tests(t('run', 0.25, 26, 74, 101, 235, 295), t('feature', 50)), visits: { h: 78, n: 3 },
    comms: [comm(54, 'sent', 'Veerpartap replied to their onboarding email'), comm(134, 'opened', 'They opened the extraction accuracy guide'), comm(208, 'sent', 'Sydney shared the extraction accuracy guide'), comm(640, 'sent', 'Sydney sent a check-in email'), comm(742, 'opened', 'They opened the onboarding email'), comm(790, 'sent', 'Veerpartap sent the onboarding email')],
    feedback: [{ id: 'EXT-1042', what: REQUESTS[0] }], next: 'Offer a working session on table extraction accuracy while their evaluation is still running.' },
  { name: 'Pinecrest Health', score: 'Medium', lastH: 0.75, signupH: 52, users: 1, industry: 'Healthcare', size: 120, uses: ['parse'], cares: ['accuracy'], start: 'Dashboard', heard: 'Cold call', tests: tests(t('run', 0.75, 27, 49)), comms: [] },
  { name: 'Saltbox Studio', score: 'Not a fit', lastH: 3, signupH: 3, users: 1, industry: 'Design', size: 4, uses: [], cares: [], tests: [], comms: [] },
  { name: 'Harborview Lending', score: 'High', lastH: 4, signupH: 150, users: 1, owner: OWNERS[1], industry: 'Lending', size: 210, samples: 25, uses: ['classify', 'extract', 'split', 'verify'], cares: ['cost efficiency'], start: 'API', heard: 'Email message', tests: tests(t('run', 4, 30, 77, 140), t('feature', 52)), comms: [comm(28, 'opened', 'They opened the onboarding email'), comm(76, 'sent', 'Mike B. sent the onboarding email')] },
  { name: 'Fennel Labs', score: 'Check', lastH: 5, signupH: 31, users: 1, industry: 'Software', size: 9, uses: ['extract'], cares: ['long tables'], start: 'AI-assisted code', heard: 'Claude', tests: tests(t('run', 5, 29)), comms: [] },
  { name: 'Tidewater Logistics', score: 'Low', lastH: 6, signupH: 8, users: 1, industry: 'Logistics', size: 35, uses: ['parse'], cares: ['latency'], start: 'Dashboard', heard: 'LinkedIn message', tests: tests(t('run', 6)), comms: [] },
  { name: 'Copperline Insurance', score: 'High', lastH: 8, signupH: 220, users: 1, owner: OWNERS[0], industry: 'Insurance', size: 340, samples: 60, uses: ['extract', 'parse', 'classify', 'split', 'verify'], cares: ['accuracy', 'complex layouts'], start: 'API', heard: 'LinkedIn', tests: tests(t('run', 8, 55, 175, 214), t('feature', 103)), comms: [comm(32, 'message', 'Sydney sent a LinkedIn message'), comm(126, 'sent', 'Veerpartap sent the onboarding email')] },
  { name: 'Quillfeather', score: 'Medium', lastH: 9, signupH: 60, users: 1, industry: 'Legal', size: 22, uses: ['split'], cares: ['accuracy'], start: 'Dashboard', heard: 'X', tests: tests(t('run', 9, 33, 58)), comms: [] },
].map((a) => finish({ samples: 20, ...a }));

/* ---------- The rest, generated the same way on every load ---------- */
const NAMES = (() => {
  const starts = ['Fernwick', 'Brindlemoor', 'Quillow', 'Tarnside', 'Wrenfield', 'Oakmere', 'Pebblecross', 'Larkmoor', 'Dunmarrow', 'Thistledown', 'Hollowbrook', 'Saffronby', 'Mossgate', 'Kestrelby', 'Emberlyn', 'Candlewick', 'Foxhollow', 'Gorseley', 'Marshwick', 'Nettleford', 'Plumstead', 'Ravensby', 'Silverthorn', 'Umberfield'];
  const ends = [['Ledger', 'Fintech'], ['Payments', 'Fintech'], ['Health', 'Healthcare'], ['Clinics', 'Healthcare'], ['Lending', 'Lending'], ['Mortgage', 'Lending'], ['Insurance', 'Insurance'], ['Claims', 'Insurance'], ['Logistics', 'Logistics'], ['Freight', 'Logistics'], ['Labs', 'Software'], ['Systems', 'Software'], ['Legal', 'Legal'], ['Realty', 'Real estate'], ['Leasing', 'Real estate'], ['Accounting', 'Accounting'], ['Studio', 'Design']];
  const r = rng('plg-names');
  return starts.flatMap((s) => ends.map(([e, industry]) => ({ name: `${s} ${e}`, industry, at: r() }))).sort((x, y) => x.at - y.at);
})();

const RUNS = { High: [4, 7], Medium: [2, 5], Check: [1, 3], Low: [0, 1], 'Not a fit': [0, 1] };

function generate({ name, industry }, score, lastH, owner) {
  const r = rng(`plg-${name}`);
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const some = (list, n) => [...list].sort(() => r() - 0.5).slice(0, n);
  const runs = int(...RUNS[score]);
  const span = runs ? DAY * (1 + r() * 11) : 0;
  const signupH = lastH + span;
  const list = Array.from({ length: runs }, (_, i) => ({ type: 'run', h: i ? lastH + span * r() * 0.95 : lastH }));
  if (score === 'High' || (score === 'Medium' && r() < 0.25)) list.push({ type: 'feature', h: lastH + span * r() * 0.9 });
  const skipped = score === 'Not a fit' && r() < 0.6;
  const [ae, growth] = (owner || '').split(' + ');
  const sent = signupH - Math.min(4, (signupH - lastH) / 2);
  const comms = owner ? [
    comm(sent, 'sent', `${ae} sent the onboarding email`),
    ...(r() < 0.7 ? [comm(sent * 0.8, 'opened', 'They opened the onboarding email')] : []),
    ...(r() < 0.6 ? [comm(sent * 0.55, 'message', `${growth} sent a LinkedIn message`)] : []),
  ].sort((x, y) => x.h - y.h) : [];
  return finish({
    name, industry, score, lastH, signupH, owner, comms, tests: tests(list), samples: 10 * int(1, 8),
    users: score === 'High' ? int(1, 5) : runs > 1 ? int(1, 2) : 1, size: score === 'High' ? int(40, 400) : score === 'Not a fit' ? int(1, 9) : int(5, 150),
    uses: skipped ? [] : some(USES, int(1, score === 'High' ? 4 : 2)), cares: skipped ? [] : some(CARES, int(1, 2)),
    start: skipped ? '' : some(STARTS, 1)[0], heard: skipped ? '' : heardBy(name, some(HEARD, 1)[0]),
  });
}

// How many of each score there are, spread evenly over the time they cover.
function batch(counts, names, from, to, key) {
  const r = rng(`plg-batch-${key}`);
  const scores = Object.entries(counts).flatMap(([score, n]) => Array(n).fill(score)).map((score) => ({ score, at: r() })).sort((x, y) => x.at - y.at);
  let high = 0;
  return scores.map(({ score }, i) => {
    const lastH = from + ((to - from) * (i + r() * 0.8)) / scores.length;
    const owner = score === 'High' ? OWNERS[[0, 1, 4, 2, 3, 5, 6, 7, 8][high++ % 9]] : score === 'Medium' && r() < 0.35 ? OWNERS[Math.floor(r() * OWNERS.length)] : undefined;
    return generate(names[i], score, lastH, owner);
  });
}

const recent = batch({ High: 8, Medium: 45, Check: 22, Low: 40, 'Not a fit': 19 }, NAMES, 10, 30 * DAY, 'recent');
const older = batch({ High: 14, Medium: 62, Check: 40, Low: 78, 'Not a fit': 37 }, NAMES.slice(recent.length), 30 * DAY + 1, 90 * DAY, 'older');

export const SIGNUPS = [...FIRST, ...recent, ...older];
// The ones given an owner under Routing on Team Bandwidth Management, in this browser.
for (const [name, ae] of Object.entries(load().routed || {})) { const s = SIGNUPS.find((x) => x.name === name); if (s && ENGINEER_OF[ae]) s.owner = `${ae} + ${ENGINEER_OF[ae]}`; }
export const SIGNUP_BY_SLUG = new Map(SIGNUPS.map((a) => [a.slug, a]));

// Reactivation: the 18 that tested the most, then went quiet for over 30 days.
export const REACTIVATION = [...older].filter((a) => ['High', 'Medium'].includes(a.score)).sort((x, y) => y.points - x.points).slice(0, 18);

// A copy of an account keeps its color, so this goes by name.
const FIRST_COLORS = new Map(FIRST.map((a, i) => [a.name, COLORS[[0, 1, 0, 2, 3, 4, 5, 6][i]]]));
export const colorOf = (a) => (a.score === 'Not a fit' ? '#a8a29c' : FIRST_COLORS.get(a.name) || COLORS[Math.floor(rng(`plg-color-${a.name}`)() * COLORS.length)]);

const day = (h) => dateOf(h).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const COUNTS = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];

// The briefing on the account page. score is the one shown, which someone may have changed.
export function briefingOf(a, score) {
  const doing = a.uses.length ? `${DOING[a.uses[0]]} ${a.docs}` : `testing with ${a.docs}`;
  const who = a.users === 1 ? 'one person has' : `${COUNTS[a.users].toLowerCase()} teammates have`;
  const quiet = Math.floor(a.lastH / DAY);
  let summary;
  if (!a.tests.length) summary = `Signed up ${day(a.signupH)}${a.uses.length ? ` to try ${doing}` : ' and skipped the questionnaire'}. They have not run a document yet.`;
  else if (a.quietDays) summary = `Signed up ${day(a.signupH)}, then went quiet for three weeks. Since ${day(a.tests.at(-1).h)}, ${who} been ${doing}`;
  else summary = `Signed up ${day(a.signupH)}. Since then, ${who} been ${doing}, with ${a.tests.length} ${a.tests.length === 1 ? 'test' : 'tests'} so far`;
  if (a.tests.length) summary += a.surge ? ', and usage doubled this week.' : quiet > 14 ? `. Nothing has happened for ${quiet} days.` : '.';

  if (a.keyH !== undefined) summary += ` They created an API key on ${day(a.keyH)}, so they are likely building with us.`;

  let next = `Offer a working session on ${a.cares[0] || 'accuracy'} while they are still testing.`;
  if (score === 'Not a fit') next = 'No outreach needed. They can keep using the product on their own.';
  else if (!a.tests.length) next = 'Send the setup guide and offer to run their first document with them.';
  else if (quiet > 14) next = `Ask what stopped them, and offer to run their ${a.docs} again together.`;
  else if (a.next) next = a.next;
  else if (!a.owner) next = `Assign an owner, then offer a working session on ${a.cares[0] || 'accuracy'}.`;
  return { summary, next };
}
