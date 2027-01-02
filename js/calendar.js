import { titleCase } from './titles.js';
import { TODAY, isoDate } from './data.js';
import { allEvents, dateOf } from './marketing.js';
import { esc } from './accountPage.js';
import { fromIso, localIso, openDialog } from './queueDialogs.js';
import { rng } from './rng.js';
import { KINDS as LAUNCH_KINDS, LAUNCHES, PLANNED } from './launches.js';
import { load, save } from './store.js';
import { whyHtml } from './why.js';
import { CUSTOMERS } from '../revenue-ops/js/customers.js';

// The marketing Calendar: everything we plan to send, post, launch or attend, by month, week or day.
// Conferences and events are the ones on Conferences & Events. What is added or changed here is kept in
// this browser, by id, in mem.calendar; a deleted item is kept as null so its sample does not come back.
// Kushal’s posts keep the key koshal, because items already saved in a browser use it.
const TYPES = { social: 'Extend socials', koshal: 'Kushal’s posts', employee: 'Employee content', blog: 'Company operations blog', email: 'Email', webinar: 'Webinar', launch: 'Product and feature launches', event: 'Conferences and events' };
// The posts. Each kind has its own section under the calendar: its title, what it is, and who it lists.
const POSTS = {
  social: { title: 'Extend socials', desc: 'Case studies, product demos, and more from our own accounts.', who: 'Owner', none: 'No posts from our accounts' },
  koshal: { title: 'Kushal’s posts', desc: 'X and LinkedIn posts from <a href="https://www.linkedin.com/in/kushal-byatnal-92a33085/" target="_blank" rel="noopener">Kushal</a>. The owner gets each one ready.', who: 'Owner', none: 'No posts from Kushal' },
  employee: { title: 'Employee-generated content', desc: 'Posts our team shares from their own profiles.', who: 'Who is posting', none: 'No posts from the team' },
  blog: { title: 'Company operations blog', desc: 'Articles on our own site about how we run the company.', who: 'Owner', none: 'No blog posts' },
};
// The types of post on Extend socials. A case study is always on one customer, and a product demo on one product, so their titles are made from those.
const LAUNCH_POST = 'Product or feature launch';
const KINDS = ['Case study', 'Product demo', LAUNCH_POST, 'Document processing tip', 'Webinar clip', 'Team news', 'Other'];
const PRODUCTS = {
  Parse: 'Turns any document into clean text that software can read',
  Extract: 'Pulls the fields and tables a team needs out of a document',
  Split: 'Separates one long file into the documents inside it',
  'Review Agent': 'Checks results and flags the ones a person should look at',
};
const FORMATS = ['Text post', 'Video'];
const PLATFORMS = ['LinkedIn', 'X', 'YouTube'];
const TEAM = ['Sophia', 'Jack', 'Sasha', 'Aiden', 'Sydney', 'Victor']; // who posts from their own profile
const MARKETING_OWNER = 'Bo'; // owns everything else on the calendar
const PEOPLE = [MARKETING_OWNER, ...TEAM];
const STATUSES = ['Idea', 'Draft', 'Scheduled', 'Done'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const VIEWS = { month: 'Month', week: 'Week', day: 'Day' };
const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240];
const HOUR = 60; // the height of an hour in the week and day views, in pixels
const MORNING = 7; // where those views start when opened
const today = () => localIso(new Date());

