import { REPS, TODAY, fmtDate } from './data.js';
import { ACCOUNT_OWNERS, aeOf, associateOf } from './team.js';
import { rng } from './rng.js';
import { FIRST_NAMES, INITIALS } from './names.js';
import { isShared, openStore, savedAbouts } from './companyStore.js';

// The company panel. It slides in from the right wherever a company name is clicked, in both
// Sales Operations and Growth Operations. Use companyLink() to make a name clickable.
// A button with data-company and data-glow="workspaces" opens it at the customer's workspaces, with that section glowing.
// peekOnHover() opens the same panel when the mouse rests on a company, without dimming the page. It can be given more to show in it.
// showOnPage() draws the same details as a section of an account page.
// Starting details are made up. Edits and added activities go to companyStore.js.

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const companyLink = (name, cls = '') => `<button type="button" class="co-link ${cls}" data-company="${esc(name)}" aria-haspopup="dialog">${esc(name)}</button>`;

/* ---------- Sample details ---------- */
const PLACES = [
  { place: 'California', territory: 'West', codes: ['323', '415'] },
  { place: 'Washington', territory: 'West', codes: ['206'] },
  { place: 'Oregon', territory: 'West', codes: ['503'] },
  { place: 'Colorado', territory: 'West', codes: ['303'] },
  { place: 'Illinois', territory: 'Midwest', codes: ['312'] },
  { place: 'Minnesota', territory: 'Midwest', codes: ['612'] },
  { place: 'Ohio', territory: 'Midwest', codes: ['614'] },
  { place: 'Texas', territory: 'South', codes: ['713', '512'] },
  { place: 'Florida', territory: 'South', codes: ['305'] },
  { place: 'Georgia', territory: 'South', codes: ['404'] },
  { place: 'Virginia', territory: 'South', codes: ['757'] },
  { place: 'New York', territory: 'Northeast', codes: ['718', '212'] },
  { place: 'Massachusetts', territory: 'Northeast', codes: ['617'] },
  { place: 'Pennsylvania', territory: 'Northeast', codes: ['215'] },
];
const TERRITORIES = [...new Set(PLACES.map((p) => p.territory))];
const COMPETITORS = ['Competitor A', 'Competitor B', 'Competitor C', 'Competitor D'];

// Every company has the first five roles and a few of the rest, listed most senior first.
const ROLES = ['Chief Technology Officer', 'Director of Engineering', 'Software Engineer', 'AI Product Manager', 'Operations Analyst'];
const MORE_ROLES = ['Chief Executive Officer', 'VP of Product', 'Data Engineer', 'Business Operations Manager', 'QA Engineer', 'Compliance Analyst'];
const SENIORITY = ['Chief Executive Officer', 'Chief Technology Officer', 'VP of Product', 'Director of Engineering', 'Business Operations Manager', 'Software Engineer', 'AI Product Manager', 'Compliance Analyst', 'Data Engineer', 'QA Engineer', 'Operations Analyst'];

// Made-up people with only a last initial. Addresses end in .example, which never belongs to anyone.
const domain = (name) => `${name.toLowerCase().replace(/[^a-z0-9]/g, '')}.example`;
function sampleContacts(name) {
  const r = rng(`contacts-${name}`);
  const take = (list) => list.splice(Math.floor(r() * list.length), 1)[0];
  const names = [...FIRST_NAMES], more = [...MORE_ROLES];
  const roles = [...ROLES, ...Array.from({ length: 1 + Math.floor(r() * 3) }, () => take(more))];
  return roles.sort((a, b) => SENIORITY.indexOf(a) - SENIORITY.indexOf(b)).map((role) => {
    const first = take(names);
    const initial = INITIALS[Math.floor(r() * INITIALS.length)];
    return { name: `${first} ${initial}.`, role, email: `${first}.${initial}@${domain(name)}`.toLowerCase() };
  });
}

