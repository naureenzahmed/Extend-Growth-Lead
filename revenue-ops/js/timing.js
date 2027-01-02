import { COMMITMENT, OUTREACH, PRICING, REPLY, STATUSES } from '../../js/accountStatus.js';
import { API_KEY, PEOPLE, SIGNALS, TABS, accountBySlug, countsOf, everyAccount, priority, timingAccounts } from './timing-data.js';
import { agoText, minutesAgo } from '../../js/accountPage.js';
import { opened } from '../../js/missionData.js';
import { load, save } from '../../js/store.js';
import { peekOnHover } from '../../js/companyPanel.js';
import { downloadCsv } from '../../js/shared.js';
import { localIso } from '../../js/queueDialogs.js';
import { dropdown, wireDropdowns } from '../../js/dropdown.js';
import { anyUsed, applyColumns, clearAll, columnsHead, columnsMenu, filterMenu, newState, wireColumns } from '../../js/columnMenus.js';
import { companyIn } from '../../js/toc.js';
import { whyHtml } from '../../js/why.js';
import { REPLY_STATES, replyChip, replyTo } from '../../js/sla.js';
import { buyingFits, buyingOptions } from '../../js/buyingSignals.js';
import { buyingCell, buyingOf, buyingText, byBuying, readyHtml } from '../../js/buying.js';
import { checksHtml, wireChecks } from '../../js/dealChecks.js';
import { renderTimingAccount } from './timing-account.js';
import { fullPanel } from './full-panel.js';

// The Timing Engine: every account that gave us a signal, with who to contact first at the top.
// Clicking one opens its page at #sales-timing-its-name (timing-account.js).
const PAGE = 25;
const COLD_LAST = 1e9;
// The Sort buttons. The ones that are also a column sort the same way as its first way (COLUMNS below).
const SORTS = {
  score: ['Score', 'Highest testing score and most recent signal first'],
  buying: ['Buying signals', 'Most ready to buy first'],
  name: ['Name', 'A to Z'],
  signals: ['Signals', 'Most signals first'],
  testing: ['Testing', 'Highest testing score first'],
  recent: ['Recent', 'Most recent signal first'],
  cooling: ['Cooling', 'Biggest drop in usage first'],
};
const MORE_SORTS = {
  score: { by: (x, y) => y.score - x.score },
  signals: { by: (x, y) => y.a.signals.length - x.a.signals.length || y.score - x.score },
  cooling: { by: (x, y) => y.a.drop - x.a.drop || (x.a.drop ? x.signal.h - y.signal.h : 0) || (x.a.hot ? COLD_LAST : 0) - (y.a.hot ? COLD_LAST : 0) || y.score - x.score },
};
const TREND = { up: ['↗', 'Usage is going up'], flat: ['∘', 'Usage is steady'], down: ['↘', 'Usage is going down'] };
const STAGE_LOOK = { [PRICING]: 'done', [COMMITMENT]: 'done', Customer: 'seq', [OUTREACH]: 'week', [REPLY]: 'week' };
const NONE = 'none';

// The Recent interaction filter, in minutes: every hour from 24 to 1, then every 5 minutes.
const WITHIN = [
  ...Array.from({ length: 24 }, (_, i) => [String((24 - i) * 60), i === 23 ? 'Last hour' : `Last ${24 - i} hours`]),
  ...Array.from({ length: 11 }, (_, i) => [String(55 - i * 5), `Last ${55 - i * 5} minutes`]),
];

const ui = { tab: 'sales', within: '', q: '', limit: PAGE, picked: new Set() };
const cols = newState('score'); // what is picked under the column titles. The filters above the table change the same picks, so they always agree
let backTo = ''; // the account to return to when leaving its page

const today = () => localIso(new Date());
export const stageChip = (stage) => `<span class="plg-chip upper ${STAGE_LOOK[stage] || ''}">${stage}</span>`;

