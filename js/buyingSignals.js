// The buying signals, ranked by how close they mean a company is to buying. The Timing Engine, Mission Control, Activity Mapping and each
// company's page all use this list, and buying.js finds the signals of a company.
// ASSUMPTIONS: the order and the points. A drop in usage is not here, because it is a warning and not a reason to buy.
// engineer marks the ones engineers usually give before they buy a tool. sample marks the ones we do not track anywhere else yet.
// The other names are the ones in the Timing Engine (timing-data.js) and sla.js.
const DAY = 24;
export const PRICING_PAGE = 'visited the pricing page', SITE = 'visited another page';
export const [LIMIT, LIVE, SECURITY, INVITED, COMPARED, QUESTION, SDK, API_DOCS, STARRED] = ['hit a usage or rate limit', 'moved from testing to production', 'asked about security', 'invited a teammate', 'compared us with another tool', 'asked a technical question', 'installed the SDK or CLI', 'read the API docs', 'starred our GitHub project'];
const RANKING = [
  { what: 'asked for a demo', points: 10, why: 'They asked to talk to us', act: 'Call and book the meeting', from: 'HubSpot' },
  { what: 'created API key', points: 9, engineer: true, why: 'They are about to build with us', act: 'Ask what they are building', from: 'PostHog' },
  { what: LIMIT, points: 9, engineer: true, sample: true, why: 'They have outgrown the plan they are on', act: 'Offer the next plan', from: 'PostHog' },
  { what: LIVE, points: 8, engineer: true, sample: true, why: 'Their product now depends on us', act: 'Offer a yearly contract', from: 'PostHog' },
  { what: SECURITY, points: 8, engineer: true, sample: true, why: 'They are getting approval to buy', act: 'Send the security documents', from: 'HubSpot' },
  { what: PRICING_PAGE, points: 8, engineer: true, why: 'They are working out what it costs', act: 'Offer a price for their volume', from: 'PostHog' },
  { what: 'usage spike (2x+)', points: 7, engineer: true, why: 'They may soon need a bigger plan', act: 'Ask what is growing', from: 'PostHog' },
  { what: 'created evaluation set', points: 6, engineer: true, why: 'They are testing us on their own documents', act: 'Go through the results together', from: 'PostHog' },
  { what: INVITED, points: 6, engineer: true, sample: true, why: 'They are showing it to their team', act: 'Offer to help the team start', from: 'PostHog' },
  { what: 'multiple users active', points: 5, engineer: true, why: 'A whole team is using it', act: 'Find out who leads the project', from: 'PostHog' },
  { what: COMPARED, points: 5, engineer: true, sample: true, why: 'They are choosing between tools', act: 'Send the comparison and benchmarks', from: 'PostHog' },
  { what: QUESTION, points: 4, engineer: true, sample: true, why: 'They are working through a real setup', act: 'Have an engineer answer', from: 'HubSpot' },
  { what: SDK, points: 4, engineer: true, sample: true, why: 'They are adding us to their code', act: 'Send a code example', from: 'PostHog' },
  { what: 'account reactivated', points: 4, why: 'Something made them look again', act: 'Ask what changed', from: 'PostHog' },
  { what: 'hiring for document AI', points: 3, why: 'They have the need and a budget', act: 'Contact the hiring manager', from: 'Job posts' },
  { what: API_DOCS, points: 3, engineer: true, sample: true, why: 'They are checking if it does what they need', act: 'Send the guide for their use case', from: 'PostHog' },
  { what: 'funding round', points: 2, why: 'They have new money to spend', act: 'Congratulate them and ask about plans', from: 'Clay' },
  { what: STARRED, points: 1, engineer: true, sample: true, why: 'They want to remember us', act: 'Send something useful', from: 'GitHub' },
  { what: SITE, points: 1, why: 'They are only looking around', act: 'Send something useful', from: 'PostHog' },
];
export const RANKED = RANKING.map((x, i) => ({ ...x, rank: i + 1 }));
export const BY_NAME = new Map(RANKED.map((x) => [x.what, x]));

export const PRIORITIES = { High: 8, Medium: 4, Low: 0 }; // the fewest points for each, and Low is anything above zero
export const levelOf = (points) => Object.keys(PRIORITIES).find((k) => points >= PRIORITIES[k]);
// A signal counts in full for a week, half for the week after, a quarter until 30 days, and then not at all.
export const worth = (points, h) => (h <= 7 * DAY ? points : h <= 14 * DAY ? points / 2 : h <= 30 * DAY ? points / 4 : 0);
export const howText = `A signal counts in full for 7 days, half until 14 days, and a quarter until 30 days. High priority is ${PRIORITIES.High} points or more, and Medium is ${PRIORITIES.Medium} or more.`;

/* ---------- The filter, the same on every page: a priority, a group, or one signal ---------- */
const ENGINEER = 'engineer', ANY = 'any', NONE = 'none';
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const buyingOptions = [['', 'All buying signals'], [ANY, 'Any signal in 30 days'], ...Object.keys(PRIORITIES).map((p) => [p, `${p} priority`]), [ENGINEER, 'From engineers'], ...RANKED.map((x) => [x.what, cap(x.what)]), [NONE, 'No buying signals']];
export const buyingFits = (b, value) => !value || (value === ANY ? Boolean(b.level) : value === NONE ? !b.level : value in PRIORITIES ? b.level === value : value === ENGINEER ? b.list.some((s) => s.engineer) : b.list.some((s) => s.what === value));
export const NO_SIGNAL = 'No buying signal';
