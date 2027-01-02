import { ACCOUNTS } from './data.js';
import { blue } from './blues.js';
import { allDeals } from './deals.js';
import { LAST, history } from './history.js';
import { STRONG, icpFit } from './icp.js';
import { allMeetings } from './meetings.js';
import { dayNumber } from './period.js';
import { pipelineOf } from './pipelineStatus.js';
import { companies, yearlyPrice } from './salesPivot.js';
import { load } from './store.js';

// Market Analysis, at the top of Activity Mapping: how big each industry is, how much of it we have reached, how those companies
// engage with us, and where we could reach more. The Analysis Table below it is what we are doing now.

// ASSUMPTIONS, NOT RESEARCH: how many companies each industry has in all, how many of them we think we can reach, who the ideal customer is,
// and the documents they need read. They are placeholders until we have real market numbers. Edit them here.
const MARKET = {
  'Business software': [14000, 5200, 'Software companies with customers who upload documents', 'Invoices, contracts, and forms'],
  'Developer tools': [3600, 1400, 'Platforms adding document features for developers', 'PDFs and technical files'],
  Fintech: [5200, 1900, 'Lenders, payment companies, and banking platforms', 'Bank statements, pay stubs, and IDs'],
  'Data and AI': [3000, 1300, 'Teams building AI agents and search on documents', 'PDFs, reports, and scanned pages'],
  Cybersecurity: [3400, 1100, 'Compliance and identity verification companies', 'IDs, certificates, and security reports'],
  Insurance: [6800, 2600, 'Insurers and brokers that handle claims in house', 'Claims, policies, and loss reports'],
  'Health tech': [4200, 1500, 'Patient intake, billing, and records platforms', 'Medical records and insurance cards'],
  'HR tech': [2400, 900, 'Hiring, payroll, and benefits platforms', 'Resumes, tax forms, and IDs'],
  Logistics: [6000, 2200, 'Freight brokers, carriers, and customs platforms', 'Bills of lading and customs forms'],
  'Legal tech': [1700, 600, 'Contract review and case management platforms', 'Contracts and court filings'],
  'Real estate': [8500, 3000, 'Mortgage, title, and property management companies', 'Deeds, leases, and closing packages'],
  'Accounting and tax': [9800, 3400, 'Accounting platforms and firms with many clients', 'Receipts, invoices, and tax forms'],
  Healthcare: [11500, 3800, 'Clinic groups, labs, and billing companies', 'Referrals, claims, and lab results'],
};

const DAYS = 90;
// The ways a company engages with us, and what to do more of where it works best.
const TYPES = [
  ['visits', 'Website visits', 'landing pages for this industry'],
  ['searches', 'Searches for us', 'Google Ads and SEO'],
  ['social', 'Social media', 'posts on LinkedIn and X'],
  ['coldCalls', 'Calls answered', 'cold calls'],
  ['meetings', 'First meetings', 'demos on their own documents'],
];
// What to do in an industry, by how much companies there engage and how many of them we have reached, compared to all industries.
const ADVICE = {
  more: ['Reach more', 'teal', (how) => `They engage more than average, and we have reached a smaller share of them. Add companies, starting with ${how}.`],
  keep: ['Keep going', 'grey', (how) => `They engage more than average, and we have reached a larger share of them. Keep adding companies with ${how}.`],
  test: ['Test first', 'outline', (how) => `They engage less than average, and we have reached a smaller share of them. Try a small campaign with ${how}.`],
  message: ['Change the message', 'bad', () => 'They engage less than average, even though we have reached a larger share of them. Fix the message before adding companies.'],
};
const ORDER = Object.keys(ADVICE);

