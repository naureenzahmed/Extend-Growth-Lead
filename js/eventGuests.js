import { ACCOUNTS, TODAY, isoDate } from './data.js';
import { fundingOf } from './salesPivot.js';
import { rng } from './rng.js';
import { load, save } from './store.js';
import { downloadCsv } from './shared.js';
import { companyLink } from './companyPanel.js';
import { CUSTOMERS } from '../revenue-ops/js/customer-list.js';

// Who gets a seat at our events. For each event we host or co-host: who it is for, how big the room is, how many people usually sign up,
// and where the data lives. Then the sign-ups for one event are scored by company, sorted into bands, ranked inside each band by person,
// and approved in batches.

// ASSUMPTIONS, one line for each event: the companies it is for, the team, the roles, the seats, how many sign up, and the industries. No industries means it is mostly for customers.
const WHO = {
  'Customer onboarding workshop': ['New customers in their first 90 days', 'Engineering and operations', 'Software Engineer, Operations Lead', 40, 70, []],
  'Evaluation set workshop': ['Customers and companies testing Extend', 'Engineering and AI', 'Data Engineer, AI Product Manager', 40, 90, ['Data and AI', 'Developer tools', 'Business software']],
  'Document accuracy roundtable': ['Customers with a high document volume', 'Operations and data', 'Head of Operations, Data Lead', 25, 60, []],
  'Insurance user group breakfast': ['Insurance companies that use Extend', 'Claims and policy operations', 'Head of Claims, Operations Manager', 20, 45, ['Insurance']],
  'Healthcare operations meetup': ['Clinics, hospitals, and health software companies', 'Patient intake and billing', 'Director of Operations, VP of Engineering', 30, 80, ['Healthcare', 'Health tech']],
  'Engineering career fair': ['Universities and software companies', 'Engineering', 'Software engineers looking for a job', 60, 200, ['Developer tools', 'Data and AI']],
  'Engineering open house': ['Software and AI companies', 'Engineering', 'Senior engineers who might join us', 40, 120, ['Developer tools', 'Data and AI', 'Business software']],
  'Hardware day': ['Hardware, robotics, and AI companies', 'Engineering', 'Engineers who might join us', 40, 130, ['Data and AI', 'Developer tools']],
  'Document processing hack night': ['Startups building with AI', 'Engineering', 'Founders and software engineers', 50, 160, ['Data and AI', 'Developer tools', 'Fintech']],
  'Operations leaders dinner': ['Companies of 51 or more people with a lot of paperwork', 'Operations and finance', 'Chief Operating Officer, VP of Operations', 14, 45, ['Insurance', 'Logistics', 'Fintech', 'Real estate']],
  'Engineering leaders evening': ['Software companies that handle documents', 'Engineering', 'Chief Technology Officer, VP of Engineering', 30, 85, ['Business software', 'Fintech', 'Legal tech']],
  'Engineering leaders breakfast': ['Software companies that handle documents', 'Engineering', 'Chief Technology Officer, VP of Engineering', 24, 70, ['Business software', 'Fintech', 'Legal tech']],
  'Lectures at the bar': ['Startups and software companies', 'Engineering and product', 'Engineers, product managers, and founders', 45, 140, ['Developer tools', 'Data and AI', 'Business software']],
  'Startup founders evening': ['Startups with up to 50 people', 'Founders', 'Chief Executive Officer, Chief Technology Officer', 30, 110, ['Fintech', 'Data and AI', 'Health tech', 'Legal tech']],
  'Lending operations roundtable': ['Lenders and financial software companies', 'Lending operations and risk', 'Head of Lending, Head of Risk', 20, 50, ['Fintech', 'Accounting and tax']],
};
const SMALL_ONLY = ['Startup founders evening'], BIG_ONLY = ['Operations leaders dinner'];
const DATA = [['Guest list', 'Luma, as a CSV'], ['Users and customers', 'PostHog and HubSpot'], ['Company data', 'Clay'], ['Profiles', 'LinkedIn']];
const infoOf = (e) => { const [company, team, role, seats, signups, areas] = WHO[e.name]; return { company, team, role, seats, signups, areas }; };
const keyOf = (e) => `${e.name}, ${e.place}`;

