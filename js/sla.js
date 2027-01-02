import { DAY } from './accountPage.js';
import { LAST_DAY, demand } from './demand.js';
import { rng } from './rng.js';
import { ACCOUNT_OWNERS, MANAGER_OF } from './team.js';
import { backupFor, routeOf } from './routes.js';
import { companyLink } from './companyPanel.js';
import { localIso } from './queueDialogs.js';
import { API_KEY, BACK, DROP, EVALS, FUNDING, HIRING, RETURNED, SPIKE, USERS, VISIT, everyAccount } from '../revenue-ops/js/timing-data.js';

// SLAs on Deal Process, and the reply status of each company on the Timing Engine: how fast we reply to each signal, and what happens when we don't.
export const DEMO = 'asked for a demo';
const HOUR = 1;
// ASSUMPTIONS: the limits, in hours around the clock. fit is how long we have to decide whether they are a good fit.
const RULES = [
  { limit: HOUR, name: 'Ready to buy', what: [DEMO, API_KEY], fit: '1 day', missed: 'It goes to the rep with the most open hours', moves: true },
  { limit: 4 * HOUR, name: 'Looking at us now', what: [VISIT, RETURNED, 'signed up', 'first test run', EVALS, BACK], fit: '2 days', missed: 'Their manager is pinged on Slack' },
  { limit: DAY, name: 'Usage changed', what: [DROP, SPIKE, USERS], fit: '3 days', missed: 'Their manager is pinged on Slack' },
  { limit: 3 * DAY, name: 'News about them', what: [HIRING, FUNDING], fit: '1 week', missed: 'It is on the list for the next one-on-one' },
];
const RULE_OF = new Map(RULES.flatMap((r) => r.what.map((w) => [w, r])));
export const limitOf = (what) => RULE_OF.get(what).limit;
const WINDOW = 7 * DAY; // anything older is not counted

export const limitText = (h) => (h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < DAY ? `${Math.round(h)} ${Math.round(h) === 1 ? 'hour' : 'hours'}` : `${Math.round(h / DAY)} ${Math.round(h / DAY) === 1 ? 'day' : 'days'}`);

// SAMPLE DATA: how long our first reply took, until HubSpot and Slack are connected. About nine in ten are in time.
const replyTook = (name, what, limit) => { const r = rng(`reply-${name}-${what}`); return limit * (r() < 0.9 ? 0.05 + r() * 0.9 : 1.1 + r() * 6); };

// Where the reply to a signal stands: { state: 'met' | 'missed' | 'waiting' | 'late', text }, or null when it has no limit or is too old.
export function replyTo(name, signal, mem) {
  const rule = RULE_OF.get(signal.what);
  if (!rule || signal.h > WINDOW) return null;
  const took = replyTook(name, signal.what, rule.limit), { h } = signal, { limit } = rule;
  if (took <= h) return took <= limit ? { rule, state: 'met', text: `Replied in ${limitText(took)}` } : { rule, state: 'missed', text: `Replied ${limitText(took - limit)} late` };
  if (mem.contacted?.[name] === localIso(new Date())) return { rule, state: h <= limit ? 'met' : 'missed', text: 'Replied today' };
  return h <= limit ? { rule, state: 'waiting', text: `Reply within ${limitText(limit - h)}`, left: limit - h } : { rule, state: 'late', text: `Late by ${limitText(h - limit)}`, left: limit - h };
}
export const REPLY_STATES = { late: 'Late now', waiting: 'Waiting, still in time', met: 'Replied in time', missed: 'Replied late' };
export const replyChip = (r) => (r ? `<span class="plg-chip sla-${r.state}">${r.text}</span>` : '');

// Everyone who asked for a demo, by company. SAMPLE DATA: the time of day. The day is the one on Mission Control.
let demos;
export function demoSignals() {
  if (demos) return demos;
  demos = new Map();
  for (const d of demand().demos) demos.set(d.company, [...(demos.get(d.company) || []), { what: DEMO, detail: '', h: (LAST_DAY - d.day) * DAY + rng(`demo-hour-${d.company}`)() * 9 }]);
  return demos;
}

