import { TODAY, isoDate } from './data.js';
import { ROLE_OF } from './team.js';
import { load, save } from './store.js';
import { rng } from './rng.js';
import { anyUsed, applyColumns, clearAll, columnsHead, columnsMenu, newState, wireColumns } from './columnMenus.js';

// The table of every feature request, and the one of every bug report, on the two Product Feedback pages. One row for each thing asked for or
// reported, with every company behind it, how each one reached out, who is in charge, and when it ships and rolls out.

// How a company reached out, and where its link goes. SAMPLE DATA: the links open the tool itself, until the tools are connected and
// each one can open the message or call. Add a link on the form to have the real one.
export const SOURCES = {
  Email: ['Open email', 'https://mail.google.com/'],
  Slack: ['Open in Slack', 'https://app.slack.com/client'],
  Platform: ['Open in Extend', 'https://dashboard.extend.ai/'],
  Call: ['Open call', 'https://fathom.video/home'],
};

// ASSUMPTIONS: who can be put in charge of a change.
const IN_CHARGE = Object.keys(ROLE_OF).filter((name) => ['Forward Deployed Engineer', 'Solutions Engineer', 'Presales', 'Growth Engineer'].includes(ROLE_OF[name]));
const UNSET = 'Not set yet', NOBODY = 'No one yet';
const FEW = 10, LINES = 3; // the rows, and the companies in a row, that show before they are opened

const keyOf = (type, text) => `${type}|${text.trim().toLowerCase()}`;
// A weekday this many days from today.
const workday = (days) => { const d = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + days, 12); while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1); return isoDate(d); };

// Where each request or bug stands. SAMPLE DATA until someone picks a person or a date in the table, which is kept in this browser.
// known is false for one that someone filed here, so nothing is made up about it. done is what the last step is called.
export function planOf(mem, type, text, known, done) {
  const key = keyOf(type, text), r = rng(`plan-${key}`), x = r();
  const plan = { status: 'New', owner: '', ship: '', rollout: '' };
  if (known && x >= 0.06) {
    const [status, from, spread, after] = x < 0.5 ? ['Planned', 45, 60, 14] : x < 0.8 ? ['In progress', 9, 28, 10] : [done, -24, 12, 7];
    const ship = from + Math.floor(r() * spread);
    Object.assign(plan, { status, owner: IN_CHARGE[Math.floor(r() * IN_CHARGE.length)], ship: workday(ship), rollout: workday(ship + after + Math.floor(r() * 5)) });
  }
  Object.assign(plan, mem.feedbackPlan?.[key]);
  if (plan.status === 'New' && plan.ship) plan.status = 'Planned';
  return plan;
}

