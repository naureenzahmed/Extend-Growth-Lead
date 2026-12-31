import { DAY, agoText, head, list } from './accountPage.js';
import { companyLink } from './companyPanel.js';
import { demoSignals } from './sla.js';
import { rng } from './rng.js';
import { API_DOCS, BY_NAME, COMPARED, INVITED, LIMIT, LIVE, NO_SIGNAL, PRICING_PAGE, QUESTION, RANKED, SDK, SECURITY, SITE, STARRED, howText, levelOf, worth } from './buyingSignals.js';
import { API_KEY, EVALS, RETURNED, SPIKE, TABS, USERS, VISIT, everyAccount } from '../revenue-ops/js/timing-data.js';

// The buying signals of each company, from the ranking in buyingSignals.js, and how the pages show them.
const LOOK = { High: 'surge', Medium: 'wait', Low: '' };
const nameOf = (s) => (s.what === VISIT ? (/pricing/.test(s.detail) ? PRICING_PAGE : SITE) : s.what === RETURNED ? SITE : s.what);

// SAMPLE DATA: what engineers do before they buy that we do not track yet. Only companies that gave us another signal have any, around
// the same time as it, and only the ones already using Extend can hit a limit, go to production, invite someone or install anything.
const made = new Map();
function engineerSignals(a) {
  if (made.has(a.name)) return made.get(a.name);
  const out = [], r = rng(`engineer-signals-${a.name}`);
  if (a.signals.length && a.account?.offering !== 'partner') {
    const has = (...list) => a.signals.some((s) => list.includes(s.what));
    const uses = a.customer || has(API_KEY, SPIKE, EVALS, USERS), drops = a.trend === 'down';
    const first = Math.min(...a.signals.map((s) => s.h)), key = a.signals.find((s) => s.what === API_KEY)?.h ?? Infinity;
    const chance = { [LIMIT]: uses && !drops ? 0.08 : 0, [LIVE]: uses && !drops ? 0.07 : 0, [SECURITY]: 0.05, [INVITED]: uses ? 0.12 : 0, [COMPARED]: has(VISIT) ? 0.12 : 0.02, [QUESTION]: uses ? 0.1 : 0, [SDK]: uses ? 0.16 : 0, [API_DOCS]: uses || has(VISIT) ? 0.25 : 0.04, [STARRED]: 0.07 };
    for (const [what, likely] of Object.entries(chance)) { const yes = r() < likely, at = r(); if (yes) out.push({ what, detail: '', h: first + at * (Math.min(first + 8 * DAY, key) - first) }); }
  }
  made.set(a.name, out);
  return out;
}

// How ready a company is to buy: { points, level, list }, with its signals from the last 30 days, the one worth the most first. A signal counts once.
export function buyingOf(a) {
  const best = new Map();
  for (const s of [...a.signals, ...(demoSignals().get(a.name) || []), ...engineerSignals(a)]) {
    const known = BY_NAME.get(nameOf(s)), points = known ? worth(known.points, s.h) : 0;
    if (points > (best.get(known?.what)?.points || 0)) best.set(known.what, { ...known, h: s.h, points });
  }
  const list = [...best.values()].sort((x, y) => y.points - x.points || x.rank - y.rank);
  const points = list.reduce((n, s) => n + s.points, 0);
  return { points, list, level: points ? levelOf(points) : '' };
}
export const byBuying = (x, y) => y.points - x.points || (x.list[0]?.rank || 99) - (y.list[0]?.rank || 99) || (x.list[0]?.h || 0) - (y.list[0]?.h || 0);
const pointsText = (n) => String(Number(n.toFixed(2)));
const levelChip = (level, text = level) => `<span class="plg-chip ${LOOK[level]}">${text}</span>`;
// The strongest signal, how many more there are, and the priority.
export const buyingCell = (b) => (b.level ? `${levelChip(b.level)}<small title="${b.list.map((s) => s.what).join(', ')}">${b.list[0].what}${b.list.length > 1 ? `, +${b.list.length - 1} more` : ''}</small>` : '<span class="mc-none">None</span>');
export const buyingText = (b) => b.list.map((s) => s.what).join(', ');

// rows are { name, owner, b, more }, where more is the last column. They come ranked.
export const rankTable = (rows, last, none) => `
        <div class="table-wrap"><table class="data by-table">
          <thead><tr><th class="r">Rank</th><th>Company</th><th>Owner</th><th>Priority</th><th>Buying signals</th><th class="r">Points</th><th>Latest</th><th>${last}</th><th>What to do</th></tr></thead>
          <tbody>${rows.map(({ name, owner, b, more }, i) => `<tr><td class="r">${i + 1}</td><td><b>${companyLink(name)}</b></td><td>${owner || 'Unassigned'}</td><td>${levelChip(b.level)}</td><td class="by-list">${buyingText(b)}</td><td class="r"><b>${pointsText(b.points)}</b></td><td class="nowrap">${agoText(Math.min(...b.list.map((s) => s.h)))}</td><td>${more}</td><td>${b.list[0].act}</td></tr>`).join('') || `<tr><td colspan="9">${none}</td></tr>`}</tbody></table></div>`;

