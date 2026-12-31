import { ACCOUNTS, ACCOUNT_BY_ID, ME, bestContact, committee } from './data.js';
import { openCommitteeRole } from './queueDialogs.js';
import { runAction } from './leadActions.js';

// What Mission Control says about the companies themselves: the numbers about your book, the Buying Committee and its filters.
export const BOOKS = {
  mine: { label: 'My Accounts', count: 'Accounts in your book' },
  all: { label: 'All Accounts', count: 'Accounts on the target list' },
};
export const COVERAGE = { full: 'Full committee', gap: 'Has a gap', nodm: 'No decision maker' };
export const ENGAGEMENT = { active: 'Active in 30 days', quiet: 'No recent activity' };

// Whether an account's Buying Committee is as picked.
export function fitsCoverage(a, key) {
  const c = committee(a);
  return !key || (key === 'full' && c.every((r) => r.state !== 'gap')) || (key === 'gap' && c.some((r) => r.state === 'gap')) || (key === 'nodm' && c[0].state === 'gap');
}

const ROLE_NAMES = { dm: 'Decision Maker', buyer: 'Buyer', inf: 'Influencer' };
const roleKey = (p) => p.slotId.split('-').pop();

export const coverage = (a) => committee(a).filter((r) => r.state !== 'gap').length;

// Whoever fills a role, a direct match before a fallback, or undefined when it is empty.
const memberFor = (a, key) => a.people.filter((p) => roleKey(p) === key).sort((x, y) => x.fallback - y.fallback)[0];

export const committeePills = (a) => `<span class="committee">${committee(a).map((r) => `<button type="button" class="role ${r.state === 'gap' ? 'gap' : 'filled'}" data-role="${a.id}|${r.key}" aria-haspopup="dialog" title="${r.state === 'gap' ? 'Nobody found yet' : 'See who this is'}">${ROLE_NAMES[r.key]}</button>`).join('')}</span>`;

const warm = (a) => a.stage !== 'Unaware';
const cold = (a) => !warm(a);

// Warm accounts missing someone from their buying committee.
const gapsOf = (a) => committee(a).filter((r) => r.state === 'gap');
export const needsEnrichment = (a) => warm(a) && gapsOf(a).length > 0;

// The accounts of whoever is signed in, and the four numbers about a list of accounts: [label, value, note].
export const myBook = () => ACCOUNTS.filter((a) => a.owner === ME && a.people.length);
export const allBook = () => ACCOUNTS.filter((a) => a.people.length);
export const bookNumbers = (book, label = BOOKS.mine.count) => [
  [label, book.length, 'With at least one contact'],
  ['Aware or above', book.filter(warm).length, 'Scored here, not in HubSpot'],
  ['Cold leads', book.filter(cold).length, 'Still at the Unaware stage'],
  ['Warm accounts with information gaps', book.filter(needsEnrichment).length, 'Need enrichment'],
].map(([name, n, note]) => [name, n.toLocaleString('en-US'), note]);

// Clicking a role in the Buying Committee shows who it is.
export function bindRoles(el, { mem, toast, redraw }) {
  el.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', () => {
    const [id, key] = b.dataset.role.split('|');
    const a = ACCOUNT_BY_ID.get(id);
    const p = memberFor(a, key);
    openCommitteeRole(a, ROLE_NAMES[key], p, p === bestContact(a), (act) => runAction(act, a, p, { mem, toast, redraw }));
  }));
}
