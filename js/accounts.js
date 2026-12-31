import { ACCOUNT_BY_ID, bestContact, committee } from './data.js';
import { openCommitteeRole } from './queueDialogs.js';
import { runAction } from './leadActions.js';

// What Mission Control says about the companies themselves: the Buying Committee and who needs enrichment.
const ROLE_NAMES = { dm: 'Decision Maker', buyer: 'Buyer', inf: 'Influencer' };
const roleKey = (p) => p.slotId.split('-').pop();

export const coverage = (a) => committee(a).filter((r) => r.state !== 'gap').length;

// Whoever fills a role, a direct match before a fallback, or undefined when it is empty.
const memberFor = (a, key) => a.people.filter((p) => roleKey(p) === key).sort((x, y) => x.fallback - y.fallback)[0];

export const committeePills = (a) => `<span class="committee">${committee(a).map((r) => `<button type="button" class="role ${r.state === 'gap' ? 'gap' : 'filled'}" data-role="${a.id}|${r.key}" aria-haspopup="dialog" title="${r.state === 'gap' ? 'Nobody found yet' : 'See who this is'}">${ROLE_NAMES[r.key]}</button>`).join('')}</span>`;

const warm = (a) => a.stage !== 'Unaware';

// Warm accounts missing someone from their buying committee.
const gapsOf = (a) => committee(a).filter((r) => r.state === 'gap');
export const needsEnrichment = (a) => warm(a) && gapsOf(a).length > 0;

// Clicking a role in the Buying Committee shows who it is.
export function bindRoles(el, { mem, toast, redraw }) {
  el.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', () => {
    const [id, key] = b.dataset.role.split('|');
    const a = ACCOUNT_BY_ID.get(id);
    const p = memberFor(a, key);
    openCommitteeRole(a, ROLE_NAMES[key], p, p === bestContact(a), (act) => runAction(act, a, p, { mem, toast, redraw }));
  }));
}
