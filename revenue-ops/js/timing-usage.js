import { BACK, DROP, RETURNED, SPIKE, VISIT, planOf } from './timing-data.js';
import { CREDIT_PRICE, PRICING, commitmentOf, creditPriceOf, creditText, firstWorkspaces, priceOf } from './assumptions.js';
import { PLAN_NAMES } from './customer-list.js';
import { DAY, dateOf, day, head, list } from '../../js/accountPage.js';
import { rng } from '../../js/rng.js';

// Billing, usage history and website visits on a Timing Engine account page. SAMPLE DATA: made to fit the account's
// signals, so a company whose usage doubled shows it doubling. Replace with Orb, PostHog and RB2B data once connected.
const WEEKS = 12;
const TALLEST = 100; // the height of the biggest bar, in pixels
const FREE = 10000; // credits every company gets before it pays
const int = (n) => Math.round(n).toLocaleString('en-US');
const dollars = (n) => `$${int(n)}`;
const short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 9950 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n)));
const sum = (l) => l.reduce((x, y) => x + y, 0);

// Credits used in each of the last 12 weeks, oldest first.
function weeksOf(a, yearly, plan) {
  if (a.signup) {
    const { tests, credits } = a.signup;
    const month = tests.filter((t) => t.h < 30 * DAY).length;
    return Array.from({ length: WEEKS }, (_, i) => {
      const ago = WEEKS - 1 - i;
      return Math.round(tests.filter((t) => Math.floor(t.h / (7 * DAY)) === ago).length * (month ? credits / month : 200));
    });
  }
  const r = rng(`usage-${a.name}`);
  // A customer uses about what it pays for. Everyone else is testing, and the testing score says how much.
  const base = a.customer ? yearly / creditPriceOf(plan) / 52 : a.points * 160;
  const started = a.customer ? WEEKS : 3 + Math.floor(r() * 5);
  const weeks = Array.from({ length: WEEKS }, (_, i) => (i < WEEKS - started ? 0 : base * (0.85 + r() * 0.3)));
  const main = a.signals.find((s) => [SPIKE, DROP, BACK].includes(s.what)) || a.signals[0];
  if (!main) return a.customer ? weeks.map(Math.round) : weeks.map(() => 0); // nothing happened there lately
  const at = WEEKS - 1 - Math.floor(main.h / (7 * DAY)); // the week it happened in
  // Someone whose last signal is older than this chart has not used Extend since.
  if (at < 0) return weeks.map(() => 0);
  if (main.what === SPIKE) {
    const times = Number(main.detail.match(/([\d.]+)x/)?.[1] || 2);
    weeks[at - 1] = Math.max(weeks[at - 1], base * 0.9);
    for (let i = at; i < WEEKS; i++) weeks[i] = weeks[at - 1] * times;
  }
  if (main.what === DROP) {
    weeks[at - 1] = Math.max(weeks[at - 1], base * 0.9);
    for (let i = at; i < WEEKS; i++) weeks[i] = weeks[at - 1] * (1 - a.drop / 100);
  }
  if (main.what === BACK) {
    const quiet = Math.ceil(Number(main.detail.match(/(\d+)/)[1]) / 7);
    for (let i = at - 1; i >= Math.max(0, at - quiet); i--) weeks[i] = 0;
    for (let i = 0; i < at - quiet; i++) weeks[i] = weeks[i] || base * 0.8;
    for (let i = at; i < WEEKS; i++) weeks[i] = weeks[i] || base * 0.7;
  }
  return weeks.map(Math.round);
}

// Each visit to our website, newest first: hours ago, and the page.
function visitsOf(a) {
  const r = rng(`visits-${a.name}`);
  const PAGES = ['Home page', 'Extract API docs', 'Customer stories', 'Extend Verify page', 'Blog'];
  const pages = (text) => (/docs \+ pricing/.test(text) ? ['Pricing page', 'Docs'] : /pricing/.test(text) ? ['Pricing page'] : /blog/.test(text) ? ['Blog'] : [PAGES[Math.floor(r() * PAGES.length)]]);
  const visits = [];
  const add = (h, n, text) => {
    const seen = pages(text);
    let at = h;
    for (let i = 0; i < n; i++) { visits.push({ h: at, page: seen[i % seen.length] }); at += 2 + r() * 40; }
  };
  const signal = a.signals.find((s) => s.what === VISIT);
  const returned = a.signals.find((s) => s.what === RETURNED);
  if (signal) add(signal.h, Number(signal.detail.match(/(\d+) visit/)?.[1] || 1), signal.detail);
  else if (returned) add(returned.h, 1, 'pricing page');
  // The lead profile says how many visits these companies made in the last 30 days.
  else if (a.account?.visits) add(Math.max(1, (Date.now() - a.account.lastVisit) / 36e5), a.account.visits, a.account.highIntent ? 'pricing page' : 'blog');
  if (!returned && !a.signup && (a.customer || a.deal) && r() < 0.6) add((35 + r() * 30) * DAY, 1 + Math.floor(r() * 2), 'other');
  return visits;
}

