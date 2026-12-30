import { ACCOUNTS, ACCOUNT_BY_ID, ME, PLAN_OPTIONS, fitOf, fmtDate } from './data.js';
import { load, save } from './store.js';
import { companyLink } from './companyPanel.js';
import { openPoints } from './queueDialogs.js';
import { actionsHtml, bindActions, isSnoozed } from './leadActions.js';
import { matchesSearch, sinceText } from './shared.js';
import { whyHtml } from './why.js';

const SHARE = '<svg class="share" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="13.5" cy="4" r="2"/><circle cx="4.5" cy="9" r="2"/><circle cx="13.5" cy="14" r="2"/><path d="m6.3 8 5.4-3M6.3 10l5.4 3"/></svg>';
const LINKEDIN = '<svg class="li" viewBox="0 0 18 18" aria-label="LinkedIn profile" role="img"><rect x="1" y="1" width="16" height="16" rx="2" fill="currentColor"/><path d="M5 7.5v5.5M5 5v.01M8 13V7.5M8 10c0-1.6 1-2.5 2.2-2.5S12.5 8.2 12.5 10v3" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>';

const SECTIONS = [
  { kind: 'intent', title: 'Showing intent' },
  { kind: 'quiet', title: 'Went quiet' },
  { kind: 'cold', title: 'Not started' },
];
const PAGE = 10;

const ui = { book: 'mine', offering: '', shown: {} };

// The person to reach at an account. This list shows a stand-in name with their real job title.
const leadOf = (a) => ({ ...a.people[0], name: 'Lead name' });

export function renderQueue(el, { search, toast }) {
  const mem = load();
  const inBook = ACCOUNTS.filter((a) => (ui.book === 'all' || a.owner === ME) && (!ui.offering || fitOf(a).key === ui.offering));
  const matches = inBook.filter((a) => !search
    || a.name.toLowerCase().includes(search)
    || a.people.some((p) => p.name.toLowerCase().includes(search)));

  const elsewhere = search && !matches.length && ui.book === 'mine' ? ACCOUNTS.filter((a) => matchesSearch(a, search)).length : 0;
  const people = inBook.reduce((n, a) => n + a.people.length, 0);
  const intent = inBook.filter((a) => a.kind === 'intent').length;
  const moved = inBook.filter((a) => a.delta || a.drop).length;
  const toSequence = inBook.reduce((n, a) => n + a.unsequenced, 0);
  const doneCount = inBook.filter((a) => mem.done[a.id]).length;

  el.innerHTML = `
    <h1>Priority Lead List</h1>
    ${whyHtml('queue')}
    <div class="seg" role="group" aria-label="Whose accounts">
      <button type="button" data-book="mine" class="${ui.book === 'mine' ? 'on' : ''}" aria-pressed="${ui.book === 'mine'}">My book</button>
      <button type="button" data-book="all" class="${ui.book === 'all' ? 'on' : ''}" aria-pressed="${ui.book === 'all'}">All accounts</button>
    </div>
    <select class="select small-sq" data-offering aria-label="Plan">
      <option value="">All plans</option>
      ${PLAN_OPTIONS.map(([k, name]) => `<option value="${k}" ${ui.offering === k ? 'selected' : ''}>${name}</option>`).join('')}
    </select>
    <div class="progress" title="${doneCount} of ${inBook.length} accounts done today"><span style="width:${inBook.length ? (doneCount / inBook.length) * 100 : 0}%"></span></div>
    <div class="summary"><b>${intent} showing intent</b> · ${moved} moved · ${toSequence} people still to sequence · out of ${people.toLocaleString()} in ${ui.book === 'mine' ? 'your book' : 'all accounts'}</div>
    ${search && !matches.length ? `<div class="empty-view">Nothing in ${ui.book === 'mine' ? 'your book' : 'this view'} matches your search.${elsewhere ? ` <button type="button" class="link-btn" data-see-all>See ${elsewhere.toLocaleString()} in All accounts</button>` : ''}</div>` : ''}
    ${SECTIONS.map((s) => section(s, matches, mem)).join('')}
    ${doneSection(matches, mem)}
  `;

  const redraw = () => renderQueue(el, { search, toast });

  el.querySelectorAll('[data-book]').forEach((b) => b.addEventListener('click', () => {
    ui.book = b.dataset.book;
    ui.shown = {};
    redraw();
  }));
  el.querySelector('[data-see-all]')?.addEventListener('click', () => { Object.assign(ui, { book: 'all', offering: '', shown: {} }); redraw(); el.querySelector('[data-book="all"]').focus(); });
  el.querySelector('[data-offering]').addEventListener('change', (e) => {
    ui.offering = e.target.value;
    ui.shown = {};
    redraw();
    el.querySelector('[data-offering]').focus();
  });
  el.querySelectorAll('[data-more]').forEach((b) => b.addEventListener('click', () => {
    ui.shown[b.dataset.more] = (ui.shown[b.dataset.more] || PAGE) + PAGE;
    redraw();
  }));
  bindLead(el, { mem, toast, redraw, doneText: (a) => `${a.name} moved to Done, at the bottom of the list` });
  el.querySelectorAll('[data-unsnooze]').forEach((b) => b.addEventListener('click', () => {
    inBook.filter((a) => a.kind === b.dataset.unsnooze).forEach((a) => delete mem.snoozed[a.id]);
    save(mem);
    redraw();
  }));
}