// Every signal from the last 7 days that has a limit. Someone without an owner counts for the rep routing would give them to.
export function replies(mem) {
  const list = everyAccount();
  const all = list.flatMap((a) => a.signals.map((signal) => ({ a, name: a.name, signal, r: replyTo(a.name, signal, mem) })));
  const byName = new Map(list.map((a) => [a.name, a]));
  for (const [name, signals] of demoSignals()) {
    const a = byName.get(name);
    if (a) all.push(...signals.map((signal) => ({ a, name, signal, r: replyTo(name, signal, mem) })));
  }
  return all.filter((x) => x.r).map((x) => ({ ...x, owner: x.a.owner || routeOf({ industry: x.a.industry, size: x.a.size }).rep }));
}

const share = (list) => { const done = list.filter((x) => ['met', 'missed', 'late'].includes(x.r.state)); return done.length ? `${Math.round((done.filter((x) => x.r.state === 'met').length / done.length) * 100)}%` : 'N/A'; };
const count = (list, state) => list.filter((x) => x.r.state === state).length;
const lateCell = (n) => (n ? `<span class="chip bad tiny">${n}</span>` : '0');
const LATE_SHOWN = 6;

export function slaHtml(mem) {
  const all = replies(mem);
  // One line for each company, the one that has waited the longest past its limit first.
  const late = [...new Map(all.filter((x) => x.r.state === 'late').sort((a, b) => b.r.left - a.r.left).map((x) => [x.name, x])).values()].sort((a, b) => a.r.rule.limit - b.r.rule.limit || a.r.left - b.r.left);
  const numbers = (list) => `<td class="r">${list.length}</td><td class="r"><b>${share(list)}</b></td><td class="r">${count(list, 'waiting')}</td><td class="r">${lateCell(count(list, 'late'))}</td>`;
  return `
      <h2 class="h2 q-h">SLAs</h2>
      <p class="section-desc">How fast we reply to each signal, and what happens if we don’t. The numbers are for the last 7 days.</p>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>Signal</th><th>First reply within</th><th>Decide if they fit within</th><th>If we miss it</th><th class="r">Signals</th><th class="r">In time</th><th class="r">Waiting</th><th class="r">Late now</th></tr></thead>
        <tbody>${RULES.map((rule) => `<tr><td class="sla-what"><b>${rule.name}</b><small>${rule.what.join(', ')}</small></td><td>${limitText(rule.limit)}</td><td>${rule.fit}</td><td class="sla-what">${rule.missed}</td>${numbers(all.filter((x) => x.r.rule === rule))}</tr>`).join('')}</tbody></table></div>
      <div class="sla-two">
        <div><h3 class="h2 q-h">By Rep</h3><div class="table-wrap"><table class="data">
          <thead><tr><th>Rep</th><th class="r">Signals</th><th class="r">In time</th><th class="r">Waiting</th><th class="r">Late now</th></tr></thead>
          <tbody>${ACCOUNT_OWNERS.map((rep) => `<tr><td>${rep}</td>${numbers(all.filter((x) => x.owner === rep))}</tr>`).join('')}</tbody></table></div></div>
        <div><h3 class="h2 q-h">Late Right Now (${late.length})</h3><div class="table-wrap"><table class="data">
          <thead><tr><th>Company</th><th>Signal</th><th>Owner</th><th>Status</th><th>What happens</th></tr></thead>
          <tbody>${late.slice(0, LATE_SHOWN).map((x) => `<tr><td><b>${companyLink(x.name)}</b></td><td>${x.signal.what}</td><td>${x.owner}</td><td>${replyChip(x.r)}</td><td>${x.r.rule.moves ? `Goes to ${backupFor(x.owner)}` : x.r.rule.limit > DAY ? 'Next one-on-one' : `${MANAGER_OF[x.owner]} is pinged`}</td></tr>`).join('') || '<tr><td colspan="5">Nobody is late.</td></tr>'}</tbody></table></div></div>
      </div>
      <p class="mx-foot">Sample data. The limits are a starting point, and they run day and night. How long our replies took is made up until HubSpot and Slack are connected, and nothing is reassigned or sent on its own yet. We don’t track how long it takes to decide if they fit yet. Marking a company as contacted today counts as a reply. To see every late one, use the Reply status filter in <a href="#sales-timing-response-engine">Response Engine</a>, on the Timing Engine.</p>`;
}
