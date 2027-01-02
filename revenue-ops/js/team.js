// Team bandwidth management page: how much of each person's week is
// already spoken for, what it is spent on, the load over the next six weeks,
// and who has room to take the next account.

import { companyLink } from '../../js/companyPanel.js';
import { allDeals } from '../../js/deals.js';
import { WON } from '../../js/accountStatus.js';
import { load } from '../../js/store.js';
import { ACCOUNT_OWNERS, ENGINEER_OF, MANAGER_OF, ROLE_OF, aeOf } from '../../js/team.js';
import { CUSTOMERS } from './customer-list.js';
import { bindTeamPlan, teamPlanView } from './team-plan.js';
import { bindTeamActivity, teamActivityHtml } from '../../js/teamActivity.js';

// SAMPLE DATA: the names and roles are the team in js/team.js, and everything else here (hours, start dates) is made up, so replace it with real
// figures.
// hours: a typical week's committed hours, split by kind of work. Account owners mostly prospect.
// with: who they work with, for the ones who have no accounts of their own and lead nobody.
// weeks: committed hours for each of the next six weeks (WEEKS below). Add away: 2 to show someone as on
// leave in the third of them.
const PEOPLE = [
  {
    name: 'Veerpartap',
    hours: { prospecting: 14, onboarding: 6, renewals: 4, support: 4, checkins: 4 },
    weeks: [32, 34, 24, 32, 33, 31],
  },
  {
    name: 'Mike B.',
    hours: { prospecting: 18, onboarding: 4, renewals: 6, support: 4, checkins: 4 },
    weeks: [37, 38, 28, 37, 35, 34],
  },
  {
    name: 'Scott',
    hours: { prospecting: 14, onboarding: 4, renewals: 4, support: 4, checkins: 2 },
    weeks: [27, 28, 20, 29, 30, 29],
  },
  {
    name: 'Jack',
    hours: { prospecting: 16, onboarding: 4, renewals: 4, support: 4, checkins: 2 },
    weeks: [30, 32, 22, 30, 31, 29],
  },
  {
    name: 'Sasha',
    hours: { prospecting: 12, onboarding: 4, renewals: 2, support: 4, checkins: 2 },
    weeks: [24, 25, 19, 25, 23, 23],
  },
  {
    name: 'Aiden',
    hours: { prospecting: 16, onboarding: 4, renewals: 4, support: 2, checkins: 4 },
    weeks: [29, 30, 22, 31, 32, 32],
  },
  {
    name: 'Charles',
    hours: { prospecting: 14, onboarding: 8, renewals: 2, support: 2, checkins: 2 },
    weeks: [28, 29, 21, 28, 29, 27],
  },
  {
    name: 'Daniel',
    hours: { prospecting: 10, onboarding: 4, renewals: 2, support: 4, checkins: 2 },
    weeks: [22, 23, 17, 23, 21, 21],
  },
  {
    name: 'Sophia',
    hours: { prospecting: 12, onboarding: 4, renewals: 4, support: 4, checkins: 2 },
    weeks: [25, 26, 19, 27, 28, 27],
  },
  {
    name: 'Rohan', with: 'All account owners',
    hours: { prospecting: 30, onboarding: 0, renewals: 0, support: 0, checkins: 2 },
    weeks: [32, 34, 24, 32, 33, 31],
  },
  {
    name: 'Zeke', with: 'Owners of customers up for renewal',
    hours: { prospecting: 0, onboarding: 2, renewals: 18, support: 6, checkins: 6 },
    weeks: [33, 34, 25, 33, 31, 30],
  },
  {
    name: 'Sydney',
    hours: { prospecting: 0, onboarding: 14, renewals: 2, support: 12, checkins: 4 },
    weeks: [31, 32, 23, 33, 35, 34],
  },
  {
    name: 'Matthew',
    hours: { prospecting: 0, onboarding: 12, renewals: 2, support: 10, checkins: 4 },
    weeks: [28, 29, 21, 28, 29, 27],
  },
  {
    name: 'Addison',
    hours: { prospecting: 0, onboarding: 16, renewals: 2, support: 12, checkins: 4 },
    weeks: [35, 36, 27, 35, 33, 32],
  },
  {
    name: 'Shruthi', with: 'All account owners',
    hours: { prospecting: 10, onboarding: 6, renewals: 4, support: 8, checkins: 2 },
    weeks: [29, 30, 22, 31, 32, 32],
  },
  {
    name: 'Devion', with: 'All account owners',
    hours: { prospecting: 20, onboarding: 2, renewals: 2, support: 4, checkins: 2 },
    weeks: [30, 32, 22, 30, 31, 29],
  },
  {
    name: 'Harvey',
    hours: { prospecting: 0, onboarding: 6, renewals: 8, support: 6, checkins: 8 },
    weeks: [29, 30, 22, 29, 27, 27],
  },
  {
    name: 'Chaner', with: 'All customers',
    hours: { prospecting: 0, onboarding: 2, renewals: 0, support: 26, checkins: 2 },
    weeks: [29, 30, 22, 31, 32, 32],
  },
  {
    name: 'Mike D.',
    hours: { prospecting: 8, onboarding: 2, renewals: 10, support: 4, checkins: 6 },
    weeks: [30, 32, 22, 30, 31, 29],
  },
  {
    name: 'Victor', with: 'Marketing and the account owners',
    hours: { prospecting: 12, onboarding: 0, renewals: 0, support: 2, checkins: 0 },
    weeks: [14, 15, 11, 15, 14, 13],
  },
  {
    name: 'Bo', with: 'Victor and the account owners',
    hours: { prospecting: 10, onboarding: 0, renewals: 0, support: 0, checkins: 2 },
    weeks: [12, 12, 9, 12, 13, 13],
  },
].map((m) => ({ ...m, role: ROLE_OF[m.name] }));

