// A menu under each column title of a table: sort by the column either way, and filter it. What a column can filter by depends on what it has:
//   options(row)  the answers to pick from, any number of them, as a list of [value, name]. read(row) gives the row's own values
//   range         a smallest and a largest number. read(row) gives the row's number, and range is what it counts
//   text          part of a name, or of what hint says
// Every column has name, by(x, y) for its first way of sorting, and ways, what to call the two ways. right lines it up with its numbers.
// state is { sort, flip, picks, ranges, text, open }, kept by the page, so its other filters can read and change the same thing.
import { dropdown } from './dropdown.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const newState = (sort) => ({ sort, flip: false, picks: {}, ranges: {}, text: {}, open: '' });

const used = (state, key) => Boolean(state.picks[key]?.length || state.ranges[key]?.some((v) => v !== '') || state.text[key]?.trim());
export const anyUsed = (state, columns) => Object.keys(columns).some((key) => used(state, key));
export const clearAll = (state) => Object.assign(state, { picks: {}, ranges: {}, text: {} });

// more is for ways of sorting that are not a column.
export function applyColumns(rows, columns, state, more = {}) {
  const { by } = columns[state.sort] || more[state.sort];
  return rows.filter((row) => Object.entries(columns).every(([key, c]) => {
    if (!used(state, key)) return true;
    const has = c.read(row);
    if (c.options) return state.picks[key].some((v) => has.includes(v));
    if (c.text) return has.toLowerCase().includes(state.text[key].trim().toLowerCase());
    const [low, high] = state.ranges[key];
    return (low === '' || has >= Number(low)) && (high === '' || has <= Number(high));
  })).sort((x, y) => (state.flip ? by(y, x) : by(x, y)));
}

// first is a heading to put before them, such as one for ticking rows.
export const columnsHead = (columns, state, first = '') => `<thead><tr>${first}${Object.entries(columns).map(([key, c]) => {
  const on = state.sort === key, filtered = used(state, key);
  return `<th scope="col" class="${c.right ? 'r' : ''}" ${on ? `aria-sort="${Boolean(c.down) !== state.flip ? 'descending' : 'ascending'}"` : ''}><button type="button" class="cm-title ${on || filtered ? 'on' : ''}" data-col="${key}" aria-haspopup="dialog" aria-expanded="${state.open === key}" aria-label="${c.name}${on ? `, sorted: ${c.ways[Number(state.flip)]}` : ''}${filtered ? ', filtered' : ''}: sort and filter">${c.name}${on ? `<i aria-hidden="true">${Boolean(c.down) !== state.flip ? '↓' : '↑'}</i>` : ''}${filtered ? '<i class="cm-dot" aria-hidden="true"></i>' : ''}<i class="cm-caret" aria-hidden="true">▾</i></button></th>`;
}).join('')}</tr></thead>`;

// A dropdown above the table for a column with answers. When more than one is picked under the title, it says how many.
export const filterMenu = (columns, state, key, all) => {
  const picks = state.picks[key] || [], { name, options } = columns[key];
  return dropdown(key, name, [['', all], ...options(), ...(picks.length > 1 ? [['many', `${name}: ${picks.length} picked`]] : [])], picks.length > 1 ? 'many' : picks[0] || '', picks.length > 0);
};

