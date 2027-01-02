import { SIGNUPS, SIGNUP_BY_SLUG, REACTIVATION, SCORES, OWNERS, TEST_NAMES, COMM_NAMES, colorOf } from './plgData.js';
import { load } from './store.js';
import { DAY, agoText, cap, remember } from './accountPage.js';
import { dropdown, wireDropdowns } from './dropdown.js';
import { anyUsed, applyColumns, clearAll, columnsHead, columnsMenu, filterMenu as filterFor, newState, wireColumns } from './columnMenus.js';
import { companyIn } from './toc.js';
import { whyHtml } from './why.js';
import { inSequence } from './companies.js';
import { accountBySlug } from '../revenue-ops/js/timing-data.js';
import { renderTimingAccount } from '../revenue-ops/js/timing-account.js';
import { peekOnHover } from './companyPanel.js';
import { fullPanel } from '../revenue-ops/js/full-panel.js';

// The PLG Inbox: companies that signed up by themselves, scored. Clicking one opens its answers and timeline, hovering over one shows its
// account page on the right, and "Open account page" there leads to #sales-plg-its-name, the same page a company has everywhere (timing-account.js).
const PAGE = 25;
const PERIODS = [0, 7, 30, 90]; // days, and 0 for all of them
const SORTS = { recent: 'Recent', score: 'Score', points: 'Usage' }; // the ones in the Sort menu. Every column title can sort too
const ui = { tab: 'inbox', days: 30, temp: '', open: '', limit: PAGE };
const cols = newState('recent'); // what is picked under the column titles. The filters above the table change the same picks, so they always agree
let backTo = ''; // the account to return to when leaving its page
let searchAt = ''; // what was in the search box when the account page opened

const STAR = '<svg class="plg-star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.2 3 6.3 6.9.9-5 4.8 1.2 6.8L12 17.7 5.9 21l1.2-6.8-5-4.8 6.9-.9Z"/></svg>';

export const scoreOf = (a, mem) => mem.plg?.score?.[a.name] || a.score;

const pill = (attr, value, label, on) => `<button type="button" class="plg-pill ${on ? 'on' : ''}" ${attr}="${value}" aria-pressed="${on}">${label}</button>`;

// The columns of the inbox, with how each one sorts and filters (columnMenus.js).
const SKIPPED = 'Skipped', UNASSIGNED = 'Unassigned', IN = 'In sequence', OUT = 'Untouched';
const byText = (read) => (x, y) => { const a = read(x), b = read(y); return (a === SKIPPED || a === UNASSIGNED) - (b === SKIPPED || b === UNASSIGNED) || a.localeCompare(b) || x.lastH - y.lastH; };
// Every answer the signups gave to one question, with the ones that gave none last.
const answers = (read, none) => () => { const all = [...new Set(SIGNUPS.flatMap(read))]; return [...all.filter((x) => x !== none).sort(), ...(all.includes(none) ? [none] : [])].map((x) => [x, cap(x)]); };
const answered = (name, read, none = SKIPPED) => ({ name, read, options: answers(read, none), by: byText((a) => cap(read(a).join(', '))), ways: ['A to Z', 'Z to A'] });
const usesOf = (a) => (a.uses.length ? a.uses : [SKIPPED]), caresOf = (a) => (a.cares.length ? a.cares : [SKIPPED]);
const ownerOf = (a) => [a.owner || UNASSIGNED], owners = () => answers((a) => (a.owner ? [a.owner] : [...OWNERS, UNASSIGNED]), UNASSIGNED)();
const COLUMNS = {
  score: { name: 'Score', read: (a) => [a.shown], options: () => SCORES.map((x) => [x, x]), by: (x, y) => SCORES.indexOf(x.shown) - SCORES.indexOf(y.shown) || x.lastH - y.lastH, ways: ['Best first', 'Worst first'], down: true },
  company: { name: 'Company', read: (a) => a.name, text: true, by: (x, y) => x.name.localeCompare(y.name), ways: ['A to Z', 'Z to A'] },
  use: answered('Use case', usesOf),
  cares: answered('Cares about', caresOf),
  heard: answered('Heard via', (a) => [a.heard || SKIPPED]),
  users: { name: 'Users', read: (a) => a.users, range: 'users', by: (x, y) => y.users - x.users || x.lastH - y.lastH, ways: ['Most first', 'Fewest first'], down: true, right: true },
  points: { name: 'Testing score', read: (a) => a.points, range: 'points', by: (x, y) => y.points - x.points || x.lastH - y.lastH, ways: ['Highest first', 'Lowest first'], down: true, right: true },
  owner: { ...answered('Owner', ownerOf, UNASSIGNED), options: owners },
  outreach: { name: 'Outreach', read: (a) => [a.inSequence ? IN : OUT], options: () => [[IN, IN], [OUT, OUT]], by: (x, y) => y.inSequence - x.inSequence || x.lastH - y.lastH, ways: ['In sequence first', 'Untouched first'] },
  recent: { name: 'Last active', read: (a) => Math.floor(a.lastH / DAY), range: 'days ago', by: (x, y) => x.lastH - y.lastH, ways: ['Newest first', 'Oldest first'] },
};
const COUNT = Object.keys(COLUMNS).length;
const filterMenu = (key, all) => filterFor(COLUMNS, cols, key, all);
const sortMenu = () => {
  const plain = SORTS[cols.sort] && !cols.flip, { name, ways } = COLUMNS[cols.sort];
  return dropdown('sort', 'Sort', [...Object.entries(SORTS).map(([k, x]) => [k, `Sort: ${x}`]), ...(plain ? [] : [['other', `Sort: ${name}, ${ways[Number(cols.flip)]}`]])], plain ? cols.sort : 'other', false);
};