// Each person's bandwidth depends on their role: a 40-hour week, less the hours the role itself needs, such
// as leading other people. What is left is what they can give to accounts. ASSUMPTIONS: change the hours here.
const FULL_WEEK = 40;
const ROLE_TIME = {
  'Account Executive': [2, 'training and admin'],
  GTM: [2, 'training and admin'],
  SDR: [2, 'training and admin'],
  'Account Manager': [2, 'training and admin'],
  'Forward Deployed Engineer': [4, 'work with the product team'],
  'Solutions Engineer': [4, 'demo environments and security documents'],
  Presales: [4, 'preparing demos'],
  'Head of Customer Success': [8, 'leading customer success'],
  'Support Lead': [6, 'running the support queue'],
  'Head of Sales': [8, 'leading the sales team'],
  'Growth Engineer': [24, 'building the GTM systems'],
  Marketing: [24, 'campaigns, content, and events'],
};
// Account owners have the customers they own on Forecasting & Client Management. The others have the people they lead or work with.
export const TEAM = PEOPLE.map((m) => {
  const [kept, why] = ROLE_TIME[m.role];
  const accounts = CUSTOMERS.filter((c) => c.owner === m.name).map((c) => c.company);
  const leads = Object.values(MANAGER_OF).includes(m.name);
  const people = Object.entries(leads ? MANAGER_OF : ENGINEER_OF).filter(([, who]) => who === m.name).map(([name]) => name);
  return { ...m, accounts, people, leads, capacity: FULL_WEEK - kept, kept, why };
});

// Monday of this week and the next five.
const fromMonday = (days) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + days, 12); };
const WEEKS = [0, 7, 14, 21, 28, 35];

// The clients we onboard next are the ones signed or being onboarded on Mission Control, the longest there first: one each
// Monday from next week, each with its owner. SAMPLE DATA: the dates.
const onboardings = () => allDeals(load()).filter((d) => WON.includes(d.status)).sort((a, b) => b.days - a.days)
  .map((d, i) => ({ company: d.a.name, who: aeOf(d.a.owner), start: 7 * (i + 1) })).filter((o) => o.start <= WEEKS[WEEKS.length - 1]);

const WORK = [
  // Account owners and the SDR spend most of their week here: finding prospects, outreach and booking meetings.
  { key: 'prospecting', label: 'Outbound prospecting & meetings', color: '#4f8fdb' },
  { key: 'onboarding', label: 'Onboarding', color: '#1f4e96' },
  { key: 'renewals', label: 'Renewals & expansion', color: '#1a1715' },
  { key: 'support', label: 'Support & escalations', color: '#d9a343' },
  { key: 'checkins', label: 'Check-ins & reviews', color: '#a99be0' },
];

