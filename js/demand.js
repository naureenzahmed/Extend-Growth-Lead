import { ACCOUNTS, TODAY, isoDate } from './data.js';
import { SIGNED, WON, statusOf } from './accountStatus.js';
import { allDeals, yearlyPrice } from './deals.js';
import { history } from './history.js';
import { allMeetings, lostAt, pathOf } from './meetings.js';
import { dayNumber } from './period.js';
import { HEARD_FROM_US, SIGNUPS } from './plgData.js';
import { rng } from './rng.js';
import { OUTBOUND, companies } from './salesPivot.js';
import { dateOf } from './accountPage.js';
import { localIso } from './queueDialogs.js';
import { load } from './store.js';

// What marketing brings in, counted from the same records as Sales Operations, so Marketing Performance and Mission Control always agree:
//   visits     the website visits on Online Engagement and on each company's lead profile
//   signups    the companies that signed up by themselves, in the PLG Inbox and the Timing Engine
//   keys       the API keys they created, and the ones on deals in Mission Control
//   demos      first meetings a company asked for, instead of one we earned with our own outreach
//   customers  the closed won deals on Mission Control, and the clients in Growth Operations
//   pipeline   the first-year value of the deals on Mission Control, on the day each one started
//   lost       the same for past deals that were lost since, so earlier quarters are not missing them
// Everything is { company, day, marketing }, where marketing is false when our own calls, emails or LinkedIn messages earned it.
export const LAST_DAY = dayNumber(isoDate(TODAY));
const fromMarketing = (source) => !OUTBOUND.includes(source);
const dayAt = (hours) => dayNumber(localIso(dateOf(hours)));

// How a company that signed up heard about us, and the group each thing that earns a meeting belongs to.
export const HEARD = ['LinkedIn', 'X', 'Google', 'Claude', 'Events', 'Referrals', ...HEARD_FROM_US, 'Other', 'Did not say'];
const GROUP = { 'Google Ads': 'Google', 'SEO / organic': 'Google', Events: 'Events', 'Partner referral': 'Referrals', 'Customer referral': 'Referrals' };
// SAMPLE DATA: which of the two a meeting earned by social media came from.
const heardOf = (m) => (m.source === 'Social media' ? (rng(`heard-${m.company}`)() < 0.6 ? 'LinkedIn' : 'X') : GROUP[m.source] || 'Did not say');

export function demand() {
  const mem = load();
  const deals = allDeals(mem).filter((d) => d.status).map((d) => ({ ...d, company: d.a.name, path: pathOf(d.status, LAST_DAY - d.days, d.a.name) }));
  return {
    visits: history().flatMap(({ account, events }) => events.filter((e) => e.what === 'visits').map((e) => ({ company: account.name, day: e.day, marketing: true }))),
    signups: SIGNUPS.map((s) => ({ company: s.name, day: dayAt(s.signupH), marketing: !HEARD_FROM_US.includes(s.heard), heard: s.heard || 'Did not say', qualified: ['High', 'Medium'].includes(s.score) })),
    keys: [
      ...SIGNUPS.filter((s) => s.keyH !== undefined).map((s) => ({ company: s.name, day: dayAt(s.keyH), marketing: !HEARD_FROM_US.includes(s.heard) })),
      ...ACCOUNTS.filter((a) => a.apiKey !== undefined).map((a) => ({ company: a.name, day: LAST_DAY - a.apiKey, marketing: fromMarketing(pathOf(SIGNED, LAST_DAY, a.name).source) })),
    ],
    demos: allMeetings(mem).filter((m) => m.type === 'discovery' && fromMarketing(m.source)).map((m) => ({ company: m.company, day: m.day, marketing: true, heard: heardOf(m) })),
    customers: [
      ...deals.filter((d) => WON.includes(d.status)).map((d) => ({ company: d.company, day: d.path.dayOf(SIGNED), marketing: fromMarketing(d.path.source) })),
      ...allMeetings(mem).filter((m) => m.type === 'discovery' && !m.account).map((m) => ({ company: m.company, day: pathOf('Onboarding', m.last, m.company).dayOf(SIGNED), marketing: fromMarketing(m.source) })),
    ],
    pipeline: deals.map((d) => ({ company: d.company, day: d.path.days[0], value: d.value, marketing: fromMarketing(d.path.source) })),
    lost: ACCOUNTS.flatMap((a, i) => {
      const past = a.history && !statusOf(a, mem) && lostAt(a);
      if (!past) return [];
      const { source, days } = pathOf(past.stage, past.day, a.name);
      return [{ company: a.name, day: days[0], value: Math.round(yearlyPrice(a, companies()[i])), marketing: fromMarketing(source) }];
    }),
  };
}

export const between = (list, from, to) => list.filter((x) => x.day >= from && x.day <= to);
// SAMPLE DATA: signups and API keys have a record for each company for only about the last 100 days. A month from before that
// gets a made-up total here, growing towards today's numbers, for the 12-month chart. back is how many months ago it was.
const EARLIER = { signups: 118, keys: 33 };
export function monthTotal(kind, list, { from, to }, back) {
  const kept = between(list, from, to).length;
  if (!EARLIER[kind] || from >= Math.min(...list.map((x) => x.day))) return kept;
  return Math.max(kept, Math.round(EARLIER[kind] * (1 - back * 0.055) * (0.92 + rng(`earlier-${kind}-${dateOf((LAST_DAY - from) * 24).toISOString().slice(0, 7)}`)() * 0.16)));
}
export const ours = (list) => list.filter((x) => x.marketing);
// The first day of this quarter, as a day number.
export const quarterStart = (d = TODAY) => dayNumber(localIso(new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1)));
