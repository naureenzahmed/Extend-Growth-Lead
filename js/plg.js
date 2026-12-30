import { SIGNUPS, SIGNUP_BY_SLUG, REACTIVATION, SCORES, OWNERS, TEST_NAMES, COMM_NAMES, colorOf } from './plgData.js';
import { load } from './store.js';
import { DAY, cap, remember } from './accountPage.js';
import { dropdown, wireDropdowns } from './dropdown.js';
import { companyIn } from './toc.js';
import { whyHtml } from './why.js';
import { inSequence } from './companies.js';
import { accountBySlug } from '../revenue-ops/js/timing-data.js';
import { renderTimingAccount } from '../revenue-ops/js/timing-account.js';

// The PLG Inbox: companies that signed up by themselves, scored. Clicking one opens its answers and timeline,
// and "Open account page" there leads to #sales-plg-its-name, the same page a company has everywhere (timing-account.js).
const PAGE = 25;
const PERIODS = [7, 30, 90];
const SORTS = {
  recent: ['Recent', (x, y) => x.lastH - y.lastH],
  score: ['Score', (x, y) => SCORES.indexOf(x.shown) - SCORES.indexOf(y.shown) || x.lastH - y.lastH],
  usage: ['Usage', (x, y) => y.points - x.points || x.lastH - y.lastH],
};
const ui = { tab: 'inbox', days: 30, score: '', owner: '', temp: '', sort: 'recent', open: '', limit: PAGE };
let backTo = ''; // the account to return to when leaving its page
let searchAt = ''; // what was in the search box when the account page opened

const STAR = '<svg class="plg-star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.2 3 6.3 6.9.9-5 4.8 1.2 6.8L12 17.7 5.9 21l1.2-6.8-5-4.8 6.9-.9Z"/></svg>';

export const scoreOf = (a, mem) => mem.plg?.score?.[a.name] || a.score;
export const agoText = (h) => (h < DAY ? `${Math.max(1, Math.round(h))}h ago` : `${Math.floor(h / DAY)}d ago`);

const pill = (attr, value, label, on) => `<button type="button" class="plg-pill ${on ? 'on' : ''}" ${attr}="${value}" aria-pressed="${on}">${label}</button>`;
const menu = (key, label, options) => dropdown(key, label, options, ui[key], ui[key] && key !== 'sort');

function rowHtml(a) {
  const open = ui.open === a.slug;
  const extra = a.uses.length > 1 ? ` +${a.uses.length - 1}` : '';
  const bits = a.uses.length ? [a.uses[0] + extra, a.cares.join(', '), `via ${a.heard}`] : [];
  return `
    <article class="plg-row ${open ? 'open' : ''}" data-slug="${a.slug}">
      <div class="plg-top">
        <span class="plg-score"><select class="select" data-score="${a.name}" data-is="${a.shown}" aria-label="Score of ${a.name}">
          ${SCORES.map((s) => `<option ${s === a.shown ? 'selected' : ''}>${s}</option>`).join('')}</select></span>
        <span class="plg-face" style="background:${colorOf(a)}" aria-hidden="true">${a.name[0]}</span>
        <div class="plg-who">
          <p><button type="button" class="plg-name" data-open="${a.slug}" aria-expanded="${open}">${a.name}</button>${a.surge ? '<span class="plg-chip surge" title="At least twice as many tests this week as the week before">Surge</span>' : ''}${a.keyH !== undefined ? '<span class="plg-chip key" title="Someone there created an API key, the strongest sign they want to buy">API key</span>' : ''}${bits.length ? `<span class="plg-bits">· ${bits.join(' · ')}</span>` : ''}</p>
          <p class="plg-sub">Signup · ${a.users} ${a.users === 1 ? 'user' : 'users'} · ${a.owner ? `<b>${a.owner}</b>` : '<span class="plg-none">Unassigned</span>'}</p>
        </div>
        <span class="plg-chip ${a.inSequence ? 'seq' : 'wait'}">${a.inSequence ? 'in sequence' : 'untouched'}</span>
        <time class="plg-ago" title="Last active">${agoText(a.lastH)}</time>
      </div>
      ${open ? detailHtml(a) : ''}
    </article>`;
}