// Weekly hours a new account takes while it is being onboarded.
const SIZES = [
  { id: 'small', label: 'Small company (about 4 hours a week)', hours: 4 },
  { id: 'medium', label: 'Mid-size company (about 6 hours a week)', hours: 6 },
  { id: 'large', label: 'Large company (about 10 hours a week)', hours: 10 },
];

let size = 'medium';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const day = (days) => fromMonday(days).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const initials = (name) => name.split(' ').map((w) => (/^\d/.test(w) ? w : w[0])).join('');
export const committed = (m) => Object.values(m.hours).reduce((a, b) => a + b, 0);
const pct = (h, cap) => Math.round((h / cap) * 100);

function status(p) {
  if (p > 100) return { id: 'over', label: 'Over capacity' };
  if (p >= 90) return { id: 'full', label: 'Stretched' };
  if (p >= 70) return { id: 'ok', label: 'Balanced' };
  return { id: 'room', label: 'Has room' };
}

function kpisHtml() {
  const cap = TEAM.reduce((a, m) => a + m.capacity, 0);
  const used = TEAM.reduce((a, m) => a + committed(m), 0);
  const over = TEAM.filter((m) => committed(m) > m.capacity).length;
  const open = TEAM.reduce((a, m) => a + Math.max(0, m.capacity - committed(m)), 0);
  const soon = onboardings().length;
  return `
    <div class="kpis">
      <div><span class="k-label">Team capacity in use</span><span class="k-val">${pct(used, cap)}%</span></div>
      <div><span class="k-label">Over capacity</span><span class="k-val">${over} <span class="k-unit">of ${TEAM.length}</span></span></div>
      <div><span class="k-label">Open hours a week</span><span class="k-val">${open}</span></div>
      <div><span class="k-label">Onboardings starting <small>next 6 weeks</small></span><span class="k-val">${soon}</span></div>
    </div>`;
}

function memberHtml(m) {
  const h = committed(m);
  const p = pct(h, m.capacity);
  const s = status(p);
  const next = onboardings().filter((o) => o.who === m.name);
  return `
    <article class="bw-member">
      <header class="bw-head">
        <span class="avatar bw-avatar" aria-hidden="true">${esc(initials(m.name))}</span>
        <div class="bw-who"><h3>${esc(m.name)}</h3><span>${esc(m.role)}</span></div>
        <span class="bw-status bw-${s.id}">${s.label}</span>
      </header>
      <div class="bw-load">
        <span class="bw-pct">${p}%</span>
        <span class="bw-hours">${h} of ${m.capacity} hours a week</span>
      </div>
      <div class="bw-bar" role="img" aria-label="${WORK.map((w) => `${w.label} ${m.hours[w.key]} hours`).join(', ')}">
        ${WORK.map((w) => `<span style="width:${(m.hours[w.key] / Math.max(h, m.capacity)) * 100}%;background:${w.color}" title="${w.label}: ${m.hours[w.key]}h"></span>`).join('')}
        ${h > m.capacity ? '' : `<span class="bw-free" style="width:${((m.capacity - h) / m.capacity) * 100}%"></span>`}
      </div>
      ${h > m.capacity ? `<p class="bw-over-note">${h - m.capacity} hours a week over</p>` : ''}
      <p class="bw-role">${m.capacity} hours for accounts, with ${m.kept} ${m.kept === 1 ? 'hour' : 'hours'} kept for ${esc(m.why)}</p>
      <dl class="ind-stats">
        ${m.with ? '' : `<div><dt>${m.leads ? 'People managed' : m.people.length ? 'Reps supported' : 'Accounts'}</dt><dd>${m.accounts.length || m.people.length}</dd></div>`}
        ${ACCOUNT_OWNERS.includes(m.name) ? `<div><dt>Onboarding next 6 weeks</dt><dd>${next.length}</dd></div>` : ''}
      </dl>
      <div class="bw-lists">
        <p>${m.accounts.length ? `<span class="bw-label">Accounts</span>${m.accounts.map((a) => companyLink(a)).join(', ')}` : `<span class="bw-label">${m.leads ? 'Manages' : 'Works with'}</span>${m.with || m.people.join(', ')}`}</p>
        ${next.length ? `<p><span class="bw-label">Starting soon</span>${next.map((o) => `${companyLink(o.company)} <span class="bw-date">${day(o.start)}</span>`).join(', ')}</p>` : ''}
      </div>
    </article>`;
}