const button = (attr, value, label, on, extra = '') => `<button type="button" ${attr}="${value}" aria-pressed="${on}" class="${on ? 'on' : ''}" ${extra}>${label}</button>`;

// The columns of Response Engine, with how each one sorts and filters (columnMenus.js). A row is { a, signal, score, b, reply, done }.
const DAY = 24, DID = 'did', UNASSIGNED = 'Unassigned', USAGE = { up: 'Up', flat: 'Steady', down: 'Down' };
const REPLIES = [...Object.entries(REPLY_STATES), [DID, 'Contacted today'], [NONE, 'None due']];
const SAME = (x) => [x, x];
const stageAt = (stage) => (stage === 'Customer' ? STATUSES.length : STATUSES.indexOf(stage)); // stages before outreach come first
const replyOf = (x) => (x.done ? [DID, x.reply?.state].filter(Boolean) : [x.reply?.state || NONE]);
const inOrder = (list, read) => (x, y) => list.indexOf(read(x)) - list.indexOf(read(y)) || y.score - x.score;
const COLUMNS = {
  name: { name: 'Company', read: (x) => x.a.name, text: true, by: (x, y) => x.a.name.localeCompare(y.a.name), ways: ['A to Z', 'Z to A'] },
  temp: { name: 'Hot or cold', read: (x) => [x.a.hot ? 'Hot' : 'Cold'], options: () => ['Hot', 'Cold'].map(SAME), by: inOrder([true, false], (x) => Boolean(x.a.hot)), ways: ['Hot first', 'Cold first'] },
  stage: { name: 'Stage', read: (x) => [x.a.stage], options: () => [...new Set(timingAccounts()[ui.tab].map((a) => a.stage))].sort((x, y) => stageAt(x) - stageAt(y)).map(SAME), by: (x, y) => stageAt(x.a.stage) - stageAt(y.a.stage) || y.score - x.score, ways: ['Earliest stage first', 'Latest stage first'] },
  signal: { name: 'Latest signal', read: (x) => [x.signal.what], options: () => Object.keys(SIGNALS).map(SAME), by: (x, y) => x.signal.what.localeCompare(y.signal.what) || x.signal.h - y.signal.h, ways: ['A to Z', 'Z to A'] },
  recent: { name: 'When', read: (x) => Math.floor(x.signal.h / DAY), range: 'days ago', by: (x, y) => x.signal.h - y.signal.h || y.score - x.score, ways: ['Newest first', 'Oldest first'] },
  buying: { name: 'Buying signals', read: (x) => buyingOptions.map(([v]) => v).filter((v) => v && buyingFits(x.b, v)), options: () => buyingOptions.slice(1), by: (x, y) => byBuying(x.b, y.b), ways: ['Most ready to buy first', 'Least ready first'], down: true },
  reply: { name: 'Our reply', read: replyOf, options: () => REPLIES, by: inOrder(REPLIES.map(([v]) => v), (x) => replyOf(x)[0]), ways: ['Late first', 'None due first'] },
  usage: { name: 'Usage', read: (x) => [x.a.trend], options: () => Object.entries(USAGE), by: inOrder(Object.keys(USAGE), (x) => x.a.trend), ways: ['Going up first', 'Going down first'], down: true },
  testing: { name: 'Testing score', read: (x) => x.a.points, range: 'points', by: (x, y) => y.a.points - x.a.points || x.signal.h - y.signal.h, ways: ['Highest first', 'Lowest first'], down: true, right: true },
  owner: { name: 'Owner', read: (x) => [x.a.owner || NONE], options: () => [...PEOPLE.map(SAME), ...(ui.tab === 'plg' ? [[NONE, UNASSIGNED]] : [])], by: (x, y) => !x.a.owner - !y.a.owner || (x.a.owner || '').localeCompare(y.a.owner || '') || y.score - x.score, ways: ['A to Z', 'Z to A'] },
};
// With signals picked, each row shows the latest of those, even if another one came after it.
const signalOf = (a) => { const picks = cols.picks.signal || []; return picks.length ? a.signals.find((s) => picks.includes(s.what)) : a.signals[0]; };
const pickAll = (shown) => `
          <th class="tm-pick"><label class="tm-check"><input type="checkbox" data-pick-all aria-label="Select every account shown" ${shown.length && shown.every(({ a }) => ui.picked.has(a.slug)) ? 'checked' : ''} /></label></th>`;

