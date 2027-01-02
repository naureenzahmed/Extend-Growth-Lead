// Typing right on the one pager or a slide (collateral.js). A page marks what can be typed in:
//   data-f="title"   a box of the form
//   data-d="demoDate" a date of the form
//   data-l           one line of a list. The list has data-list="help", and each of its lines data-item, with the words before the colon in <b data-l>
//   data-e="price.0" anything else. Its words are kept in doc.edits, in place of the ones we write
import { TODAY, isoDate } from './data.js';
import { esc } from './accountPage.js';

export const own = (doc, key, words, tag = 'span') => `<${tag} data-e="${key}">${esc(doc.edits?.[key] ?? words)}</${tag}>`;
// What was typed over something we work out, such as the price, goes away when what it comes from changes.
export function forget(doc, start) {
  if (doc.edits) doc.edits = Object.fromEntries(Object.entries(doc.edits).filter(([key]) => !key.startsWith(start)));
}

const MOST = 200; // letters, for anything without a limit of its own
const wordsOf = (node) => (node?.textContent || '').replace(/\s+/g, ' ').trim();
const linesOf = (list) => [...list.querySelectorAll('[data-item]')].map((item) => {
  const name = wordsOf(item.querySelector('b[data-l]')).replace(/:/g, ''), words = wordsOf(item.querySelector(':not(b)[data-l]'));
  return name ? `${name}: ${words}` : words;
}).filter(Boolean).join('\n');
// "Jan 18, 2027", "Jan 18", "1/18/2027" or "1/18" as 2027-01-18, and null when it is not a date.
function dateOf(words) {
  const named = words.match(/^((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\.? (\d{1,2})(?:,? (\d{4}))?$/i), numbers = words.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
  const [, month, day, year = TODAY.getFullYear()] = named || numbers || [];
  const d = new Date(named ? `${month} ${day}, ${year}` : `${month}/${day}/${year}`);
  return !month || Number.isNaN(d.getTime()) || d.getDate() !== Number(day) ? null : isoDate(d);
}

// edited(key) is after doc.edits changes, set(name, value) is for a box, a list or a date, limits has the most letters of each, and draw draws the page again.
// Returns ready, to call after every draw.
export function bindSheet(view, { doc, set, edited, draw, limits, toast, fit = () => {} }) {
  const ready = () => view.querySelectorAll('[data-f], [data-d], [data-l], [data-e]').forEach((x) => {
    try { x.contentEditable = 'plaintext-only'; } catch { x.contentEditable = 'true'; }
  });
  const listOf = (x) => x.closest('[data-list]');
  const saveList = (list) => set(list.dataset.list, linesOf(list));
  const select = (x) => { x.focus(); getSelection().selectAllChildren(x); };

  view.addEventListener('beforeinput', (e) => {
    const typed = e.data ?? e.dataTransfer?.getData('text/plain');
    if (!typed) return;
    const t = e.target, name = t.dataset.f || (t.dataset.l !== undefined && listOf(t).dataset.list), most = limits[name] || MOST;
    const now = t.dataset.l !== undefined ? linesOf(listOf(t)) : t.textContent;
    if (now.length - getSelection().toString().length + typed.length > most) { e.preventDefault(); toast('That is as much as fits here'); }
  });
  view.addEventListener('input', ({ target: t }) => {
    if (t.dataset.e) { doc.edits = { ...doc.edits, [t.dataset.e]: wordsOf(t) }; edited(); }
    else if (t.dataset.f) set(t.dataset.f, wordsOf(t));
    else if (t.dataset.l !== undefined) saveList(listOf(t));
    fit();
  });
  view.addEventListener('keydown', (e) => {
    const t = e.target, item = t.closest?.('[data-item]');
    if (e.key === 'Escape' || (e.key === 'Enter' && !item)) { e.preventDefault(); t.blur(); }
    else if (e.key === 'Enter') { // a new line under this one
      e.preventDefault();
      const next = item.cloneNode(true), parts = [...next.querySelectorAll('[data-l]')];
      parts.forEach((x, i) => { x.textContent = i ? 'What it means' : 'New point'; });
      item.after(next);
      saveList(listOf(next));
      fit();
      select(parts[0]);
    } else if (e.key === 'Backspace' && item && !wordsOf(item) && item.parentNode.querySelectorAll('[data-item]').length > 1) { // an empty line goes away
      e.preventDefault();
      const list = listOf(item), all = [...list.querySelectorAll('[data-item]')], near = all[all.indexOf(item) - 1] || all[1];
      near.querySelector('[data-l]:last-child').focus();
      item.remove();
      saveList(list);
      fit();
    }
  });
  view.addEventListener('focusin', ({ target: t }) => { if (t.dataset.d) t.dataset.was = t.textContent; });
  view.addEventListener('focusout', ({ target: t, relatedTarget }) => {
    if (t.dataset.d && t.textContent !== t.dataset.was) {
      const words = wordsOf(t), iso = words ? dateOf(words) : '';
      if (iso === null) { t.textContent = t.dataset.was; toast('Type a date, such as Jan 18, 2027'); }
      else { set(t.dataset.d, iso); }
    }
    if (!view.contains(relatedTarget)) draw(); // going from one line to the next keeps the page as it is, so the click lands
  });
  return ready;
}