const chips = (list, cls) => list.map((x) => `<span class="plg-tag ${cls}">${x}</span>`).join('');
const fact = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;

// Dots over the last 14 days, oldest on the left.
function lineHtml(label, events, names) {
  const shown = events.filter((e) => e.h <= 14 * DAY);
  const text = shown.map((e) => `${names[e.type]}, ${agoText(e.h)}`);
  return `<div class="plg-line"><span>${label}</span><div role="img" aria-label="${label}: ${text.join('; ') || 'nothing in the last 14 days'}">
    ${shown.map((e, i) => `<i class="${e.type}" style="left:${(100 - (e.h / (14 * DAY)) * 100).toFixed(1)}%" title="${text[i]}"></i>`).join('')}</div></div>`;
}

function detailHtml(a) {
  return `
    <div class="plg-detail">
      <div class="plg-cols">
        <section>
          <h3>Onboarding answers</h3>
          ${a.uses.length ? `<dl>
            ${fact('Use case', chips(a.uses, 'blue'))}
            ${fact('Cares about', chips(a.cares.map(cap), ''))}
            ${fact('Start mode', a.start)}
            ${fact('Heard via', a.heard)}
          </dl>` : '<p class="plg-sub">They skipped the questionnaire.</p>'}
          <div class="plg-steps">${a.steps.map(([name, done]) => `<span class="plg-chip ${done ? 'done' : 'todo'}">${done ? '✓' : '○'} ${name}</span>`).join('')}</div>
        </section>
        <section>
          <h3>Account</h3>
          <dl>
            ${fact('Owner', a.owner || '<span class="plg-none">Unassigned</span>')}
            ${fact('Usage', `<b>Testing score ${a.points}</b>`)}
            ${fact('Activity', a.lastH < DAY ? 'Active today' : `Last active ${agoText(a.lastH)}`)}
            ${fact('Outreach', a.inSequence ? '<span class="plg-good">In sequence</span>' : 'Untouched')}
            ${fact('', `<a class="plg-link" href="#sales-plg-${a.slug}">Open account page →</a>`)}
          </dl>
        </section>
      </div>
      <section class="plg-time">
        <h3>Timeline · last 14 days</h3>
        ${lineHtml('Test', a.tests, TEST_NAMES)}
        ${lineHtml('Comms', a.comms, COMM_NAMES)}
        ${[...a.tests, ...a.comms].some((e) => e.h <= 14 * DAY) ? `<p class="plg-key">${Object.entries({ ...TEST_NAMES, ...COMM_NAMES }).map(([k, name]) => `<span><i class="${k}"></i>${name}</span>`).join('')}</p>` : ''}
      </section>
    </div>`;
}