// who is the person at the company, lead the owner.
const ACTIVITIES = {
  emailed: { label: 'Emailed', text: ({ who, lead }) => `${lead} sent ${who} an email.` },
  liked: { label: 'Liked a post on LinkedIn', text: ({ who }) => `${who} liked one of our posts on LinkedIn.` },
  viewed: { label: 'Viewed our website', text: ({ name }) => `Someone at ${name} viewed our website.` },
  opened: { label: 'Opened an email', text: ({ who }) => `${who} opened one of our emails.` },
  clicked: { label: 'Clicked an email', text: ({ who }) => `${who} clicked a link in one of our emails.` },
  replied: { label: 'Replied to an email', text: ({ who }) => `${who} replied to one of our emails.` },
  message: { label: 'Sent a LinkedIn message', text: ({ who, lead }) => `${lead} sent ${who} a LinkedIn message.` },
  responded: { label: 'Responded to a LinkedIn message', text: ({ who }) => `${who} responded to a LinkedIn message.` },
  apiKey: { label: 'Created an API key', text: ({ who }) => `${who} created an API key.` },
  signedUp: { label: 'Signed up' },
  tested: { label: 'Ran a test' },
};
const SAMPLE_TYPES = ['emailed', 'liked', 'viewed', 'opened', 'responded'];
export const activityText = (type, facts) => ACTIVITIES[type].text(facts);

// What the company database (companies.js) knows: { owner, domain, contacts, activities, find, real, titles, workspaces }.
// contacts are { name, role } and activities { type, date, note }. find is { left, run } when more people can be found.
// workspaces is a function giving { plan, expected, list, goals }: a customer's workspaces, and the goals that
// bring in the most first. Other companies have none. titles are the job titles of its users, with how many.
// A real company has no sample people, phone number or activities, only job titles.
// Only a company the database does not know, such as a customer starting soon, gets made-up people and activities here.
let lookup = () => ({});
let onEdit = () => {}; // told when someone changes a detail that other pages show too
export function setCompanyLookup(fn, edited) { lookup = fn; onEdit = edited; }

// The state a company is in: the one typed here, or its sample one.
const samplePlace = (r) => PLACES[Math.floor(r() * PLACES.length)];
export const PLACE_NAMES = [...new Set(PLACES.map((p) => p.place))].sort();
export function placeOf(name) {
  const typed = savedAbouts()[name]?.place;
  return PLACES.some((p) => p.place === typed) ? typed : samplePlace(rng(`company-${name}`)).place;
}