const int = (v) => Math.round(v).toLocaleString('en-US');
const money = (v) => (v >= 999.5e6 ? `$${(v / 1e9).toFixed(1)}B` : v >= 999500 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1000)}K`);
const pct = (v) => `${(v * 100).toFixed(1)}%`;
const sum = (list, of) => list.reduce((n, x) => n + of(x), 0);

function industries() {
  const from = dayNumber(LAST) - DAYS + 1, all = companies(), mem = load();
  const deals = new Map(allDeals(mem).map((d) => [d.a, d]));
  const met = new Map();
  allMeetings(mem).forEach((m) => { if (m.account && m.type === 'discovery' && m.day >= from) met.set(m.account, (met.get(m.account) || 0) + 1); });
  const events = new Map(history().map((h) => [h.account, h.events.filter((e) => e.day >= from)]));
  const rows = Object.entries(MARKET).map(([name, [market, reachable, who, documents]]) => ({ name, market, reachable, who, documents, listed: 0, strong: 0, fit: 0, worth: 0, reached: 0, engaging: 0, n: Object.fromEntries(TYPES.map(([k]) => [k, 0])) }));
  const byName = new Map(rows.map((r) => [r.name, r]));
  ACCOUNTS.forEach((a, i) => {
    const r = byName.get(a.area);
    const mine = Object.fromEntries(TYPES.map(([k]) => [k, k === 'meetings' ? met.get(a) || 0 : events.get(a).filter((e) => e.what === k).length]));
    // Engaging: they did at least one of these, and it was enough to make them Aware or warmer, as in the Analysis Table.
    const engages = a.stage !== 'Unaware' && TYPES.some(([k]) => mine[k]);
    const fit = icpFit(a.name);
    r.fit += fit.score;
    if (fit.score >= STRONG) r.strong += 1;
    r.listed += 1;
    r.worth += yearlyPrice(a, all[i]);
    if (engages) { r.engaging += 1; TYPES.forEach(([k]) => { r.n[k] += mine[k]; }); }
    // Reached: every company that is not at No outreach done on Mission Control.
    if (pipelineOf(a, deals.get(a), mem) !== 'untouched') r.reached += 1;
  });
  rows.forEach((r) => { r.acv = r.worth / r.listed; r.tam = r.market * r.acv; r.left = r.reachable - r.reached; r.total = sum(TYPES, ([k]) => r.n[k]); });
  const all_ = { name: 'All industries', n: Object.fromEntries(TYPES.map(([k]) => [k, sum(rows, (r) => r.n[k])])) };
  for (const k of ['market', 'reachable', 'listed', 'strong', 'fit', 'worth', 'reached', 'engaging', 'tam', 'left', 'total']) all_[k] = sum(rows, (r) => r[k]);
  all_.acv = all_.tam / all_.market;
  for (const r of [...rows, all_]) { r.rate = Object.fromEntries(TYPES.map(([k]) => [k, (r.n[k] / r.listed) * 10])); r.each = (r.total / r.listed) * 10; }
  rows.forEach((r) => {
    r.best = TYPES.reduce((a, b) => (r.rate[b[0]] / all_.rate[b[0]] > r.rate[a[0]] / all_.rate[a[0]] ? b : a));
    const warm = r.each >= all_.each, wide = r.reached / r.reachable >= all_.reached / all_.reachable;
    r.advice = warm ? (wide ? 'keep' : 'more') : wide ? 'message' : 'test';
  });
  return { rows, all: all_ };
}

export function marketHtml() {
  const { rows, all } = industries();
  const warmest = [...rows].sort((a, b) => b.each - a.each);
  const next = [...rows].sort((a, b) => ORDER.indexOf(a.advice) - ORDER.indexOf(b.advice) || b.left * b.acv - a.left * a.acv);
  const widest = Math.max(...rows.map((r) => r.reached / r.market));
  const ends = Object.fromEntries(TYPES.map(([k]) => { const v = rows.map((r) => r.rate[k]); return [k, [Math.min(...v), Math.max(...v)]]; }));
  const stat = (label, value, note) => `<div class="stat"><span>${label}</span><b>${value}</b><small>${note}</small></div>`;
  const heat = (r, k) => { const [low, high] = ends[k], { bg, text } = blue((r.rate[k] - low) / (high - low || 1)); return `<td class="r" style="background:${bg};color:${text}">${r.rate[k].toFixed(1)}</td>`; };
  const marketRow = (r, total) => `
        <tr${total ? ' class="sh-total"' : ''}><td><b>${r.name}</b></td><td class="pr-text">${total ? '' : `${r.who}<small class="ma-docs">${r.documents}</small>`}</td><td class="r"><b>${Math.round(r.fit / r.listed)}</b><small class="ma-docs nowrap">${int(r.strong)} of ${int(r.listed)} strong</small></td><td class="r">${int(r.market)}</td><td class="r">${int(r.reachable)}</td><td class="r">${money(r.acv)}</td><td class="r">${money(r.tam)}</td>
          <td class="r">${int(r.reached)}</td><td class="r"><b>${pct(r.reached / r.market)}</b></td><td class="wp-bar-col">${total ? '' : `<i class="wp-bar" style="width:${(r.reached / r.market / widest) * 100}%"></i>`}</td></tr>`;
  return `
    <section class="sh ma" aria-label="Market Analysis">
      <div class="section-head"><h2>Market Analysis</h2></div>
      <p class="section-desc">How big each industry is, how much of it we have reached, and where we could reach more. The Analysis Table below shows what we are doing now.</p>
      <div class="stat-row fn-stats">
        ${stat('Total market (TAM)', money(all.tam), `A year, from ${int(all.market)} companies`)}
        ${stat('Reached so far', pct(all.reached / all.market), `${int(all.reached)} companies. We think we can reach ${int(all.reachable)}`)}
        ${stat('Most engagement', warmest[0].name, `${warmest[0].each.toFixed(1)} for every 10 companies on our list, and ${all.each.toFixed(1)} on average`)}
        ${stat('Best place to reach more', next[0].name, `${int(next[0].left)} companies left that we can reach, worth ${money(next[0].left * next[0].acv)} a year`)}
      </div>

      <h3 class="h2 q-h">Market by Industry</h3>
      <p class="section-desc">The ideal customer in each industry has over 50 people, its own engineers, and many documents to process. Many companies on our list are smaller, so ICP fit is how close they come on average, out of 100.</p>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>Industry</th><th>Ideal customer (ICP)</th><th class="r">ICP fit</th><th class="r">Companies in the market</th><th class="r">We think we can reach</th><th class="r">Average ACV</th><th class="r">Total market (TAM)</th><th class="r">Reached so far</th><th class="r">Share of TAM reached</th><th class="wp-bar-col"><span class="sr">Chart</span></th></tr></thead>
        <tbody>${[...rows].sort((a, b) => b.tam - a.tam).map((r) => marketRow(r)).join('')}</tbody>
        <tfoot>${marketRow(all, true)}</tfoot></table></div>

      <h3 class="h2 q-h">Engagement by Industry</h3>
      <p class="section-desc">Where we get the most engagement and what type it is, in the last ${DAYS} days. The types are how many we got for every 10 companies on our list, so big and small industries compare fairly.</p>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>Industry</th><th class="r">Companies engaging</th><th class="r">Share of our list</th>${TYPES.map(([, name]) => `<th class="r">${name}</th>`).join('')}<th class="r">All types</th><th>Stands out for</th></tr></thead>
        <tbody>${warmest.map((r) => `<tr><td><b>${r.name}</b></td><td class="r">${int(r.engaging)}</td><td class="r">${Math.round((r.engaging / r.listed) * 100)}%</td>${TYPES.map(([k]) => heat(r, k)).join('')}<td class="r"><b>${r.each.toFixed(1)}</b></td><td>${r.best[1]}</td></tr>`).join('')}</tbody>
        <tfoot><tr class="sh-total"><td><b>${all.name}</b></td><td class="r">${int(all.engaging)}</td><td class="r">${Math.round((all.engaging / all.listed) * 100)}%</td>${TYPES.map(([k]) => `<td class="r">${all.rate[k].toFixed(1)}</td>`).join('')}<td class="r"><b>${all.each.toFixed(1)}</b></td><td></td></tr></tfoot></table></div>

      <h3 class="h2 q-h">Where We Could Reach More</h3>
      <p class="section-desc">What to do next in each industry, the best places to add companies first.</p>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>Industry</th><th>Next step</th><th class="r">Reached, of those we can</th><th class="r">Left to reach</th><th class="r">Worth a year</th><th>What to do</th></tr></thead>
        <tbody>${next.map((r) => { const [label, color, text] = ADVICE[r.advice]; return `<tr><td><b>${r.name}</b></td><td><span class="chip ${color} tiny nowrap">${label}</span></td><td class="r">${pct(r.reached / r.reachable)}</td><td class="r">${int(r.left)}</td><td class="r">${money(r.left * r.acv)}</td><td class="pr-text ma-do">${text(r.best[2])}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="mx-foot">Sample data. The companies in each market and how many we can reach are placeholders, not research. TAM is the companies in the market times the average ACV, which is what the companies on our target list would pay us in a year. Our list is the ${int(all.listed)} companies in the Analysis Table. A strong fit scores ${STRONG} or more, and industries that handle many documents score higher. Reached is every company except the ones at “No outreach done” on Mission Control. Engaging means they are Aware, Engaged or Hot, and did at least one of these in the last ${DAYS} days. “Stands out for” is the type that is furthest above the average for all industries. A darker blue is a higher number in its column.</p>
    </section>`;
}