function rowHtml({ a, signal, b, reply, done }) {
  const [arrow, usage] = TREND[a.trend];
  return `
          <tr class="${done ? 'did' : ''}" data-slug="${a.slug}">
            <td class="tm-pick"><label class="tm-check"><input type="checkbox" data-pick="${a.slug}" aria-label="Select ${a.name}" ${ui.picked.has(a.slug) ? 'checked' : ''} /></label></td>
            <td><div class="tm-co"><span class="plg-face sq" style="background:${a.color}" aria-hidden="true">${a.name[0]}</span><div><a class="tm-name" href="#sales-timing-${a.slug}">${a.name}</a>${a.signals.some((s) => s.what === API_KEY) ? '<span class="plg-chip key">API key</span>' : ''}</div></div></td>
            <td><span class="plg-chip upper tm-temp ${a.hot ? 'hot' : 'cold'}">${a.hot ? 'Hot' : 'Cold'}</span></td>
            <td>${stageChip(a.stage)}</td>
            <td class="tm-signal"><b class="by-what">${signal.what}</b><small>${signal.detail}</small></td>
            <td class="nowrap">${agoText(signal.h)}</td>
            <td class="mc-buying">${buyingCell(b)}</td>
            <td>${done ? '<span class="plg-chip done">Contacted today</span>' : replyChip(reply) || '<span class="mc-none">None due</span>'}</td>
            <td class="nowrap" title="${usage}"><span class="tm-trend" aria-hidden="true">${arrow}</span> ${USAGE[a.trend]}</td>
            <td class="r"><b class="tm-points">${a.points}</b></td>
            <td>${a.owner || '<span class="plg-none">Unassigned</span>'}</td>
          </tr>`;
}