// The starting weights, which add up to 100, and what each one looks at.
const WEIGHTS = {
  traction: [35, 'Traction', 'Website traffic and how fast it grows'], capital: [30, 'Capital', 'Funding, investors, and accelerators'], ai: [15, 'AI', 'They build with AI'],
  growth: [10, 'Headcount growth', 'How fast the team grew this year'], engineers: [10, 'Engineers', 'They have engineers on the team'],
};
const weightsNow = () => ({ ...Object.fromEntries(Object.entries(WEIGHTS).map(([k, [w]]) => [k, w])), ...load().guestWeights });
const BANDS = { Top: 60, Middle: 40, Bottom: 0 }; // the lowest score in each
const EDGE = 2; // this close to another band, or to the last seat, someone should look
const BATCHES = [20, 30, 50];
const ROWS = 25, SAMPLE = 5;

/* ---------- The guests. SAMPLE DATA, until a guest list from Luma is connected ---------- */
const CAPITAL = { 'Pre-seed or seed': 0.45, 'Series A': 0.65, 'Series B': 0.8, 'Series C or later': 1, 'Public company': 0.9, 'No outside funding': 0.1 };
const ANSWERS = ['We read 4,000 claims forms a month by hand and want to show how we split them', 'An agent that checks lease agreements against our database', 'Pulling line items out of scanned invoices, with a failing example', 'A tool that turns bank statements into a spreadsheet', 'Testing three ways to read handwritten intake forms'];
const VAGUE = ['Just curious', 'AI stuff', 'Networking', 'Not sure yet'];
const between = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const lists = new Map();
function guestsOf(e) {
  const key = keyOf(e);
  if (lists.has(key)) return lists.get(key);
  const r = rng(`guests-${key}`), { signups, areas, role } = infoOf(e);
  const fits = (a) => a.people.length && (!areas.length || areas.includes(a.area)) && (!SMALL_ONLY.includes(e.name) || ['1–10', '11–50'].includes(a.size)) && (!BIG_ONLY.includes(e.name) || ['51–200', '201+'].includes(a.size));
  const pool = ACCOUNTS.filter(fits), used = new Set(), roles = role.split(', ').filter((x) => /^[A-Z]/.test(x) && x.split(' ').length < 5);
  const people = ACCOUNTS.filter((a) => a.people.length);
  const guests = Array.from({ length: signups }, (_, i) => {
    const what = r(), student = what < 0.05, customer = !student && what < (!areas.length ? 0.8 : e.goal === 'Customer' ? 0.35 : 0.13) && CUSTOMERS[Math.floor(r() * CUSTOMERS.length)];
    let a = pool[Math.floor(r() * pool.length)];
    for (let k = 0; k < 8 && used.has(a); k++) a = pool[Math.floor(r() * pool.length)];
    if (!student && !customer) used.add(a);
    const person = student || customer ? people[Math.floor(r() * people.length)].people[0] : a.people[0];
    const size = customer ? 120 : { '1–10': 6, '11–50': 30, '51–200': 120, '201+': 400 }[a.size];
    const company = student ? 'University' : customer ? customer.company : a.name;
    const funding = student ? 'No outside funding' : fundingOf(company, size);
    const accelerator = !student && size <= 50 && r() < 0.25;
    return {
      id: `${i}-${company}`, name: person.name, title: student ? 'Student' : customer || r() < 0.4 ? roles[Math.floor(r() * roles.length)] || person.title : person.title, company, student, known: !student,
      paying: Boolean(customer), user: Boolean(customer) || (!student && (a.apiKey !== undefined || r() < 0.12)),
      visits: Math.round(10 ** (2.6 + r() * 2.6)), rise: between(r, -20, 120), funding, accelerator, founder: accelerator && r() < 0.5, topEmployer: !student && r() < 0.12,
      ai: !student && (['Data and AI', 'Developer tools'].includes(a.area) || r() < 0.4), headcount: between(r, -10, 60), engineers: !student && a.offering !== 'partner',
      followers: Math.round(10 ** (2 + r() * 2.9)), answer: r() < 0.4 ? ANSWERS[Math.floor(r() * ANSWERS.length)] : r() < 0.5 ? VAGUE[Math.floor(r() * VAGUE.length)] : '',
    };
  });
  // What the list had before it was cleaned: people who signed up twice, and people we invited who never answered.
  const out = { guests, twice: Math.round(signups * 0.06), invited: Math.round(signups * 0.2) };
  lists.set(key, out);
  return out;
}

