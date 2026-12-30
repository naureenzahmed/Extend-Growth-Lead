import { ACCOUNTS, CONTACTS, NO_CONTACT } from './data.js';
import { SIGNUPS } from './plgData.js';
import { TABS, everyAccount } from '../revenue-ops/js/timing-data.js';
import { CUSTOMERS } from '../revenue-ops/js/customers.js';
import { anonName } from './names.js';
import { esc } from './accountPage.js';

// The search box at the top of the side menu, on every page. It lists every company, person and page that matches, wherever
// they are on the site. In Sales Operations it also narrows the open page as you type (js/app.js).
const MOST = 8;

// Everything there is to find: { name, note, href } leads to a page, and { name, note, company } opens the company panel.
// Made again each time someone starts a search, since a deal's stage can change.
let found = [];
function collect(sections) {
  const seen = new Map();
  const add = (name, entry) => { if (!seen.has(name)) seen.set(name, { name, ...entry }); };
  for (const s of SIGNUPS) add(s.name, { note: 'PLG Inbox · Signup', href: `#sales-plg-${s.slug}` });
  for (const a of everyAccount()) add(a.name, { note: `${a.customer ? 'Customer' : `${TABS[a.tab].name} · ${a.stage}`}${a.owner ? ` · ${a.owner}` : ''}`, href: `#sales-timing-${a.slug}` });
  for (const c of CUSTOMERS) add(c.company, { note: 'Customer · Growth Operations', company: c.company });
  for (const a of [...ACCOUNTS, ...NO_CONTACT]) add(a.name, { note: `Accounts · ${a.owner}`, company: a.name });
  const pages = [{ name: 'Home', note: 'Page', href: '#home' }, ...sections.flatMap((s) => Object.entries(s.pages).map(([k, p]) => ({ name: p.label, note: `Page · ${s.label}`, href: `#${s.key}-${k}` })))];
  // People go by one name on the Priority Lead List and another on Accounts, so both find them.
  const people = CONTACTS.map((c) => ({ name: anonName(c.id), also: c.name, note: `${c.title} at ${c.company}`, ...(({ href, company }) => ({ href, company }))(seen.get(c.company)) }));
  return [...pages, ...seen.values(), ...people].map((x) => ({ ...x, key: `${x.name} ${x.also || ''}`.toLowerCase() }));
}

export const searchBox = (value = '') => `
        <div class="search site-search">
          <input type="search" placeholder="Search the whole site" aria-label="Search companies, people and pages" autocomplete="off" value="${esc(value)}" />
          <div class="ss-list" hidden></div>
        </div>`;

// onInput gets what is typed. onPick is called when a result is chosen.
export function wireSearch(root, sections, { onInput = () => {}, onPick = () => {} } = {}) {
  const box = root.querySelector('.site-search'), input = box.querySelector('input'), list = box.querySelector('.ss-list');
  const hide = () => { list.hidden = true; };
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    if (!q) { hide(); return; }
    const all = found.filter((x) => x.key.includes(q));
    const rank = (x) => (x.key.startsWith(q) ? 0 : x.key.includes(` ${q}`) ? 1 : 2);
    const top = all.map((x, i) => [rank(x), i, x]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).slice(0, MOST).map((x) => x[2]);
    const text = (x) => `<b>${esc(x.name)}</b><span>${esc(x.note)}</span>`;
    list.innerHTML = `<p role="status">${all.length ? `${all.length.toLocaleString('en-US')} ${all.length === 1 ? 'result' : 'results'} across the site` : 'Nothing on the site matches.'}</p>`
      + top.map((x) => (x.href ? `<a href="${x.href}">${text(x)}</a>` : `<button type="button" data-company="${esc(x.company)}">${text(x)}</button>`)).join('');
    list.hidden = false;
  };
  const start = () => { found = collect(sections); draw(); };
  input.addEventListener('focus', start);
  input.addEventListener('input', () => { if (!found.length) found = collect(sections); draw(); onInput(input.value); });
  list.addEventListener('click', (e) => { if (e.target.closest('a, button')) { hide(); input.value = ''; onPick(); } });
  // The arrow keys move through the results, and Escape closes them.
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { hide(); input.focus(); hide(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' || list.hidden) return;
    const stops = [input, ...list.querySelectorAll('a, button')];
    const next = stops[stops.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1)];
    if (next) { e.preventDefault(); next.focus(); }
  });
  box.addEventListener('focusout', (e) => { if (!box.contains(e.relatedTarget)) setTimeout(() => { if (!box.contains(document.activeElement)) hide(); }, 150); });
}
