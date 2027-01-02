import { esc } from './accountPage.js';

// A box you can type in with a list under it: it filters as you type, and its last option adds what is not there.
export const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const byName = (a, b) => a.name.localeCompare(b.name, 'en', { numeric: true });
// What someone types ends up on other pages, so it can never hold any HTML.
export const clean = (s) => s.replace(/[<>"]/g, '').trim();
const MOST = 100; // how many of each group are listed at once. Typing finds the rest.

export const pickerHtml = ({ name, label, list, hint, below = '' }) => `
  <div class="q-field cp" data-picker="${name}">
    <label for="cp-${name}">${label}</label>
    <div class="cp-box">
      <input class="q-input" id="cp-${name}" name="${name}" maxlength="80" autocomplete="off" placeholder="${hint}" role="combobox" aria-expanded="false" aria-controls="cp-${name}-list" aria-autocomplete="list" />
      <div class="cp-menu" hidden><div class="cp-list" id="cp-${name}-list" role="listbox" aria-label="${list}"></div></div>
    </div>${below}
  </div>`;

// groups() gives [[title, [{ name, note }]]] each time the list opens. onPick(item) is called after one is picked, and onAdd(name) to
// add one, with an empty name when nothing new was typed. Without onAdd, nothing can be added.
// While they type, Enter picks the first match, unless keepTyped() says to leave what they typed. Picking fills in the box and sends its input event, as if it was typed.
// Returns fill, to do the same from the page.
export function bindPicker(el, { name, addLabel, none, groups, more = 'Type a name to find one.', keepTyped = () => false, onPick = () => {}, onAdd }) {
  const root = el.querySelector(`[data-picker="${name}"]`);
  const input = root.querySelector('input'), menu = root.querySelector('.cp-menu'), list = root.querySelector('.cp-list');
  let options = [];
  let at = -1;
  let all; // looked up when the list opens
  let shown = []; // the items in the list, in order
  let quiet = false; // true while the box is filled in for them, so the list stays closed

  const close = () => { menu.hidden = true; at = -1; all = undefined; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const mark = (i) => {
    options[at]?.classList.remove('at');
    at = i;
    options[at]?.classList.add('at');
    options[at]?.scrollIntoView({ block: 'nearest' });
    if (options[at]) input.setAttribute('aria-activedescendant', options[at].id);
  };
  const open = (search = '') => {
    const q = search.trim().toLowerCase();
    all ||= groups();
    const found = all.map(([title, items]) => [title, items.filter((c) => c.name.toLowerCase().includes(q))]).filter(([, items]) => items.length);
    const isNew = clean(search) && !all.some(([, items]) => items.some((c) => same(c.name, clean(search))));
    shown = [];
    const option = (c) => { shown.push(c); return `<div class="cp-option" role="option" id="cp-${name}-${shown.length}" aria-selected="${c.on ?? same(c.name, input.value)}" data-item="${shown.length - 1}"><b>${esc(c.name)}</b><span>${esc(c.note)}</span></div>`; };
    const count = (n) => n.toLocaleString('en-US');
    const add = onAdd ? `<div class="cp-option add" role="option" id="cp-${name}-add" aria-selected="false" data-add="${isNew ? esc(clean(search)) : ''}">+ ${isNew ? `Add “${esc(clean(search))}”` : addLabel}</div>` : '';
    list.innerHTML = found.map(([title, items]) => `<div role="group" aria-label="${esc(title)}"><p>${esc(title)} <span>${count(items.length)}</span></p>${items.slice(0, MOST).map(option).join('')}${items.length > MOST ? `<p>${count(items.length - MOST)} more. ${more}</p>` : ''}</div>`).join('')
      + (found.length ? '' : `<p>${none}</p>`)
      + add;
    options = [...list.querySelectorAll('.cp-option')];
    menu.hidden = false;
    list.scrollTop = 0;
    input.setAttribute('aria-expanded', 'true');
    mark(q && !keepTyped() ? 0 : -1);
  };
  const fill = (text) => {
    quiet = true;
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    quiet = false;
    close();
  };
  const choose = (o) => {
    if (o.dataset.item) { const item = shown[o.dataset.item]; fill(item.name); onPick(item); return; }
    const typed = o.dataset.add;
    close();
    onAdd(typed);
  };

  input.addEventListener('click', () => (menu.hidden ? open() : close()));
  input.addEventListener('input', () => { if (!quiet) open(input.value); });
  input.addEventListener('blur', close);
  input.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      if (menu.hidden) open();
      mark(at < 0 ? (step > 0 ? 0 : options.length - 1) : (at + step + options.length) % options.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!menu.hidden && options[at]) choose(options[at]);
      else close();
    } else if (e.key === 'Escape' && !menu.hidden) { e.preventDefault(); close(); }
  });
  // Pressing the mouse in the list would take the keyboard out of the box, which closes the list before the click.
  menu.addEventListener('mousedown', (e) => e.preventDefault());
  menu.addEventListener('click', (e) => { const o = e.target.closest('.cp-option'); if (o) choose(o); });
  return fill;
}