function heatHtml() {
  return `
    <div class="table-scroll">
      <table class="bw-heat">
        <thead>
          <tr>
            <th class="text" scope="col">Team member</th>
            ${WEEKS.map((w) => `<th scope="col"><span class="bw-wk">Week of</span>${day(w)}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${TEAM.map((m) => `
            <tr>
              <th class="text" scope="row">${esc(m.name)}</th>
              ${m.weeks.map((h, i) => {
                if (m.away === i) return '<td class="bw-cell bw-away">On leave</td>';
                const p = pct(h, m.capacity);
                return `<td class="bw-cell bw-${status(p).id}" title="${h} of ${m.capacity} hours">${p}%</td>`;
              }).join('')}
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function nextHtml() {
  const need = SIZES.find((s) => s.id === size).hours;
  const ranked = TEAM.filter((m) => ACCOUNT_OWNERS.includes(m.name))
    .map((m) => ({ m, open: m.capacity - committed(m), after: pct(committed(m) + need, m.capacity) }))
    .sort((a, b) => b.open - a.open);
  return `
    <ol class="bw-next">
      ${ranked.map(({ m, open, after }, i) => {
        const fits = after <= 90;
        return `
          <li class="${i === 0 && fits ? 'best' : ''}">
            <span class="avatar bw-avatar" aria-hidden="true">${esc(initials(m.name))}</span>
            <span class="p-main"><b>${esc(m.name)}</b><span>${open > 0 ? `${open} open hours a week` : open === 0 ? 'Fully booked' : `${-open} hours over already`}</span></span>
            <span class="bw-after">${after}% after</span>
            <span class="bw-fit ${fits ? 'yes' : 'no'}">${fits ? (i === 0 ? 'Best fit' : 'Fits') : 'Would stretch'}</span>
          </li>`;
      }).join('')}
    </ol>`;
}

export function teamView() {
  return `
    <section class="card">
      <div class="card-head">
        <div>
          <h2>Team at a Glance</h2>
          <p class="sub">Committed hours in a typical week compared to each person’s bandwidth, which is adjusted to their role</p>
        </div>
      </div>
      ${kpisHtml()}
      <p class="note">Sample data.</p>
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <h2>Team Members</h2>
          <p class="sub">Where each person’s week goes. Everyone starts from 40 hours, less the time their role needs</p>
        </div>
        <div class="legend">
          ${WORK.map((w) => `<span><i class="sw" style="background:${w.color}"></i>${w.label}</span>`).join('')}
          <span><i class="sw bw-sw-free"></i>Open</span>
        </div>
      </div>
      <div class="bw-grid">${TEAM.map(memberHtml).join('')}</div>
      <p class="note">Sample data. The companies starting soon are the ones on Mission Control at Closed won deal or Onboarding.</p>
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <h2>Load over the Next Six Weeks</h2>
          <p class="sub">Committed hours as a share of capacity, week by week</p>
        </div>
        <div class="legend">
          <span><i class="sw bw-room"></i>Under 70%</span>
          <span><i class="sw bw-ok"></i>70–89%</span>
          <span><i class="sw bw-full"></i>90–100%</span>
          <span><i class="sw bw-over"></i>Over 100%</span>
        </div>
      </div>
      ${heatHtml()}
      <p class="note">Sample data.</p>
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <h2>Who Can Take the Next Account</h2>
          <p class="sub">The account owners, ranked by open hours. A fit keeps them at or under 90% while they are onboarding</p>
        </div>
        <label class="f-field bw-size">
          <span>New account size</span>
          <select class="bw-size-select">
            ${SIZES.map((s) => `<option value="${s.id}" ${s.id === size ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="bw-next-wrap">${nextHtml()}</div>
      <p class="note">Sample data.</p>
    </section>
    ${teamActivityHtml()}
    ${teamPlanView()}`;
}

export function bindTeam(root, toast) {
  bindTeamPlan(root, toast);
  bindTeamActivity(root);
  const select = root.querySelector('.bw-size-select');
  if (!select) return;
  select.addEventListener('change', () => {
    size = select.value;
    root.querySelector('.bw-next-wrap').innerHTML = nextHtml();
  });
}
