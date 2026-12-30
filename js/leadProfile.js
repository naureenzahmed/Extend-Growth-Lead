import { ACCOUNT_BY_ID, SLOTS, TODAY, fitOf, fmtDate } from './data.js';
import { customerDealsAt } from './missionData.js';
import { associateOf } from './team.js';
import { rng } from './rng.js';
import { save } from './store.js';
import { actionsHtml, bindActions, isSnoozed } from './leadActions.js';
import { fromIso, openPoints } from './queueDialogs.js';
import { sinceText } from './shared.js';
import { head } from './accountPage.js';

// The lead profile on a company's page, for every company on Mission Control: why it is a good lead, its points, its plan, and the
// person to reach. Calling, enrolling, finishing or snoozing one here shows on Accounts too.

const SHARE = '<svg class="share" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="13.5" cy="4" r="2"/><circle cx="4.5" cy="9" r="2"/><circle cx="13.5" cy="14" r="2"/><path d="m6.3 8 5.4-3M6.3 10l5.4 3"/></svg>';
const LINKEDIN = '<svg class="li" viewBox="0 0 18 18" aria-label="LinkedIn profile" role="img"><rect x="1" y="1" width="16" height="16" rx="2" fill="currentColor"/><path d="M5 7.5v5.5M5 5v.01M8 13V7.5M8 10c0-1.6 1-2.5 2.2-2.5S12.5 8.2 12.5 10v3" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>';

// The person to reach at an account: a stand-in name with their real job title.
const leadOf = (a) => ({ ...a.people[0], name: 'Lead name' });

const daysAgo = (n) => { const d = new Date(TODAY); d.setDate(d.getDate() - n); return d; };

// Customers with a deal are not in data.js, so their lead is made here from what the Timing Engine knows.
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

const pointsButton = (a, n, cls) => `<button class="${cls}" type="button" data-points="${a.id}" aria-haspopup="dialog" title="See how these points add up">${n} pts</button>`;

function leadCard(a, mem) {
  const p = leadOf(a);
  const done = mem.done[a.id];
  const right = a.kind === 'quiet'
    ? `<span class="chip outline">Reengage${a.wasQualified ? ' · was qualified' : ''}</span>`
    : `<span class="badge ${a.stage}">${a.stage}</span>${pointsButton(a, a.points, 'pts')}`;

  const chips = [
    a.apiKey ? '<span class="plg-chip key">API key</span>' : '',
    a.unsequenced ? `<span class="chip teal">${a.unsequenced} of ${a.people.length} mapped people are not in a recent sequence</span>` : '',
  ].join('');

  return `
    <article class="qcard ${a.kind === 'quiet' ? 'quiet' : ''} ${done ? 'done' : ''}">
      <div class="qtop">
        <span class="meta">${a.area} · ${a.size} people</span>
        <span class="right">${right}</span>
      </div>
      <div class="qbody">${body(a)}<p><b>${a.customer ? 'Plan' : 'Best fit'}: ${fitOf(a).name}.</b> ${a.customer ? 'They are already a customer on this plan.' : fitOf(a).why}</p></div>
      ${chips ? `<div class="chips">${chips}</div>` : ''}
      <div class="person">
        <span class="who">${p.name}, <span>${p.title}</span> ${p.linkedin ? LINKEDIN : ''} ${SHARE}</span>
        <div class="actions">
          ${actionsHtml(a, p, mem)}
        </div>
      </div>
    </article>`;
}

function body(a) {
  if (a.kind === 'intent') {
    const lines = [];
    if (a.apiKey) lines.push(`<li><b>Created an API key</b> ${sinceText(a.apiKey)}</li>`);
    if (a.visits) lines.push(`<li>${a.visits} visit${a.visits > 1 ? 's' : ''} in the last 30 days, most recently on ${fmtDate(a.lastVisit)}</li>`);
    if (a.highIntent) lines.push(`<li>${a.highIntent} high-intent view${a.highIntent > 1 ? 's' : ''} in this period, most recently on ${fmtDate(a.lastVisit)}</li>`);
    const delta = a.delta ? `<p><b>+${a.delta} points</b> in the last 14 days after <span class="chip teal">${a.deltaTag}</span></p>` : '';
    return `${delta}${lines.length ? `<ul>${lines.join('')}</ul>` : delta ? '' : '<p>No visits to our website in the last 30 days.</p>'}`;
  }
  if (a.kind === 'quiet') {
    const tags = a.dropTags.map((t) => `<span class="chip bad">${t}</span>`).join(' and ');
    return `
      <p>Was ${a.wasStage}, ${pointsButton(a, a.wasPoints, 'link-btn')}, ${a.wasDaysAgo} days ago</p>
      <p><b>−${a.drop} points</b> in the last 14 days after going quiet on ${tags}. ${a.wasStage} → ${a.stage}</p>`;
  }
  return a.points
    ? '<p>Some early engagement, but nobody has worked this account yet.</p>'
    : '<p>No visits or replies yet. Nobody here is in a sequence.</p>';
}

export const leadSection = (lead, mem) => `
      ${head('Lead profile')}
      ${leadCard(lead, mem)}
      ${isSnoozed(mem, lead.id) ? `<p class="snoozed">Snoozed${mem.snoozed[lead.id].includes('-') ? ` until ${fmtDate(fromIso(mem.snoozed[lead.id]))}` : ''} · <button class="link-btn" type="button" data-wake>Bring it back</button></p>` : ''}`;

export function wireLead(el, lead, { mem, toast, redraw }) {
  bindActions(el, { mem, toast, redraw: () => redraw(), personFor: leadOf, doneText: (a) => `${a.name} marked done` });
  el.querySelectorAll('[data-points]').forEach((b) => b.addEventListener('click', () => openPoints(ACCOUNT_BY_ID.get(b.dataset.points))));
  el.querySelector('[data-wake]')?.addEventListener('click', () => { delete mem.snoozed[lead.id]; save(mem); redraw(); });
}
