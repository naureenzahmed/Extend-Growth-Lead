import { briefingOf, colorOf } from './plgData.js';
import { CREDIT_PRICE } from '../revenue-ops/js/assumptions.js';
import { load } from './store.js';
import { actionsBar, bindAccount, cap, dateOf, day, head, list, notesOf, remember, signalsSection, titleBar } from './accountPage.js';
import { scoreOf } from './plg.js';

// The full page for one signup, opened from the PLG Inbox.
function billingText(a) {
  if (!a.credits) return 'Pay As You Go · no credits used in the last 30 days';
  const change = a.surge ? ` · up ${(a.week / a.weekBefore).toFixed(1)}x from last week` : '';
  return `Pay As You Go · ${a.credits.toLocaleString('en-US')} credits used in the last 30 days ($${Math.round(a.credits * CREDIT_PRICE).toLocaleString('en-US')})${change}`;
}

export function renderPlgAccount(el, a, { toast }) {
  document.title = `${a.name} · PLG Inbox`;
  const mem = load();
  const mine = (what) => mem.plg?.[what]?.[a.name];
  const score = scoreOf(a, mem);
  const watching = mine('watch') ?? a.score === 'High';
  const people = [...a.contacts, ...a.findable.slice(0, mine('people') || 0)];
  const left = a.findable.length - (mine('people') || 0);
  const comms = [...notesOf(mem, a.name).map((n) => ({ ...n, text: `Note: ${n.text}` })), ...a.comms.map((c) => ({ date: dateOf(c.h), text: c.text }))].sort((x, y) => y.date - x.date);
  const { summary, next } = briefingOf(a, score);

  el.innerHTML = `
    <div class="plg plg-page">
      ${actionsBar('#sales-plg')}
      ${titleBar({ ...a, color: colorOf(a), watching, kind: 'PLG', chips: `<span class="plg-chip done" title="A test run is 2 points, and trying a new feature is 6">Testing ${a.points}</span>` })}
      ${signalsSection(a.signals)}

      ${head('Briefing', '', '<button type="button" class="plg-refresh" data-refresh>↻ Refresh</button>')}
      <div class="plg-list plg-brief">
        <h3>Situation summary</h3><p>${summary}</p>
        <h3>Suggested next step</h3><p>${next}</p>
      </div>

      ${head('Contacts', people.length, `<button class="btn dark" type="button" data-find ${left ? '' : 'disabled'}>${left ? 'Find people' : 'Everyone found'}</button>`)}
      ${list(people.map((p) => `<div class="plg-item plg-person"><b>${p.name}</b><span>${p.title}</span><span>${p.how}</span></div>`), '')}

      ${head('Product Feedback', a.feedback.length)}
      ${list(a.feedback.map((f) => `<div class="plg-item"><span class="plg-id">${f.id}</span><span class="plg-chip ${f.what[0] === 'Defect' ? 'surge' : 'ask'}">${f.what[0]}</span>${f.what[1]}</div>`), 'No requests or defects yet.')}

      ${head('Billing', 'Orb')}
      ${list([`<p class="plg-item">${billingText(a)}</p>`])}

      ${head('Communication Activity', comms.length)}
      ${list(comms.map((c) => `<div class="plg-item plg-comm"><time>${day(c.date)}</time><p>${c.text}</p></div>`), 'Nobody has reached out yet.')}
    </div>`;

  const redraw = (focus) => { renderPlgAccount(el, a, { toast }); el.querySelector(focus)?.focus({ preventScroll: true }); };
  const on = (attr, fn) => el.querySelectorAll(`[${attr}]`).forEach((b) => b.addEventListener('click', () => fn(b)));

  bindAccount(el, {
    mem, name: a.name, watching, noteGoes: 'Communication Activity', toast, redraw,
    pager: [
      ['Company', `${a.industry}, ${a.size} employees`], ['Owner', a.owner || 'Unassigned'], ['Score', `${score}, testing score ${a.points}`],
      ['Use case', a.uses.map(cap).join(', ') || 'Not answered'], ['Cares about', a.cares.map(cap).join(', ') || 'Not answered'],
      ['Situation', summary], ['Next step', next], ['Billing', billingText(a)],
    ],
  });
  on('data-refresh', () => {
    redraw('[data-refresh]');
    el.querySelector('.plg-brief').classList.add('fresh');
    toast('Briefing is up to date');
  });
  on('data-find', () => {
    remember(mem, 'people', a.name, a.findable.length);
    toast(`${left} more people found with Clay (sample data)`);
    redraw('[data-note]');
  });
}
