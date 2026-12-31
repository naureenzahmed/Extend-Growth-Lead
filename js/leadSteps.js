import { CUSTOMERS } from '../revenue-ops/js/customers.js';
import { STATUSES, statusOf } from './accountStatus.js';
import { JOURNEY, int, pct, pastStage, stageMoves } from './funnel.js';
import { rng } from './rng.js';

// "MQL and SQL" on Performance: what each marketing qualified lead did with us before it became one, and the small steps
// between a sales qualified lead and its first meeting. They are the same companies as in "How deals move from stage to stage".
// SAMPLE DATA: the social media interactions are the ones in the Analysis Table. The rest, and how far each SQL got, is made up.

// chance is how likely a company did it before it became an MQL, and most is the highest number of times.
const INTERACTIONS = [
  { key: 'social', name: 'Social media interactions', desc: 'Liked, commented on, or shared one of our posts', chance: 0.6, most: 4 },
  { key: 'events', name: 'Event interactions', desc: 'Came to a conference, dinner, or webinar', chance: 0.18, most: 2 },
  { key: 'cases', name: 'Case study interactions', desc: 'Read or downloaded a customer story', chance: 0.34, most: 3 },
  { key: 'ads', name: 'Ad interactions', desc: 'Clicked one of our Google or LinkedIn ads', chance: 0.29, most: 4 },
];

// share is how many of the SQLs without a first meeting got this far and no further.
const STEPS = [
  { name: 'Assigned to a team member', share: 0.07 },
  { name: 'Company researched', share: 0.09 },
  { name: 'Decision maker found', share: 0.14 },
  { name: 'First email or LinkedIn message sent', share: 0.27 },
  { name: 'First call placed', share: 0.22 },
  { name: 'They replied or picked up', share: 0.13 },
  { name: 'Use case and pages a month confirmed', share: 0.08 },
  { name: 'First meeting booked', share: 0 },
];

// Every company that became an MQL, with how far it got. leads is the same list that stageMoves takes.
function qualified(leads, mem) {
  const ours = leads.flatMap(({ account, mql, sql, events }) => {
    const stage = statusOf(account, mem) || (account.history ? pastStage(account) : sql ? 'SQL' : mql ? 'MQL' : '');
    return stage ? [{ name: account.name, stage, events }] : [];
  });
  return [...ours, ...CUSTOMERS.map((c) => ({ name: c.company, stage: STATUSES[STATUSES.length - 1] }))];
}

function interactionsOf({ name, events }) {
  const r = rng(`before-mql-${name}`);
  const n = Object.fromEntries(INTERACTIONS.map((t) => { const on = r() < t.chance; const times = 1 + Math.floor(r() ** 2 * t.most); return [t.key, on ? times : 0]; }));
  if (events) {
    const became = Math.min(...events.filter((e) => e.what === 'mql').map((e) => e.day)); // Infinity when there is no date for it
    n.social = events.filter((e) => e.what === 'social' && e.day <= became).length;
  }
  return n;
}

function furthestStep({ name, stage }) {
  if (stage !== 'SQL') return STEPS.length - 1;
  let x = rng(`sql-step-${name}`)();
  return Math.max(0, STEPS.findIndex((s) => (x -= s.share) < 0));
}

export function leadStepsView(leads, mem) {
  const [mql, sql] = stageMoves(leads, mem);
  const signed = stageMoves(leads, mem)[JOURNEY.indexOf('Client signed and closed')].reached;
  const all = qualified(leads, mem).map((c) => ({ ...c, did: interactionsOf(c), isSql: c.stage !== 'MQL' }));
  const row = (list, total) => ({ n: list.length, total, on: list.filter((c) => c.isSql).length });
  const did = INTERACTIONS.map((t) => { const list = all.filter((c) => c.did[t.key]); return { ...t, ...row(list, list.reduce((s, c) => s + c.did[t.key], 0)) }; });
  const none = { name: 'None of these', desc: 'Only website visits, searches, or our own outreach', ...row(all.filter((c) => INTERACTIONS.every((t) => !c.did[t.key])), null) };
  const reached = STEPS.map(() => 0);
  for (const c of all) if (c.isSql) for (let i = furthestStep(c); i >= 0; i--) reached[i] += 1;
  const rates = STEPS.slice(1).map((_, i) => reached[i + 1] / reached[i]);
  const worst = rates.indexOf(Math.min(...rates));
  const na = '<span class="dash">N/A</span>';
  const bar = (part, of) => `<td class="wp-bar-col"><i class="wp-bar" style="width:${(part / of) * 100}%"></i></td>`;
  const head = (name, long, s, next) => `<div class="fn-head"><h3>${name} <span>${long}</span></h3><p><b>${int(s.reached)}</b> companies · <b>${pct(s.rate)}</b> moved on to ${next} · ${int(s.here)} still here · ${int(s.stopped)} stopped here</p></div>`;
  return `
    <div class="stat-row three fn-stats">
      <div class="stat"><span>MQL to SQL</span><b>${pct(mql.rate)}</b><small>${int(mql.moved)} of ${int(mql.reached)} companies</small></div>
      <div class="stat"><span>SQL to Active engagement</span><b>${pct(sql.rate)}</b><small>${int(sql.moved)} of ${int(sql.reached)} companies</small></div>
      <div class="stat"><span>MQL to signed client</span><b>${((signed / mql.reached) * 100).toFixed(1)}%</b><small>${int(signed)} of ${int(mql.reached)} companies</small></div>
    </div>
    ${head('MQL', 'Marketing qualified lead', mql, 'SQL')}
    <div class="table-wrap"><table class="data fn-table">
      <thead><tr><th>What they did before they became an MQL</th><th class="r">MQLs</th><th class="wp-bar-col"><span class="sr">Chart</span></th><th class="r">Share of all MQLs</th><th class="r">Total interactions</th><th class="r">Moved on to SQL</th></tr></thead>
      <tbody>${[...did, none].map((t) => `<tr><td>${t.name}<span class="fn-sub">${t.desc}</span></td><td class="r">${int(t.n)}</td>${bar(t.n, mql.reached)}<td class="r">${pct(t.n / mql.reached)}</td><td class="r">${t.total === null ? na : int(t.total)}</td><td class="r">${t.n ? `<b>${pct(t.on / t.n)}</b>` : na}</td></tr>`).join('')}</tbody>
    </table></div>
    ${head('SQL', 'Sales qualified lead', sql, 'Active engagement')}
    <div class="table-wrap"><table class="data fn-table">
      <thead><tr><th>Step in the sales process</th><th class="r">Reached it</th><th class="wp-bar-col"><span class="sr">Chart</span></th><th class="r">Moved to the next step</th><th class="r">Got no further</th></tr></thead>
      <tbody>${STEPS.map((s, i) => { const last = i === STEPS.length - 1; return `<tr class="${i === worst ? 'fn-low' : ''}"><td><span class="fn-n">${i + 1}</span>${s.name}${i === worst ? ' <span class="chip bad tiny">Biggest drop</span>' : ''}</td><td class="r">${int(reached[i])}</td>${bar(reached[i], sql.reached)}<td class="r">${last ? na : `<b>${pct(rates[i])}</b>`}</td><td class="r">${last ? na : int(reached[i] - reached[i + 1])}</td></tr>`; }).join('')}</tbody>
    </table></div>
    <p class="mx-foot" style="max-width:900px">Sample data, for every company on record. A company can have more than one kind of interaction, so the MQL rows add up to more than the total. A company that books a first meeting moves to Active engagement, which is where the next section starts.</p>`;
}
