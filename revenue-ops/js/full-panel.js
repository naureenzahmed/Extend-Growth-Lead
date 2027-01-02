import { buyingSection } from '../../js/buying.js';
import { everyAccount } from './timing-data.js';
import { usageOf } from './timing-usage.js';
import { esc, head, signalsSection } from '../../js/accountPage.js';
import { bestContact } from '../../js/data.js';
import { leadFor } from '../../js/companies.js';
import { lastEnrolled, runAction } from '../../js/leadActions.js';
import { leadSection, wireLead } from '../../js/leadProfile.js';
import { choicesFor } from '../../js/queueDialogs.js';
import { opened } from '../../js/missionData.js';
import { wireFeedback } from '../../js/feedback.js';
import { ownSections } from './timing-account.js';
import { load } from '../../js/store.js';

// What the company panel also shows on Mission Control, the Timing Engine and the PLG Inbox, from the company's full page (timing-account.js): how to contact them by email
// and on LinkedIn and the lead profile above the company profile and its activities, and the signals below them.
const CHANNEL = {
  email: { title: 'Contact by Email', reach: (p, email) => esc(email || 'No email address yet') },
  linkedin: { title: 'Contact by LinkedIn Message', reach: (p) => (p.linkedin ? 'Profile on file' : 'No profile on file yet') },
};
const contactHtml = (key, lead, p, email, mem) => {
  const { title, reach } = CHANNEL[key], last = p && lastEnrolled(mem, p, key);
  return `
      ${head(title)}
      ${p ? `<div class="plg-list tp-contact">
        <p class="tp-who"><b>${esc(p.name)}</b>, ${esc(p.title)}<small>${reach(p, email)}${last ? ` · ${last}` : ''}</small></p>
        ${choicesFor(key, lead, p).map((g) => `${g.label ? `<p class="tp-group">${g.label}</p>` : ''}${g.items.map((x) => `<button type="button" class="tp-choice" data-way="${key}" data-choice="${esc(x.name)}" aria-haspopup="dialog"><b>${esc(x.name)}</b><small>${esc(x.why)}</small></button>`).join('')}`).join('')}
      </div>` : '<div class="plg-list"><p class="plg-item plg-sub">Nobody found here yet.</p></div>'}`;
};

// For the company panel: what goes above and below its own sections, and what its buttons do. Null for a company we have no page for.
// changed is called after one of the buttons changed something, mission is for going back to Mission Control from the full page,
// page is where that page's address starts, and all is for showing everything on it instead of only the parts above.
export const fullPanel = (toast, { changed, mission = false, page = '#sales-timing', all = false } = {}) => (name, { contacts }) => {
  const a = everyAccount().find((x) => x.name === name);
  if (!a) return null;
  const mem = load(), lead = leadFor(a, usageOf(a, []).visits), p = bestContact(lead);
  const own = all && ownSections(a, mem);
  const email = p && contacts.find((c) => c.name === p.name)?.email;
  return {
    above: `
      <p class="tp-full"><a href="${page}-${a.slug}">Open the full page</a></p>
      ${own ? own.top : ''}
      ${contactHtml('email', lead, p, email, mem)}
      ${contactHtml('linkedin', lead, p, email, mem)}
      ${leadSection(lead, mem)}
      ${head('Company profile')}`,
    below: `
      ${signalsSection(a.signals)}
      ${buyingSection(a)}
      ${own ? own.rest : ''}`,
    wire(above, draw, below) {
      if (own) wireFeedback(below);
      const redraw = () => { changed?.(); draw(); };
      above.querySelector('.tp-full a').addEventListener('click', () => { opened.slug = mission ? a.slug : ''; });
      wireLead(above, lead, { mem, toast, redraw });
      above.querySelectorAll('[data-way]').forEach((b) => b.addEventListener('click', () => runAction(b.dataset.way, lead, p, { mem, toast, redraw, start: b.dataset.choice })));
    },
  };
};
