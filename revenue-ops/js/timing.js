import { COMMITMENT, OUTREACH, PRICING, REPLY } from '../../js/accountStatus.js';
import { API_KEY, PEOPLE, SIGNALS, TABS, accountBySlug, countsOf, everyAccount, priority, timingAccounts } from './timing-data.js';
import { agoText, minutesAgo } from '../../js/accountPage.js';
import { opened } from '../../js/missionData.js';
import { load, save } from '../../js/store.js';
import { peekOnHover } from '../../js/companyPanel.js';
import { downloadCsv } from '../../js/shared.js';
import { localIso } from '../../js/queueDialogs.js';
import { dropdown, wireDropdowns } from '../../js/dropdown.js';
import { companyIn } from '../../js/toc.js';
import { whyHtml } from '../../js/why.js';
import { REPLY_STATES, replyChip, replyTo, slaHtml } from '../../js/sla.js';
import { buyingFits, buyingOptions } from '../../js/buyingSignals.js';
import { buyingCell, buyingOf, buyingText, byBuying, readyHtml, signalsHtml } from '../../js/buying.js';
import { renderTimingAccount } from './timing-account.js';
import { fullPanel } from './full-panel.js';

// The Timing Engine: every account that gave us a signal, with who to contact first at the top.
// Clicking one opens its page at #sales-timing-its-name (timing-account.js).
const PAGE = 25;
const COLD_LAST = 1e9;
const SORTS = {
  score: ['Score', 'Highest testing score and most recent signal first', (x, y) => y.score - x.score],
  buying: ['Buying signals', 'Most ready to buy first', (x, y) => byBuying(x.b, y.b)],
  name: ['Name', 'A to Z', (x, y) => x.a.name.localeCompare(y.a.name)],
  signals: ['Signals', 'Most signals first', (x, y) => y.a.signals.length - x.a.signals.length || y.score - x.score],
  testing: ['Testing', 'Highest testing score first', (x, y) => y.a.points - x.a.points || x.signal.h - y.signal.h],
  recent: ['Recent', 'Most recent signal first', (x, y) => x.signal.h - y.signal.h || y.score - x.score],
  cooling: ['Cooling', 'Biggest drop in usage first', (x, y) => y.a.drop - x.a.drop || (x.a.drop ? x.signal.h - y.signal.h : 0) || (x.a.hot ? COLD_LAST : 0) - (y.a.hot ? COLD_LAST : 0) || y.score - x.score],
};
const TREND = { up: ['↗', 'Usage is going up'], flat: ['∘', 'Usage is steady'], down: ['↘', 'Usage is going down'] };
const STAGE_LOOK = { [PRICING]: 'done', [COMMITMENT]: 'done', Customer: 'seq', [OUTREACH]: 'week', [REPLY]: 'week' };
const NONE = 'none';

// The Recent interaction filter, in minutes: every hour from 24 to 1, then every 5 minutes.
const WITHIN = [
  ...Array.from({ length: 24 }, (_, i) => [String((24 - i) * 60), i === 23 ? 'Last hour' : `Last ${24 - i} hours`]),
  ...Array.from({ length: 11 }, (_, i) => [String(55 - i * 5), `Last ${55 - i * 5} minutes`]),
];

const ui = { tab: 'sales', sort: 'score', signal: '', within: '', owner: '', stage: '', reply: '', buying: '', q: '', limit: PAGE, picked: new Set() };
let backTo = ''; // the account to return to when leaving its page

const today = () => localIso(new Date());
export const stageChip = (stage) => `<span class="plg-chip upper ${STAGE_LOOK[stage] || ''}">${stage}</span>`;

const button = (attr, value, label, on, extra = '') => `<button type="button" ${attr}="${value}" aria-pressed="${on}" class="${on ? 'on' : ''}" ${extra}>${label}</button>`;
const menu = (key, label, options) => dropdown(key, label, options, ui[key], ui[key]);