// The plan a company is on now, by its key in customer-list.js. A customer is on the one for its size. Anyone else who has
// used credits is on Pay As You Go, and '' is a company that has not used any. Mission Control shows it too.
export const currentPlan = (a, weeks) => (a.customer ? planOf(a) : a.signup || (weeks || weeksOf(a, 0, 'payg')).some(Boolean) ? 'payg' : '');

// What a company in the PLG Inbox used in the last 30 days.
function signupUse(s) {
  if (!s.credits) return 'No credits used';
  return `${int(s.credits)} credits (${dollars(s.credits * CREDIT_PRICE)})${s.surge ? `, up ${(s.week / s.weekBefore).toFixed(1)}x from last week` : ''}`;
}

export function usageOf(a, deals) {
  const plan = planOf(a);
  const renewal = deals.find((d) => d.kind === 'Renewal');
  const yearly = renewal?.acv || a.client?.expected || a.yearly || firstWorkspaces(a.size) * priceOf(plan) * 12;
  const weeks = weeksOf(a, yearly, plan);
  const [before, now] = weeks.slice(-2);
  const month = sum(weeks.slice(-4)), all = sum(weeks);
  const change = !now && !before ? 'None in the last two weeks' : !before ? 'None the week before' : now >= before * 1.95 ? `Up ${(now / before).toFixed(1)}x from the week before`
    : Math.abs(now / before - 1) < 0.05 ? 'About the same as the week before' : `${now > before ? 'Up' : 'Down'} ${Math.round(Math.abs(now / before - 1) * 100)}% from the week before`;
  const invoice = new Date(); invoice.setDate(1);
  const paid = Math.max(0, all - FREE);
  const billing = a.signup ? [['Plan', PLAN_NAMES.payg], ['Last 30 days', signupUse(a.signup)]]
    : a.customer ? [
      ['Plan', PLAN_NAMES[plan]], ['Price per credit', `${creditText(plan)}${PRICING[plan].most ? `, ${PRICING[plan].most}% off the public price` : ''}`],
      ['Last 4 weeks', `${int(month)} credits, ${dollars(month * creditPriceOf(plan))}`], ['Last invoice', `${dollars(yearly / 12)}, paid ${day(invoice)}`],
      ['Minimum commitment', commitmentOf(plan)], ...(renewal ? [['Renews', `${renewal.close.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}, ${dollars(renewal.acv)} a year`]] : []),
    ] : [
      ['Plan', PLAN_NAMES[currentPlan(a, weeks)] || 'None yet'], ['Last 4 weeks', all ? `${int(month)} credits` : 'No credits used'],
      ['Free credits', all >= FREE ? 'All 10,000 used' : `${int(all)} of 10,000 used`], ['Paid so far', dollars(paid * creditPriceOf('payg'))],
    ];
  return { weeks, change, now, month, billing, visits: visitsOf(a) };
}

export function usageSections({ weeks, change, now, billing, visits }) {
  const most = Math.max(...weeks), recent = visits.filter((v) => v.h <= 30 * DAY).length;
  const label = (i) => day(dateOf((WEEKS - i) * 7 * DAY - DAY)); // the first day of that week
  return `
      ${head('Billing', 'Orb')}
      <div class="plg-list"><dl class="tm-facts">${billing.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>

      ${head('Usage history', `last ${WEEKS} weeks`)}
      ${most ? `<div class="plg-list tm-usage">
        <p><b>${int(now)} credits</b> in the last 7 days. ${change}.</p>
        <ol>${weeks.map((n, i) => `<li title="Week of ${label(i)}: ${int(n)} credits"><div><b>${n ? short(n) : '0'}</b><i class="${i === WEEKS - 1 ? 'now' : ''}" style="height:${Math.round((n / most) * TALLEST)}px"></i></div><span>${label(i)}</span></li>`).join('')}</ol>
      </div>` : list([], `They have not used any credits in the last ${WEEKS} weeks.`)}

      ${head('Website visits', `${recent} in 30d`)}
      ${list(visits.map((v) => `<div class="plg-item"><time>${day(dateOf(v.h))}</time><p>${v.page}</p></div>`), 'Nobody from this company has visited lately.')}`;
}
