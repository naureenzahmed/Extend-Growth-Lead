import { CUSTOMERS } from '../revenue-ops/js/customers.js';
import { MEETING, SIGNED, STATUSES, statusOf } from './accountStatus.js';
import { JOURNEY, int, pct, pastStage, stageMoves } from './funnel.js';
import { rng } from './rng.js';

// "Marketing signals" and "Buying signals" on Performance: what each marketing qualified lead did with us before it became one, and
// what it did that shows it may want to buy. They are the same companies as in "How deals move from stage to stage".
// SAMPLE DATA: the social media interactions are the ones in the Analysis Table. The rest are made up.

// chance is how likely a company did it before it became an MQL, and most is the highest number of times.
const INTERACTIONS = [
  { key: 'social', name: 'Social media interactions', desc: 'Liked, commented on, or shared one of our posts', chance: 0.6, most: 4 },
  { key: 'events', name: 'Event interactions', desc: 'Came to a conference, dinner, or webinar', chance: 0.18, most: 2 },
  { key: 'cases', name: 'Case study interactions', desc: 'Read or downloaded a customer story', chance: 0.34, most: 3 },
  { key: 'ads', name: 'Ad interactions', desc: 'Clicked one of our Google or LinkedIn ads', chance: 0.29, most: 4 },
];

// The companies that got further showed these more often: chance is for one that is only an MQL, then one without a first meeting yet, then one that had it.
const BUYING = [
  { key: 'demo', name: 'Requesting a demo', desc: 'Filled in the demo form or asked for one', chance: [0.03, 0.12, 0.42], most: 2 },
  { key: 'quote', name: 'Asking for a quote', desc: 'Asked what it would cost for their number of pages', chance: [0.02, 0.07, 0.34], most: 2 },
  { key: 'pricing', name: 'Viewing pricing pages', desc: 'Opened the pricing page or the pricing calculator', chance: [0.18, 0.36, 0.7], most: 6 },
  { key: 'compare', name: 'Comparing competitors', desc: 'Read a comparison page or asked how we differ', chance: [0.08, 0.17, 0.38], most: 3 },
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

function buyingOf({ name, stage }) {
  const r = rng(`buying-${name}`);
  const at = JOURNEY.indexOf(stage);
  const level = at >= JOURNEY.indexOf(MEETING) ? 2 : at ? 1 : 0;
  return Object.fromEntries(BUYING.map((t) => { const on = r() < t.chance[level]; const times = 1 + Math.floor(r() ** 2 * t.most); return [t.key, on ? times : 0]; }));
}

// One row for each signal: how many companies showed it, how often, and how many of them reached the stage we compare it with.
function signalTable(all, signals, first, noneDesc, goal, reached) {
  const na = '<span class="dash">N/A</span>';
  const row = (t, list, total) => {
    const on = list.filter((c) => JOURNEY.indexOf(c.stage) >= JOURNEY.indexOf(goal)).length;
    return `<tr><td>${t.name}<span class="fn-sub">${t.desc}</span></td><td class="r">${int(list.length)}</td><td class="wp-bar-col"><i class="wp-bar" style="width:${(list.length / all.length) * 100}%"></i></td><td class="r">${pct(list.length / all.length)}</td><td class="r">${total === null ? na : int(total)}</td><td class="r">${list.length ? `<b>${pct(on / list.length)}</b>` : na}</td></tr>`;
  };
  return `
    <div class="table-wrap"><table class="data fn-table">
      <thead><tr><th>${first}</th><th class="r">Companies</th><th class="wp-bar-col"><span class="sr">Chart</span></th><th class="r">Share of all MQLs</th><th class="r">Total times</th><th class="r">${reached}</th></tr></thead>
      <tbody>${signals.map((t) => { const list = all.filter((c) => c.did[t.key]); return row(t, list, list.reduce((n, c) => n + c.did[t.key], 0)); }).join('')}${row({ name: 'None of these', desc: noneDesc }, all.filter((c) => signals.every((t) => !c.did[t.key])), null)}</tbody>
    </table></div>`;
}

export function leadStepsView(leads, mem) {
  const moves = stageMoves(leads, mem);
  const [mql] = moves;
  const signed = moves[JOURNEY.indexOf(SIGNED)].reached;
  const all = qualified(leads, mem).map((c) => ({ ...c, did: { ...interactionsOf(c), ...buyingOf(c) } }));
  return `
    <div class="stat-row fn-stats">
      <div class="stat"><span>MQL to SQL</span><b>${pct(mql.rate)}</b><small>${int(mql.moved)} of ${int(mql.reached)} companies</small></div>
      <div class="stat"><span>MQL to signed client</span><b>${((signed / mql.reached) * 100).toFixed(1)}%</b><small>${int(signed)} of ${int(mql.reached)} companies</small></div>
    </div>
    <div class="fn-head"><p><b>${int(mql.reached)}</b> companies · <b>${pct(mql.rate)}</b> moved on to SQL · ${int(mql.here)} still here · ${int(mql.stopped)} stopped here</p></div>
    ${signalTable(all, INTERACTIONS, 'What they did before they became an MQL', 'Only website visits, searches, or our own outreach', 'SQL', 'Moved on to SQL')}
    <p class="mx-foot" style="max-width:900px">Sample data, for every company on record. A company can have more than one kind of interaction, so the rows add up to more than the total.</p>

    <h2 class="h2 q-h">Buying signals</h2>
    <p class="section-desc">What companies did that shows they may be ready to buy, and how many of them booked a first meeting and demo.</p>
    ${signalTable(all, BUYING, 'What they did', 'No sign yet that they want to buy', MEETING, 'Booked a first meeting')}
    <p class="mx-foot" style="max-width:900px">Sample data, for the same ${int(mql.reached)} companies as Marketing signals. A company can show more than one buying signal, so the rows add up to more than the total.</p>`;
}
