import { TABS, detailsOf } from './timing-data.js';
import { DAY, actionsBar, bindAccount, dateOf, day, head, list, notesOf, signalsSection, titleBar } from '../../js/accountPage.js';
import { opened } from '../../js/missionData.js';
import { feedbackSection, feedbackText, wireFeedback } from '../../js/feedback.js';
import { load } from '../../js/store.js';
import { stageChip } from './timing.js';

// The page behind every company on the Timing Engine: its deals, signals, calls and what the team said about it.
const money = (v) => `$${v.toLocaleString('en-US')}`;

export function renderTimingAccount(el, a, { toast }) {
  document.title = `${a.name} · Timing Engine`;
  const mem = load();
  const watching = mem.plg?.watch?.[a.name] ?? (a.hot || a.trend === 'down');
  const { deals, calls, slack } = detailsOf(a);
  const notes = notesOf(mem, a.name).sort((x, y) => y.date - x.date);
  const short = a.name.split(' ')[0];
  const closes = deals.map(([, , , days]) => dateOf(-days * DAY));
  const dealName = ([kind], i) => `${short} | ${kind}${kind === 'Renewal' ? ` ${closes[i].getMonth() + 1}/${String(closes[i].getFullYear()).slice(2)}` : ''}`;
  const steps = (n) => (n ? `<span class="tm-steps">${n} open next ${n === 1 ? 'step' : 'steps'}</span>` : '');

  el.innerHTML = `
    <div class="plg plg-page">
      ${actionsBar(opened.slug === a.slug ? '#sales-mission' : '#sales-timing')}
      ${titleBar({ ...a, watching, owner: a.team, kind: a.customer ? 'Customer' : TABS[a.tab].name, chips: `${stageChip(a.customer ? 'Customer' : a.stage)}<span class="plg-chip done">Testing ${a.points}</span>` })}

      ${head('Open deals', deals.length)}
      ${list(deals.map((d, i) => `
        <div class="plg-item tm-deal"><b>${dealName(d, i)}</b><span class="plg-chip upper ${d[1] === 'Onboarding' ? 'seq' : ''}">${d[1]}</span><b class="tm-money">${money(d[2])}</b>
          <span class="plg-sub">Close ${day(closes[i])} · Owner: ${d[5] || a.owner}</span>${steps(d[4])}</div>`), 'No open deals yet.')}

      ${signalsSection(a.signals)}

      ${feedbackSection(mem, a.name)}

      ${head('Calls', calls.length)}
      ${list(calls.map(([days, type, text, went]) => `
        <div class="plg-item tm-call"><time>${day(dateOf(days * DAY))}</time><span>${type}</span><p>${text}</p><span class="plg-tag ${went === 'stalled' ? 'red' : ''}">${went}</span></div>`), 'No calls yet.')}

      ${head('Slack')}
      ${slack ? `<div class="tm-slack"><p><span>Internal</span><span>Updated ${day(dateOf(a.signals[0].h))}</span></p><p>${slack}</p></div>` : list([], 'Nobody has written about this account lately.')}

      ${notes.length ? head('Notes', notes.length) + list(notes.map((n) => `<div class="plg-item plg-comm"><time>${day(n.date)}</time><p>${n.text}</p></div>`)) : ''}
    </div>`;

  const redraw = (focus) => { renderTimingAccount(el, a, { toast }); el.querySelector(focus)?.focus({ preventScroll: true }); };
  const [main] = a.signals;
  wireFeedback(el);
  bindAccount(el, {
    mem, name: a.name, watching, noteGoes: 'Notes', toast, redraw,
    pager: [
      ['Company', `${a.industry}, ${a.size} employees`], ['Owner', a.team || 'Unassigned'], ['Stage', a.customer ? 'Customer' : a.stage], ['Testing score', String(a.points)],
      ['Why now', `${main.what}, ${main.detail} (${day(dateOf(main.h))})`],
      ['Open deals', deals.map((d, i) => `${dealName(d, i)}, ${money(d[2])}, closes ${day(closes[i])}`).join('; ') || 'None'],
      ['Has asked for', feedbackText(mem, a.name)],
      ['Last call', calls[0] ? `${day(dateOf(calls[0][0] * DAY))}: ${calls[0][2]}` : 'None'], ...(slack ? [['From Slack', slack]] : []),
    ],
  });
}
