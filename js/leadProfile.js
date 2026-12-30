import { ACCOUNT_BY_ID, SLOTS, TODAY, fmtDate } from './data.js';
import { customerDealsAt } from './missionData.js';
import { associateOf } from './team.js';
import { rng } from './rng.js';
import { save } from './store.js';
import { bindLead, leadCard } from './queue.js';
import { isSnoozed } from './leadActions.js';
import { fromIso } from './queueDialogs.js';
import { head } from './accountPage.js';

// The Priority Lead List's card for a company, on its account page, for every company on Mission Control. It is the same card with
// the same buttons, so calling, enrolling, finishing or snoozing one here shows on the Priority Lead List too.

const daysAgo = (n) => { const d = new Date(TODAY); d.setDate(d.getDate() - n); return d; };

// Customers with a deal are not on the Priority Lead List, so theirs is made here from what the Timing Engine knows.
// SAMPLE DATA: the people, the points, and when they were last enrolled.
const made = new Map();
function customerLead(a, visits) {
  if (made.has(a.name)) return made.get(a.name);
  const [deal] = customerDealsAt(a.name);
  const r = rng(`lead-${a.name}`);
  const id = `x-${a.slug}`;
  const recent = visits.filter((v) => v.h <= 30 * 24);
  const people = SLOTS.filter((s) => s.line === 'brand').map((s) => ({
    id: `${id}-${s.id}`, title: s.titles[Math.floor(r() * s.titles.length)], accountId: id, company: a.name, slotId: s.id, linkedin: true, fallback: false,
    sequenced: r() < 0.6, lastEmail: daysAgo(10 + Math.floor(r() * 50)), lastLinkedin: daysAgo(10 + Math.floor(r() * 50)),
  }));
  const points = 12 + Math.floor(r() * 17);
  const lead = {
    id, name: a.name, customer: true, area: a.industry, offering: 'brand', size: a.size > 200 ? '201+' : a.size > 50 ? '51–200' : a.size > 10 ? '11–50' : '1–10', contract: deal.contract,
    owner: associateOf(deal.owner), kind: 'intent', points, stage: points >= 25 ? 'Hot' : 'Engaged', delta: 0, people, unsequenced: people.filter((p) => !p.sequenced).length,
    visits: recent.length, lastVisit: recent.length ? new Date(Date.now() - recent[0].h * 36e5) : null, highIntent: recent.filter((v) => v.page === 'Pricing page').length,
  };
  ACCOUNT_BY_ID.set(id, lead);
  made.set(a.name, lead);
  return lead;
}

// The lead behind an account on the Timing Engine, or nothing when it has no deal on Mission Control.
export const leadFor = (a, visits) => a.deal?.account || (customerDealsAt(a.name).length ? customerLead(a, visits) : null);

export const leadSection = (lead, mem) => `
      ${head('Priority lead profile')}
      ${leadCard(lead, mem)}
      ${isSnoozed(mem, lead.id) ? `<p class="snoozed">Snoozed${mem.snoozed[lead.id].includes('-') ? ` until ${fmtDate(fromIso(mem.snoozed[lead.id]))}` : ''} · <button class="link-btn" type="button" data-wake>Bring it back</button></p>` : ''}`;

export function wireLead(el, lead, { mem, toast, redraw }) {
  bindLead(el, { mem, toast, redraw: () => redraw() });
  el.querySelector('[data-wake]')?.addEventListener('click', () => { delete mem.snoozed[lead.id]; save(mem); redraw(); });
}