// Goes beside the table, not in it, so the table's own scrolling does not cut it off. columnsMenu() and the table share a box with class cm-box.
export function columnsMenu(columns, state) {
  const key = state.open, c = columns[key];
  if (!c) return '';
  const [low, high] = state.ranges[key] || ['', ''];
  const number = (i, label, value) => `<label>${label}<input class="q-input" type="text" inputmode="numeric" maxlength="6" data-cm-range="${i}" value="${esc(value)}" /></label>`;
  return `<div class="cm-menu" role="dialog" aria-label="Sort and filter ${c.name}">
      <p class="cm-head">Sort</p>
      ${c.ways.map((way, i) => `<button type="button" class="cm-way" data-cm-sort="${i}" aria-pressed="${state.sort === key && Number(state.flip) === i}">${way}</button>`).join('')}
      <p class="cm-head">Filter${used(state, key) ? '<button type="button" class="link-btn" data-cm-clear>Clear</button>' : ''}</p>
      ${c.options ? `<div class="cm-list">${c.options().map(([value, name], i) => `<label><input type="checkbox" data-cm-pick="${i}" value="${esc(value)}" ${state.picks[key]?.includes(value) ? 'checked' : ''} />${esc(name)}</label>`).join('')}</div>`
    : c.text ? `<input class="q-input cm-text" type="text" placeholder="${c.hint || 'Part of the name'}" aria-label="${c.name} contains" data-cm-text value="${esc(state.text[key] || '')}" />`
      : `<div class="cm-range">${number(0, `From`, low)}${number(1, 'To', high)}<span>${c.range}</span></div>`}
    </div>`;
}

let close = null; // closes the menu that is open
document.addEventListener('click', (e) => { if (close && !e.target.closest('.cm-menu, [data-col]')) close(); });
document.addEventListener('keydown', (e) => { if (close && e.key === 'Escape') close(true); });
window.addEventListener('hashchange', () => close?.());

// changed(focus) draws the page again after a choice and puts the keyboard on focus.
export function wireColumns(el, columns, state, changed) {
  const box = el.querySelector('.cm-box'), menu = box?.querySelector('.cm-menu'), key = state.open;
  const title = key && box?.querySelector(`[data-col="${key}"]`);
  box?.querySelectorAll('[data-col]').forEach((b) => b.addEventListener('click', () => {
    state.open = state.open === b.dataset.col ? '' : b.dataset.col;
    changed(state.open ? '.cm-way' : `[data-col="${b.dataset.col}"]`);
  }));
  close = null;
  if (!menu) return;
  // Under its title, without running off either side. The page is zoomed, so what is measured is scaled back.
  const place = () => {
    const at = box.getBoundingClientRect(), t = title.getBoundingClientRect(), scale = menu.getBoundingClientRect().width / menu.offsetWidth || 1;
    menu.style.top = `${(t.bottom - at.top) / scale + 8}px`;
    menu.style.left = `${Math.max(0, Math.min((t.left - at.left) / scale, at.width / scale - menu.offsetWidth))}px`;
  };
  close = (back) => {
    state.open = '';
    close = null;
    menu.remove();
    title.setAttribute('aria-expanded', 'false');
    if (back) title.focus({ preventScroll: true });
  };
  requestAnimationFrame(place); // the table is back where it was scrolled to by then
  const on = (attr, event, fn) => menu.querySelectorAll(`[${attr}]`).forEach((x) => x.addEventListener(event, () => fn(x, x.getAttribute(attr))));
  on('data-cm-sort', 'click', (_, i) => { Object.assign(state, { sort: key, flip: i === '1' }); changed(`[data-cm-sort="${i}"]`); });
  on('data-cm-clear', 'click', () => { delete state.picks[key]; delete state.ranges[key]; delete state.text[key]; changed('.cm-way'); });
  on('data-cm-pick', 'change', (x, i) => {
    const picks = (state.picks[key] || []).filter((v) => v !== x.value);
    state.picks[key] = x.checked ? [...picks, x.value] : picks;
    changed(`[data-cm-pick="${i}"]`);
  });
  const typed = (x, focus) => { const caret = x.selectionStart; changed(focus); el.querySelector(focus)?.setSelectionRange(caret, caret); };
  on('data-cm-text', 'input', (x) => { state.text[key] = x.value; typed(x, '[data-cm-text]'); });
  on('data-cm-range', 'input', (x, i) => {
    x.value = x.value.replace(/\D/g, '');
    state.ranges[key] = [0, 1].map((n) => (n === Number(i) ? x.value : state.ranges[key]?.[n] || ''));
    typed(x, `[data-cm-range="${i}"]`);
  });
}
