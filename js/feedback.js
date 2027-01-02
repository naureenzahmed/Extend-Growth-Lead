import { titleCase } from './titles.js';
import { SIGNUPS } from './plgData.js';
import { dealAccounts, everyAccount, timingAccounts } from '../revenue-ops/js/timing-data.js';
import { DAY, dateOf, day, esc, head, list } from './accountPage.js';
import { load, save } from './store.js';
import { rng } from './rng.js';
import { whyHtml } from './why.js';

// Product Feedback: the Request Feature and Report Defect pages, and the section on every account page that
// shows what that company asked for or reported, so a rep can read it before a call.
export const REQUEST = 'Feature request', DEFECT = 'Defect';
const PAGE = 25;
const STATUS_LOOK = { New: 'week', Planned: 'ask', 'In progress': 'wait', Shipped: 'done', Fixed: 'done' };

// SAMPLE DATA: what companies in the Timing Engine's Sales and Customers tabs asked for or reported.
const BANK = {
  [REQUEST]: ['Citations for multi-page tables', 'Confidence score for every field', 'Bulk upload from a shared drive', 'Export results straight to a spreadsheet', 'Compare two versions of an extraction schema', 'An alert when accuracy drops', 'Approval step before results are sent on', 'Usage by team, not only by workspace'],
  [DEFECT]: ['Rotated scans lose the last column', 'Handwritten dates read in the wrong order', 'Checkboxes missed on faint scans', 'Split puts a cover page with the wrong file', 'Merged table cells come back empty', 'Large files time out during upload'],
};
const pick = (r, l) => l[Math.floor(r() * l.length)];

let made;
function samples() {
  if (made) return made;
  const all = [];
  const add = (company, type, text, most, key) => {
    const r = rng(`feedback-${company}-${key}`);
    const days = company === 'Lumen Ledger' ? 8 : 1 + Math.floor(r() * Math.max(0, most - 1));
    const x = r();
    all.push({ company, type, text, days, status: days < 5 || x < 0.35 ? 'New' : x < 0.6 ? 'Planned' : x < 0.8 ? 'In progress' : type === DEFECT ? 'Fixed' : 'Shipped' });
  };
  // What the PLG Inbox companies said is in plgData.js, and nobody can write in before signing up.
  for (const s of SIGNUPS) s.feedback.forEach((f, i) => add(s.name, f.what[0], f.what[1], Math.min(60, s.signupH / DAY), i));
  const inbox = new Set(SIGNUPS.map((s) => s.name));
  for (const a of [...dealAccounts(), ...timingAccounts().customers]) {
    if (inbox.has(a.name)) continue;
    const r = rng(`feedback-${a.name}`);
    const n = r() < (a.customer ? 0.6 : 0.3) ? 1 + Math.floor(r() * 2) : a.name === 'Customer 12' ? 1 : 0;
    const said = new Set();
    while (said.size < n) said.add(r() < 0.6 ? `${REQUEST}|${pick(r, BANK[REQUEST])}` : `${DEFECT}|${pick(r, BANK[DEFECT])}`);
    [...said].forEach((s, i) => add(a.name, ...s.split('|'), 90, i));
  }
  // Numbered from the oldest to the newest. Lumen Ledger's keeps the number it has always had.
  all.sort((x, y) => y.days - x.days);
  let n = 1043;
  for (const f of all) f.id = f.company === 'Lumen Ledger' ? 'EXT-1042' : `EXT-${n++}`;
  made = all.map((f) => ({ ...f, date: dateOf(f.days * DAY) }));
  return made;
}

// Everything on record, newest first. What someone filed on this site is kept in this browser.
export function allFeedback(mem) {
  const filed = (mem.feedback || []).map((f) => ({ ...f, status: 'New', date: new Date(f.at), filed: true }));
  return [...filed, ...samples()].sort((x, y) => y.date - x.date);
}
export const feedbackOf = (mem, company) => allFeedback(mem).filter((f) => f.company === company);

