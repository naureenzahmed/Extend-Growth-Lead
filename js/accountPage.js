import { titleCase } from './titles.js';
import { save } from './store.js';
import { openDialog } from './queueDialogs.js';

// Parts of the company page (revenue-ops/js/timing-account.js). Notes and Watching are kept by company name.
export const DAY = 24; // times are in hours before now
export const dateOf = (h) => new Date(Date.now() - h * 36e5);
// How long ago, in minutes: steps of 5 up to an hour, and whole hours up to 24. Both round up, so something 7 hours ago or less is
// what "Last 7 hours" on the Timing Engine finds.
export const minutesAgo = (h) => { const m = Math.round(h * 60); return m <= 60 ? Math.max(5, Math.ceil(m / 5) * 5) : Math.ceil(m / 60) * 60; };
export const agoText = (h) => {
  const m = minutesAgo(h), days = Math.floor(h / DAY);
  return m < 60 ? `${m} min ago` : m <= DAY * 60 ? `${m / 60} hr ago` : `${days} ${days === 1 ? 'day' : 'days'} ago`;
};
export const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const day = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const monthDay = (h) => { const d = dateOf(h); return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Changes one thing we remember about an account: its score, notes, people found or whether we watch it.
export function remember(mem, what, name, value) {
  mem.plg = { ...mem.plg, [what]: { ...mem.plg?.[what], [name]: value } };
  save(mem);
}
export const notesOf = (mem, name) => (mem.plg?.notes?.[name] || []).map((n) => ({ date: new Date(n.at), text: esc(n.text) }));

export const head = (title, note = '', button = '') => `<div class="plg-sec"><h2 class="h2">${titleCase(title)}</h2>${note !== '' ? `<span>(${note})</span>` : ''}${button}</div>`;
export const list = (items, none) => `<div class="plg-list">${items.join('') || `<p class="plg-item plg-sub">${none}</p>`}</div>`;

export const actionsBar = (back) => `
      <div class="plg-actions">
        <a href="${back}" class="plg-back">← Back</a>
        <button class="btn" type="button" data-note>Log note</button>
        <button class="btn" type="button" data-pager>One pager</button>
        <button class="btn" type="button" data-app="HubSpot">↻ Sync from HubSpot</button>
        <button class="btn" type="button" data-app="HubSpot">HubSpot ↗</button>
        <button class="btn" type="button" data-app="PostHog">PostHog ↗</button>
      </div>`;

export const tagsHtml = ({ industry, size, kind, owner }) => `
      <p class="plg-tags">
        <span class="plg-tag blue">${industry}</span>${size ? `<span class="plg-tag">${size} emp</span>` : ''}<span class="plg-tag">${kind}</span>
        ${owner ? `<span class="plg-tag green">Owner ${owner.split(' + ')[0]}</span><span class="plg-tag green">Engineer ${owner.split(' + ')[1]}</span>` : '<span class="plg-tag amber">Unassigned</span>'}
      </p>`;

// chips go after Watching. owner is 'Scott + Addison', the account owner and then the forward deployed engineer who works with them, or empty.
export const titleBar = ({ name, color, watching, chips, industry, size, kind, owner }) => `
      <div class="plg-title">
        <span class="plg-face big" style="background:${color}" aria-hidden="true">${name[0]}</span>
        <h1>${name}</h1>
        <button type="button" class="plg-chip watch ${watching ? 'on' : ''}" data-watch aria-pressed="${watching}">${watching ? 'Watching' : 'Watch'}</button>
        ${chips}
      </div>
      ${tagsHtml({ industry, size, kind, owner })}`;

// h is hours ago. watch marks something to keep an eye on, instead of the week it happened in.
const whenOf = (s) => (s.watch ? ['wait', 'Watching'] : s.h <= 7 * DAY ? ['week', 'This week'] : s.h <= 14 * DAY ? ['todo', 'Last week'] : ['todo', 'Earlier']);
export const signalsSection = (signals) => `
      ${head('Signals', `${signals.filter((s) => s.h <= 14 * DAY).length} in 14d`)}
      ${list(signals.map((s) => `
        <div class="plg-item plg-signal"><time>${s.h <= DAY ? agoText(s.h) : monthDay(s.h)}</time><p>${s.what} <span>— ${s.detail}</span></p>
          <span class="plg-chip upper ${whenOf(s)[0]}">${whenOf(s)[1]}</span><b title="Signal strength, out of 100">${s.strength}</b></div>`), 'Nothing in the last 14 days.')}`;

// Log note, One pager, the apps and Watching. pager is a list of [label, text]; redraw takes what to put the keyboard on.
export function bindAccount(el, { mem, name, watching, pager, noteGoes, toast, redraw }) {
  const on = (attr, fn) => el.querySelectorAll(`[${attr}]`).forEach((b) => b.addEventListener('click', () => fn(b)));
  on('data-note', () => {
    let text = '';
    const { dlg, ready } = openDialog({
      title: 'Log a note', who: name, go: 'Save note',
      body: '<label class="q-field" style="margin:18px 0">Note<textarea class="q-input q-notes" rows="4"></textarea></label>',
      onContinue: () => {
        remember(mem, 'notes', name, [...(mem.plg?.notes?.[name] || []), { at: Date.now(), text }]);
        toast(`Note added to ${noteGoes}`);
        redraw('[data-note]');
      },
    });
    const box = dlg.querySelector('textarea');
    box.addEventListener('input', () => { text = box.value.trim(); ready(Boolean(text)); });
    box.focus();
  });
  on('data-pager', () => openDialog({
    title: 'One pager', who: name, go: 'Copy text',
    body: `<dl class="plg-pager">${pager.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`,
    onContinue: () => navigator.clipboard.writeText([name, ...pager.map(([k, v]) => `${k}: ${v}`)].join('\n'))
      .then(() => toast('One pager copied'), () => toast('The browser did not allow copying')),
  }).ready(true));
  on('data-app', (b) => toast(`${b.dataset.app} is not connected yet, so this is sample data`));
  on('data-watch', () => { remember(mem, 'watch', name, !watching); redraw('[data-watch]'); });
}