export function renderPlg(el, { search, toast }) {
  const slug = location.hash.replace(/^#\/?(sales|gtm)[/-]plg-?/, '');
  const account = companyIn(slug, (s) => SIGNUP_BY_SLUG.get(s));
  if (account && (backTo !== account.slug || search === searchAt)) {
    if (backTo !== account.slug) { backTo = account.slug; searchAt = search; }
    renderTimingAccount(el, accountBySlug(account.slug), { toast, back: '#sales-plg', from: 'PLG Inbox' });
    return;
  }
  // Typing in the search box on an account page goes back to the list.
  if (account) try { history.replaceState(null, '', '#sales-plg'); } catch { /* not allowed in some embedded pages */ }
  document.title = 'PLG Inbox · Sales Operations';

  const mem = load();
  const inbox = ui.tab === 'inbox';
  const rows = (inbox ? SIGNUPS.filter((a) => a.lastH <= ui.days * DAY) : REACTIVATION)
    .map((a) => ({ ...a, shown: scoreOf(a, mem), inSequence: inSequence(a, mem) }))
    .filter((a) => (!ui.score || a.shown === ui.score)
      && (!ui.owner || (ui.owner === 'none' ? !a.owner : a.owner === ui.owner))
      && (!ui.temp || a.temp === ui.temp)
      && (!search || a.name.toLowerCase().includes(search) || a.contacts.some((c) => c.name.toLowerCase().includes(search))))
    .sort(SORTS[ui.sort][1]);

  const owners = [...new Set([...OWNERS, ...SIGNUPS.map((s) => s.owner).filter(Boolean)])];

  el.innerHTML = `
    <div class="plg">
      <div class="plg-head">
        <h1>${STAR}PLG Inbox</h1>
        <span class="plg-count" role="status">${rows.length} ${rows.length === 1 ? 'account' : 'accounts'}</span>
        <div class="plg-tabs" role="group" aria-label="Which signups">
          ${pill('data-tab', 'inbox', 'Inbox', inbox)}${pill('data-tab', 'reactivation', `Reactivation <b>${REACTIVATION.length}</b>`, !inbox)}
        </div>
      </div>
      <p class="lede">${inbox ? 'New signups, scored. Expand a row for onboarding answers and timeline.' : 'The signups that tested the most, then went quiet for over 30 days.'}</p>
      ${whyHtml('plg')}
      <h2 class="h2 pg-h">Filters</h2>
      <div class="plg-bar">
        ${inbox ? `<div role="group" aria-label="Active in the last">${PERIODS.map((d) => pill('data-days', d, `${d}d`, ui.days === d)).join('')}</div>` : ''}
        <div role="group" aria-label="Score"><span class="plg-label">Score</span>${['', 'High', 'Medium', 'Check', 'Low'].map((s) => pill('data-filter', s, s || 'All', ui.score === s)).join('')}</div>
        <div>
          ${menu('owner', 'Owner', [['', 'Everyone'], ['none', 'Unassigned'], ...owners.map((o) => [o, o])])}
          ${menu('temp', 'Temperature, from the testing score', [['', 'Any temp'], ...['Hot', 'Warm', 'Cold'].map((x) => [x, x])])}
          ${menu('sort', 'Sort', Object.entries(SORTS).map(([k, [name]]) => [k, `Sort: ${name}`]))}
        </div>
      </div>
      <h2 class="h2 pg-h">Accounts</h2>
      ${rows.slice(0, ui.limit).map(rowHtml).join('') || '<div class="empty-view">No accounts match.</div>'}
      ${rows.length > ui.limit ? `<button class="btn more" type="button" data-more>Show ${Math.min(PAGE, rows.length - ui.limit)} more</button>` : ''}
    </div>`;

  // Redraws, then puts the keyboard back where it was.
  const redraw = (focus) => { renderPlg(el, { search, toast }); if (focus) el.querySelector(focus)?.focus({ preventScroll: true }); };
  const on = (attr, event, fn) => el.querySelectorAll(`[${attr}]`).forEach((x) => x.addEventListener(event, () => fn(x.getAttribute(attr), x)));
  const pick = (attr, key, read = (v) => v) => on(attr, 'click', (v) => { Object.assign(ui, { [key]: read(v), limit: PAGE }); redraw(`[${attr}="${v}"]`); });
  pick('data-tab', 'tab');
  pick('data-days', 'days', Number);
  pick('data-filter', 'score');
  wireDropdowns(el, (key, value) => { Object.assign(ui, { [key]: value, limit: PAGE }); redraw(`[data-menu="${key}"]`); });
  on('data-open', 'click', (s) => { ui.open = ui.open === s ? '' : s; redraw(`[data-open="${s}"]`); });
  on('data-score', 'change', (name, x) => { remember(mem, 'score', name, x.value); toast(`${name} scored ${x.value}`); redraw(`[data-score="${name}"]`); });
  el.querySelector('[data-more]')?.addEventListener('click', () => { ui.limit += PAGE; redraw(); });

  // Coming back from an account page, start from that account.
  if (backTo) {
    const row = !account && el.querySelector(`[data-slug="${backTo}"]`);
    backTo = '';
    if (row) requestAnimationFrame(() => { row.scrollIntoView({ block: 'center' }); row.querySelector('.plg-name').focus({ preventScroll: true }); });
  }
}