const nice = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const month = (iso) => (iso ? new Date(`${iso}T12:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : UNSET);

// One state for each page.
const states = {};
const stateOf = (type) => (states[type] ||= { cols: newState('companies'), all: false, open: new Set() });
export const resetTable = (type) => { delete states[type]; };

function columnsOf(rows, label, statuses) {
  const AZ = ['A to Z', 'Z to A'], DATES = ['Soonest first', 'Latest first'];
  const words = (key) => (x, y) => x[key].localeCompare(y[key], undefined, { numeric: true });
  const then = (by) => (x, y) => by(x, y) || words('text')(x, y);
  const answers = (key, last) => () => [...new Set(rows.map((x) => x[key] || last))].sort((a, b) => (a === last) - (b === last) || a.localeCompare(b)).map((v) => [v, v]);
  const months = (key) => () => [...new Set(rows.map((x) => x[key]).sort().filter(Boolean).map(month)), ...(rows.some((x) => !x[key]) ? [UNSET] : [])].map((v) => [v, v]);
  const date = (name, key) => ({ name, ways: DATES, by: then(words(key)), options: months(key), read: (x) => [month(x[key])] });
  return {
    text: { name: label, ways: AZ, by: words('text'), text: true, hint: 'Part of the words', read: (x) => x.text },
    companies: { name: 'Companies', down: true, ways: ['Most companies first', 'Fewest companies first'], by: then((x, y) => y.companies.length - x.companies.length), text: true, hint: 'Part of a company’s name', read: (x) => x.companies.join(', ') },
    source: { name: 'How they reached out', ways: AZ, by: then(words('sources')), options: () => Object.keys(SOURCES).map((s) => [s, s]), read: (x) => x.items.map((f) => f.source) },
    link: { name: 'Link', ways: ['Most links first', 'Fewest links first'], by: then((x, y) => y.links - x.links), options: () => [['yes', 'Has a link'], ['no', 'A link is missing']], read: (x) => [x.links && 'yes', x.links < x.items.length && 'no'] },
    status: { name: 'Status', ways: ['Furthest along first', 'Newest first'], by: then((x, y) => statuses.indexOf(y.status) - statuses.indexOf(x.status)), options: () => statuses.map((s) => [s, s]), read: (x) => [x.status] },
    owner: { name: 'In charge', ways: AZ, by: then(words('owner')), options: answers('owner', NOBODY), read: (x) => [x.owner || NOBODY] },
    ship: date('Expected ship date', 'ship'),
    rollout: date('Rollout date', 'rollout'),
  };
}

// items are the requests or reports the page's search leaves. more has what the page knows: label, done, chip(status), pageOf(company), esc, and
// the page's redraw and remove(id).
export function renderFeedbackTable(el, type, items, more) {
  const { label, done, chip, pageOf, esc, toast, remove } = more, state = stateOf(type), mem = load();
  const groups = new Map();
  for (const f of items) { const key = keyOf(type, f.text); groups.set(key, [...(groups.get(key) || []), f]); }
  const every = [...groups].map(([key, list]) => {
    const { status, owner, ship, rollout } = list[0].plan;
    return { key, text: list[0].text, items: list, companies: [...new Set(list.map((f) => f.company))], sources: list.map((f) => f.source).sort().join(', '), links: list.filter((f) => f.link).length, status, owner, ship, rollout };
  });
  const COLUMNS = columnsOf(every, label, ['New', 'Planned', 'In progress', done]), filtered = anyUsed(state.cols, COLUMNS);
  const sorted = applyColumns(every, COLUMNS, state.cols), by = state.cols.sort;
  const rows = ['ship', 'rollout', 'owner'].includes(by) ? [...sorted.filter((x) => x[by]), ...sorted.filter((x) => !x[by])] : sorted; // what is not set goes last
  const date = (x, k, name) => `<input type="date" class="fq-date" data-fq="${k}" data-key="${esc(x.key)}" value="${x[k]}" aria-label="${name} of ${esc(x.text)}" />`;

  el.innerHTML = `
    ${filtered ? `<p class="df-count" role="status">${rows.length} of ${every.length} rows <button type="button" class="link-btn" data-fq-clear>Clear filters</button></p>` : ''}
    <div class="cm-box"><div class="table-wrap">
      <table class="data fq-table">
        ${columnsHead(COLUMNS, state.cols)}
        <tbody>${(state.all ? rows : rows.slice(0, FEW)).map((x) => {
          const open = state.open.has(x.key), shown = open ? x.items : x.items.slice(0, LINES), rest = x.items.length - LINES;
          const notes = x.items.filter((f) => f.filed && (f.detail || f.weight));
          const lines = (of) => `<ul class="fq-lines">${shown.map((f) => `<li>${of(f)}</li>`).join('')}</ul>`;
          return `<tr>
            <td class="fq-text"><b>${esc(x.text)}</b>${notes.map((f) => `<small>${esc([f.company, f.weight, f.detail].filter(Boolean).join(': '))}</small>`).join('')}</td>
            <td>${lines((f) => `<a class="fb-co" href="${pageOf(f.company)}">${esc(f.company)}</a>${f.filed ? `<button type="button" class="link-btn" data-remove="${f.id}" aria-label="Remove ${f.id} from ${esc(f.company)}">Remove</button>` : ''}`)}
              ${rest > 0 ? `<button type="button" class="link-btn" data-fq-open="${esc(x.key)}" aria-expanded="${open}">${open ? 'Show less' : `And ${rest} more`}</button>` : ''}</td>
            <td>${lines((f) => f.source)}</td>
            <td>${lines((f) => (f.link ? `<a href="${esc(f.link)}" target="_blank" rel="noopener noreferrer" aria-label="${SOURCES[f.source][0]}: ${esc(f.company)}">${SOURCES[f.source][0]} ↗</a>` : '<span class="muted">None</span>'))}</td>
            <td data-fq-status>${chip(x.status)}</td>
            <td><select class="select mini" data-fq="owner" data-key="${esc(x.key)}" aria-label="In charge of ${esc(x.text)}">${['', ...IN_CHARGE].map((n) => `<option value="${n}" ${n === x.owner ? 'selected' : ''}>${n || NOBODY}</option>`).join('')}</select></td>
            <td>${date(x, 'ship', 'Expected ship date')}</td>
            <td>${date(x, 'rollout', 'Rollout date')}</td></tr>`;
        }).join('') || '<tr><td colspan="8" class="empty-row">Nothing matches. Try fewer filters or another search.</td></tr>'}</tbody>
      </table>
      ${rows.length > FEW ? `<div class="table-foot"><button class="btn" type="button" data-fq-more aria-expanded="${state.all}">${state.all ? 'Show less' : `And ${rows.length - FEW} more`}</button></div>` : ''}
    </div>${columnsMenu(COLUMNS, state.cols)}</div>`;

  const redraw = (focus) => {
    const across = el.querySelector('.table-wrap').scrollLeft;
    renderFeedbackTable(el, type, items, more);
    el.querySelector('.table-wrap').scrollLeft = across;
    if (focus) el.querySelector(focus)?.focus({ preventScroll: true });
  };
  wireColumns(el, COLUMNS, state.cols, redraw);
  el.querySelector('[data-fq-clear]')?.addEventListener('click', () => { clearAll(state.cols); redraw('[data-col]'); });
  el.querySelector('[data-fq-more]')?.addEventListener('click', () => { state.all = !state.all; redraw('[data-fq-more]'); if (!state.all) el.scrollIntoView({ block: 'start' }); });
  el.querySelectorAll('[data-fq-open]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.fqOpen;
    if (!state.open.delete(key)) state.open.add(key);
    redraw(`[data-fq-open="${CSS.escape(key)}"]`);
  }));
  el.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', () => remove(b.dataset.remove)));
  // A choice is saved without drawing the table again, so a row does not jump away while someone is still filling it in.
  el.querySelectorAll('[data-fq]').forEach((box) => box.addEventListener('change', () => {
    const { fq: what, key } = box.dataset, x = every.find((row) => row.key === key), { value } = box;
    if (!box.validity.valid || (box.type === 'date' && value && value < '2020')) return; // a year that is still being typed
    const next = { ...x, [what]: value };
    if (next.ship && next.rollout && next.rollout < next.ship) { box.value = x[what]; toast('The rollout can’t be before the ship date'); return; }
    x[what] = value;
    const now = load();
    now.feedbackPlan = { ...now.feedbackPlan, [key]: { ...now.feedbackPlan?.[key], [what]: value } };
    save(now);
    const first = x.items[0], plan = planOf(now, type, first.text, x.items.some((f) => !f.filed), done);
    x.status = plan.status;
    x.items.forEach((f) => { f.plan = plan; f.status = plan.status; });
    box.closest('tr').querySelector('[data-fq-status]').innerHTML = chip(plan.status);
    toast(what === 'owner' ? `${value || 'No one'} is in charge of ${first.text}` : value ? `${what === 'ship' ? 'Ships' : 'Rolls out'} on ${nice(value)}` : 'Date removed');
  }));
}