// SAMPLE DATA: a made-up plan that repeats every month, for the last year and the next three months.
// Extend socials follow a set plan: what goes out on the first to the fifth Tuesday (LinkedIn) and Thursday (X) of a month, as a text post or a video.
const PLAN = {
  2: [['Case study', 'Video'], ['Product demo', 'Video'], ['Case study', 'Text post'], ['Product demo', 'Video'], ['Webinar clip', 'Video']],
  4: [['Product demo', 'Video'], ['Case study', 'Text post'], ['Document processing tip', 'Text post'], ['Case study', 'Video'], ['Team news', 'Text post']],
};
const TOPICS = {
  'Document processing tip': ['Checking the totals on an invoice', 'Reading handwriting', 'Finding tables that span pages'],
  'Webinar clip': ['Handling scans', 'Building an evaluation set'],
  'Team news': ['New teammates', 'Where to meet us next'],
};
const KUSHAL = ['Why documents are still hard for AI', 'What we shipped this month', 'What customers teach us', 'How we think about accuracy'];
const BLOGS = ['How we plan our week', 'How we run customer onboarding', 'How we hire', 'How we review accuracy as a team'];
const THEIRS = ['What I learned from a customer call', 'How we test accuracy', 'Behind a new feature', 'A customer win', 'A day on the team'];
const EMAILS = ['Newsletter', 'New customer story', 'Tips for testing accuracy'];
const WEBINARS = ['Extracting data from long tables', 'Building your first evaluation set', 'Handling scans and handwriting'];
// The launches come from launches.js, and each one has a post on Extend socials the same day. The dates of the past ones are real. The posts, the
// times, the owner, and the launches still to come are made up.
const launchItems = () => [...LAUNCHES, ...PLANNED].flatMap((l, i) => {
  const base = { date: l.date, length: 30, platform: '', owner: MARKETING_OWNER, status: l.date > today() ? 'Idea' : 'Done', notes: `${l.about}${l.example ? '. This is a made-up example, not a real plan.' : ''}` };
  return [
    { ...base, id: `l-${l.id}`, time: '10:30', type: 'launch', title: `${l.name}${l.example ? ' (example)' : ''}`, launch: l.kind, url: l.url },
    { ...base, id: `l-${l.id}-post`, time: '11:30', type: 'social', kind: LAUNCH_POST, title: `Launch post: ${l.name}${l.example ? ' (example)' : ''}`, platform: i % 2 ? 'X' : 'LinkedIn', format: l.kind === 'New feature' ? 'Text post' : 'Video' },
  ];
});
const titleFor = (x) => (x.type === 'social' && x.kind === 'Case study' && x.company ? `Case study on ${x.company}` : x.type === 'social' && x.kind === 'Product demo' && x.product ? `Product demo of ${x.product}` : x.title.trim());
function samples(year, month) {
  const at = year * 12 + month;
  const away = at - TODAY.getFullYear() * 12 - TODAY.getMonth();
  if (away < -12 || away > 3) return [];
  const r = rng(`calendar-${year}-${month}`);
  const pick = (l) => l[Math.floor(r() * l.length)];
  const list = [];
  let studies = at * 4, demos = at * 3, posts = at * 7, blogs = at * 2;
  const next = (l, n) => l[n % l.length];
  const add = (d, type, title, time, more = {}) => {
    const poster = pick(TEAM);
    const date = localIso(d);
    const days = (d - fromIso(today())) / 864e5;
    const x = { id: `s-${date}-${type}`, date, time, length: type === 'webinar' ? 60 : 30, type, title, platform: '', owner: type === 'employee' ? poster : MARKETING_OWNER, status: days < 0 ? 'Done' : days < 10 ? 'Scheduled' : days < 40 ? 'Draft' : 'Idea', notes: '', ...more };
    list.push({ ...x, title: titleFor(x) });
  };
  for (let n = 1; n <= new Date(year, month + 1, 0).getDate(); n++) {
    const d = new Date(year, month, n), week = Math.ceil(n / 7), day = d.getDay();
    if (PLAN[day]) {
      const [kind, format] = PLAN[day][week - 1];
      add(d, 'social', TOPICS[kind] ? `${kind}: ${pick(TOPICS[kind])}` : '', day === 2 ? '09:00' : '11:00', { platform: day === 2 ? 'LinkedIn' : 'X', kind, format, ...(kind === 'Case study' ? { company: next(CUSTOMERS, studies++).company } : kind === 'Product demo' ? { product: next(Object.keys(PRODUCTS), demos++) } : {}) });
    }
    if (day === 3 || (day === 5 && week % 2 === 0)) add(d, 'koshal', next(KUSHAL, posts++), day === 3 ? '12:00' : '09:30', { platform: day === 3 ? 'X' : 'LinkedIn', format: day === 5 && week === 4 ? 'Video' : 'Text post' });
    if (day === 1 || day === 5) add(d, 'employee', pick(THEIRS), day === 1 ? '08:30' : '12:00', { platform: day === 5 && week % 2 ? 'X' : 'LinkedIn', format: day === 5 && week % 2 ? 'Video' : 'Text post' });
    if (day === 1 && (week === 1 || week === 3)) add(d, 'blog', next(BLOGS, blogs++), '14:00');
    if (day === 3 && week % 2) add(d, 'email', pick(EMAILS), '10:00');
    if (day === 4 && week === 3) add(d, 'webinar', pick(WEBINARS), '13:00');
  }
  return list;
}

