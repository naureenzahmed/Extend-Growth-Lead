import { COMMITMENT, OUTREACH, PRICING, REPLY } from '../../js/accountStatus.js';
import { API_KEY, PEOPLE, SIGNALS, TABS, accountBySlug, countsOf, everyAccount, priority, timingAccounts } from './timing-data.js';
import { agoText, minutesAgo } from '../../js/accountPage.js';
import { opened } from '../../js/missionData.js';
import { load, save } from '../../js/store.js';
import { downloadCsv } from '../../js/shared.js';
import { localIso } from '../../js/queueDialogs.js';
import { dropdown, wireDropdowns } from '../../js/dropdown.js';
import { companyIn } from '../../js/toc.js';
import { whyHtml } from '../../js/why.js';
import { REPLY_STATES, replyChip, replyTo, slaHtml } from '../../js/sla.js';
import { buyingFits, buyingOptions } from '../../js/buyingSignals.js';
import { buyingChip, buyingHtml, buyingOf, buyingText, byBuying } from '../../js/buying.js';
import { renderTimingAccount } from './timing-account.js';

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

function rowHtml({ a, signal, b }, mem) {
  const done = mem.contacted?.[a.name] === today();
  return `
    <article class="tm-row ${a.hot ? 'hot' : 'cold'} ${done ? 'did' : ''}" data-slug="${a.slug}">
      <label class="tm-check"><input type="checkbox" data-pick="${a.slug}" aria-label="Select ${a.name}" ${ui.picked.has(a.slug) ? 'checked' : ''} /></label>
      <span class="plg-face sq" style="background:${a.color}" aria-hidden="true">${a.name[0]}</span>
      <span class="tm-trend" role="img" aria-label="${TREND[a.trend][1]}" title="${TREND[a.trend][1]}">${TREND[a.trend][0]}</span>
      <span class="plg-chip upper tm-temp">${a.hot ? 'Hot' : 'Cold'}</span>
      <div class="tm-who">
        <p><a class="tm-name" href="#sales-timing-${a.slug}">${a.name}</a>${stageChip(a.stage)}${a.signals.some((s) => s.what === API_KEY) ? '<span class="plg-chip key">API key</span>' : ''}${done ? '<span class="plg-chip done">Contacted today</span>' : ''}${buyingChip(b)}${done ? '' : replyChip(replyTo(a.name, signal, mem))}</p>
        <p>${signal.what} <span>— ${signal.detail}</span></p>
      </div>
      <p class="tm-owner">${a.owner ? `Owner: <b>${a.owner}</b>` : '<span class="plg-none">Unassigned</span>'}</p>
      <p class="tm-when">Signal: ${agoText(signal.h)}</p>
      <p class="tm-points"><b>${a.points}</b>Testing score</p>
    </article>`;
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
      <p class="lede">Who to contact right now, and why. As soon as a lead interacts with our website, ads, social media or anything else of ours, the SDR and the team are pinged on Slack and this page is updated, so they can reach out immediately, while interest is still strong and active. Pick a signal, an owner or how recent it was for a short list, then click a company for its full page.</p>
      ${whyHtml('timing')}
      ${buyingHtml()}
      ${slaHtml(mem)}
      <h2 class="h2 pg-h">Filters</h2>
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
      <h2 class="h2 pg-h">Who to contact</h2>
      <div class="tm-count">
        <span role="status">${picked.length ? `${picked.length} selected` : `${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'account' : 'accounts'}`}</span>
        ${picked.length ? '<button class="btn dark" type="button" data-did>Mark contacted today</button><button class="btn" type="button" data-csv>Export CSV</button><button class="link-btn" type="button" data-clear>Clear</button>' : ''}
      </div>
      ${rows.slice(0, ui.limit).map((x) => rowHtml(x, mem)).join('') || '<div class="empty-view">No accounts match.</div>'}
      ${rows.length > ui.limit ? `<button class="btn more" type="button" data-more>Show ${Math.min(PAGE, rows.length - ui.limit)} more</button>` : ''}
    </div>`;

  // Redraws, then puts the keyboard back where it was.
  const redraw = (focus) => { renderTiming(el, { search, toast }); if (focus) el.querySelector(focus)?.focus({ preventScroll: true }); };
  const on = (attr, event, fn) => el.querySelectorAll(`[${attr}]`).forEach((x) => x.addEventListener(event, () => fn(x.getAttribute(attr), x)));
  const set = (change, focus) => { Object.assign(ui, { limit: PAGE }, change); redraw(focus); };
  on('data-tab', 'click', (tab) => { ui.picked.clear(); set({ tab, stage: '', owner: ui.owner === NONE ? '' : ui.owner }, `[data-tab="${tab}"]`); });
  on('data-sort', 'click', (sort) => set({ sort }, `[data-sort="${sort}"]`));
  on('data-signal', 'click', (s) => set({ signal: ui.signal === s ? '' : s }, `[data-signal="${s}"]`));
  wireDropdowns(el, (key, value) => set({ [key]: value }, `[data-menu="${key}"]`));
  on('data-pick', 'change', (s, x) => { if (x.checked) ui.picked.add(s); else ui.picked.delete(s); redraw(`[data-pick="${s}"]`); });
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
