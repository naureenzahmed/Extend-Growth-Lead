import { TABS, detailsOf } from './timing-data.js';
import { DAY, actionsBar, bindAccount, dateOf, day, head, list, notesOf, signalsSection, titleBar } from '../../js/accountPage.js';
import { dealTitle, opened } from '../../js/missionData.js';
import { feedbackSection, feedbackText, wireFeedback } from '../../js/feedback.js';
import { load } from '../../js/store.js';
import { leadFor, leadSection, wireLead } from '../../js/leadProfile.js';
import { closeOnPage, showOnPage } from '../../js/companyPanel.js';
import { stageChip } from './timing.js';
import { usageOf, usageSections } from './timing-usage.js';

// The page behind every company on the Timing Engine: its deals, signals, billing, usage, website visits, calls and what the team said about it.
// A company with a deal on Mission Control also has its Priority Lead List card, and what the company pop-up shows.
const money = (v) => `$${v.toLocaleString('en-US')}`;

export function renderTimingAccount(el, a, { toast }) {
  document.title = `${a.name} · Timing Engine`;
  const mem = load();
  const watching = mem.plg?.watch?.[a.name] ?? (a.hot || a.trend === 'down');
  const { deals, calls, slack } = detailsOf(a);
  const notes = notesOf(mem, a.name).sort((x, y) => y.date - x.date);
  const usage = usageOf(a, deals);
  const lead = leadFor(a, usage.visits);
  closeOnPage(); // stores anything typed there before the page is drawn again
  const steps = (n) => (n ? `<span class="tm-steps">${n} open next ${n === 1 ? 'step' : 'steps'}</span>` : '');

  el.innerHTML = `
    <div class="plg plg-page">
      ${actionsBar(opened.slug === a.slug ? '#sales-mission' : '#sales-timing')}
      ${titleBar({ ...a, watching, owner: a.team, kind: a.customer ? 'Customer' : TABS[a.tab].name, chips: `${stageChip(a.customer ? 'Customer' : a.stage)}<span class="plg-chip done">Testing ${a.points}</span>` })}

      ${head('Open deals', deals.length)}
      ${list(deals.map((d) => `
        <div class="plg-item tm-deal"><b>${dealTitle(d)}</b><span class="plg-chip upper ${d.stage === 'Onboarding' ? 'seq' : ''}">${d.stage}</span><b class="tm-money">${money(d.acv)}</b>
          <span class="plg-sub">Close ${day(d.close)} · Owner: ${d.owner}</span>${d.close < Date.now() - 864e5 ? '<span class="plg-chip surge">Past close date</span>' : ''}${steps(d.steps)}</div>`), 'No open deals.')}
${lead ? `${leadSection(lead, mem)}
      <div class="ci-inline"></div>` : ''}

      ${signalsSection(a.signals)}
${usageSections(usage)}

      ${feedbackSection(mem, a.name)}

      ${head('Calls', calls.length)}
      ${list(calls.map(([days, type, text, went]) => `
        <div class="plg-item tm-call"><time>${day(dateOf(days * DAY))}</time><span>${type}</span><p>${text}</p><span class="plg-tag ${went === 'stalled' ? 'red' : ''}">${went}</span></div>`), 'No calls yet.')}

      ${head('Slack')}
      ${slack ? `<div class="tm-slack"><p><span>Internal</span><span>Updated ${day(dateOf(a.signals[0].h))}</span></p><p>${slack}</p></div>` : list([], 'Nobody has written about this account lately.')}

      ${notes.length ? head('Notes', notes.length) + list(notes.map((n) => `<div class="plg-item plg-comm"><time>${day(n.date)}</time><p>${n.text}</p></div>`)) : ''}
    </div>`;

  const redraw = (focus) => { renderTimingAccount(el, a, { toast }); focus && el.querySelector(focus)?.focus({ preventScroll: true }); };
  const [main] = a.signals;
  wireFeedback(el);
  if (lead) {
    wireLead(el, lead, { mem, toast, redraw });
    showOnPage(el.querySelector('.ci-inline'), a.name);
  }
  bindAccount(el, {
    mem, name: a.name, watching, noteGoes: 'Notes', toast, redraw,
    pager: [
      ['Company', `${a.industry}, ${a.size} employees`], ['Owner', a.team || 'Unassigned'], ['Stage', a.customer ? 'Customer' : a.stage], ['Testing score', String(a.points)],
      ['Why now', `${main.what}, ${main.detail} (${day(dateOf(main.h))})`],
      ['Open deals', deals.map((d) => `${dealTitle(d)}, ${money(d.acv)}, closes ${day(d.close)}`).join('; ') || 'None'],
      ['Billing', usage.billing.map(([k, v]) => `${k}: ${v}`).join('; ')], ['Usage', `${usage.now.toLocaleString('en-US')} credits in the last 7 days. ${usage.change}`],
      ['Website visits', `${usage.visits.filter((v) => v.h <= 30 * DAY).length} in the last 30 days`],
      ['Has asked for', feedbackText(mem, a.name)],
      ['Last call', calls[0] ? `${day(dateOf(calls[0][0] * DAY))}: ${calls[0][2]}` : 'None'], ...(slack ? [['From Slack', slack]] : []),
    ],
  });
}