export function renderTiming(el, { search, toast }) {
  const slug = location.hash.replace(/^#\/?sales[/-]timing-?/, '');
  const account = companyIn(slug, accountBySlug);
  if (account) {
    cols.open = '';
    backTo = account.slug;
    renderTimingAccount(el, account, { toast });
    return;
  }
  opened.slug = '';
  document.title = 'Timing Engine · Sales Operations';

  const mem = load();
  const every = timingAccounts();
  const all = every[ui.tab];
  const list = everyAccount();
  const q = ui.q.trim().toLowerCase();
  const rows = applyColumns(all
    .map((a) => ({ a, signal: signalOf(a) }))
    .filter(({ a, signal }) => signal && (!ui.within || minutesAgo(signal.h) <= Number(ui.within)) && [q, search].every((x) => !x || a.name.toLowerCase().includes(x)))
    .map((x) => ({ ...x, score: priority(x.a, x.signal), b: buyingOf(x.a), reply: replyTo(x.a.name, x.signal, mem), done: mem.contacted?.[x.a.name] === today() })), COLUMNS, cols, MORE_SORTS);
  const picked = all.filter((a) => ui.picked.has(a.slug));
  const signals = cols.picks.signal || [];

  el.innerHTML = `
    <div class="plg tm">
      <input type="search" class="tm-search" placeholder="Search accounts…  ⌘K" aria-label="Search accounts" value="${ui.q.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" />
      <h1>Timing Engine</h1>
      <p class="lede">Who to contact right now, and why. As soon as a lead interacts with our website, ads, social media or anything else of ours, the account owner and the team are pinged on Slack and this page is updated, so they can reach out immediately, while interest is still strong and active. Pick a signal, an owner or how recent it was for a short list, then click a company for its full page.</p>
      ${whyHtml('timing')}
      ${readyHtml()}
      <h2 class="h2 pg-h">Response Engine</h2>
      <div class="tm-tabs" role="group" aria-label="Which accounts">
        ${Object.entries(TABS).map(([k, { name }]) => { const t = countsOf(k, every[k], list); return button('data-tab', k, `${name} <span>${t.with}/${t.all}</span>`, ui.tab === k, `title="${t.with.toLocaleString('en-US')} of ${t.all.toLocaleString('en-US')} accounts gave us a signal"`); }).join('')}
      </div>
      <div class="tm-bar">
        <div class="tm-sort" role="group" aria-label="Sort"><span class="plg-label">Sort</span>${Object.entries(SORTS).map(([k, [name, title]]) => button('data-sort', k, name, cols.sort === k && !cols.flip, `title="${title}"`)).join('')}</div>
        ${dropdown('within', 'Recent interaction', [['', 'Recent interaction'], ...WITHIN], ui.within, ui.within)}
        ${filterMenu(COLUMNS, cols, 'owner', 'All owners')}
        ${filterMenu(COLUMNS, cols, 'stage', 'All stages')}
        ${filterMenu(COLUMNS, cols, 'buying', 'All buying signals')}
        ${filterMenu(COLUMNS, cols, 'reply', 'Any reply status')}
        ${ui.within || anyUsed(cols, COLUMNS) ? '<button type="button" class="link-btn" data-unfilter>Clear filters</button>' : ''}
      </div>
      <div class="tm-signals" role="group" aria-label="Signal">
        ${Object.entries(SIGNALS).map(([s, title]) => button('data-signal', s, s, signals.includes(s), `title="${title}"`)).join('')}
      </div>
      <div class="tm-count">
        <span role="status">${picked.length ? `${picked.length} selected` : `${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'account' : 'accounts'}`}</span>
        ${picked.length ? '<button class="btn dark" type="button" data-did>Mark contacted today</button><button class="btn" type="button" data-csv>Export CSV</button><button class="link-btn" type="button" data-clear>Clear</button>' : ''}
      </div>
      <div class="cm-box"><div class="table-wrap tm-table"><table class="data">
        ${columnsHead(COLUMNS, cols, pickAll(rows.slice(0, ui.limit)))}
        <tbody>${rows.slice(0, ui.limit).map(rowHtml).join('') || `<tr class="plg-more"><td colspan="${Object.keys(COLUMNS).length + 1}" class="empty-row">No accounts match. Try fewer filters.</td></tr>`}</tbody></table></div>${columnsMenu(COLUMNS, cols)}</div>
      ${rows.length > ui.limit ? `<button class="btn more" type="button" data-more>Show ${Math.min(PAGE, rows.length - ui.limit)} more</button>` : ''}
      ${checksHtml(mem, (name) => [q, search].every((x) => !x || name.toLowerCase().includes(x)))}
    </div>`;

  // Redraws, then puts the keyboard back where it was.
  const redraw = (focus) => { const left = el.querySelector('.tm-table')?.scrollLeft || 0; renderTiming(el, { search, toast }); const box = el.querySelector('.tm-table'); if (box) box.scrollLeft = left; if (focus) el.querySelector(focus)?.focus({ preventScroll: true }); };
  const on = (attr, event, fn) => el.querySelectorAll(`[${attr}]`).forEach((x) => x.addEventListener(event, () => fn(x.getAttribute(attr), x)));
  const set = (change, focus) => { Object.assign(ui, { limit: PAGE }, change); redraw(focus); };
  on('data-tab', 'click', (tab) => { ui.picked.clear(); delete cols.picks.stage; cols.picks.owner = cols.picks.owner?.filter((v) => v !== NONE); set({ tab }, `[data-tab="${tab}"]`); });
  on('data-sort', 'click', (sort) => { Object.assign(cols, { sort, flip: false }); set({}, `[data-sort="${sort}"]`); });
  on('data-signal', 'click', (s) => { cols.picks.signal = signals.includes(s) ? signals.filter((x) => x !== s) : [s]; set({}, `[data-signal="${s}"]`); });
  // A range of days under When takes over from Recent interaction, and the other way around.
  wireDropdowns(el, (key, value) => {
    if (key === 'within') { if (value) delete cols.ranges.recent; ui.within = value; } else if (value !== 'many') cols.picks[key] = value ? [value] : [];
    set({}, `[data-menu="${key}"]`);
  });
  wireColumns(el, COLUMNS, cols, (focus) => set(cols.ranges.recent?.some(Boolean) ? { within: '' } : {}, focus));
  on('data-unfilter', 'click', () => { clearAll(cols); set({ within: '' }, '[data-menu="within"]'); });
  on('data-pick', 'change', (s, x) => { if (x.checked) ui.picked.add(s); else ui.picked.delete(s); redraw(`[data-pick="${s}"]`); });
  on('data-pick-all', 'change', (_, x) => { rows.slice(0, ui.limit).forEach(({ a }) => { if (x.checked) ui.picked.add(a.slug); else ui.picked.delete(a.slug); }); redraw('[data-pick-all]'); });
  // Clicking anywhere on a row opens the company, except on something with a click of its own.
  el.querySelectorAll('.tm-table tr[data-slug]').forEach((row) => row.addEventListener('click', (e) => { if (!e.target.closest('a, label, input') && !getSelection().toString()) row.querySelector('.tm-name').click(); }));
  // Resting the mouse on a company's row, in any table here, opens its panel on the right, with what is on its full page.
  el.querySelectorAll('.table-wrap').forEach((box) => peekOnHover(box, (row) => row.querySelector('.tm-name, .co-link')?.textContent, fullPanel(toast)));
  wireChecks(el, redraw);
  on('data-more', 'click', () => { ui.limit += PAGE; redraw(); });
  on('data-clear', 'click', () => { ui.picked.clear(); redraw(); });
  on('data-did', 'click', () => {
    mem.contacted = { ...mem.contacted, ...Object.fromEntries(picked.map((a) => [a.name, today()])) };
    save(mem);
    ui.picked.clear();
    toast(`${picked.length} ${picked.length === 1 ? 'account' : 'accounts'} marked contacted today`);
    redraw();
  });
  on('data-csv', 'click', () => downloadCsv(`timing-engine-${today()}.csv`, ['Company', 'Owner', 'Stage', 'Signal', 'Detail', 'Minutes ago', 'Testing score', 'Buying priority', 'Buying points', 'Buying signals'],
    picked.map((a) => { const s = signalOf(a) || a.signals[0]; const b = buyingOf(a); return [a.name, a.owner || 'Unassigned', a.stage, s.what, s.detail, minutesAgo(s.h), a.points, b.level || 'None', b.points, buyingText(b)]; })));
  el.querySelector('.tm-search').addEventListener('input', (e) => {
    const at = e.target.selectionStart;
    set({ q: e.target.value }, '.tm-search');
    el.querySelector('.tm-search').setSelectionRange(at, at);
  });

  // Coming back from a company's page, start from that company.
  const row = backTo && el.querySelector(`[data-slug="${backTo}"]`);
  backTo = '';
  if (row) requestAnimationFrame(() => { row.scrollIntoView({ block: 'center' }); row.querySelector('.tm-name').focus({ preventScroll: true }); });
}

// ⌘K, or Ctrl+K, goes to the search box.
document.addEventListener('keydown', (e) => {
  const box = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]') && document.querySelector('.tm-search');
  if (box) { e.preventDefault(); box.focus(); box.select(); }
});