const clamp = (x) => Math.max(0, Math.min(1, x));
function scoreOf(g, w) {
  if (g.student) return 0;
  const part = {
    traction: 0.6 * clamp((Math.log10(g.visits) - 2.6) / 2.6) + 0.4 * clamp(g.rise / 100), capital: clamp(CAPITAL[g.funding] + (g.accelerator ? 0.25 : 0)),
    ai: g.ai ? 1 : 0, growth: clamp(g.headcount / 50), engineers: g.engineers ? 1 : 0,
  };
  const all = Object.values(w).reduce((n, x) => n + x, 0);
  return all ? Math.round((Object.keys(w).reduce((n, k) => n + part[k] * w[k], 0) / all) * 100) : 0;
}
const followerPoints = (n) => [500, 1000, 5000, 10000, 25000, 50000].filter((x) => n >= x).length;
const specific = (g) => ANSWERS.includes(g.answer);
// The person only breaks the tie inside a band. A specific answer moves someone up, and a blank one changes nothing.
const personOf = (g) => (g.paying ? 6 : 0) + (g.founder ? 5 : 0) + (g.topEmployer ? 4 : 0) + (g.user ? 1 : 0) + followerPoints(g.followers) + (specific(g) ? 3 : 0);
const visitsText = (n) => (n >= 1000 ? `${Math.round(n / 1000)}K` : String(n));
function reasonOf(g) {
  if (g.student) return 'A student, and schools score 0';
  const facts = [g.paying && 'Paying customer', !g.paying && g.user && 'Already uses Extend', g.founder ? 'Accelerator founder' : g.accelerator && 'Went through an accelerator', g.topEmployer && 'Works at a top employer', specific(g) && 'Gave a specific answer',
    g.visits >= 20000 && `${visitsText(g.visits)} website visits a month`, CAPITAL[g.funding] >= 0.65 && g.funding, g.ai && 'Builds with AI'].filter(Boolean);
  return facts.slice(0, 2).join(', ') || (g.funding === 'No outside funding' ? 'No outside funding and little traffic' : `${g.funding}, with little traffic`);
}
function ranked(e) {
  const w = weightsNow(), { seats } = infoOf(e), names = Object.keys(BANDS);
  const list = guestsOf(e).guests.map((g) => { const score = scoreOf(g, w); return { ...g, score, person: personOf(g), band: names.find((b) => score >= BANDS[b]) }; })
    .sort((a, b) => names.indexOf(a.band) - names.indexOf(b.band) || b.person - a.person || b.score - a.score);
  return list.map((g, i) => ({ ...g, rank: i + 1, reason: reasonOf(g), check: !g.student && (Object.values(BANDS).some((x) => x && g.score >= x - EDGE && g.score < x + EDGE) || Math.abs(i + 1 - seats) <= 1) }));
}

