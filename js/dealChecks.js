import { ACCOUNT_OWNERS } from './team.js';
import { MEETING, STATUSES } from './accountStatus.js';
import { STALE_DAYS, STUCK_DAYS, noDecisionMaker } from './deals.js';
import { openDeals } from './openDeals.js';
import { companyLink } from './companyPanel.js';
import { GATES } from './process.js';

// Deals to Check, on the Timing Engine: the open deals that need attention, by rep and by what is wrong. The targets are the ones on Deal Process.

// ASSUMPTIONS: what makes an open deal need attention, and what the rep does about it.
const midnight = () => new Date().setHours(0, 0, 0, 0);
const CHECKS = [
  { key: 'stale', short: 'No recent activity', what: `Nothing has happened for ${STALE_DAYS} days or more. The rep contacts them today, or closes the deal.`, broken: (d) => d.stale >= STALE_DAYS },
  { key: 'over', short: 'Over the stage target', what: 'The deal has been at its stage longer than the target in Time at Each Stage, which also says what to do about it.', broken: (d) => d.days > GATES[d.status][0] },
  { key: 'late', short: 'Past close date', what: 'The close date has passed. The rep sets a new one and writes down why it moved.', broken: (d) => d.close < midnight() },
  { key: 'dm', short: 'No decision maker', what: 'We have had the first meeting and still do not know who decides. The rep finds out before we discuss the price.', broken: (d) => STATUSES.indexOf(d.status) >= STATUSES.indexOf(MEETING) && noDecisionMaker(d.account) },
];

const PAGE = 10;
const ui = { check: 'late', limit: PAGE };
const money = (v) => (v >= 999500 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1000)}K`);

// found says if a company matches the search.
export function checksHtml(mem, found) {
  const everyone = openDeals(mem).sales.filter((d) => found(d.company));
  const share = (list) => (list.length ? `${Math.round((list.filter((d) => !CHECKS.some((p) => p.broken(d))).length / list.length) * 100)}%` : 'N/A');
  const picked = CHECKS.find((p) => p.key === ui.check);
  const list = everyone.filter(picked.broken).sort((a, b) => b.acv - a.acv);
  return `
    <h2 class="h2 pg-h">Deals to Check</h2>
    <p class="section-desc">The open deals that need attention, by rep and by what is wrong.</p>
    <h3 class="h2 q-h">By Rep</h3>
    <p class="section-desc">How many of each rep’s open deals have nothing to fix, and what to go over at their next one-on-one.</p>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Rep</th><th class="r">Open deals</th><th class="r">Nothing to fix</th>${CHECKS.map((p) => `<th class="r">${p.short}</th>`).join('')}</tr></thead>
      <tbody>${ACCOUNT_OWNERS.map((rep) => {
        const own = everyone.filter((d) => d.owner === rep);
        return `<tr><td>${rep}</td><td class="r">${own.length}</td><td class="r"><b>${share(own)}</b></td>${CHECKS.map((p) => `<td class="r">${own.filter(p.broken).length}</td>`).join('')}</tr>`;
      }).join('')}
      <tr class="pr-total"><td><b>Total</b></td><td class="r">${everyone.length}</td><td class="r"><b>${share(everyone)}</b></td>${CHECKS.map((p) => `<td class="r">${everyone.filter(p.broken).length}</td>`).join('')}</tr></tbody></table></div>
    <h3 class="h2 q-h">Deals to Fix</h3>
    <div class="seg small pr-seg" role="group" aria-label="What to fix">${CHECKS.map((p) => `<button type="button" data-check="${p.key}" class="${p.key === ui.check ? 'on' : ''}" aria-pressed="${p.key === ui.check}">${p.short} (${everyone.filter(p.broken).length})</button>`).join('')}</div>
    <p class="section-desc">${picked.what}</p>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Company</th><th>Owner</th><th>Stage</th><th class="r">Days at this stage</th><th class="r">Days since anything happened</th><th class="r">Close date</th><th class="r">First-year value</th></tr></thead>
      <tbody>${list.slice(0, ui.limit).map((d) => `<tr><td><b>${companyLink(d.company)}</b></td><td>${d.owner}</td><td>${d.status}</td><td class="r">${d.days}</td><td class="r">${d.stale}</td><td class="r">${d.close.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td><td class="r">${money(d.acv)}</td></tr>`).join('') || '<tr><td colspan="7" class="empty-row">No deals to fix here.</td></tr>'}</tbody></table></div>
    ${list.length > ui.limit ? `<button class="btn" type="button" data-more-checks>Show all ${list.length}</button>` : ''}
    <p class="mx-foot">Sample data. The deals are the open ones on Mission Control. It marks a deal at risk a little later: after ${STUCK_DAYS} days at a stage, or with no decision maker once we discuss the price.</p>`;
}

// redraw(focus) draws the page again and puts the keyboard on focus.
export function wireChecks(el, redraw) {
  el.querySelectorAll('[data-check]').forEach((b) => b.addEventListener('click', () => { Object.assign(ui, { check: b.dataset.check, limit: PAGE }); redraw(`[data-check="${ui.check}"]`); }));
  el.querySelector('[data-more-checks]')?.addEventListener('click', () => { ui.limit = Infinity; redraw(`[data-check="${ui.check}"]`); });
}
