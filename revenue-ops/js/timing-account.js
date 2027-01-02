import { buyingSection } from '../../js/buying.js';
import { whyHtml } from '../../js/why.js';
import { ONBOARDING } from '../../js/accountStatus.js';
import { TABS, detailsOf } from './timing-data.js';
import { DAY, actionsBar, agoText, bindAccount, cap, dateOf, day, head, list, notesOf, signalsSection, tagsHtml, titleBar } from '../../js/accountPage.js';
import { dealTitle, opened } from '../../js/missionData.js';
import { feedbackSection, feedbackText, wireFeedback } from '../../js/feedback.js';
import { load } from '../../js/store.js';
import { leadFor } from '../../js/companies.js';
import { leadSection, wireLead } from '../../js/leadProfile.js';
import { briefingOf } from '../../js/plgData.js';
import { scoreOf } from '../../js/plg.js';
import { closeOnPage, showOnPage } from '../../js/companyPanel.js';
import { stageChip } from './timing.js';
import { usageOf, usageSections } from './timing-usage.js';

// The page behind every company on Mission Control, the Timing Engine and the PLG Inbox, always with the same sections: its deals, lead
// profile, company profile, signals, billing, usage, website visits, what it asked for, calls, Slack and notes.
// back is the page it was opened from, and from that page's name.
const money = (v) => `$${v.toLocaleString('en-US')}`;

// What is only on this page, and in the panel on the PLG Inbox (full-panel.js): top is what it is and its open deals, and rest is its
// billing, usage, website visits, what it asked for, calls, Slack and notes.
export function ownSections(a, mem) {
  const { deals, calls, slack } = detailsOf(a);
  const notes = notesOf(mem, a.name).sort((x, y) => y.date - x.date);
  const usage = usageOf(a, deals);
  const steps = (n) => (n ? `<span class="tm-steps">${n} open next ${n === 1 ? 'step' : 'steps'}</span>` : '');
  const dealsHtml = `
      ${head('Open deals', deals.length)}
      ${list(deals.map((d) => `
        <div class="plg-item tm-deal"><b>${dealTitle(d)}</b><span class="plg-chip upper ${d.stage === ONBOARDING ? 'seq' : ''}">${d.stage}</span><b class="tm-money">${money(d.acv)}</b>
          <span class="plg-sub">Close ${day(d.close)} · Owner: ${d.owner}</span>${d.close < Date.now() - 864e5 ? '<span class="plg-chip surge">Past close date</span>' : ''}${steps(d.steps)}</div>`), 'No open deals.')}`;
  return {
    deals, dealsHtml, calls, slack, usage,
    top: `<p class="tp-chips">${chipsOf(a)}</p>${tagsHtml(aboutOf(a))}${dealsHtml}`,
    rest: `
${usageSections(usage)}

      ${feedbackSection(mem, a.name)}

      ${head('Calls', calls.length)}
      ${list(calls.map(([days, type, text, went]) => `
        <div class="plg-item tm-call"><time>${day(dateOf(days * DAY))}</time><span>${type}</span><p>${text}</p><span class="plg-tag ${went === 'stalled' ? 'red' : ''}">${went}</span></div>`), 'No calls yet.')}

      ${head('Slack')}
      ${slack ? `<div class="tm-slack"><p><span>Internal</span><span>Updated ${day(dateOf(a.signals[0]?.h || 0))}</span></p><p>${slack}</p></div>` : list([], 'Nobody has written about this account lately.')}

      ${notes.length ? head('Notes', notes.length) + list(notes.map((n) => `<div class="plg-item plg-comm"><time>${day(n.date)}</time><p>${n.text}</p></div>`)) : ''}`,
  };
}
const chipsOf = (a) => `${stageChip(a.customer ? 'Customer' : a.stage)}<span class="plg-chip done">Testing ${a.points}</span>`;
const aboutOf = (a) => ({ ...a, owner: a.team, kind: a.customer ? 'Customer' : TABS[a.tab].name });

export function renderTimingAccount(el, a, { toast, back = opened.slug === a.slug ? '#sales-mission' : '#sales-timing', from = 'Timing Engine' }) {
  document.title = `${a.name} · ${from}`;
  const mem = load();
  const watching = mem.plg?.watch?.[a.name] ?? (a.signup ? a.signup.score === 'High' : a.hot || a.trend === 'down');
  const own = ownSections(a, mem), { deals, calls, slack, usage } = own;
  const lead = leadFor(a, usage.visits);
  closeOnPage(); // stores anything typed there before the page is drawn again

  el.innerHTML = `
    <div class="plg plg-page">
      ${actionsBar(back)}
      ${titleBar({ ...aboutOf(a), watching, chips: chipsOf(a) })}

      ${whyHtml('company', `${from === 'PLG Inbox' ? '#sales-plg' : '#sales-timing'}-${a.slug}`)}

      ${own.dealsHtml}
${leadSection(lead, mem)}
      <div class="ci-inline"></div>

      ${signalsSection(a.signals)}
      ${buyingSection(a)}
      ${own.rest}
    </div>`;

  const redraw = (focus) => { renderTimingAccount(el, a, { toast, back, from }); focus && el.querySelector(focus)?.focus({ preventScroll: true }); };
  const [main] = a.signals;
  const brief = a.signup && briefingOf(a.signup, scoreOf(a.signup, mem));
  wireFeedback(el);
  wireLead(el, lead, { mem, toast, redraw });
  showOnPage(el.querySelector('.ci-inline'), a.name);
  bindAccount(el, {
    mem, name: a.name, watching, noteGoes: 'Notes', toast, redraw,
    pager: [
      ['Company', a.added && !a.pulled ? 'Added by you, so we only know its name' : `${a.industry}, ${a.size} employees`], ['Owner', a.team || 'Unassigned'], ['Stage', a.customer ? 'Customer' : a.stage], ['Testing score', String(a.points)],
      ['Why now', main ? `${main.what}, ${main.detail} (${main.h <= DAY ? agoText(main.h) : day(dateOf(main.h))})` : 'Nothing in the last 14 days'],
      ...(brief ? [['Score', scoreOf(a.signup, mem)], ['Use case', a.signup.uses.map(cap).join(', ') || 'Not answered'], ['Cares about', a.signup.cares.map(cap).join(', ') || 'Not answered'], ['Situation', brief.summary], ['Next step', brief.next]] : []),
      ['Open deals', deals.map((d) => `${dealTitle(d)}, ${money(d.acv)}, closes ${day(d.close)}`).join('; ') || 'None'],
      ['Billing', usage.billing.map(([k, v]) => `${k}: ${v}`).join('; ')], ['Usage', `${usage.now.toLocaleString('en-US')} credits in the last 7 days. ${usage.change}`],
      ['Website visits', `${usage.visits.filter((v) => v.h <= 30 * DAY).length} in the last 30 days`],
      ['Has asked for', feedbackText(mem, a.name)],
      ['Last call', calls[0] ? `${day(dateOf(calls[0][0] * DAY))}: ${calls[0][2]}` : 'None'], ...(slack ? [['From Slack', slack]] : []),
    ],
  });
}