// The columns of Response Engine: its heading, and the way of sorting that a click on it picks, if there is one.
const COLUMNS = [['Company', 'name'], ['Hot or cold'], ['Stage'], ['Latest signal', 'signals'], ['When', 'recent'], ['Buying signals', 'buying'], ['Our reply'], ['Usage'], ['Testing score', 'testing'], ['Owner']];
const headHtml = (shown) => `<thead><tr>
          <th class="tm-pick"><label class="tm-check"><input type="checkbox" data-pick-all aria-label="Select every account shown" ${shown.length && shown.every(({ a }) => ui.picked.has(a.slug)) ? 'checked' : ''} /></label></th>
          ${COLUMNS.map(([name, sort]) => `<th scope="col" class="${name === 'Testing score' ? 'r' : ''}" ${sort && ui.sort === sort ? `aria-sort="${sort === 'name' || sort === 'recent' ? 'ascending' : 'descending'}"` : ''}>${sort ? `<button type="button" class="${ui.sort === sort ? 'on' : ''}" data-sort="${sort}" title="${SORTS[sort][1]}">${name}${ui.sort === sort ? ` <i aria-hidden="true">${sort === 'name' || sort === 'recent' ? '▴' : '▾'}</i>` : ''}</button>` : name}</th>`).join('')}</tr></thead>`;