// The first row: how many companies match every filter, not only the ones shown so far, and their averages.
function totalsHtml(rows) {
  const average = (read) => rows.reduce((sum, a) => sum + read(a), 0) / rows.length;
  const cell = { score: 'Total', company: `${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'company' : 'companies'}` };
  if (rows.length) Object.assign(cell, { users: average((a) => a.users).toFixed(1), points: average((a) => a.points).toFixed(1), recent: agoText(average((a) => a.lastH)) });
  return `<tr class="plg-total">${Object.entries(COLUMNS).map(([key, c]) => `<td class="${c.right ? 'r' : 'plg-nowrap'}">${!cell[key] ? '' : key in { score: 1, company: 1 } ? cell[key] : `<small>Average</small>${cell[key]}`}</td>`).join('')}</tr>`;
}

function rowHtml(a) {
  const open = ui.open === a.slug;
  const answer = (read) => (a.uses.length ? read() : '<span class="mc-none">Skipped</span>');
  return `
          <tr class="${open ? 'open' : ''}" data-slug="${a.slug}">
            <td><span class="plg-score"><select class="select" data-score="${a.name}" data-is="${a.shown}" aria-label="Score of ${a.name}">
              ${SCORES.map((s) => `<option ${s === a.shown ? 'selected' : ''}>${s}</option>`).join('')}</select></span></td>
            <td><div class="tm-co"><span class="plg-face sq" style="background:${colorOf(a)}" aria-hidden="true">${a.name[0]}</span><div><button type="button" class="plg-name" data-open="${a.slug}" aria-expanded="${open}">${a.name}</button>${a.surge ? '<span class="plg-chip surge" title="At least twice as many tests this week as the week before">Surge</span>' : ''}${a.keyH !== undefined ? '<span class="plg-chip key" title="Someone there created an API key, one of the strongest signs they want to buy">API key</span>' : ''}</div></div></td>
            <td>${answer(() => a.uses.map(cap).join(', '))}</td>
            <td>${answer(() => cap(a.cares.join(', ')))}</td>
            <td>${answer(() => a.heard)}</td>
            <td class="r">${a.users}</td>
            <td class="r"><b class="tm-points">${a.points}</b></td>
            <td class="plg-nowrap">${a.owner || '<span class="plg-none">Unassigned</span>'}</td>
            <td><span class="plg-chip ${a.inSequence ? 'seq' : 'wait'}">${a.inSequence ? 'in sequence' : 'untouched'}</span></td>
            <td class="plg-nowrap">${agoText(a.lastH)}</td>
          </tr>${open ? `
          <tr class="plg-more"><td colspan="${COUNT}">${detailHtml(a)}</td></tr>` : ''}`;
}

const chips = (list, cls) => list.map((x) => `<span class="plg-tag ${cls}">${x}</span>`).join('');
const fact = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;

// Dots over the last 14 days, oldest on the left.
function lineHtml(label, events, names) {
  const shown = events.filter((e) => e.h <= 14 * DAY);
  const text = shown.map((e) => `${names[e.type]}, ${agoText(e.h)}`);
  return `<div class="plg-line"><span>${label}</span><div role="img" aria-label="${label}: ${text.join('; ') || 'nothing in the last 14 days'}">
    ${shown.map((e, i) => `<i class="${e.type}" style="left:${(100 - (e.h / (14 * DAY)) * 100).toFixed(1)}%" title="${text[i]}"></i>`).join('')}</div></div>`;
}