// The buttons on a card, here and on an account page (leadProfile.js).
export function bindLead(el, { mem, toast, redraw, doneText = (a) => `${a.name} marked done` }) {
  bindActions(el, { mem, toast, redraw, personFor: leadOf, doneText });
  el.querySelectorAll('[data-points]').forEach((b) => b.addEventListener('click', () => openPoints(ACCOUNT_BY_ID.get(b.dataset.points))));
}

function section(s, accounts, mem) {
  const all = accounts.filter((a) => a.kind === s.kind && !mem.done[a.id]).sort((a, b) => (b.points + (b.drop || 0)) - (a.points + (a.drop || 0)));
  if (!all.length) return '';
  const snoozed = all.filter((a) => isSnoozed(mem, a.id));
  const live = all.filter((a) => !isSnoozed(mem, a.id));
  const limit = ui.shown[s.kind] || PAGE;
  const showing = live.slice(0, limit);
  return `
    <div class="section-head"><h2>${s.title}</h2><span class="n">${live.length > limit ? `${limit} of ${live.length}` : live.length}</span></div>
    ${showing.map((a, i) => card(a, i, mem)).join('')}
    ${live.length > limit ? `<button class="btn more" type="button" data-more="${s.kind}">Show ${Math.min(PAGE, live.length - limit)} more</button>` : ''}
    ${snoozed.length ? `<p class="snoozed">${snoozed.length} snoozed · <button class="link-btn" type="button" data-unsnooze="${s.kind}">Bring them back</button></p>` : ''}
  `;
}

// Everything marked done, most recent first, at the bottom of the queue.
function doneSection(accounts, mem) {
  const order = Object.keys(mem.done);
  const all = accounts.filter((a) => mem.done[a.id]).sort((a, b) => order.indexOf(b.id) - order.indexOf(a.id));
  if (!all.length) return '';
  const limit = ui.shown.done || PAGE;
  return `
    <div class="section-head"><h2>Done</h2><span class="n">${all.length > limit ? `${limit} of ${all.length}` : all.length}</span></div>
    ${all.slice(0, limit).map((a, i) => card(a, i, mem)).join('')}
    ${all.length > limit ? `<button class="btn more" type="button" data-more="done">Show ${Math.min(PAGE, all.length - limit)} more</button>` : ''}
  `;
}

const pointsButton = (a, n, cls) => `<button class="${cls}" type="button" data-points="${a.id}" aria-haspopup="dialog" title="See how these points add up">${n} pts</button>`;

// The same card on the company's own page, without its place in the list or its name.
export const leadCard = (a, mem) => card(a, null, mem);

function card(a, i, mem) {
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
    <article class="qcard ${a.kind === 'quiet' ? 'quiet' : ''} ${i === 0 && a.kind === 'intent' && !done ? 'first' : ''} ${done ? 'done' : ''}">
      <div class="qtop">
        ${i === null ? '' : `<span class="num">${i + 1}</span>
        ${companyLink(a.name, 'acct')}
        ${SHARE}`}
        <span class="meta">${a.area} · ${a.size} people</span>
        <span class="right">${right}</span>
      </div>
      <div class="qbody">${body(a)}<p><b>${a.customer ? 'Plan' : 'Best fit'}: ${fitOf(a).name}.</b> ${a.customer ? 'They are already a customer on this plan.' : fitOf(a).why}</p></div>
      ${chips ? `<div class="chips">${chips}</div>` : ''}
      <div class="person">
        <span class="who">${p.name}, <span>${p.title}</span> ${p.linkedin ? LINKEDIN : ''} ${SHARE}</span>
        <div class="actions">
          ${actionsHtml(a, p, mem, { first: i === 0 && a.kind === 'intent' })}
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