// date is the day the view is built around. scroll keeps the hours where they were when the page is drawn again.
const ui = { view: 'month', date: today(), type: '', scroll: null };
const plus = (iso, days) => { const d = fromIso(iso); d.setDate(d.getDate() + days); return localIso(d); };
// Every date the view shows.
function datesShown() {
  if (ui.view === 'day') return [ui.date];
  const d = fromIso(ui.date);
  const from = ui.view === 'week' ? plus(ui.date, -d.getDay()) : localIso(new Date(d.getFullYear(), d.getMonth(), 1));
  const n = ui.view === 'week' ? 7 : new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => plus(from, i));
}
function titleOf(dates) {
  const [from, to] = [fromIso(dates[0]), fromIso(dates.at(-1))];
  const text = (d, o) => d.toLocaleDateString('en-US', o);
  if (ui.view === 'day') return text(from, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  if (ui.view === 'month') return text(from, { month: 'long', year: 'numeric' });
  const same = from.getMonth() === to.getMonth();
  return `${text(from, { month: 'short', day: 'numeric', ...(from.getFullYear() === to.getFullYear() ? {} : { year: 'numeric' }) })} – ${text(to, { ...(same ? {} : { month: 'short' }), day: 'numeric' })}, ${to.getFullYear()}`;
}

function itemsOf(mem, dates) {
  const mine = mem.calendar || {};
  const months = [...new Set(dates.map((d) => d.slice(0, 7)))].map((m) => m.split('-').map(Number));
  return [
    ...months.flatMap(([y, m]) => samples(y, m - 1)).filter((x) => !(x.id in mine)),
    ...launchItems().filter((x) => !(x.id in mine)),
    ...Object.values(mine).filter(Boolean),
    ...allEvents().map((e) => ({ id: `e-${e.id}`, date: isoDate(dateOf(e.day)), time: '', type: 'event', kind: e.kind, title: e.title, owner: e.team.join(', '), status: e.past ? 'Done' : 'Scheduled', notes: `${e.kind} · ${e.place} · ${e.dates}`, fixed: true })),
  ].filter((x) => x.date >= dates[0] && x.date <= dates.at(-1)).sort((x, y) => x.date.localeCompare(y.date) || (x.time || '').localeCompare(y.time || '') || Object.keys(TYPES).indexOf(x.type) - Object.keys(TYPES).indexOf(y.type));
}

const long = (iso) => fromIso(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const minutes = (time) => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };
const clock = (m) => `${Math.floor(m / 60) % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''} ${m % 1440 < 720 ? 'AM' : 'PM'}`;
const timeOf = (x) => (x.time ? clock(minutes(x.time)) : 'All day');
// The type of post, whether it is text or a video, and where it goes. Posts saved before these were kept get them from their title.
const kindOf = (x) => (x.type === 'social' ? x.kind || KINDS.find((k) => x.title.startsWith(k)) || 'Other' : x.type === 'koshal' ? `${x.platform} post from Kushal` : x.type === 'employee' ? 'Employee post' : x.type === 'launch' ? x.launch || LAUNCH_KINDS[0] : TYPES[x.type]);
const formatOf = (x) => (x.type === 'blog' ? 'Article' : POSTS[x.type] ? x.format || FORMATS[0] : '');
const whereOf = (x) => (x.type === 'blog' ? 'Our blog' : x.platform);
const about = (x) => (x.type === 'employee' ? `${esc(x.owner)} on ${x.platform}` : x.type === 'koshal' ? `Kushal on ${x.platform}` : POSTS[x.type] ? `${whereOf(x)} · by ${esc(x.owner)}` : x.type === 'event' ? (x.fixed ? x.kind : 'Event') : kindOf(x));
const formatHtml = (x) => (formatOf(x) ? `<em class="cal-format ${x.type !== 'blog' && x.format === 'Video' ? 'video' : ''}">${formatOf(x)}</em>` : '');
const itemHtml = (x, style = '') => `<button type="button" class="cal-item ${x.type} ${x.status.toLowerCase()}" data-item="${x.id}" ${x.fixed ? '' : 'draggable="true"'} style="${style}" title="${esc(x.title)} · ${timeOf(x)}${formatOf(x) ? ` · ${formatOf(x)}` : ''} · ${x.status}">
  <span>${esc(x.title)}</span><small>${x.time ? `${timeOf(x)} · ` : ''}${about(x)}</small>${formatOf(x) || x.status !== 'Done' ? `<div class="cal-tags">${formatHtml(x)}${x.status === 'Done' ? '' : `<em class="cal-format">${x.status}</em>`}</div>` : ''}</button>`;
const short = (iso) => fromIso(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const LOOK = { Scheduled: 'week', Draft: 'wait', Done: 'done' };
// One kind of post, as a table of what the view shows.
const postsHtml = (type, items) => `
  <section class="cal-posts ${type}">
    <div class="plg-sec"><h2 class="h2">${titleCase(POSTS[type].title)}</h2><span>(${items.length})</span><button type="button" class="btn" data-post="${type}">Add post</button></div>
    <p class="cal-desc"><i></i><span>${POSTS[type].desc}</span></p>
    <div class="table-wrap"><table class="data cal-table">
      <thead><tr><th>Date</th><th>Type of post</th><th>Post</th><th>Text or video</th><th>${POSTS[type].who}</th><th>Status</th></tr></thead>
      <tbody>${items.map((x) => `
        <tr>
          <td class="nowrap">${short(x.date)}<small>${timeOf(x)}</small></td>
          <td>${kindOf(x)}<small>${type === 'koshal' ? '' : whereOf(x)}</small></td>
          <td><button type="button" class="cal-open" data-item="${x.id}">${esc(x.title)}</button></td>
          <td>${formatHtml(x)}</td>
          <td>${esc(x.owner)}</td>
          <td><span class="plg-chip upper ${LOOK[x.status] || ''}">${x.status}</span></td>
        </tr>`).join('') || `<tr><td colspan="6" class="empty-row">${POSTS[type].none} ${ui.view === 'day' ? 'on this day' : `this ${ui.view}`}.</td></tr>`}</tbody>
    </table></div>
  </section>`;
// The launches the view shows.
const launchesHtml = (items) => `
  <section class="cal-posts launch">
    <div class="plg-sec"><h2 class="h2">Product and Feature Launches</h2><span>(${items.length})</span><button type="button" class="btn" data-post="launch">Add launch</button></div>
    <p class="cal-desc"><i></i><span>New products, new versions of the ones we have, and new features.</span></p>
    <div class="table-wrap"><table class="data cal-table">
      <thead><tr><th>Date</th><th>Launch</th><th>Type of launch</th><th>What’s new</th><th>Owner</th><th>Status</th></tr></thead>
      <tbody>${items.map((x) => `<tr><td class="nowrap">${short(x.date)}<small>${timeOf(x)}</small></td><td><button type="button" class="cal-open" data-item="${x.id}">${esc(x.title)}</button></td><td>${kindOf(x)}</td><td>${esc(x.notes || '')}</td><td>${esc(x.owner)}</td><td><span class="plg-chip upper ${LOOK[x.status] || ''}">${x.status}</span></td></tr>`).join('') || `<tr><td colspan="6" class="empty-row">No launches ${ui.view === 'day' ? 'on this day' : `this ${ui.view}`}.</td></tr>`}</tbody>
    </table></div>
  </section>`;
// What opens when an item is clicked: its details, in groups. Rows without anything to say are left out.
function detailsHtml(x) {
  const c = kindOf(x) === 'Case study' && CUSTOMERS.find((k) => k.company === x.company);
  const group = (name, rows) => { const all = rows.filter(([, v]) => v); return all.length ? `<section><h3>${titleCase(name)}</h3><dl>${all.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>` : ''; };
  return `<div class="cal-details">
    ${group(POSTS[x.type] ? 'The post' : x.type === 'launch' ? 'The launch' : 'The plan', [
      [POSTS[x.type] ? 'Type of post' : x.type === 'launch' ? 'Type of launch' : 'Type', kindOf(x)],
      ['Text or video', formatHtml(x)],
      ['Where', POSTS[x.type] ? whereOf(x) : ''],
      ['Posted by', x.type === 'koshal' ? 'Kushal' : ''],
      [x.fixed ? 'Going' : POSTS[x.type]?.who || 'Owner', esc(x.owner)],
      ['When', `${long(x.date)}, ${x.time ? timeOf(x) : 'all day'}`],
      ['Status', `<span class="plg-chip upper ${LOOK[x.status] || ''}">${x.status}</span>`],
    ])}
    ${c ? group('The customer', [['Company', c.company], ['Industry', c.industry], ['Size', c.size], ['Uses Extend to', c.topGoal.goal.toLowerCase()], ['Plan', c.planName]]) : ''}
    ${kindOf(x) === 'Product demo' && x.product ? group('The demo', [['Product', x.product], ['What it shows', PRODUCTS[x.product]]]) : ''}
    ${x.notes ? `<section><h3>${x.type === 'launch' ? 'What’s New' : 'Notes'}</h3><p>${esc(x.notes)}</p></section>` : ''}
    ${x.type === 'launch' && x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">Read about it ↗</a>` : ''}
    ${x.fixed ? '<a href="#marketing-events">See it on Conferences &amp; Events</a>' : ''}</div>`;
}
const options = (list, value) => list.map(([v, name]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${name}</option>`).join('');

function monthHtml(dates, shown) {
  const blank = fromIso(dates[0]).getDay();
  return `
      <div class="cal-grid">
        ${DAYS.map((d) => `<div class="cal-name" aria-hidden="true">${d.slice(0, 3)}</div>`).join('')}
        ${'<div class="cal-day out"></div>'.repeat(blank)}
        ${dates.map((iso, i) => {
          const mine = shown.filter((x) => x.date === iso);
          return `<div class="cal-day ${mine.length ? '' : 'none'} ${iso === today() ? 'now' : ''}" data-day="${iso}">
            <div class="cal-num"><button type="button" data-goto="${iso}" aria-label="Open ${long(iso)}"><b>${i + 1}</b><span>${long(iso)}</span></button><button type="button" data-add="${iso}" aria-label="Add to ${long(iso)}">+ Add</button></div>${mine.map((x) => itemHtml(x)).join('')}</div>`;
        }).join('')}
        ${'<div class="cal-day out"></div>'.repeat((7 - ((blank + dates.length) % 7)) % 7)}
      </div>`;
}

// Items at the same time sit side by side: each gets the first free lane, and a group shares its width.
function placed(items) {
  const out = [];
  let group = [], end = -1;
  const close = () => { const lanes = Math.max(0, ...group.map((g) => g.lane)) + 1; group.forEach((g) => out.push({ ...g, lanes })); group = []; };
  for (const x of items) {
    const from = minutes(x.time), to = Math.min(1440, from + Math.max(30, Number(x.length) || 30));
    if (from >= end) close();
    let lane = 0;
    while (group.some((g) => g.lane === lane && g.to > from)) lane++;
    group.push({ x, from, to, lane });
    end = Math.max(group.length > 1 ? end : -1, to);
  }
  close();
  return out;
}
function hoursHtml(dates, shown) {
  const on = (iso, timed) => shown.filter((x) => x.date === iso && Boolean(x.time) === timed);
  const now = new Date().getHours() * 60 + new Date().getMinutes();
  return `
      <div class="cal-scroll" tabindex="0" role="region" aria-label="Hours"><div class="cal-time ${ui.view}" style="--days:${dates.length}">
        <div class="cal-head">
          <div></div>${dates.map((iso) => `<div class="${iso === today() ? 'now' : ''}"><button type="button" data-goto="${iso}" aria-label="Open ${long(iso)}"><span>${DAYS[fromIso(iso).getDay()].slice(0, 3)}</span><b>${fromIso(iso).getDate()}</b></button></div>`).join('')}
          <div class="cal-all">All day</div>${dates.map((iso) => `<div class="cal-all" data-day="${iso}">${on(iso, false).map((x) => itemHtml(x)).join('')}</div>`).join('')}
        </div>
        <div class="cal-hours" style="--hour:${HOUR}px">
          <div class="cal-gutter" aria-hidden="true">${Array.from({ length: 23 }, (_, h) => `<span style="top:${((h + 1) / 24) * 100}%">${clock((h + 1) * 60)}</span>`).join('')}</div>
          ${dates.map((iso) => `<div class="cal-col" data-day="${iso}" data-timed>${iso === today() ? `<i class="cal-now" style="top:${(now / 1440) * 100}%"></i>` : ''}${placed(on(iso, true)).map(({ x, from, to, lane, lanes }) => itemHtml(x, `top:${(from / 1440) * 100}%;height:${((to - from) / 1440) * 100}%;left:${(lane / lanes) * 100}%;width:${100 / lanes}%`)).join('')}</div>`).join('')}
        </div>
      </div></div>`;
}

export function renderCalendar(el, { toast }) {
  const mem = load();
  const dates = datesShown();
  const all = itemsOf(mem, dates);
  const shown = all.filter((x) => !ui.type || x.type === ui.type);
  const tab = (type, name, n) => `<button type="button" class="${type}" data-type="${type}" aria-pressed="${ui.type === type}">${type ? '<i></i>' : ''}${name} <span>${n}</span></button>`;

  el.innerHTML = `
    <div class="plg cal">
      <h1>Calendar</h1>
      <p class="lede">What we are posting, sending, launching, and attending. Click an empty spot to add something, click an item to see its details or change it, or drag it to another day or time.</p>
      ${whyHtml('marketing-calendar')}
      <div class="cal-top">
        <button type="button" class="btn" data-now>Today</button>
        <button type="button" class="btn" data-by="-1" aria-label="${VIEWS[ui.view]} before">←</button>
        <button type="button" class="btn" data-by="1" aria-label="${VIEWS[ui.view]} after">→</button>
        <h2 class="h2" role="status" data-toc="Calendar">${titleOf(dates)}</h2>
        <div class="cal-views" role="group" aria-label="View">${Object.entries(VIEWS).map(([k, name]) => `<button type="button" data-view="${k}" aria-pressed="${ui.view === k}">${name}</button>`).join('')}</div>
        <button type="button" class="btn dark" data-new>Add to calendar</button>
      </div>
      <div class="cal-types" role="group" aria-label="Show">${tab('', 'Everything', all.length)}${Object.entries(TYPES).map(([k, name]) => tab(k, name, all.filter((x) => x.type === k).length)).join('')}</div>
      ${ui.view === 'month' ? monthHtml(dates, shown) : hoursHtml(dates, shown)}
      ${shown.length || ui.view !== 'month' ? '' : '<p class="cal-empty">Nothing planned this month.</p>'}
      ${launchesHtml(all.filter((x) => x.type === 'launch'))}
      <div class="cal-two">${Object.keys(POSTS).map((type) => postsHtml(type, all.filter((x) => x.type === type))).join('')}</div>
      <p class="mx-foot">Sample data, except the past launches, whose dates are from our blog, changelog, and GitHub. Launches marked “example” are made up. Events come from <a href="#marketing-events">Conferences &amp; Events</a>. What you add or change is kept in this browser only.</p>
    </div>`;

  const redraw = (focus) => { renderCalendar(el, { toast }); if (focus) el.querySelector(focus)?.focus({ preventScroll: true }); };
  const on = (attr, fn) => el.querySelectorAll(`[${attr}]`).forEach((b) => b.addEventListener('click', () => fn(b.getAttribute(attr))));
  const keep = (id, item) => { const m = load(); m.calendar = { ...m.calendar, [id]: item }; save(m); };

  function edit(x, isNew) {
    const f = { ...x, kind: x.kind || (x.type === 'social' && !isNew ? kindOf(x) : KINDS[0]), company: x.company || CUSTOMERS[0].company, product: x.product || Object.keys(PRODUCTS)[0], format: x.format || FORMATS[0], launch: x.launch || LAUNCH_KINDS[0] };
    const { dlg, ready } = openDialog({
      title: isNew ? 'Add to calendar' : 'Change this item', who: isNew ? 'It shows up on the day you pick' : `${TYPES[x.type]} · ${long(x.date)}`, go: 'Save',
      body: `<div class="tl-form cal-form">
        <label data-title>Title<input class="q-input" name="title" maxlength="90" autocomplete="off" value="${esc(f.title)}" /></label>
        <div class="tl-two">
          <label>Type<select class="select" name="type">${options(Object.entries(TYPES).filter(([k]) => k !== 'event' || f.type === 'event' || isNew), f.type)}</select></label>
          <label data-kind>Type of post<select class="select" name="kind">${options(KINDS.map((n) => [n, n]), f.kind)}</select></label>
          <label data-launch>Type of launch<select class="select" name="launch">${options(LAUNCH_KINDS.map((n) => [n, n]), f.launch)}</select></label>
          <label data-company>Company in the case study<select class="select" name="company">${options(CUSTOMERS.map((c) => [c.company, c.company]), f.company)}</select></label>
          <label data-product>Product in the demo<select class="select" name="product">${options(Object.keys(PRODUCTS).map((n) => [n, n]), f.product)}</select></label>
          <label data-format>Text or video<select class="select" name="format">${options(FORMATS.map((n) => [n, n]), f.format)}</select></label>
          <label>Date<input class="q-input" type="date" name="date" value="${f.date}" /></label>
          <label>Time (empty for all day)<input class="q-input" type="time" name="time" value="${f.time || ''}" /></label>
          <label>Length<select class="select" name="length">${options(LENGTHS.map((n) => [String(n), n < 60 ? `${n} minutes` : `${n / 60} ${n === 60 ? 'hour' : 'hours'}`]), String(f.length || 30))}</select></label>
          <label data-platform>Platform<select class="select" name="platform">${options(PLATFORMS.map((n) => [n, n === 'YouTube' ? 'YouTube (coming soon)' : n]), f.platform)}</select></label>
          <label><span data-who>Owner</span><select class="select" name="owner">${options(PEOPLE.map((n) => [n, n]), f.owner)}</select></label>
          <label>Status<select class="select" name="status">${options(STATUSES.map((n) => [n, n]), f.status)}</select></label>
        </div>
        <label>Notes (optional)<textarea class="q-input" name="notes" rows="3" maxlength="600">${esc(f.notes)}</textarea></label>
        ${isNew ? '' : '<button type="button" class="link-btn" data-delete>Delete this item</button>'}</div>`,
      onContinue: () => {
        keep(f.id, { ...f, title: titleFor(f), length: Number(f.length) || 30, platform: POSTS[f.type] && f.type !== 'blog' ? f.platform || PLATFORMS[0] : '' });
        ui.date = f.date;
        if (ui.type && ui.type !== f.type) ui.type = '';
        toast(isNew ? 'Added to the calendar' : 'Saved');
        redraw(`[data-item="${f.id}"]`);
      },
    });
    // Only posts have a platform and a format, and what else there is to fill in depends on the type of post.
    const check = () => {
      const kind = f.type === 'social' ? f.kind : '';
      const made = kind === 'Case study' || kind === 'Product demo'; // its title comes from the company or product
      const show = (name, on) => { dlg.querySelector(`[data-${name}]`).hidden = !on; };
      show('platform', POSTS[f.type] && f.type !== 'blog');
      show('format', POSTS[f.type] && f.type !== 'blog');
      show('kind', kind);
      show('launch', f.type === 'launch');
      show('company', kind === 'Case study');
      show('product', kind === 'Product demo');
      show('title', !made);
      dlg.querySelector('[data-who]').textContent = POSTS[f.type]?.who || 'Owner';
      ready(Boolean((made || f.title.trim()) && f.date));
    };
    dlg.querySelector('.cal-form').addEventListener('input', ({ target }) => { f[target.name] = target.value; check(); });
    dlg.querySelector('[data-delete]')?.addEventListener('click', () => {
      keep(f.id, null);
      dlg.close();
      dlg.remove();
      toast('Deleted from the calendar');
      redraw(`[data-add="${x.date}"]`);
    });
    check();
    dlg.querySelector(dlg.querySelector('[data-title]').hidden ? '[name=type]' : '[name=title]').focus();
  }
  const add = (date, type = ui.type || 'social', time = '09:00') => edit({ id: `m-${Date.now()}`, date, time, length: 30, type, title: '', platform: PLATFORMS[0], owner: MARKETING_OWNER, status: 'Draft', notes: '' }, true);

  const go = (date, focus) => { ui.date = date; redraw(focus); };
  on('data-by', (n) => {
    const d = fromIso(ui.date);
    // Another month opens on today if it has it, and on its first day if not.
    const next = localIso(new Date(d.getFullYear(), d.getMonth() + Number(n), 1));
    const month = next.slice(0, 7) === today().slice(0, 7) ? today() : next;
    go(ui.view === 'month' ? month : plus(ui.date, n * (ui.view === 'week' ? 7 : 1)), `[data-by="${n}"]`);
  });
  on('data-now', () => go(today(), '[data-now]'));
  on('data-view', (view) => { ui.view = view; redraw(`[data-view="${view}"]`); });
  on('data-goto', (iso) => { ui.view = 'day'; go(iso, '[data-view="day"]'); });
  on('data-type', (t) => { ui.type = t; redraw(`[data-type="${t}"]`); });
  const first = dates.includes(today()) ? today() : dates[0];
  on('data-new', () => add(first));
  on('data-post', (type) => add(first, type));
  on('data-add', (date) => add(date));
  // Where on a day's column the pointer is, to the nearest half hour before it.
  const timeAt = (col, y) => {
    const box = col.getBoundingClientRect();
    const m = Math.min(1410, Math.max(0, Math.floor(((y - box.top) / box.height) * 48) * 30));
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  };
  el.querySelectorAll('[data-day]').forEach((day) => {
    const timed = 'timed' in day.dataset;
    // An empty spot adds something there.
    day.addEventListener('click', (e) => { if (!e.target.closest('button')) add(day.dataset.day, undefined, timed ? timeAt(day, e.clientY) : day.classList.contains('cal-all') ? '' : undefined); });
    // Dragging an item here moves it: to this time on a column of hours, to all day on that row, or only to this day on the month.
    day.addEventListener('dragover', (e) => { if (dragged) { e.preventDefault(); day.classList.add('over'); } });
    day.addEventListener('dragleave', () => day.classList.remove('over'));
    day.addEventListener('drop', (e) => {
      if (!dragged) return;
      e.preventDefault();
      const time = timed ? timeAt(day, e.clientY - grabbed) : day.classList.contains('cal-all') ? '' : dragged.time;
      keep(dragged.id, { ...dragged, date: day.dataset.day, time });
      toast(`Moved to ${short(day.dataset.day)}${time ? `, ${clock(minutes(time))}` : ''}`);
      redraw(`[data-item="${dragged.id}"]`);
    });
  });
  let dragged = null, grabbed = 0;
  el.querySelectorAll('[draggable]').forEach((b) => {
    b.addEventListener('dragstart', (e) => {
      dragged = all.find((x) => x.id === b.dataset.item);
      // Held in the middle, an item keeps its start under where its top is. The quarter hour makes it land on the nearest half.
      grabbed = b.closest('[data-timed]') ? e.clientY - b.getBoundingClientRect().top - b.closest('[data-timed]').getBoundingClientRect().height / 96 : 0;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', dragged.title);
    });
    b.addEventListener('dragend', () => { dragged = null; el.querySelectorAll('.over').forEach((x) => x.classList.remove('over')); });
  });
  const hours = el.querySelector('.cal-scroll');
  if (hours) {
    hours.scrollTop = ui.scroll ?? hours.scrollHeight * (MORNING / 24);
    hours.addEventListener('scroll', () => { ui.scroll = hours.scrollTop; });
  }
  on('data-item', (id) => {
    const x = all.find((i) => i.id === id);
    const { dlg, ready } = openDialog({ asIs: true, title: `${esc(x.title)}${POSTS[x.type] ? `, by ${x.type === 'koshal' ? 'Kushal' : esc(x.owner)}` : ''}`, who: `${TYPES[x.type]} · ${long(x.date)}`, body: detailsHtml(x), go: 'Change', onContinue: x.fixed ? null : () => edit(x, false) });
    if (x.fixed) return;
    ready(true);
    dlg.querySelector('[data-cancel]').textContent = 'Close';
  });
}