// The same company always gets the same details, and anything the app already shows wins.
export function companySample(name) {
  const r = rng(`company-${name}`);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const known = lookup(name) || {};
  if (known.real) {
    return { about: { competitor: '', territory: '', phone: '', email: '', place: '', lead: known.owner }, titles: known.titles, contacts: [], activities: [] };
  }
  const place = samplePlace(r);
  const phone = `(${pick(place.codes)}) 555-01${String(Math.floor(r() * 100)).padStart(2, '0')}`;
  const about = {
    competitor: pick(COMPETITORS),
    territory: place.territory,
    phone,
    email: `info@${known.domain || domain(name)}`,
    place: place.place,
    lead: known.owner ?? pick(REPS),
  };
  if (known.contacts) {
    const contacts = known.contacts.map((c) => ({ ...c, email: `${c.name.replace(/[^a-z]+/gi, '.').replace(/\.$/, '')}@${known.domain || domain(name)}`.toLowerCase() }));
    return { about, contacts, find: known.find, activities: known.activities.map((a, i) => ({ ...a, id: `s${i}`, date: iso(a.date) })) };
  }
  const contacts = sampleContacts(name);
  const activities = Array.from({ length: 5 + Math.floor(r() * 5) }, (_, i) => {
    const d = new Date(TODAY);
    d.setDate(d.getDate() - Math.floor(r() * 180));
    const type = pick(SAMPLE_TYPES);
    return { id: `s${i}`, type, date: iso(d), note: ACTIVITIES[type].text({ name, lead: aeOf(about.lead) || about.lead, who: pick(contacts).name }) };
  });
  return { about, contacts, activities };
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const showDate = (s) => fmtDate(new Date(`${s}T12:00:00`));

/* ---------- A customer's workspaces ---------- */
const TOP_GOALS = 5;
const money = (v) => (v >= 999500 ? `$${(v / 1e6).toFixed(2)}M` : v >= 9950 ? `$${Math.round(v / 1000)}k` : `$${Math.round(v).toLocaleString('en-US')}`);

function workspacesHtml(known) {
  if (!known?.list.length) return '';
  const { plan, expected, list, goals } = known;
  const top = goals.slice(0, TOP_GOALS);
  return `
    <section class="ci-section" data-part="workspaces" aria-labelledby="ci-ws">
      <h3 id="ci-ws">Goals Driving the Most Revenue</h3>
      <p class="ci-ws-sub">${plan} pricing, so every workspace costs ${money(list[0].price)} a month. ${goals.length > top.length ? `The top ${top.length} goals` : 'These goals'} bring in ${Math.round((top.reduce((s, g) => s + g.revenue, 0) / expected) * 100)}% of the ${money(expected)} expected from this client this year.</p>
      <ol class="ci-top">
        ${top.map((g) => `
        <li>
          <div><b>${esc(g.goal)}</b><span>${money(g.revenue)}</span></div>
          <small>${g.count.toLocaleString('en-US')} ${g.count === 1 ? 'workspace' : 'workspaces'} · ${Math.round(g.accuracy)}% average accuracy</small>
          <i aria-hidden="true"><i style="width:${((g.revenue / top[0].revenue) * 100).toFixed(1)}%"></i></i>
        </li>`).join('')}
      </ol>
      <details class="ci-all">
        <summary><span class="ci-caret" aria-hidden="true">▶</span>All workspaces<span class="ci-count">${list.length.toLocaleString('en-US')}</span></summary>
        <div class="ci-all-scroll" tabindex="0" role="region" aria-label="All workspaces">
          <table>
            <thead><tr><th scope="col">Workspace</th><th scope="col">Stage</th><th scope="col" class="r">Accuracy</th><th scope="col" class="r">Per month</th></tr></thead>
            <tbody>${list.map((w) => `
              <tr><td><b>${esc(w.use)}</b><small>${esc(w.id)}</small></td><td>${esc(w.stage)}</td><td class="r">${w.accuracy}%</td><td class="r">${money(w.price)}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </details>
    </section>`;
}

/* ---------- The panel ---------- */
// Draws a company in panel: the pop-up, or a section of an account page when inline is on. Each keeps its own place.
function makePanel(panel, inline = false) {
  const on = inline ? '-page' : ''; // keeps the ids apart when both are on the page
  let current = null;
  let extra = null; // gives { above, below, wire } for a company: more to show around the sections here
  let store = null;
  let data = null; // { about, added, state, names }: what people have typed, shared with the team when published
  let closed = new Set(); // activities folded shut
  let editing = null; // the id of the activity being edited
  let unsaved = {}; // details typed but not stored yet
  let pause;

  const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  const listed = () => [...data.added.filter((a) => ACTIVITIES[a.type] && isDate(a.date)).map((a) => ({ ...a, mine: true })), ...current.activities]
    .sort((a, b) => b.date.localeCompare(a.date));
  const INTRO = {
    loading: 'Sample data. Loading your team’s changes…',
    ready: isShared ? 'Sample data. Changes here are shared with your team.' : 'Sample data. Changes are saved in this browser only.',
    readonly: 'Sample data. You can see your team’s changes but not make any.',
    offline: 'Sample data. Your team’s changes can’t be reached right now, so nothing can be saved.',
  };

  function panelHtml() {
    const about = current.about;
    const field = (key, label, attrs = '') => `
          <label class="ci-field"><span>${label}</span><input name="${key}" value="${esc(about[key])}" maxlength="80" autocomplete="off" ${attrs} /></label>`;
    const options = (id, list) => `<datalist id="${id}">${list.map((x) => `<option value="${x}"></option>`).join('')}</datalist>`;
    return `
      <header class="ci-head">
        <div><h2 id="ci-title${on}">${inline ? 'Company Profile' : esc(current.name)}</h2><p class="ci-intro" aria-live="polite"></p></div>
        ${inline ? '' : '<button class="ci-close" type="button" aria-label="Close">×</button>'}
      </header>
      ${extra ? '<div class="plg ci-more" data-more-at="above"></div>' : ''}
      <section class="ci-section" aria-labelledby="ci-about${on}">
        <div class="ci-section-head"><h3 id="ci-about${on}">About the Company</h3><span class="ci-status" aria-live="polite"></span></div>
        <form class="ci-about">
          ${field('competitor', 'Competitor tool they use', `list="ci-competitors${on}" placeholder="Add a tool"`)}
          ${field('territory', 'Territory', `list="ci-territories${on}"`)}
          ${field('phone', 'Phone number', 'type="tel"')}
          ${field('email', 'Email', 'type="email"')}
          ${field('place', 'State', `list="ci-places${on}"`)}
          <label class="ci-field"><span>Owner</span>
            <select name="lead">${about.lead ? '' : '<option value="">Not assigned</option>'}${ACCOUNT_OWNERS.map((x) => { const on = x === aeOf(about.lead); return `<option value="${on ? about.lead : associateOf(x)}" ${on ? 'selected' : ''}>${x}</option>`; }).join('')}</select></label>
          ${options(`ci-competitors${on}`, COMPETITORS)}${options(`ci-territories${on}`, TERRITORIES)}${options(`ci-places${on}`, PLACES.map((p) => p.place))}
        </form>
      </section>
      ${workspacesHtml(current.workspaces)}
      <section class="ci-section" aria-labelledby="ci-people${on}">
        <div class="ci-section-head"><h3 id="ci-people${on}">Contact List</h3>${current.find?.left ? '<button class="btn mini" type="button" data-ci="find">Find people</button>' : ''}</div>
        <ul class="ci-contacts">
          ${!current.titles && !current.contacts.length ? '<li class="ci-empty">Nobody found here yet.</li>' : ''}${current.titles ? current.titles.map((t) => `<li><b>${esc(t.title)}</b><span>${t.count} ${t.count === 1 ? 'user' : 'users'}${t.champion ? ', our champion' : ''}</span></li>`).join('') : current.contacts.map((c) => `<li><b>${esc(c.name)}</b><span>${esc(c.role)}</span><span>${esc(c.email)}</span></li>`).join('')}
        </ul>
      </section>

      <section class="ci-section" aria-labelledby="ci-recent${on}">
        <h3 id="ci-recent${on}">Recent Activities</h3>
        <div class="ci-buttons">
          <button class="btn ci-main" type="button" data-ci="add" aria-expanded="false" aria-controls="ci-add${on}">Add Activities</button>
          <button class="btn" type="button" data-ci="fold">Collapse All</button>
        </div>
        <form class="ci-add" id="ci-add${on}" hidden>
          <label class="ci-field"><span>Activity</span>
            <select name="type">${Object.entries(ACTIVITIES).filter(([, a]) => a.text).map(([k, a]) => `<option value="${k}">${a.label}</option>`).join('')}</select></label>
          <label class="ci-field"><span>Date</span><input name="date" type="date" required max="${iso(new Date())}" value="${iso(new Date())}" /></label>
          <label class="ci-field ci-wide"><span>Notes (optional)</span><textarea name="note" rows="2" maxlength="500"></textarea></label>
          <p class="ci-error ci-wide" role="alert" hidden></p>
          <div class="ci-buttons ci-wide"><button class="btn ci-main" type="submit">Save</button><button class="btn" type="button" data-ci="cancel">Cancel</button></div>
        </form>
        <div class="ci-list"></div>
      </section>${extra ? '<div class="plg ci-more" data-more-at="below"></div>' : ''}`;
  }

  // Draws what was added around the sections, again after one of its buttons changed something.
  function drawExtra() {
    const more = extra?.(current.name, current);
    if (!more) return;
    const [above, below] = ['above', 'below'].map((at) => panel.querySelector(`[data-more-at="${at}"]`));
    above.innerHTML = more.above;
    below.innerHTML = more.below;
    more.wire(above, () => {
      if (!panel.open) return;
      current.activities = companySample(current.name).activities;
      drawExtra();
      drawActivities();
    }, below);
  }

  // Who added or last changed an activity, when names are known.
  function credit(a) {
    const by = data.names?.[a.by], edited = data.names?.[a.editedBy];
    return [by && `Added by ${by}`, edited && `${by ? 'edited' : 'Edited'} by ${edited}`].filter(Boolean).join(', ');
  }

  function drawActivities() {
    const list = panel.querySelector('.ci-list');
    // A teammate's change can arrive while someone is tabbing through the list.
    const at = list.contains(document.activeElement) ? document.activeElement : null;
    const back = at && { id: at.closest('[data-id]')?.dataset.id, sel: at.dataset.ci ? `[data-ci="${at.dataset.ci}"]` : 'summary' };
    const can = data.state === 'ready';
    const shown = listed();
    list.innerHTML = !shown.length ? `<p class="ci-empty">No activities yet.</p>` : shown.map((a) => `
      <details data-id="${esc(a.id)}" ${closed.has(a.id) ? '' : 'open'}>
        <summary><span class="ci-caret" aria-hidden="true">▶</span><b>${ACTIVITIES[a.type].label}</b><time datetime="${a.date}">${showDate(a.date)}</time></summary>
        <div class="ci-detail">
          <div><p>${esc(a.note) || 'No notes added.'}</p>${a.mine && credit(a) ? `<small>${esc(credit(a))}</small>` : ''}</div>
          ${a.mine && can ? '<span class="ci-tools"><button type="button" data-ci="edit">Edit</button><button type="button" data-ci="remove">Remove</button></span>' : ''}
        </div>
      </details>`).join('');
    if (back) [...list.querySelectorAll('[data-id]')].find((d) => d.dataset.id === back.id)?.querySelector(back.sel)?.focus();
    labelFold();
  }

  function labelFold() {
    const fold = panel.querySelector('[data-ci="fold"]');
    const shown = listed();
    fold.hidden = !shown.length;
    fold.textContent = shown.some((a) => !closed.has(a.id)) ? 'Collapse All' : 'Expand All';
  }

  // Show the latest from the store, leaving alone whatever is being typed right now.
  function refresh(next) {
    data = next;
    panel.querySelector('.ci-intro').textContent = INTRO[data.state];
    const off = data.state !== 'ready';
    [...panel.querySelector('.ci-about').elements].forEach((f) => {
      f.disabled = off;
      const value = data.about[f.name] ?? current.about[f.name];
      if (f.name in unsaved || f === document.activeElement || f.value === String(value)) return;
      f.value = value;
    });
    panel.querySelector('[data-ci="add"]').disabled = off;
    drawActivities();
  }

  const status = (text) => { panel.querySelector('.ci-status').textContent = text; };

  // Store typed details once there is a pause, on the company they were typed for.
  async function saveDetails() {
    clearTimeout(pause);
    if (!Object.keys(unsaved).length) return;
    const patch = unsaved, to = store, { name } = current;
    if (!to) return;
    unsaved = {};
    try {
      await to.saveAbout(patch);
      if (to === store) status('Saved');
      onEdit(name, patch);
    } catch {
      if (to !== store) return;
      unsaved = { ...patch, ...unsaved };
      status('Not saved. Change it again to retry.');
    }
  }

  // The same form adds an activity, or edits the one passed in.
  function showForm(open, activity = null) {
    const form = panel.querySelector('.ci-add');
    const add = panel.querySelector('[data-ci="add"]');
    form.reset();
    form.hidden = !open;
    form.querySelector('.ci-error').hidden = true;
    editing = activity?.id ?? null;
    form.querySelector('[type="submit"]').textContent = editing ? 'Save changes' : 'Save';
    add.setAttribute('aria-expanded', String(open));
    if (!open) { add.focus(); return; }
    if (activity) ['type', 'date', 'note'].forEach((k) => { form.elements[k].value = activity[k] ?? ''; });
    form.elements.type.focus();
    form.scrollIntoView({ block: 'nearest' });
  }

  // Store the last edit and stop listening. Safe to call more than once.
  function finish() {
    if (!store) return;
    saveDetails();
    store.close();
    store = null;
  }
  function closePanel() {
    finish();
    if (!inline) panel.close();
  }

  function build() {
    // A press that starts on the backdrop closes it; dragging out of a field does not.
    panel.addEventListener('mousedown', (e) => { if (e.target === panel && !inline && !peek) closePanel(); });

    panel.addEventListener('click', async (e) => {
      if (e.target.closest('.ci-close')) { closePanel(); return; }
      const btn = e.target.closest('[data-ci]');
      if (!btn) return;
      const id = btn.closest('[data-id]')?.dataset.id;
      switch (btn.dataset.ci) {
        case 'add': showForm(panel.querySelector('.ci-add').hidden || editing !== null); break;
        case 'cancel': showForm(false); break;
        case 'find': btn.remove(); current.find.run(); break;
        case 'edit': showForm(true, data.added.find((a) => a.id === id)); break;
        case 'fold': {
          const ids = listed().map((a) => a.id);
          closed = ids.some((x) => !closed.has(x)) ? new Set(ids) : new Set();
          drawActivities();
          break;
        }
        case 'remove':
          btn.disabled = true;
          try {
            await store.remove(id);
            if (editing === id) showForm(false);
            else panel.querySelector('[data-ci="add"]').focus();
            status('');
          } catch { btn.disabled = false; btn.textContent = 'Not removed, try again'; }
          break;
        default:
      }
    });

    // "toggle" does not bubble, so it is caught on the way down.
    panel.addEventListener('toggle', (e) => {
      const id = e.target.dataset?.id;
      if (!id) return;
      if (e.target.open) closed.delete(id); else closed.add(id);
      labelFold();
    }, true);

    panel.addEventListener('input', (e) => {
      if (!e.target.closest('.ci-about')) return;
      unsaved[e.target.name] = e.target.value;
      status('Saving…');
      clearTimeout(pause);
      pause = setTimeout(saveDetails, 600);
    });

    panel.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      if (!form.matches('.ci-add')) return;
      const f = new FormData(form);
      const activity = { type: f.get('type'), date: f.get('date'), note: f.get('note').trim() };
      const btn = form.querySelector('[type="submit"]');
      const to = store;
      btn.disabled = true;
      try {
        await (editing ? to.edit(editing, activity) : to.add(activity));
        if (to === store) showForm(false);
      } catch {
        if (to !== store) return;
        const error = form.querySelector('.ci-error');
        error.textContent = editing && !data.added.some((a) => a.id === editing)
          ? 'A teammate removed this activity, so it can’t be changed.'
          : 'This wasn’t saved. Please try again.';
        error.hidden = false;
      } finally { btn.disabled = false; }
    });

    // Covers the Escape key. The event can arrive late, after the panel has been opened again.
    panel.addEventListener('close', () => { if (!panel.open) { finish(); if (!inline) { peek = ''; inUse = false; } } });
  }

  function show(name, glow, more = null) {
    if (panel.open && !peek) return;
    finish();
    extra = more;
    current = { name, ...companySample(name), workspaces: lookup(name)?.workspaces?.() };
    closed = new Set();
    editing = null;
    unsaved = {};
    data = { about: {}, added: [], state: 'loading' };
    panel.innerHTML = panelHtml();
    drawExtra();
    if (peek && !inline) {
      panel.setAttribute('open', ''); // show() would move the keyboard into it
      panel.scrollTop = 0;
    } else if (!inline) {
      panel.showModal();
      panel.scrollTop = 0;
      panel.querySelector('.ci-close').focus();
    }
    refresh(data);
    const part = glow && panel.querySelector(`[data-part="${glow}"]`);
    if (part) {
      part.classList.add('ci-glow');
      panel.scrollTop = part.offsetTop - panel.querySelector('.ci-head').offsetHeight - 24;
    }
    store = openStore(name, refresh);
  }

  build();
  return { show, finish, closePanel };
}

// The pop-up, made the first time it is opened.
let dialog = null, popup = null;
let peek = ''; // the company shown because the mouse is on it
function makeDialog() {
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.className = 'ci-panel';
    dialog.setAttribute('aria-labelledby', 'ci-title');
    document.body.appendChild(dialog);
    popup = makePanel(dialog);
  }
}
export function openCompany(name, glow, more) {
  makeDialog();
  endPeek();
  popup.show(name, glow, more);
}

/* ---------- On hover ---------- */
const OPEN_AFTER = 250; // so passing over a name on the way somewhere else does not open it
const CLOSE_AFTER = 400;
const MORE = new WeakMap(); // what to add to the panel, for each box
let resting = '', opening = 0, closing = 0, inUse = false;

function endPeek() {
  clearTimeout(opening);
  clearTimeout(closing);
  opening = closing = 0;
  if (!peek) return;
  popup.closePanel();
  peek = '';
}

// nameIn(row) gives the company a table row in box is about, or ''. The panel follows the mouse from company to company, and closes once
// it leaves both box and panel. On the name it opens right away. Elsewhere on the row the mouse has to stop first, as it may only be
// passing by, and a menu or button there does not open it. After a click inside the panel, it stays until it is closed or something
// else is clicked. more is for showing more in it (see makePanel), also when a name in box is clicked.
const NAME = '.mc-name, .tm-name, .plg-name, .co-link';
export function peekOnHover(box, nameIn, more = null) {
  MORE.set(box, more);
  box.addEventListener('pointermove', (e) => {
    const row = e.pointerType === 'mouse' && e.target.closest('tr');
    const control = e.target.closest('select, input, label, button');
    const name = row && (!control || control.matches(NAME)) ? nameIn(row) || '' : '';
    const onName = Boolean(name && e.target.closest('td')?.querySelector(NAME));
    if (name === resting && (onName || !opening)) return;
    resting = name;
    clearTimeout(opening);
    opening = 0;
    if (!name || name === peek || inUse || (dialog?.open && !peek)) return;
    opening = setTimeout(() => {
      opening = 0;
      if (!box.isConnected || (dialog?.open && !peek)) return;
      makeDialog();
      peek = name;
      popup.show(name, '', more);
    }, OPEN_AFTER);
  });
  box.addEventListener('pointerleave', () => { resting = ''; clearTimeout(opening); opening = 0; });
  box.dataset.peek = '';
}
// A box opened from the panel, such as the one to write an email, is on top of it, so the panel waits.
const inBox = (e) => Boolean(e.target.closest?.('.q-dialog')) || Boolean(document.querySelector('.q-dialog[open]'));
document.addEventListener('pointermove', (e) => {
  if (!peek || inBox(e)) return;
  if (inUse || dialog.contains(e.target) || (e.target.closest?.('[data-peek]') && !e.target.closest('thead'))) { clearTimeout(closing); closing = 0; }
  else closing ||= setTimeout(() => { inUse = false; endPeek(); }, CLOSE_AFTER);
});
document.addEventListener('pointerdown', (e) => {
  if (!peek || inBox(e)) return;
  inUse = dialog.contains(e.target);
  if (!inUse) endPeek();
});
document.addEventListener('focusin', (e) => { if (peek && dialog.contains(e.target)) inUse = true; });
document.addEventListener('keydown', (e) => { if (peek && e.key === 'Escape' && !inBox(e)) endPeek(); });

// The same details as part of a page. Edits here and in the pop-up are the same ones.
let onPage = null;
export function closeOnPage() { onPage?.finish(); onPage = null; }
export function showOnPage(box, name) {
  closeOnPage();
  onPage = makePanel(box, true);
  onPage.show(name);
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('[data-company]');
  if (link) openCompany(link.dataset.company, link.dataset.glow, MORE.get(link.closest('[data-peek]')));
});
window.addEventListener('hashchange', () => { endPeek(); if (dialog?.open) popup.closePanel(); closeOnPage(); });