const chip = (type) => `<span class="plg-chip ${type === DEFECT ? 'surge' : 'ask'} upper">${type}</span>`;
const itemHtml = (f, company = '', button = '') => `
  <div class="plg-item fb-item"><span class="plg-id">${f.id}</span>${company ? '' : chip(f.type)}
    <p>${company}${esc(f.text)}${f.weight ? ` <span class="fb-weight">· ${esc(f.weight)}</span>` : ''}${f.detail ? `<small>${esc(f.detail)}</small>` : ''}</p>
    <span class="plg-chip upper ${STATUS_LOOK[f.status]}">${f.status}</span><time>${day(f.date)}</time>${button}</div>`;

// The section on an account page. wireFeedback() makes its buttons fill in the company on the form.
export function feedbackSection(mem, company) {
  const items = feedbackOf(mem, company);
  return head('Product Feedback', items.length, `<span class="fb-add"><a class="btn" href="#feedback-request" data-for="${esc(company)}">Request feature</a><a class="btn" href="#feedback-defect" data-for="${esc(company)}">Report defect</a></span>`)
    + list(items.map((f) => itemHtml(f)), 'No feature requests or bug reports yet.');
}
export const wireFeedback = (el) => el.querySelectorAll('[data-for]').forEach((b) => b.addEventListener('click', () => { draft = { ...EMPTY, company: b.dataset.for }; }));
export const feedbackText = (mem, company) => feedbackOf(mem, company).map((f) => `${f.type}: ${esc(f.text)} (${f.status.toLowerCase()})`).join('; ') || 'Nothing yet';

/* ---------- The two pages ---------- */
const FORMS = {
  [REQUEST]: {
    title: 'Request Feature', lede: 'File what a customer asked for. It shows up on their account page right away.', key: 'feedback-request',
    text: 'What do they need?', hint: 'For example, export results to a spreadsheet', detail: 'Why it matters to them', weight: 'How important is it?', weights: ['Nice to have', 'Important', 'Blocking a deal'],
    button: 'File request', top: 'Most asked for', all: 'All feature requests', done: 'Feature request',
  },
  [DEFECT]: {
    title: 'Report Defect', lede: 'File a bug a customer ran into. It shows up on their account page right away.', key: 'feedback-defect',
    text: 'What went wrong?', hint: 'For example, rotated scans lose the last column', detail: 'How to see it happen', weight: 'How bad is it?', weights: ['Minor', 'Slows them down', 'They cannot use it'],
    button: 'File report', top: 'Most reported', all: 'All bug reports', done: 'Bug report',
  },
};
const EMPTY = { company: '', text: '', detail: '', weight: '' };
let draft = { ...EMPTY };
const ui = { q: '', limit: PAGE };

// Every company with an account page, and the address of that page.
let pages;
function pageOf(company) {
  if (!pages) {
    pages = new Map(SIGNUPS.map((s) => [s.name, `#sales-plg-${s.slug}`]));
    for (const a of everyAccount()) if (!pages.has(a.name) || a.customer) pages.set(a.name, `#sales-timing-${a.slug}`);
  }
  return pages.get(company);
}