function rowHtml({ a, signal, b }, mem) {
  const done = mem.contacted?.[a.name] === today();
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
            <td>${done ? '<span class="plg-chip done">Contacted today</span>' : replyChip(replyTo(a.name, signal, mem)) || '<span class="mc-none">None due</span>'}</td>
            <td class="nowrap" title="${usage}"><span class="tm-trend" aria-hidden="true">${arrow}</span> ${{ up: 'Up', flat: 'Steady', down: 'Down' }[a.trend]}</td>
            <td class="r"><b class="tm-points">${a.points}</b></td>
            <td>${a.owner || '<span class="plg-none">Unassigned</span>'}</td>
          </tr>`;
}

export function renderTiming(el, { search, toast }) {
  const slug = location.hash.replace(/^#\/?sales[/-]timing-?/, '');
  const account = companyIn(slug, accountBySlug);
  if (account) {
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
  // With a signal picked, each row shows that signal, even if a newer one came after it.
  const rows = all
    .map((a) => ({ a, signal: ui.signal ? a.signals.find((s) => s.what === ui.signal) : a.signals[0] }))
    .filter(({ a, signal }) => signal && (!ui.within || minutesAgo(signal.h) <= Number(ui.within)) && (!ui.owner || a.owner === (ui.owner === NONE ? '' : ui.owner)) && (!ui.stage || a.stage === ui.stage) && (!ui.reply || replyTo(a.name, signal, mem)?.state === ui.reply) && [q, search].every((x) => !x || a.name.toLowerCase().includes(x)))
    .map((x) => ({ ...x, score: priority(x.a, x.signal), b: buyingOf(x.a) }))
    .filter((x) => buyingFits(x.b, ui.buying))
    .sort(SORTS[ui.sort][2]);
  const picked = all.filter((a) => ui.picked.has(a.slug));
  const stages = [...new Set(all.map((a) => a.stage))];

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
        <div class="tm-sort" role="group" aria-label="Sort"><span class="plg-label">Sort</span>${Object.entries(SORTS).map(([k, [name, title]]) => button('data-sort', k, name, ui.sort === k, `title="${title}"`)).join('')}</div>
        ${menu('within', 'Recent interaction', [['', 'Recent interaction'], ...WITHIN])}
        ${menu('owner', 'Owner', [['', 'All owners'], ...PEOPLE.map((p) => [p, p]), ...(ui.tab === 'plg' ? [[NONE, 'Unassigned']] : [])])}
        ${menu('stage', 'Stage', [['', 'All stages'], ...stages.map((s) => [s, s])])}
        ${menu('buying', 'Buying signals', buyingOptions)}
        ${menu('reply', 'Reply status', [['', 'Any reply status'], ...Object.entries(REPLY_STATES)])}
      </div>
      <div class="tm-signals" role="group" aria-label="Signal">
        ${Object.entries(SIGNALS).map(([s, title]) => button('data-signal', s, s, ui.signal === s, `title="${title}"`)).join('')}
      </div>
      <div class="tm-count">
        <span role="status">${picked.length ? `${picked.length} selected` : `${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'account' : 'accounts'}`}</span>
        ${picked.length ? '<button class="btn dark" type="button" data-did>Mark contacted today</button><button class="btn" type="button" data-csv>Export CSV</button><button class="link-btn" type="button" data-clear>Clear</button>' : ''}
      </div>
      ${rows.length ? `<div class="table-wrap tm-table"><table class="data">
        ${headHtml(rows.slice(0, ui.limit))}
        <tbody>${rows.slice(0, ui.limit).map((x) => rowHtml(x, mem)).join('')}</tbody></table></div>` : '<div class="empty-view">No accounts match.</div>'}
      ${rows.length > ui.limit ? `<button class="btn more" type="button" data-more>Show ${Math.min(PAGE, rows.length - ui.limit)} more</button>` : ''}
      ${slaHtml(mem)}
      ${signalsHtml()}
    </div>`;

  // Redraws, then puts the keyboard back where it was.
  const redraw = (focus) => { const left = el.querySelector('.tm-table')?.scrollLeft || 0; renderTiming(el, { search, toast }); const box = el.querySelector('.tm-table'); if (box) box.scrollLeft = left; if (focus) el.querySelector(focus)?.focus({ preventScroll: true }); };
  const on = (attr, event, fn) => el.querySelectorAll(`[${attr}]`).forEach((x) => x.addEventListener(event, () => fn(x.getAttribute(attr), x)));
  const set = (change, focus) => { Object.assign(ui, { limit: PAGE }, change); redraw(focus); };
  on('data-tab', 'click', (tab) => { ui.picked.clear(); set({ tab, stage: '', owner: ui.owner === NONE ? '' : ui.owner }, `[data-tab="${tab}"]`); });
  on('data-sort', 'click', (sort) => set({ sort }, `[data-sort="${sort}"]`));
  on('data-signal', 'click', (s) => set({ signal: ui.signal === s ? '' : s }, `[data-signal="${s}"]`));
  wireDropdowns(el, (key, value) => set({ [key]: value }, `[data-menu="${key}"]`));
  on('data-pick', 'change', (s, x) => { if (x.checked) ui.picked.add(s); else ui.picked.delete(s); redraw(`[data-pick="${s}"]`); });
  on('data-pick-all', 'change', (_, x) => { rows.slice(0, ui.limit).forEach(({ a }) => { if (x.checked) ui.picked.add(a.slug); else ui.picked.delete(a.slug); }); redraw('[data-pick-all]'); });
  // Clicking anywhere on a row opens the company, except on something with a click of its own.
  el.querySelectorAll('.tm-table tr[data-slug]').forEach((row) => row.addEventListener('click', (e) => { if (!e.target.closest('a, label, input') && !getSelection().toString()) row.querySelector('.tm-name').click(); }));
  // Resting the mouse on a company, in any table here, opens its panel on the right, with what is on its full page. The rest of the row is on the way to it.
  el.querySelectorAll('.table-wrap').forEach((box) => peekOnHover(box, (e) => e.target.closest('td')?.querySelector('.tm-name, .co-link')?.textContent || '', fullPanel(toast)));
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
    picked.map((a) => { const s = (ui.signal && a.signals.find((x) => x.what === ui.signal)) || a.signals[0]; const b = buyingOf(a); return [a.name, a.owner || 'Unassigned', a.stage, s.what, s.detail, minutesAgo(s.h), a.points, b.level || 'None', b.points, buyingText(b)]; })));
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