/* ---------- The section ---------- */
const ui = { event: '', full: false, all: false, batch: BATCHES[0], dry: null };
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const decisionsOf = (e) => load().guests?.[keyOf(e)] || {};
function decide(e, change) {
  const mem = load(), key = keyOf(e), mine = { ...mem.guests?.[key], ...change };
  Object.keys(mine).forEach((k) => { if (!mine[k]) delete mine[k]; });
  mem.guests = { ...mem.guests, [key]: mine };
  save(mem);
}
const chip = (text, cls) => `<span class="chip ${cls} tiny">${text}</span>`;
const BAND_LOOK = { Top: 'teal', Middle: 'outline', Bottom: 'grey' };

export function renderGuests(el, events, toast) {
  const own = events.filter((e) => WHO[e.name]).sort((a, b) => a.past - b.past || (a.past ? b.day - a.day : a.day - b.day));
  const next = own.filter((e) => !e.past);
  const e = next.find((x) => keyOf(x) === ui.event) || next[0];
  const redraw = (focus) => { renderGuests(el, events, toast); if (focus) el.querySelector(focus)?.focus({ preventScroll: true }); };
  el.innerHTML = `
    <h2 class="h2 q-h mk-second">Who each event is for</h2>
    <p class="section-desc">What we need to know before we choose the guests, for every event we host or co-host.</p>
    <div class="table-wrap"><table class="data"><thead><tr><th>Event</th><th>Date</th><th>Kind of company</th><th>Team</th><th>Role</th><th class="r">Seats</th><th class="r">Usual sign-ups</th><th>Guest ranking</th></tr></thead>
      <tbody>${own.map((x) => { const i = infoOf(x); return `<tr><td><b>${x.title}</b></td><td class="nowrap">${x.dates}</td><td class="pr-text">${i.company}</td><td>${i.team}</td><td class="pr-text">${i.role}</td><td class="r">${i.seats}</td><td class="r">${i.signups}</td><td>${x.past ? '<span class="muted">Already happened</span>' : `<button type="button" class="btn mini" data-rank="${keyOf(x)}">Rank guests</button>`}</td></tr>`; }).join('') || '<tr><td colspan="8">No events of ours match these filters.</td></tr>'}</tbody></table></div>
    <p class="mx-foot">Sample data. Where the data lives is the same for every event: ${DATA.map(([what, where]) => `${what.toLowerCase()} in ${where}`).join('; ')}. Conferences are not here because their organizers choose who gets in.</p>
    <h2 class="h2 q-h mk-second" id="guest-ranking">Guest ranking</h2>
    ${e ? rankingHtml(e, next) : '<p class="section-desc">No events of ours are coming up with these filters.</p>'}`;

  el.querySelectorAll('[data-rank]').forEach((b) => b.addEventListener('click', () => { Object.assign(ui, { event: b.dataset.rank, full: false, all: false, dry: null }); redraw('[data-guest-event]'); el.querySelector('#guest-ranking').scrollIntoView(); }));
  if (!e) return;
  const on = (attr, event, fn) => el.querySelectorAll(`[${attr}]`).forEach((x) => x.addEventListener(event, () => fn(x)));
  on('data-guest-event', 'change', (x) => { Object.assign(ui, { event: x.value, full: false, all: false, dry: null }); redraw('[data-guest-event]'); });
  on('data-weight', 'change', (x) => {
    if (x.checkValidity() && x.value !== '') { const mem = load(); mem.guestWeights = { ...mem.guestWeights, [x.dataset.weight]: Math.round(Number(x.value)) }; save(mem); }
    ui.dry = null;
    redraw(`[data-weight="${x.dataset.weight}"]`);
  });
  on('data-weights-reset', 'click', () => { const mem = load(); delete mem.guestWeights; save(mem); ui.dry = null; redraw('[data-weight]'); });
  on('data-full', 'click', () => { ui.full = true; redraw('[data-batch]'); });
  on('data-show', 'click', () => { ui.all = !ui.all; redraw('[data-show]'); });
  on('data-batch', 'change', (x) => { ui.batch = Number(x.value); ui.dry = null; redraw('[data-batch]'); });
  on('data-dry', 'click', () => { ui.dry = nextBatch(e).map((g) => g.id); redraw('[data-approve]'); });
  on('data-dry-off', 'click', () => { ui.dry = null; redraw('[data-dry]'); });
  on('data-approve', 'click', () => { const ids = ui.dry; decide(e, Object.fromEntries(ids.map((id) => [id, 'approved']))); ui.dry = null; toast(`${plural(ids.length, 'guest')} approved here. Nothing was sent to Luma`); redraw('[data-dry]'); });
  on('data-say', 'change', (x) => { decide(e, { [x.dataset.say]: x.value }); ui.dry = null; redraw(`[data-say="${x.dataset.say}"]`); });
  on('data-guest-csv', 'click', () => { const said = decisionsOf(e); downloadCsv(`guest-ranking-${e.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${isoDate(TODAY)}.csv`, ['Rank', 'Band', 'Score', 'Reason', 'Check by hand', 'Decision', 'Guest', 'Title', 'Company'],
    ranked(e).map((g) => [g.rank, g.band, g.score, g.reason, g.check ? 'Yes' : '', said[g.id] || '', g.name, g.title, g.company])); });
}