function renderForm(type, el, { toast }) {
  const mem = load();
  const f = FORMS[type];
  const items = allFeedback(mem).filter((x) => x.type === type);
  pageOf('');
  const q = ui.q.trim().toLowerCase();
  const rows = items.filter((x) => !q || x.company.toLowerCase().includes(q) || x.text.toLowerCase().includes(q));
  const asked = new Map();
  for (const x of items) asked.set(x.text, (asked.get(x.text) || new Set()).add(x.company));
  const top = [...asked].map(([text, who]) => [text, who.size]).sort((x, y) => y[1] - x[1]).slice(0, 5);

  el.innerHTML = `
    <div class="plg fb">
      <h1>${f.title}</h1>
      <p class="lede">${f.lede}</p>
      ${whyHtml(f.key)}
      <div class="fb-cols">
        <form class="plg-detail fb-form" novalidate>
          <h2 class="h2">${titleCase(f.button)}</h2>
          <label class="q-field">Company<input class="q-input" name="company" list="fb-companies" autocomplete="off" placeholder="Start typing a name" value="${esc(draft.company)}" /></label>
          <datalist id="fb-companies">${[...pages.keys()].sort().map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
          <label class="q-field">${f.text}<input class="q-input" name="text" maxlength="120" autocomplete="off" placeholder="${f.hint}" value="${esc(draft.text)}" /></label>
          <label class="q-field">${f.detail} (optional)<textarea class="q-input" name="detail" rows="3" maxlength="600">${esc(draft.detail)}</textarea></label>
          <label class="q-field">${f.weight}<select class="select small-sq" name="weight">${f.weights.map((w) => `<option ${w === (draft.weight || f.weights[1]) ? 'selected' : ''}>${w}</option>`).join('')}</select></label>
          <p class="fb-error" role="alert" hidden></p>
          <button class="btn dark" type="submit">${f.button}</button>
        </form>
        <section class="plg-detail"><h2 class="h2">${titleCase(f.top)}</h2>
          <ol class="fb-top">${top.map(([text, n]) => `<li><span>${esc(text)}</span><b>${n} ${n === 1 ? 'company' : 'companies'}</b><i style="width:${(n / top[0][1]) * 100}%"></i></li>`).join('')}</ol>
        </section>
      </div>
      ${head(f.all, rows.length, `<input type="search" class="q-input fb-search" placeholder="Search by company or words" aria-label="Search" value="${esc(ui.q)}" />`)}
      ${list(rows.slice(0, ui.limit).map((x) => itemHtml(x, `<a class="fb-co" href="${pageOf(x.company)}">${esc(x.company)}</a> `, x.filed ? `<button type="button" class="link-btn" data-remove="${x.id}" aria-label="Remove ${x.id}">Remove</button>` : '')), 'Nothing matches.')}
      ${rows.length > ui.limit ? `<button class="btn more" type="button" data-more>Show ${Math.min(PAGE, rows.length - ui.limit)} more</button>` : ''}
      <p class="mx-foot">Sample data. What you file here is kept in this browser only, until the site is connected to a shared tracker.</p>
    </div>`;

  const redraw = () => renderForm(type, el, { toast });
  const form = el.querySelector('form');
  const error = el.querySelector('.fb-error');
  form.addEventListener('input', (e) => { draft[e.target.name] = e.target.value; error.hidden = true; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const typed = form.company.value.trim().toLowerCase();
    const company = [...pages.keys()].find((n) => n.toLowerCase() === typed);
    const text = form.text.value.trim();
    const wrong = !company ? ['company', 'Pick a company from the list.'] : !text ? ['text', 'Write a few words first.'] : null;
    if (wrong) { error.textContent = wrong[1]; error.hidden = false; form[wrong[0]].focus(); return; }
    const last = Math.max(...allFeedback(mem).map((x) => Number(x.id.slice(4))));
    mem.feedback = [...(mem.feedback || []), { id: `EXT-${last + 1}`, type, company, text, detail: form.detail.value.trim(), weight: form.weight.value, at: Date.now() }];
    save(mem);
    draft = { ...EMPTY };
    Object.assign(ui, { q: '', limit: PAGE });
    toast(`${f.done} added to ${company}’s page`);
    redraw();
  });
  const box = el.querySelector('.fb-search');
  box.addEventListener('input', () => {
    const at = box.selectionStart;
    Object.assign(ui, { q: box.value, limit: PAGE });
    redraw();
    const next = el.querySelector('.fb-search');
    next.focus({ preventScroll: true });
    next.setSelectionRange(at, at);
  });
  el.querySelector('[data-more]')?.addEventListener('click', () => { ui.limit += PAGE; redraw(); });
  el.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', () => {
    mem.feedback = mem.feedback.filter((x) => x.id !== b.dataset.remove);
    save(mem);
    toast(`${b.dataset.remove} removed`);
    redraw();
  }));
}
export const renderRequest = (el, options) => { ui.q = ''; ui.limit = PAGE; renderForm(REQUEST, el, options); };
export const renderDefect = (el, options) => { ui.q = ''; ui.limit = PAGE; renderForm(DEFECT, el, options); };