function detailHtml(a) {
  return `
    <div class="plg-detail">
      <div class="plg-cols">
        <section>
          <h3>Onboarding Answers</h3>
          ${a.uses.length ? `<dl>
            ${fact('Use case', chips(a.uses, 'blue'))}
            ${fact('Cares about', chips(a.cares.map(cap), ''))}
            ${fact('Start mode', a.start)}
            ${fact('Heard via', a.heard)}
          </dl>` : '<p class="plg-sub">They skipped the questionnaire.</p>'}
          <div class="plg-steps">${a.steps.map(([name, done]) => `<span class="plg-chip ${done ? 'done' : 'todo'}">${done ? '✓' : '○'} ${name}</span>`).join('')}</div>
        </section>
        <section>
          <h3>Account</h3>
          <dl>
            ${fact('Owner', a.owner || '<span class="plg-none">Unassigned</span>')}
            ${fact('Usage', `<b>Testing score ${a.points}</b>`)}
            ${fact('Activity', a.lastH < DAY ? 'Active today' : `Last active ${agoText(a.lastH)}`)}
            ${fact('Outreach', a.inSequence ? '<span class="plg-good">In sequence</span>' : 'Untouched')}
            ${fact('', `<a class="plg-link" href="#sales-plg-${a.slug}">Open account page →</a>`)}
          </dl>
        </section>
      </div>
      <section class="plg-time">
        <h3>Timeline · Last 14 Days</h3>
        ${lineHtml('Test', a.tests, TEST_NAMES)}
        ${lineHtml('Comms', a.comms, COMM_NAMES)}
        ${[...a.tests, ...a.comms].some((e) => e.h <= 14 * DAY) ? `<p class="plg-key">${Object.entries({ ...TEST_NAMES, ...COMM_NAMES }).map(([k, name]) => `<span><i class="${k}"></i>${name}</span>`).join('')}</p>` : ''}
      </section>
    </div>`;
}