// The best-ranked guests without a decision, for as many seats as are left. Someone declined by hand is never brought back, and schools are never picked.
function nextBatch(e) {
  const said = decisionsOf(e), left = infoOf(e).seats - Object.values(said).filter((x) => x === 'approved').length;
  return ranked(e).filter((g) => !said[g.id] && !g.student).slice(0, Math.max(0, Math.min(ui.batch, left)));
}

function rankingHtml(e, next) {
  const { guests, twice, invited } = guestsOf(e), i = infoOf(e), list = ranked(e), said = decisionsOf(e), w = weightsNow();
  const approved = Object.values(said).filter((x) => x === 'approved').length, left = i.seats - approved;
  const total = Object.values(w).reduce((n, x) => n + x, 0);
  const shown = ui.full ? (ui.all ? list : list.slice(0, ROWS)) : list.slice(0, SAMPLE);
  const stat = (label, value, note) => `<div class="stat"><span>${label}</span><b>${value}</b><small>${note}</small></div>`;
  const batch = nextBatch(e).length;
  return `
    <p class="section-desc">Every sign-up gets a score from 0 to 100 for their company, then the person decides the order inside each band.</p>
    <div class="q-filters"><label class="q-filter"><span>Event</span><select class="select small-sq" data-guest-event>${next.map((x) => `<option value="${keyOf(x)}" ${x === e ? 'selected' : ''}>${x.title}, ${x.dates}</option>`).join('')}</select></label>
      <button type="button" class="btn" data-guest-csv>Export ranked CSV</button></div>
    <div class="stat-row fn-stats">
      ${stat('Sign-ups to rank', guests.length, `${plural(twice, 'duplicate')} removed, and ${invited} only invited left out`)}
      ${stat('Seats', i.seats, `${approved} approved, ${Math.max(0, left)} left`)}
      ${stat('Already with us', guests.filter((g) => g.user).length, `${plural(guests.filter((g) => g.paying).length, 'paying customer')}, the rest are users`)}
      ${stat('Check by hand', list.filter((g) => g.check).length, 'Close to another band or to the last seat')}
    </div>
    <div class="eg-two">
      <div><h3 class="h2">What the score counts</h3>
        <div class="eg-weights">${Object.entries(WEIGHTS).map(([k, [, name, what]]) => `<label><input class="q-input" type="number" min="0" max="100" value="${w[k]}" data-weight="${k}" /><span><b>${name}</b><small>${what}</small></span></label>`).join('')}</div>
        <p class="mx-foot">${total === 100 ? 'The weights add up to 100.' : `The weights add up to ${total}, so scores are adjusted to stay between 0 and 100.`} Students and schools score 0.${load().guestWeights ? ' <button type="button" class="link-btn" data-weights-reset>Back to the start</button>' : ''}</p></div>
      <div><h3 class="h2">Bands</h3>
        <div class="table-wrap"><table class="data"><thead><tr><th>Band</th><th>Score</th><th class="r">Guests</th><th class="wp-bar-col"><span class="sr">Chart</span></th></tr></thead>
          <tbody>${Object.keys(BANDS).map((b, k, names) => { const n = list.filter((g) => g.band === b).length; return `<tr><td>${chip(b, BAND_LOOK[b])}</td><td>${BANDS[b]} to ${k ? BANDS[names[k - 1]] - 1 : 100}</td><td class="r">${n}</td><td class="wp-bar-col"><i class="wp-bar" style="width:${(n / list.length) * 100}%"></i></td></tr>`; }).join('')}</tbody></table></div>
        <p class="mx-foot">Inside a band: +6 paying customer, +5 accelerator founder, +4 top employer, +1 already a user, +1 to +6 for LinkedIn followers (500 up to 50,000), and +3 for a specific answer to “What would you demo?”</p></div>
    </div>
    <div class="eg-head"><h3 class="h2">${ui.full ? 'Ranked guests' : `First ${SAMPLE} guests, to check before the full list`}</h3>
      ${ui.full ? `<div class="eg-do"><label class="q-filter"><span>Batch</span><select class="select small-sq" data-batch>${BATCHES.map((n) => `<option value="${n}" ${n === ui.batch ? 'selected' : ''}>Up to ${n}</option>`).join('')}</select></label><button type="button" class="btn dark" data-dry ${batch && !ui.dry ? '' : 'disabled'}>${left > 0 ? `Try approving the next ${batch}` : 'Every seat is taken'}</button></div>` : `<button type="button" class="btn dark" data-full>Rank all ${guests.length}</button>`}</div>
    ${ui.dry ? `<div class="note-box eg-dry" role="status"><p><b>Dry run: ${plural(ui.dry.length, 'guest')} would be approved.</b> They are marked in the list. Nothing is saved until you approve them.</p><button type="button" class="btn dark" data-approve>Approve these ${ui.dry.length}</button><button type="button" class="btn" data-dry-off>Cancel</button></div>` : ''}
    <div class="table-wrap"><table class="data eg-list"><thead><tr><th class="r">Rank</th><th>Guest</th><th>Company</th><th>Band</th><th class="r">Score</th><th class="r">Person</th><th>Why</th><th>“What would you demo?”</th><th>Decision</th></tr></thead>
      <tbody>${shown.map((g) => `<tr class="${ui.dry?.includes(g.id) ? 'eg-picked' : ''}"><td class="r">${g.rank}</td><td><b>${g.name}</b><small>${g.title}</small></td><td>${g.student ? g.company : companyLink(g.company)}</td><td>${chip(g.band, BAND_LOOK[g.band])}</td><td class="r"><b>${g.score}</b></td><td class="r">+${g.person}</td><td class="pr-text">${g.reason}${g.check ? ` ${chip('Check by hand', 'dashed')}` : ''}</td><td class="pr-text">${g.answer || '<span class="muted">Blank</span>'}</td>
        <td><select class="select mini" data-say="${g.id}" aria-label="Decision for ${g.name}">${[['', ui.dry?.includes(g.id) ? 'Would approve' : 'No decision'], ['approved', 'Approved'], ['declined', 'Declined']].map(([v, name]) => `<option value="${v}" ${v === (said[g.id] || '') ? 'selected' : ''}>${name}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>
    ${ui.full && list.length > ROWS ? `<button type="button" class="btn more" data-show>${ui.all ? 'Show fewer' : `Show all ${list.length}`}</button>` : ''}
    <p class="mx-foot">Sample guests, until a guest list from Luma is connected. We never guess someone’s gender, age, or anything else sensitive. Decisions stay in this browser, nothing is sent to Luma, and someone you declined by hand is never approved in a batch.</p>`;
}