const SHOWN = 10;
// The two sections on the Timing Engine: at the top, the companies with the most points, and at the bottom of the page, what each signal is worth.
const ranked = () => everyAccount().map((a) => ({ a, name: a.name, owner: a.owner, more: TABS[a.tab].name, b: buyingOf(a) })).filter((x) => x.b.level).sort((x, y) => byBuying(x.b, y.b));
export function readyHtml() {
  const all = ranked();
  return `
      <h2 class="h2 pg-h">Most Ready to Buy</h2>
      <p class="section-desc">The companies with the strongest buying signals, and what to do about each one.</p>
      ${rankTable(all.slice(0, SHOWN), 'Group', 'No buying signals in the last 30 days.')}
      <p class="mx-foot">Sample data. A company’s points are added up from its signals. Showing the top ${SHOWN} of ${all.length.toLocaleString('en-US')} companies. To see the others, use the Buying signals sort or filter in Who to contact. What each signal is worth is in <a href="#sales-timing-buying-signals">Buying Signals</a>, at the bottom of the page.</p>`;
}
export function signalsHtml() {
  const all = ranked();
  const showing = (what) => all.filter((x) => x.b.list.some((s) => s.what === what)).length;
  return `
      <h2 class="h2 pg-h">Buying Signals</h2>
      <p class="section-desc">Everything that tells us a company is ready to buy, strongest first, including what engineers usually do before they buy a tool.</p>
      <div class="table-wrap"><table class="data by-table">
        <thead><tr><th class="r">Rank</th><th>Buying signal</th><th>Priority</th><th class="r">Points</th><th>Why it matters</th><th>What to do</th><th>Usually from</th><th>Where we would see it</th><th class="r">Companies in 30 days</th></tr></thead>
        <tbody>${RANKED.map((x) => `<tr><td class="r">${x.rank}</td><td><b class="by-what">${x.what}</b></td><td>${levelChip(levelOf(x.points))}</td><td class="r">${x.points}</td><td>${x.why}</td><td>${x.act}</td><td>${x.engineer ? '<span class="plg-chip key">Engineers</span>' : 'Anyone'}</td><td>${x.from}</td><td class="r">${showing(x.what).toLocaleString('en-US')}</td></tr>`).join('')}</tbody></table></div>
      <p class="mx-foot">Sample data. ${howText} The order and points are a starting point. We don’t track these yet, so which companies have them is made up: ${RANKED.filter((x) => x.sample).map((x) => x.what).join(', ')}. A usage drop is not here because it is a warning, not a reason to buy.</p>`;
}

// The section on a company's page.
export function buyingSection(a) {
  const b = buyingOf(a);
  return `
      ${head('Buying signals', b.level ? `${b.level} priority, ${pointsText(b.points)} points` : '')}
      ${list(b.list.map((s) => `<div class="plg-item plg-signal"><time>${agoText(s.h)}</time><p class="by-what">${s.what} <span>— ${s.act}</span></p>${s.engineer ? '<span class="plg-chip key">Engineers</span>' : ''}<b title="Points">+${pointsText(s.points)}</b></div>`), 'None in the last 30 days.')}`;
}

// For Activity Mapping, which has its companies from salesPivot.js: adds what each one's signals say.
export function addBuying(companies) {
  const known = new Map(everyAccount().map((a) => [a.name, a]));
  for (const c of companies) {
    c.buying = buyingOf(known.get(c.name) || { name: c.name, signals: [] });
    c.priority = c.buying.level ? `${c.buying.level} priority` : NO_SIGNAL;
    c.signal = c.buying.list[0]?.what || NO_SIGNAL;
  }
}
// The section there: the companies that match the filters, ranked, and how many show each signal.
export function buyingMatches(companies) {
  const known = new Map(everyAccount().map((a) => [a.name, a]));
  const all = companies.filter((c) => c.buying.level).map((c) => ({ name: c.name, owner: known.get(c.name)?.owner, b: c.buying, more: `${c.area}, ${c.team.toLowerCase()}` })).sort((x, y) => byBuying(x.b, y.b));
  const counts = RANKED.map((x) => ({ ...x, n: all.filter((c) => c.b.list.some((s) => s.what === x.what)).length }));
  const most = Math.max(1, ...counts.map((x) => x.n));
  return `
      <h2 class="h2">Buying Signals</h2>
      <p class="section-desc">Which signals these companies gave us in the last 30 days, and who is most ready to buy.</p>
      <div class="table-wrap"><table class="data by-table"><thead><tr><th class="r">Rank</th><th>Buying signal</th><th>Priority</th><th>Usually from</th><th class="r">Companies</th><th class="r">Share</th><th class="by-bar"><span class="sr">Chart</span></th></tr></thead>
        <tbody>${counts.map((x) => `<tr><td class="r">${x.rank}</td><td><b class="by-what">${x.what}</b></td><td>${levelChip(levelOf(x.points))}</td><td>${x.engineer ? 'Engineers' : 'Anyone'}</td><td class="r">${x.n.toLocaleString('en-US')}</td><td class="r">${!companies.length ? 'N/A' : x.n && x.n / companies.length < 0.005 ? 'Under 1%' : `${Math.round((x.n / companies.length) * 100)}%`}</td><td class="by-bar"><i style="width:${(x.n / most) * 100}%"></i></td></tr>`).join('')}</tbody></table></div>
      <h3 class="h2 q-h">Most ready to buy</h3>
      ${rankTable(all.slice(0, SHOWN), 'Industry and engineers', 'No companies here have a buying signal from the last 30 days.')}
      <p class="mx-foot">Sample data. ${all.length.toLocaleString('en-US')} of ${companies.length.toLocaleString('en-US')} companies have a buying signal. ${howText} Use the Buying signals filter at the top to see one signal or priority. The points are on the <a href="#sales-timing-buying-signals">Timing Engine</a>.</p>`;
}