export function renderPlg(el, { search, toast }) {
  const slug = location.hash.replace(/^#\/?(sales|gtm)[/-]plg-?/, '');
  const account = companyIn(slug, (s) => SIGNUP_BY_SLUG.get(s));
  if (account && (backTo !== account.slug || search === searchAt)) {
    cols.open = '';
    if (backTo !== account.slug) { backTo = account.slug; searchAt = search; }
    renderTimingAccount(el, accountBySlug(account.slug), { toast, back: '#sales-plg', from: 'PLG Inbox' });
    return;
  }
  // Typing in the search box on an account page goes back to the list.
  if (account) try { history.replaceState(null, '', '#sales-plg'); } catch { /* not allowed in some embedded pages */ }
  document.title = 'PLG Inbox · Sales Operations';

  const mem = load();
  const inbox = ui.tab === 'inbox';
  const rows = applyColumns((inbox ? SIGNUPS.filter((a) => !ui.days || a.lastH <= ui.days * DAY) : REACTIVATION)
    .map((a) => ({ ...a, shown: scoreOf(a, mem), inSequence: inSequence(a, mem) }))
    .filter((a) => (!ui.temp || a.temp === ui.temp)
      && (!search || a.name.toLowerCase().includes(search) || a.contacts.some((c) => c.name.toLowerCase().includes(search)))), COLUMNS, cols);
  const scores = cols.picks.score || [];

  el.innerHTML = `
    <div class="plg">
      <div class="plg-head">
        <h1>${STAR}PLG Inbox</h1>
        <span class="plg-count" role="status">${rows.length} ${rows.length === 1 ? 'account' : 'accounts'}</span>
        <div class="plg-tabs" role="group" aria-label="Which signups">
          ${pill('data-tab', 'inbox', 'Inbox', inbox)}${pill('data-tab', 'reactivation', `Reactivation <b>${REACTIVATION.length}</b>`, !inbox)}
        </div>
      </div>
      <p class="lede">${inbox ? 'New signups, scored. Hover over a company to see its account page on the right, or click its row for onboarding answers and timeline.' : 'The signups that tested the most, then went quiet for over 30 days.'}</p>
      ${whyHtml('plg')}
      <h2 class="h2 pg-h">Accounts</h2>
      <div class="plg-bar">
        ${inbox ? `<div role="group" aria-label="Last active"><span class="plg-label">Last active</span>${PERIODS.map((d) => pill('data-days', d, d ? `${d}d` : 'All', ui.days === d)).join('')}</div>` : ''}
        <div role="group" aria-label="Score"><span class="plg-label">Score</span>${['', 'High', 'Medium', 'Check', 'Low'].map((s) => pill('data-filter', s, s || 'All', s ? scores.includes(s) : !scores.length)).join('')}</div>
        <div>
          ${filterMenu('owner', 'All owners')}
          ${dropdown('temp', 'Priority level, from the testing score', [['', 'Priority level: All'], ...['Hot', 'Warm', 'Cold'].map((x) => [x, `Priority level: ${x}`])], ui.temp, ui.temp)}
          ${filterMenu('use', 'All use cases')}
          ${filterMenu('heard', 'Heard via: All')}
          ${filterMenu('outreach', 'All outreach')}
          ${sortMenu()}
          ${ui.temp || anyUsed(cols, COLUMNS) ? '<button type="button" class="link-btn" data-clear>Clear filters</button>' : ''}
        </div>
      </div>
      <div class="cm-box"><div class="table-wrap tm-table plg-table"><table class="data">
        ${columnsHead(COLUMNS, cols)}
        <tbody>${totalsHtml(rows)}${rows.slice(0, ui.limit).map(rowHtml).join('') || `<tr class="plg-more"><td colspan="${COUNT}" class="empty-row">No accounts match. Try fewer filters.</td></tr>`}</tbody></table></div>${columnsMenu(COLUMNS, cols)}</div>
      ${rows.length > ui.limit ? `<button class="btn more" type="button" data-more>Show ${Math.min(PAGE, rows.length - ui.limit)} more</button>` : ''}
    </div>`;

  // Redraws, then puts the keyboard back where it was.
  const redraw = (focus) => { const left = el.querySelector('.plg-table')?.scrollLeft || 0; renderPlg(el, { search, toast }); const box = el.querySelector('.plg-table'); if (box) box.scrollLeft = left; if (focus) el.querySelector(focus)?.focus({ preventScroll: true }); };
  const on = (attr, event, fn) => el.querySelectorAll(`[${attr}]`).forEach((x) => x.addEventListener(event, () => fn(x.getAttribute(attr), x)));
  const pick = (attr, key, read = (v) => v) => on(attr, 'click', (v) => { Object.assign(ui, { [key]: read(v), limit: PAGE }); redraw(`[${attr}="${v}"]`); });
  pick('data-tab', 'tab');
  on('data-days', 'click', (v) => { delete cols.ranges.recent; Object.assign(ui, { days: Number(v), limit: PAGE }); redraw(`[data-days="${v}"]`); });
  on('data-filter', 'click', (v) => { cols.picks.score = v ? [v] : []; ui.limit = PAGE; redraw(`[data-filter="${v}"]`); });
  on('data-clear', 'click', () => { clearAll(cols); Object.assign(ui, { temp: '', limit: PAGE }); redraw('[data-menu="owner"]'); });
  wireDropdowns(el, (key, value) => {
    if (key === 'temp') ui.temp = value;
    else if (key === 'sort') { if (value !== 'other') Object.assign(cols, { sort: value, flip: false }); }
    else if (value !== 'many') cols.picks[key] = value ? [value] : [];
    ui.limit = PAGE;
    redraw(`[data-menu="${key}"]`);
  });
  // A range of days under Last active takes over from the buttons above the table, and the other way around.
  wireColumns(el, COLUMNS, cols, (focus) => { if (cols.ranges.recent?.some(Boolean)) ui.days = 0; ui.limit = PAGE; redraw(focus); });
  on('data-open', 'click', (s) => { ui.open = ui.open === s ? '' : s; redraw(`[data-open="${s}"]`); });
  // Clicking anywhere on a row opens it, except on something with a click of its own.
  el.querySelectorAll('.plg-table tr[data-slug]').forEach((row) => row.addEventListener('click', (e) => { if (!e.target.closest('a, button, select') && !getSelection().toString()) row.querySelector('.plg-name').click(); }));
  // Resting the mouse on a company's row opens its panel on the right, with everything that is on its account page.
  const table = el.querySelector('.plg-table');
  if (table) peekOnHover(table, (row) => row.querySelector('.plg-name')?.textContent, fullPanel(toast, { changed: () => redraw(), page: '#sales-plg', all: true }));
  on('data-score', 'change', (name, x) => { remember(mem, 'score', name, x.value); toast(`${name} scored ${x.value}`); redraw(`[data-score="${name}"]`); });
  el.querySelector('[data-more]')?.addEventListener('click', () => { ui.limit += PAGE; redraw(); });

  // Coming back from an account page, start from that account.
  if (backTo) {
    const row = !account && el.querySelector(`[data-slug="${backTo}"]`);
    backTo = '';
    if (row) requestAnimationFrame(() => { row.scrollIntoView({ block: 'center' }); row.querySelector('.plg-name').focus({ preventScroll: true }); });
  }
}
