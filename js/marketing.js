import { titleCase } from './titles.js';
import { renderGuests } from './eventGuests.js';
import { LAUNCHES } from './launches.js';
import { ACCOUNTS, TODAY, fmtDate, isoDate } from './data.js';
import { FIRST, LAST, history } from './history.js';
import { allDeals } from './deals.js';
import { allMeetings, pathOf } from './meetings.js';
import { createPeriod, dayNumber, bars } from './period.js';
import { pointsFor } from './points.js';
import { rng } from './rng.js';
import { load } from './store.js';
import { companyLink } from './companyPanel.js';
import { HUBSPOT, POSTHOG, downloadCsv, stageHtml } from './shared.js';
import { whyHtml } from './why.js';
import { openIcpList } from './icp.js';
import { ACCOUNT_OWNERS, aeOf } from './team.js';
import { everyAccount } from '../revenue-ops/js/timing-data.js';

// The Marketing pages: Online Engagement (socials, landing pages, and marketing websites), Ad Campaigns, and Conferences & Events.
// Post interactions and page visits are the ones in history.js, and meetings are the ones in meetings.js, so
// they match GTM Team Activity and the lead profiles.
// SAMPLE DATA: which post, page or campaign each one belongs to, the ad spend, and every event are made up.

const PAGE = 15;
const LAST_DAY = dayNumber(LAST);
// Online Engagement and Ad Campaigns share one time period, so moving between them compares the same days.
const period = createPeriod({ storeKey: 'gtm-ops-marketing', today: LAST, first: FIRST, start: 'd90' });
const ui = { event: '', session: '', post: '', visit: '', when: '', status: '', goal: '' };

// The owner of a company, the same person as on Mission Control and in the Timing Engine.
let owners;
const ownerOf = (name, associate) => (owners ??= new Map(everyAccount().map((a) => [a.name, a.owner]))).get(name) || aeOf(associate) || 'None yet';

const int = (v) => Math.round(v).toLocaleString('en-US');
const money = (v) => `$${int(v)}`;
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : 'N/A');
const plural = (n, one, many = `${one}s`) => `${int(n)} ${n === 1 ? one : many}`;
export const dateOf = (day) => new Date(day * 86400000 + 43200000);
const total = (list, of) => list.reduce((s, x) => s + of(x), 0);
const companiesIn = (list) => new Set(list.map((e) => e.account)).size;
const weighted = (r, list) => { let x = r() * total(list, (t) => t[1]); return (list.find((t) => (x -= t[1]) < 0) || list[0])[0]; };
const inPeriod = (list) => { const [from, to] = period.range().map(dayNumber); return list.filter((e) => e.day >= from && e.day <= to); };
// Discovery meetings by what earned them, the same as in the chart on Deal Process and Logs of Tests.
const meetingsFrom = (...sources) => inPeriod(allMeetings(load()).filter((m) => m.type === 'discovery' && sources.includes(m.source)));

/* ---------- Parts the pages share ---------- */

// Each is [label, value, note], or its own HTML. A fourth item is what a click on the number says, and makes it open the page's list of companies.
const stats = (list) => `<div class="stat-row wp-stats mk-stats${list.length > 4 ? ' mk-five' : ''}">${list.map((item) => { if (typeof item === 'string') return item; const [label, value, note, go] = item; return go ? `<button type="button" class="stat" data-companies aria-haspopup="dialog"><span>${label}</span><b>${value}</b><small>${note}</small><small class="mk-go">${go} →</small></button>` : `<div class="stat"><span>${label}</span><b>${value}</b><small>${note}</small></div>`; }).join('')}</div>`;

// columns are [name, value for a row, 'text' if it is words].
function table(first, rows, columns, none) {
  return `
    <div class="table-wrap"><table class="data">
      <thead><tr><th>${first}</th>${columns.map(([name, , kind]) => `<th class="${kind ? '' : 'r'}">${name}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((row) => `<tr${row.cls ? ` class="${row.cls}"` : ''}><td>${row.name}</td>${columns.map(([, of, kind]) => `<td class="${kind ? '' : 'r'}">${of(row)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${columns.length + 1}">${none}</td></tr>`}</tbody>
    </table></div>`;
}

// split is { of, colors } to divide each bar, where of(event) is the part it belongs to, such as its platform, and tools is what goes beside the title.
function chart(list, label, split, tools = '') {
  const { per, list: cols } = bars(period.range());
  const inCol = cols.map(({ range: [from, to] }) => list.filter((e) => e.day >= dayNumber(from) && e.day <= dayNumber(to)));
  const values = inCol.map((l) => l.length);
  const names = split ? Object.keys(split.colors) : [];
  const partsOf = (i) => names.map((name) => [name, inCol[i].filter((e) => split.of(e) === name).length]);
  const swatch = (name) => `<i style="background:${split.colors[name]}"></i>`;
  const W = 1600, H = names.length > 3 ? 440 : 300, L = 10, T = 30, B = 32; // taller when there are many parts to tell apart
  const max = Math.max(1, ...values);
  const slot = (W - L * 2) / cols.length;
  const width = Math.min(72, slot * 0.6);
  return `
    <div class="mk-chart" data-toc="${titleCase(`${label} by ${per}`)}">${split ? `<div class="mk-chart-head"><h3>${titleCase(`${label} by ${per}`)}</h3>${tools}</div><div class="mk-legend">${names.map((n) => `<span>${swatch(n)}${n}${soonChip(n)}</span>`).join('')}</div><div class="mk-plot">` : `<h3>${titleCase(`${label} by ${per}`)}</h3>`}
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label} by ${per.toLowerCase()}: ${cols.map((c, i) => `${c.label} ${values[i]}${split ? ` (${partsOf(i).map(([n, v]) => `${n} ${v}`).join(', ')})` : ''}`).join(', ')}">
        <line x1="${L}" x2="${W - L}" y1="${H - B}" y2="${H - B}" class="pf-grid-line"/>
        ${cols.map((c, i) => {
          const x = L + slot * i + slot / 2;
          const h = (values[i] / max) * (H - T - B);
          let y = H - B;
          // The parts sit on top of each other, with a small gap between them.
          const bar = !split ? `<rect x="${x - width / 2}" y="${H - B - h}" width="${width}" height="${h}" rx="3" class="mk-bar"/>`
            : partsOf(i).filter(([, v]) => v).map(([name, v]) => { const tall = (v / max) * (H - T - B); y -= tall; return `<rect x="${x - width / 2}" y="${y}" width="${width}" height="${Math.max(1, tall - 2)}" fill="${split.colors[name]}"/>`; }).join('');
          return `${bar}
          <text x="${x}" y="${H - B - h - 7}" text-anchor="middle" class="pf-bar-val">${values[i]}</text>
          <text x="${x}" y="${H - 8}" text-anchor="middle" class="pf-axis">${c.label}</text>`;
        }).join('')}
      </svg>${split ? `${cols.map((c, i) => `<div class="mk-hit${i > cols.length / 2 ? ' left' : ''}" style="left:${((L + slot * i) / W) * 100}%;width:${(slot / W) * 100}%"><div class="mk-tip"><strong>${c.label}</strong>${partsOf(i).map(([n, v]) => `<p>${swatch(n)}${n} <b>${int(v)}</b></p>`).join('')}<p class="mk-sum">Total <b>${int(values[i])}</b></p></div></div>`).join('')}</div>` : ''}
    </div>`;
}

const group = (list, key, names) => names.map((name) => ({ name, list: list.filter((e) => e[key] === name) })).sort((a, b) => b.list.length - a.list.length);

// The companies behind the numbers, the most active first.
function companyRows(list) {
  const by = new Map();
  for (const e of list) by.set(e.account, [...(by.get(e.account) || []), e]);
  return [...by].map(([account, events]) => ({ name: companyLink(account.name), account, list: events, last: Math.max(...events.map((e) => e.day)) }))
    .sort((a, b) => b.list.length - a.list.length || b.account.points - a.account.points);
}
const companyColumns = (what) => [
  ['Interest', (f) => stageHtml(f.account), 'text'],
  [what, (f) => int(f.list.length)],
  ['Most recent', (f) => fmtDate(dateOf(f.last)), 'text'],
  ['Owner', (f) => ownerOf(f.account.name, f.account.owner), 'text'],
];
// csv is which of the page's exports the button downloads.
const companiesSection = (csv, title, desc, rows, what, extra = []) => `
    <div class="sq-head"><h2 class="h2">${titleCase(title)}</h2><button class="btn" type="button" data-csv="${csv}">Export CSV</button></div>
    <p class="section-desc">${desc}</p>
    ${table('Company', rows.slice(0, PAGE), [...companyColumns(what).slice(0, 2), ...extra, ...companyColumns(what).slice(2)], 'No companies in this period.')}
    ${rows.length > PAGE ? `<p class="mx-foot">Showing the ${PAGE} most active of ${int(rows.length)} companies. Export the CSV for all of them.</p>` : ''}`;

// A page with the time period buttons. body returns { html, csv, companies } and is drawn again for every new period.
function periodPage(el, label, why, body) {
  el.innerHTML = `<h1>${label}</h1>${whyHtml(why)}${period.view()}<div data-body></div>`;
  const box = el.querySelector('[data-body]');
  let csv, companies;
  const draw = () => { const b = body(); box.innerHTML = b.html; ({ csv, companies } = b); };
  box.addEventListener('click', (e) => {
    const save = e.target.closest('[data-csv]');
    if (save) downloadCsv(...csv(save.dataset.csv));
    if (e.target.closest('[data-companies]')) companies();
  });
  box.addEventListener('change', (e) => {
    const key = ['session', 'post', 'visit'].find((k) => e.target.matches(`[data-${k}]`));
    if (!key) return;
    ui[key] = e.target.value;
    draw();
    box.querySelector(`[data-${key}]`).focus({ preventScroll: true });
  });
  period.bind(el, draw);
  draw();
}
const companyCsv = (name, rows, what) => () => [`${name}-${period.range().join('-to-')}.csv`, ['Company', 'Interest', 'Points', what, 'Most recent', 'Owner'],
  rows.map((f) => [f.account.name, f.account.stage, f.account.points, f.list.length, isoDate(dateOf(f.last)), ownerOf(f.account.name, f.account.owner)])];

/* ---------- Online Engagement: socials ---------- */

const PLATFORMS = [['LinkedIn', 70], ['X', 30], ['YouTube', 0]]; // nothing on YouTube until we are on it
// The platforms we are not on yet, which are marked wherever they are named.
const soonChip = (name) => (name === 'YouTube' ? ' <span class="chip grey tiny">Coming soon</span>' : '');
// Told apart by colour-blind readers too.
const PLATFORM_COLORS = { LinkedIn: '#2a78d6', X: '#d9711e', YouTube: '#7b3fa0' };
const POSTS = [['Case studies', 32], ['Product demos', 22], ['Document processing tips', 24], ['Webinar clips', 13], ['Team and company news', 9]];
const LAUNCH_POSTS = 'Product and feature launches';
const POST_TYPES = [...POSTS.map(([n]) => n), LAUNCH_POSTS];
const REACTIONS = [['Liked', 62], ['Commented', 16], ['Shared', 9], ['Clicked the link', 13]];

let socials;
const socialEvents = () => (socials ??= history().flatMap(({ account, events }) => {
  const r = rng(`socials-${account.name}`);
  const l = rng(`launch-posts-${account.name}`);
  return events.filter((e) => e.what === 'social').map((e) => {
    const made = { account, day: e.day, platform: weighted(r, PLATFORMS), post: weighted(r, POSTS), reaction: weighted(r, REACTIONS) };
    const launch = launchBehind(l, e.day);
    return launch ? { ...made, post: LAUNCH_POSTS, launch: launch.id } : made;
  });
}));
// SAMPLE DATA: which interactions were with a launch post. Launches get attention for two weeks, and a new product or version gets more than a
// feature. The launches and their dates are real (launches.js).
const LAUNCH_DAYS = 14;
function launchBehind(r, day) {
  const chance = r(), out = LAUNCHES.filter((x) => day >= dayNumber(x.date) && day < dayNumber(x.date) + LAUNCH_DAYS).map((x) => [x, x.kind === 'New feature' ? 1 : 3]);
  return chance < Math.min(0.5, total(out, (x) => x[1]) * 0.14) ? weighted(r, out) : null;
}
// Every launch in the period, or with interactions in it, the newest first.
function launchRows(list) {
  const [from, to] = period.range();
  return LAUNCHES.map((x) => ({ ...x, list: list.filter((e) => e.launch === x.id) })).filter((x) => x.list.length || (x.date >= from && x.date <= to)).sort((a, b) => b.date.localeCompare(a.date))
    .map((x) => ({ ...x, name: `<a href="${x.url}" target="_blank" rel="noopener">${x.name} ↗</a>` }));
}

// How much a list grew this month or quarter (months is 1 or 3) from the one before. Until it is over, it is compared with the same days of the one before.
function growthOf(list, months) {
  const y = TODAY.getFullYear(), m = TODAY.getMonth() - (TODAY.getMonth() % months);
  const day = (month) => dayNumber(isoDate(new Date(y, month, 1, 12)));
  const from = day(m), before = day(m - months), over = LAST_DAY >= day(m + months) - 1;
  const to = over ? from - 1 : Math.min(from - 1, before + LAST_DAY - from);
  const now = list.filter((e) => e.day >= from && e.day <= LAST_DAY).length, was = list.filter((e) => e.day >= before && e.day <= to).length;
  const name = (month) => { const d = new Date(y, month, 1); return months === 1 ? d.toLocaleDateString('en-US', { month: 'short' }) : `Q${Math.floor(d.getMonth() / 3) + 1}`; };
  return { rate: was ? now / was - 1 : null, now, was, text: `${name(m)}${over ? '' : ' so far'} vs ${over ? '' : 'the same days of '}${name(m - months)}` };
}
// A platform's growth in interactions, month over month and quarter over quarter, whatever time period is picked.
function growthStat(platform) {
  const list = socialEvents().filter((e) => e.platform === platform);
  return `<div class="stat mk-growth"><span>Growth on ${platform}</span><div>${[['Month over month', 1], ['Quarter over quarter', 3]].map(([name, months]) => {
    const { rate, now, was, text } = growthOf(list, months), n = Math.round((rate ?? 0) * 100);
    return `<p><b class="${n > 0 ? 'up' : n < 0 ? 'down' : ''}">${rate === null ? 'N/A' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`}</b><small>${name}</small><small>${text}: ${int(now)} from ${int(was)}</small></p>`;
  }).join('')}</div></div>`;
}

function socialsPart() {
  const list = inPeriod(socialEvents());
  const rows = companyRows(list);
  const booked = meetingsFrom('Social media').length;
  const columns = [
    ['Interactions', (g) => int(g.list.length)],
    ['Companies', (g) => int(companiesIn(g.list))],
    ...REACTIONS.map(([name]) => [name, (g) => int(g.list.filter((e) => e.reaction === name).length)]),
  ];
  return {
    csv: companyCsv('socials-engagement', rows, 'Interactions'),
    companies: () => openIcpList({
      title: 'Companies engaging', what: 'interactions', rows: rows.map((f) => ({ name: f.account.name, count: f.list.length })),
      sub: `${plural(rows.length, 'company', 'companies')} that interacted with our posts, ${period.range().map((d) => fmtDate(dateOf(dayNumber(d)))).join(' to ')}`,
    }),
    html: `
  ${stats([
    ['Interactions with our posts', int(list.length), 'From companies in our accounts'],
    ['Companies engaging', int(rows.length), `${pct(rows.length, ACCOUNTS.length)} of our accounts`, 'See their ICP fit'],
    ['Discovery meetings earned', int(booked), 'Earned by social media'],
    growthStat('X'),
    growthStat('LinkedIn'),
  ])}
  ${chart(list.filter((e) => !ui.post || e.post === ui.post), 'Interactions', { of: (e) => e.platform, colors: PLATFORM_COLORS }, `<label class="q-filter"><span>Type of post</span><select class="select small-sq" data-post><option value="">All types</option>${POST_TYPES.map((n) => `<option ${n === ui.post ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`)}
  <h2 class="h2 q-h">By Platform</h2>
  <p class="section-desc">Where companies interact with us, and what they do there.</p>
  ${table('Platform', group(list, 'platform', PLATFORMS.map(([n]) => n)).map((g) => ({ ...g, name: g.name + soonChip(g.name) })), columns)}
  <h2 class="h2 q-h">By Type of Post</h2>
  <p class="section-desc">What we post about, by how much companies interact with it.</p>
  ${table('Type of post', group(list, 'post', POST_TYPES), columns)}
  <h2 class="h2 q-h">Product and Feature Launches</h2>
  <p class="section-desc">What we launched, and how companies reacted to our posts about it in the first ${LAUNCH_DAYS} days.</p>
  ${table('Launch', launchRows(list), [['Type of launch', (x) => x.kind, 'text'], ['Launched', (x) => fmtDate(dateOf(dayNumber(x.date))), 'text'], ['What’s new', (x) => x.about, 'text'], ...columns], 'No launches in this period.')}
  <p class="mx-foot">The launches and their dates are real, from our blog, changelog, and GitHub. The interactions are sample data. See what is planned on the <a href="#marketing-calendar">Calendar</a>.</p>
  ${companiesSection('socials', 'Most engaged companies', 'Who to reach out to while our posts are fresh in their mind.', rows, 'Interactions')}
  <p class="mx-foot">Sample data. These are the same social media interactions as in Marketing Signals on Marketing Performance, which counts them up to when a company became an MQL. Growth counts interactions with our posts on that platform.</p>`,
  };
}

/* ---------- Ad Campaigns ---------- */

// Ad campaigns: name, platform, and runs, which is the first and last day it runs, in days from today (null is since our first day of
// data). One that has not started has no numbers yet. Every meeting from an ad on the site was earned by Google Ads, so keep the
// campaigns on other platforms ahead of today until their meetings are counted too. Then who it is for, a day's budget, what a click costs, clicks per 100 times shown, and its share of the meetings.
// industries is who it targets, and list is its list in HubSpot. Put the address of each list here once HubSpot is connected.
const CAMPAIGNS = [
  { name: 'Document extraction search', platform: 'Google Ads', runs: [null, 90], aim: 'Teams still typing data in by hand', industries: ['Insurance', 'Logistics', 'Accounting and tax'], list: HUBSPOT, budget: 95, click: 11, rate: 4.1, share: 34 },
  { name: 'Document parsing API search', platform: 'Google Ads', runs: [-420, 60], aim: 'Engineers building their own pipeline', industries: ['Developer tools', 'Data and AI', 'Fintech'], list: HUBSPOT, budget: 80, click: 12.5, rate: 3.6, share: 26 },
  { name: 'Extend brand search', platform: 'Google Ads', runs: [null, 180], aim: 'People already looking for us', industries: ['All industries'], list: HUBSPOT, budget: 25, click: 2.4, rate: 14, share: 22 },
  { name: 'Partner search', platform: 'Google Ads', runs: [-190, -31], aim: 'Companies that process documents for clients', industries: ['Accounting and tax', 'Legal tech', 'Real estate'], list: HUBSPOT, budget: 40, click: 9, rate: 3.1, share: 11 },
  { name: 'Website visitors display', platform: 'Google Ads', runs: [-110, 31], aim: 'Companies that visited and left', industries: ['Fintech', 'Healthcare', 'Business software'], list: HUBSPOT, budget: 30, click: 3.2, rate: 0.7, share: 7 },
  { name: 'Operations leaders sponsored posts', platform: 'LinkedIn Ads', runs: [18, 77], aim: 'Operations leaders at companies that handle many documents', industries: ['Insurance', 'Healthcare', 'Logistics'], list: HUBSPOT, budget: 90, click: 13, rate: 0.6, share: 0 },
  { name: 'Customer story videos', platform: 'Meta Ads', runs: [32, 91], aim: 'Companies that visited our website', industries: ['Real estate', 'Accounting and tax'], list: HUBSPOT, budget: 35, click: 2.8, rate: 1.1, share: 0 },
  { name: 'Developer launch posts', platform: 'X (Twitter) Ads', runs: [46, 105], aim: 'Engineers building with documents and AI', industries: ['Developer tools', 'Data and AI'], list: HUBSPOT, budget: 40, click: 2.2, rate: 0.9, share: 0 },
];

// SAMPLE DATA: the collaterals made for the campaigns. location is where people see it. Put the address of each design in figma, which
// is Figma's own page until there is one.
const FIGMA = 'https://www.figma.com/files/recent';
const COLLATERALS = [
  { title: 'Stop typing in documents', messaging: 'Your team has better things to do than copy data out of PDFs', location: 'Google search ad', campaign: 'Document extraction search', figma: FIGMA },
  { title: 'From claim form to clean data', messaging: 'Turn claims packets into data your systems can use', location: 'Landing page for insurance', campaign: 'Document extraction search', figma: FIGMA },
  { title: 'The document parsing API for developers', messaging: 'Send a document, get structured data back', location: 'Google search ad', campaign: 'Document parsing API search', figma: FIGMA },
  { title: 'Parse your first document today', messaging: 'Try Extend on your own documents', location: 'Landing page for developers', campaign: 'Document parsing API search', figma: FIGMA },
  { title: 'Extend, the document processing platform', messaging: 'Parse, extract, split, and classify in one place', location: 'Google search ad', campaign: 'Extend brand search', figma: FIGMA },
  { title: 'Still working through that backlog?', messaging: 'Come back and test Extend on your hardest document', location: 'Google display banner', campaign: 'Website visitors display', figma: FIGMA },
  { title: 'Process documents for your clients faster', messaging: 'Take on more clients without more data entry', location: 'Google search ad', campaign: 'Partner search', figma: FIGMA },
  { title: 'What operations leaders automate first', messaging: 'Start with the documents that slow your team down most', location: 'LinkedIn feed, single image', campaign: 'Operations leaders sponsored posts', figma: FIGMA },
  { title: 'The document automation checklist', messaging: 'Five questions to ask before you automate a process', location: 'LinkedIn feed, carousel', campaign: 'Operations leaders sponsored posts', figma: FIGMA },
  { title: 'A day without data entry', messaging: 'See what a team does with the hours it gets back', location: 'Instagram and Facebook feed, video', campaign: 'Customer story videos', figma: FIGMA },
  { title: 'Before and after Extend', messaging: 'The same document, by hand and with Extend', location: 'Instagram story, video', campaign: 'Customer story videos', figma: FIGMA },
  { title: 'Hand us your messiest PDF', messaging: 'Long tables, handwriting, and scans welcome', location: 'X feed, video', campaign: 'Developer launch posts', figma: FIGMA },
  { title: 'Build it with Extend', messaging: 'Add document processing to your product with one API', location: 'X feed, single image', campaign: 'Developer launch posts', figma: FIGMA },
];
const startOf = (c) => (c.runs[0] === null ? dayNumber(FIRST) : LAST_DAY + c.runs[0]);
const endOf = (c) => LAST_DAY + c.runs[1];
const statusOf = (c) => (startOf(c) > LAST_DAY ? 'Not started' : endOf(c) < LAST_DAY ? 'Ended' : 'Running');
const AD_CHIP = { Running: 'teal', 'Not started': 'grey', Ended: 'grey' };
let spent;
const adDays = () => (spent ??= CAMPAIGNS.map((c) => {
  const r = rng(`ads-${c.name}`);
  return Array.from({ length: LAST_DAY - dayNumber(FIRST) + 1 }, (_, i) => {
    const day = dayNumber(FIRST) + i;
    const weekend = [0, 6].includes(dateOf(day).getUTCDay());
    const clicks = Math.round((c.budget / c.click) * (weekend ? 0.4 : 1.1) * (0.7 + r() * 0.6));
    return { day, clicks, cost: clicks * c.click * (0.9 + r() * 0.2), shown: Math.round((clicks / c.rate) * 100 * (0.85 + r() * 0.3)) };
  }).filter((d) => d.day >= startOf(c) && d.day <= endOf(c));
}));

export function renderAds(el) {
  periodPage(el, 'Ad Campaigns (For Future Use)', 'marketing-ads', () => {
    const booked = meetingsFrom('Google Ads').map((m) => ({ ...m, campaign: weighted(rng(`ad-${m.company}`), CAMPAIGNS.filter((c) => m.day >= startOf(c) && m.day <= endOf(c)).map((c) => [c.name, c.share])) }));
    const rows = CAMPAIGNS.map((c, i) => {
      const days = inPeriod(adDays()[i]);
      return { ...c, cost: total(days, (d) => d.cost), clicks: total(days, (d) => d.clicks), shown: total(days, (d) => d.shown), booked: booked.filter((m) => m.campaign === c.name).length };
    }).sort((a, b) => b.cost - a.cost || startOf(a) - startOf(b));
    const all = { name: '<b>Total</b>', aim: '', ...Object.fromEntries(['cost', 'clicks', 'shown', 'booked'].map((k) => [k, total(rows, (c) => c[k])])) };
    const each = (c) => (c.booked ? money(c.cost / c.booked) : 'N/A');
    const met = [...booked].sort((a, b) => b.day - a.day);
    return {
      csv: () => [`ad-campaigns-${period.range().join('-to-')}.csv`, ['Campaign', 'Platform', 'Status', 'Starts', 'Ends', 'Aimed at', 'Industry target', 'HubSpot list', 'Spend', 'Times shown', 'Clicks', 'Discovery meetings', 'Cost per meeting'],
        rows.map((c) => [c.name, c.platform, statusOf(c), isoDate(dateOf(startOf(c))), isoDate(dateOf(endOf(c))), c.aim, c.industries.join(', '), c.list, Math.round(c.cost), c.shown, c.clicks, c.booked, c.booked ? Math.round(c.cost / c.booked) : 'N/A'])],
      html: `
    ${stats([
      ['Spend', money(all.cost), `Across ${plural(rows.filter((c) => c.cost).length, 'campaign')}, all on Google Ads. ${rows.filter((c) => statusOf(c) === 'Not started').length} more planned`],
      ['Clicks', int(all.clicks), `${money(all.clicks ? all.cost / all.clicks : 0)} each, on average`],
      ['Discovery meetings earned', int(all.booked), 'Earned by Google Ads'],
      ['Cost per meeting', each(all), all.booked ? 'Spend divided by discovery meetings' : 'No meetings in this period'],
    ])}
    <div class="sq-head"><h2 class="h2">Campaigns</h2><button class="btn" type="button" data-csv>Export CSV</button></div>
    <p class="section-desc">Where and when each campaign runs, who it targets, what it costs, and the meetings it brings in. This page is for future use, so every campaign, its dates, and its spend are examples of what it will show.</p>
    ${table('Campaign', [...rows, all], [
      ['Platform', (c) => c.platform || '', 'text'],
      ['Time period', (c) => (c.runs ? `<span class="mk-list">${datesOf(startOf(c), endOf(c))}</span><br><span class="chip ${AD_CHIP[statusOf(c)]} tiny">${statusOf(c)}</span>` : ''), 'text'],
      ['Aimed at', (c) => c.aim, 'text'],
      ['Industry target', (c) => (c.industries || []).join(', '), 'text'],
      ['HubSpot list', (c) => (c.list ? `<a class="mk-list" href="${c.list}" target="_blank" rel="noopener" aria-label="${c.name} list in HubSpot">Open list ↗</a>` : ''), 'text'],
      ['Spend', (c) => `${money(c.cost)}${c.runs && statusOf(c) === 'Not started' ? `<span class="mk-est">${money(c.budget)} a day planned</span>` : ''}`],
      ['Times shown', (c) => int(c.shown)],
      ['Clicks', (c) => int(c.clicks)],
      ['Click rate', (c) => (c.shown ? `${((c.clicks / c.shown) * 100).toFixed(1)}%` : 'N/A')],
      ['Discovery meetings', (c) => int(c.booked)],
      ['Cost per meeting', each],
    ])}
    <h2 class="h2 q-h">Companies That Booked from an Ad</h2>
    <p class="section-desc">Every discovery meeting our ads earned in this period, newest first.</p>
    ${table('Company', met.map((m) => ({ ...m, name: companyLink(m.company) })), [
      ['Campaign', (m) => m.campaign, 'text'],
      ['Platform', (m) => CAMPAIGNS.find((c) => c.name === m.campaign).platform, 'text'],
      ['Booked on', (m) => fmtDate(dateOf(m.day)), 'text'],
      ['Owner', (m) => ownerOf(m.company, m.book), 'text'],
    ], 'No meetings from ads in this period.')}
    <p class="mx-foot">Sample data. The meetings are the ones earned by Google Ads on Deal Process and Logs of Tests. The campaigns, their platforms and time periods, spend, clicks, target industries, and which campaign earned each meeting are made up until each ad platform is connected. The list links open HubSpot’s main page until each list is added.</p>
    <h2 class="h2 q-h">Collaterals</h2>
    <p class="section-desc">The designs and messaging made for our campaigns, and where people see them.</p>
    ${table('Title', COLLATERALS.map((c) => ({ ...c, name: c.title })), [
      ['Messaging', (c) => c.messaging, 'text'],
      ['Location', (c) => c.location, 'text'],
      ['Campaign', (c) => c.campaign, 'text'],
      ['Platform', (c) => CAMPAIGNS.find((x) => x.name === c.campaign).platform, 'text'],
      ['Figma link', (c) => `<a class="mk-list" href="${c.figma}" target="_blank" rel="noopener" aria-label="${c.title} in Figma">Open in Figma ↗</a>`, 'text'],
    ])}
    <p class="mx-foot">Sample data. The collaterals are made up, and the links open Figma’s main page until each design is added.</p>`,
    };
  });
}

/* ---------- Online Engagement: landing pages ---------- */

// high marks the pages that count as a high-intent view on a company’s lead profile.
// The pages and their sections are the ones at the bottom of our website. The home page and the signup page are in no section.
const SECTIONS = {
  Products: [['Parse', 14], ['Extract', 15], ['Split', 8], ['Verify', 7], ['Classify', 8], ['Edit', 5]],
  Platform: [['Studio', 6], ['Pricing', 60, true], ['Compare', 5], ['Extend MCP', 5]],
  Resources: [['Documentation', 9], ['Benchmarks', 4], ['Templates', 4], ['Blog', 7], ['Case studies', 8], ['Demo', 6]],
  Industries: [['Healthcare', 5], ['Real Estate', 3], ['Financial Services', 5], ['Supply Chain & Logistics', 3], ['Insurance', 4], ['Lending', 3], ['Legal', 3]],
  'Open source': [['All open source', 3], ['UI Kit', 4], ['OfficeKit', 3], ['CLI', 4], ['RealDoc-Bench', 2], ['OCR Arena', 3]],
  Company: [['About', 8], ['Customers', 9], ['YC Companies', 3], ['Startups', 4], ['Careers', 4], ['Events', 3]],
};
const LANDING = [
  ...Object.entries(SECTIONS).flatMap(([under, pages]) => pages.map(([name, weight, high]) => ({ name, weight, high, under }))),
  { name: 'Website signup page', high: true, weight: 40 },
  { name: 'Home page', weight: 30 },
];
const SECTION_NAMES = Object.keys(SECTIONS);
const sectionOf = new Map(LANDING.map((p) => [p.name, p.under]));
const underOf = (page) => sectionOf.get(page);
// The choices of a filter by page: every section, as a whole and page by page. option writes one choice.
const pageChoices = (option) => `${SECTION_NAMES.map((under) => `<optgroup label="${under}">${option(under, `All ${under}`)}${SECTIONS[under].map(([name]) => option(name)).join('')}</optgroup>`).join('')}<optgroup label="Other pages">${LANDING.filter((p) => !p.under).map((p) => option(p.name)).join('')}</optgroup>`;
const pagesOf = (high) => LANDING.filter((p) => Boolean(p.high) === high).map((p) => [p.name, p.weight]);
const HIGH = new Set(LANDING.filter((p) => p.high).map((p) => p.name));

let visits;
const visitEvents = () => (visits ??= history().flatMap(({ account, events }) => {
  const r = rng(`landing-${account.name}`);
  const mine = events.filter((e) => e.what === 'visits').sort((a, b) => b.day - a.day);
  // The last 30 days follow what the lead profile says about the company: its high-intent views, and the
  // visits over 10 seconds that earned it points.
  const recent = account.kind === 'intent' ? mine.filter((e) => e.day > LAST_DAY - 30) : [];
  const stayed = recent.length ? pointsFor(account, account.points).page : 0;
  return mine.map((e, i) => {
    const known = i < recent.length;
    const high = known ? i < account.highIntent : r() < 0.2;
    return { account, day: e.day, page: weighted(r, pagesOf(high)), stayed: known ? i < stayed : r() < 0.55 };
  });
}));

// The visits chart, split by section, or by page once a section is picked. The colors are in an order that colour-blind readers can
// tell apart, for at most eight parts.
const PART_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const TOP_PARTS = [...SECTION_NAMES, 'Home page', 'Website signup page'];
function visitsChart(list) {
  const pages = SECTIONS[ui.visit]?.map(([name]) => name);
  const parts = pages || (ui.visit ? [ui.visit] : TOP_PARTS);
  const of = ui.visit ? (e) => e.page : (e) => underOf(e.page) || e.page;
  // A page picked by itself keeps the color it has among the others.
  const among = pages || !ui.visit ? parts : SECTIONS[underOf(ui.visit)]?.map(([name]) => name) || TOP_PARTS;
  const colors = Object.fromEntries(parts.map((name) => [name, PART_COLORS[among.indexOf(name)]]));
  const option = (value, name = value) => `<option value="${value}" ${value === ui.visit ? 'selected' : ''}>${name}</option>`;
  return chart(list.filter((e) => parts.includes(of(e))), 'Visits', { of, colors }, `<label class="q-filter"><span>Page</span><select class="select small-sq" data-visit>${option('', 'All pages')}${pageChoices(option)}</select></label>`);
}

// The rows of By page: every section with its pages under it, the most visited first.
function pageRows(list) {
  const chip = (name) => (HIGH.has(name) ? ' <span class="chip teal tiny">High intent</span>' : '');
  const pages = (under) => group(list, 'page', LANDING.filter((p) => p.under === under).map((p) => p.name)).map((g) => ({ ...g, name: g.name + chip(g.name), cls: under ? 'mk-under' : 'mk-group' }));
  const sections = SECTION_NAMES.map((under) => ({ name: under, cls: 'mk-group', under: pages(under), list: list.filter((e) => underOf(e.page) === under) }));
  return [...sections, ...pages(undefined)].sort((a, b) => b.list.length - a.list.length).flatMap((g) => [g, ...(g.under || [])]);
}

// A recording of each visit, to watch in PostHog. SAMPLE DATA: how long it was and what they did, made to fit whether the visit
// was over 10 seconds. 'High intent' and 'stayed' pick sessions by what they were, and any other choice is a page.
const DID = ['Scrolled halfway', 'Scrolled to the end', 'Read the top of the page', 'Went back and forth between sections', 'Opened the menu to look around'];
const LEFT = 'Left without scrolling';
function sessionOf(e, i) {
  const r = rng(`session-${e.account.name}-${e.day}-${i}`);
  const seconds = e.stayed ? 11 + Math.floor(r() ** 2 * 400) : 2 + Math.floor(r() * 9);
  return { ...e, seconds, did: e.stayed ? DID[Math.floor(r() * DID.length)] : LEFT };
}
const lasted = (s) => (s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min ${s % 60} sec`);
function sessionsSection(list) {
  const picks = {
    'High intent': (e) => HIGH.has(e.page), 'Over 10 seconds': (e) => e.stayed,
    ...Object.fromEntries(SECTION_NAMES.map((under) => [under, (e) => underOf(e.page) === under])),
  };
  const fits = picks[ui.session] || ((e) => !ui.session || e.page === ui.session);
  const sessions = list.map(sessionOf).filter(fits).sort((a, b) => b.day - a.day || b.seconds - a.seconds);
  const option = (value, name = value) => `<option value="${value}" ${value === ui.session ? 'selected' : ''}>${name}</option>`;
  return `
    <div class="sq-head"><h2 class="h2">View Sessions from PostHog</h2><a class="btn" href="${POSTHOG}" target="_blank" rel="noopener">Open PostHog ↗</a></div>
    <p class="section-desc">Watch what each company did on our pages, newest first.</p>
    <div class="q-filters mk-sessions"><label class="q-filter"><span>Show</span><select class="select small-sq" data-session>
      ${option('', 'All sessions')}${option('High intent')}${option('Over 10 seconds')}${pageChoices(option)}</select></label>
      <span class="muted" role="status">${plural(sessions.length, 'session')}</span></div>
    ${table('Company', sessions.slice(0, PAGE).map((s) => ({ ...s, name: companyLink(s.account.name) })), [
      ['Page', (s) => `${s.page}${underOf(s.page) ? ` <span class="muted">${underOf(s.page)}</span>` : ''}${HIGH.has(s.page) ? ' <span class="chip teal tiny">High intent</span>' : ''}`, 'text'],
      ['Date', (s) => fmtDate(dateOf(s.day)), 'text'],
      ['Session length', (s) => lasted(s.seconds)],
      ['What they did', (s) => s.did, 'text'],
      ['Owner', (s) => ownerOf(s.account.name, s.account.owner), 'text'],
      ['Session', (s) => `<a class="mk-list" href="${POSTHOG}" target="_blank" rel="noopener" aria-label="View the session of ${s.account.name} in PostHog">View session ↗</a>`, 'text'],
    ], 'No sessions in this period.')}
    ${sessions.length > PAGE ? `<p class="mx-foot">Showing the ${PAGE} newest of ${int(sessions.length)} sessions.</p>` : ''}`;
}

function landingPart() {
  const list = inPeriod(visitEvents());
  const rows = companyRows(list);
  const stayed = list.filter((e) => e.stayed).length;
  const high = list.filter((e) => HIGH.has(e.page));
  const booked = meetingsFrom('Website visit', 'Website signup page').length;
  return {
    csv: companyCsv('landing-page-interactions', rows, 'Visits'),
    html: `
  ${stats([
    ['Visits', int(list.length), `From ${plural(rows.length, 'company', 'companies')} in our accounts`],
    ['Stayed over 10 seconds', pct(stayed, list.length), `${int(stayed)} visits, worth 3 points each`],
    ['High-intent views', int(high.length), `Pricing and signup pages, ${plural(companiesIn(high), 'company', 'companies')}`],
    ['Discovery meetings earned', int(booked), 'Earned by a website visit or signup'],
  ])}
  ${visitsChart(list)}
  <h2 class="h2 q-h">By Page</h2>
  <p class="section-desc">Which pages companies open, and which ones hold their attention. They are in the sections of our website: ${SECTION_NAMES.slice(0, -1).join(', ')}, and ${SECTION_NAMES.at(-1)}, each with its pages under it.</p>
  ${table('Page', pageRows(list), [
    ['Visits', (g) => int(g.list.length)],
    ['Companies', (g) => int(companiesIn(g.list))],
    ['Over 10 seconds', (g) => int(g.list.filter((e) => e.stayed).length)],
    ['Share that stayed', (g) => pct(g.list.filter((e) => e.stayed).length, g.list.length)],
  ])}
  ${sessionsSection(list)}
  ${companiesSection('landing', 'Companies visiting most', 'Who is looking at us, so we can reach out while they are interested.', rows, 'Visits', [['High-intent views', (f) => int(f.list.filter((e) => HIGH.has(e.page)).length)]])}
  <p class="mx-foot">Sample data. These are the same visits as on each company’s lead profile. Session lengths and what each company did are made up until PostHog is connected, and the links open PostHog’s recordings page until then.</p>`,
  };
}

/* ---------- Online Engagement: marketing websites ---------- */

// Bo's websites. The addresses and launch dates are real. chance is how likely a company is to visit, for the sample visits.
// To remove this section, take out websitesPart from renderOnline below and its line in why.js. To add a website, add it here.
const WEBSITES = [
  { name: 'Theranos World', url: 'https://www.theranos.world/', about: 'Sit at Elizabeth Holmes’ desk and read the court documents, parsed by Extend', from: '2026-10-08', chance: 0.13 },
  { name: 'Term Sheet, Please', url: 'https://termsheetplease.com/', about: 'A game about checking founders’ documents and deciding who gets funded', from: '2026-11-10', chance: 0.09 },
  { name: 'Extend’s 2026 product recap', url: 'https://www.extend.ai/resources/2026', about: 'Our 10 major releases of the year', from: '2026-12-23', chance: 0.04 },
];
const WEBSITE_COLORS = Object.fromEntries(WEBSITES.map((w, i) => [w.name, PART_COLORS[i]]));
const WEBSITE_ACTIONS = [['Explored it', 70], ['Shared it', 12], ['Went on to Extend', 18]];

// SAMPLE DATA: every visit is made up until PostHog is on these websites. They are most visited around their launch, never before it.
// They are apart from the visits in history.js, so they change no other page.
let siteVisits;
const websiteEvents = () => (siteVisits ??= ACCOUNTS.filter((a) => a.people.length).flatMap((account) => WEBSITES.flatMap((w) => {
  const r = rng(`website-${w.name}-${account.name}`);
  if (r() >= w.chance) return [];
  const from = dayNumber(w.from);
  return Array.from({ length: 1 + Math.floor(r() ** 2 * 4) }, () => {
    const day = from + Math.floor(r() ** 2 * (LAST_DAY - from + 1));
    const person = account.people[Math.floor(r() ** 2 * account.people.length)];
    const stayed = r() < 0.68;
    return { account, person, site: w.name, day, stayed, did: stayed ? weighted(r, WEBSITE_ACTIONS) : 'Left right away' };
  });
})));

// The people behind the visits, the most active first.
function peopleRows(list) {
  const by = new Map();
  for (const e of list) by.set(e.person, [...(by.get(e.person) || []), e]);
  return [...by].map(([person, events]) => ({ name: person.name, person, account: events[0].account, list: events, last: Math.max(...events.map((e) => e.day)) }))
    .sort((a, b) => b.list.length - a.list.length || b.last - a.last);
}
const sitesOf = (f) => WEBSITES.map((w) => w.name).filter((name) => f.list.some((e) => e.site === name)).join(' · ');

function websitesPart() {
  const list = inPeriod(websiteEvents());
  const rows = companyRows(list), people = peopleRows(list);
  const did = (events, what) => events.filter((e) => e.did === what).length;
  const stayed = (events) => events.filter((e) => e.stayed).length;
  return {
    csv: companyCsv('marketing-websites-companies', rows, 'Visits'),
    peopleCsv: () => [`marketing-websites-people-${period.range().join('-to-')}.csv`, ['Person', 'Title', 'Company', 'Visits', 'Websites', 'Most recent', 'Owner'],
      people.map((f) => [f.person.name, f.person.title, f.account.name, f.list.length, sitesOf(f), isoDate(dateOf(f.last)), ownerOf(f.account.name, f.account.owner)])],
    html: `
  ${stats([
    ['Visits', int(list.length), `${plural(people.length, 'person', 'people')} from ${plural(rows.length, 'company', 'companies')} in our accounts`],
    ['Stayed over 10 seconds', pct(stayed(list), list.length), plural(stayed(list), 'visit')],
    ['Shared it', int(did(list, 'Shared it')), `${pct(did(list, 'Shared it'), list.length)} of visits`],
    ['Went on to Extend', int(did(list, 'Went on to Extend')), `${pct(did(list, 'Went on to Extend'), list.length)} of visits`],
  ])}
  ${chart(list, 'Website visits', { of: (e) => e.site, colors: WEBSITE_COLORS })}
  <h2 class="h2 q-h">Websites</h2>
  <p class="section-desc">The websites that have been made, and what people do on each one.</p>
  ${table('Website', WEBSITES.map((w) => ({ ...w, name: `<a href="${w.url}" target="_blank" rel="noopener">${w.name} ↗</a>`, list: list.filter((e) => e.site === w.name) })).sort((a, b) => b.list.length - a.list.length), [
    ['What it is', (w) => w.about, 'text'],
    ['Launched', (w) => fmtDate(dateOf(dayNumber(w.from))), 'text'],
    ['Visits', (w) => int(w.list.length)],
    ['Companies', (w) => int(companiesIn(w.list))],
    ['Over 10 seconds', (w) => pct(stayed(w.list), w.list.length)],
    ...WEBSITE_ACTIONS.map(([name]) => [name, (w) => int(did(w.list, name))]),
  ])}
  ${companiesSection('websites', 'Companies most engaged with the websites', 'Which companies in our accounts visit them most.', rows, 'Visits', [['Websites', sitesOf, 'text']])}
  <div class="sq-head"><h2 class="h2">People Most Engaged with the Websites</h2><button class="btn" type="button" data-csv="websitePeople">Export CSV</button></div>
  <p class="section-desc">Who at those companies visits them most.</p>
  ${table('Person', people.slice(0, PAGE), [
    ['Title', (f) => f.person.title, 'text'],
    ['Company', (f) => companyLink(f.account.name), 'text'],
    ['Visits', (f) => int(f.list.length)],
    ['Websites', sitesOf, 'text'],
    ['Most recent', (f) => fmtDate(dateOf(f.last)), 'text'],
    ['Owner', (f) => ownerOf(f.account.name, f.account.owner), 'text'],
  ], 'No people in this period.')}
  ${people.length > PAGE ? `<p class="mx-foot">Showing the ${PAGE} most active of ${int(people.length)} people. Export the CSV for all of them.</p>` : ''}
  <p class="mx-foot">Sample data. The websites and their launch dates are real. The visits, companies, and people are made up until PostHog is connected to each website. These visits are not counted under Landing pages or on any other page.</p>`,
  };
}

// The three parts on one page, for the same time period.
export function renderOnline(el) {
  periodPage(el, 'Online Engagement', 'marketing-online', () => {
    const parts = { socials: socialsPart(), landing: landingPart(), websites: websitesPart() };
    parts.websitePeople = { csv: parts.websites.peopleCsv };
    return {
      csv: (which) => parts[which].csv(),
      companies: parts.socials.companies,
      html: `
    <h2 class="mk-part">Socials</h2>
    <p class="section-desc">How companies in our accounts interact with our posts.</p>
    ${parts.socials.html}
    <h2 class="mk-part mk-next">Landing Pages</h2>
    <p class="section-desc">What companies in our accounts do on our website.</p>
    ${parts.landing.html}
    <h2 class="mk-part mk-next">Marketing Websites</h2>
    <p class="section-desc">These are Bo’s projects. She may have made them out of a personal interest in creating, rather than as a marketing play for the company. This section can be removed or adjusted, depending on the context behind each build.</p>
    ${parts.websites.html}`,
    };
  });
}

/* ---------- Conferences & Events ---------- */

// THE CONFERENCES ARE REAL, from their own websites and sponsor brochures in December 2026: names, dates, places and, where price says
// so, the booth price. from and to are the first and last day. A conference has two costs: attend is for the people going, such as
// tickets and travel, and fee is a small booth, with price saying which year's price it is, or that it is our estimate because they do
// not publish one. expect is how many companies the conference draws, with roughly when that is our estimate, and target is how many of
// them we want to meet. SAMPLE DATA: our commitment, who is going, the attendance cost and the goal. Once a conference has happened, add
// met: how many companies we met. list is the link to its target conversation list, which is HubSpot itself until there is one.
// SAMPLE EVENTS: every external and internal event is made up. in is days from today, below zero for events that have happened.
// expect is how many companies we plan to meet, and met how many we did.
const EVENTS = {
  Conferences: {
    'ICP engagement': [
      { name: 'DeveloperWeek and AI DevWorld', site: 'https://www.developerweek.com/', commitment: 'Exploring', place: 'Santa Clara, California', from: '2027-02-09', to: '2027-02-11', attend: 2400, fee: 15000, price: 'estimate', going: 3, expect: 2000, target: 50 },
      { name: 'AI Engineer World’s Fair', site: 'https://ai.engineer/worldsfair/2027', commitment: 'Exploring', place: 'San Francisco, California', from: '2027-06-29', to: '2027-07-01', attend: 2400, fee: 30000, price: 'estimate', going: 4, expect: 2500, roughly: true, target: 50 },
      { name: 'Ai4', site: 'https://ai4.com/', commitment: 'Exploring', place: 'Las Vegas, Nevada', from: '2027-08-02', to: '2027-08-05', attend: 7200, fee: 9500, price: '2025 price', going: 3, expect: 3000, roughly: true, target: 50 },
      { name: 'WeAreDevelopers World Congress North America', site: 'https://www.wearedevelopers.com/world-congress-north-america', commitment: 'Exploring', place: 'San Jose, California', from: '2027-09-28', to: '2027-09-30', attend: 2400, fee: 32000, price: '2026 price', going: 3, expect: 5000, target: 50 },
    ],
    'Customer': [
      { name: 'All Things AI', site: 'https://events.allthingsai.org/events/all-things-ai-2027', commitment: 'Exploring', place: 'Raleigh, North Carolina', from: '2027-04-18', to: '2027-04-20', attend: 4400, fee: 10000, price: 'estimate', going: 2, expect: 1208, target: 50 },
    ],
    'Recruiting': [
      { name: 'PyTorch Conference North America', site: 'https://pytorch.org/event/pytorch-conference-2027/', commitment: 'Exploring', place: 'San Jose, California', from: '2027-10-06', to: '2027-10-07', attend: 1600, fee: 25000, price: '2027 price', going: 2, expect: 1026, target: 50 },
      { name: 'KubeCon + CloudNativeCon North America', site: 'https://events.linuxfoundation.org/kubecon-cloudnativecon-north-america/', commitment: 'Exploring', place: 'New Orleans, Louisiana', from: '2027-11-08', to: '2027-11-11', attend: 7200, fee: 35400, price: '2027 price', going: 3, expect: 2100, target: 50 },
    ],
  },
  External: {
    'Customer': [
      { name: 'Insurance user group breakfast', kind: 'Breakfast', place: 'Dallas, Texas', in: -65, cost: 1400, going: 2, expect: 8, met: 9 },
      { name: 'Healthcare operations meetup', kind: 'Meetup', place: 'Nashville, Tennessee', in: 70, cost: 1100, going: 2, expect: 10 },
    ],
    'Recruiting': [
      { name: 'Engineering career fair', kind: 'Career fair', place: 'Boston, Massachusetts', in: -93, cost: 4200, going: 2, expect: 12, met: 10 },
    ],
  },
  Internal: {
    'Customer': [
      { name: 'Document accuracy roundtable', kind: 'Roundtable', place: 'Online', in: -20, cost: 600, going: 2, expect: 12, met: 14 },
      { name: 'Customer onboarding workshop', kind: 'Workshop', place: 'Online', in: 7, cost: 700, going: 2, expect: 12 },
      { name: 'Evaluation set workshop', kind: 'Workshop', place: 'Online', in: 48, cost: 800, going: 2, expect: 15 },
    ],
    'Recruiting': [
      { name: 'Hardware day', kind: 'Hardware day', place: 'San Francisco, California', in: 26, cost: 2800, going: 2, expect: 14 },
      { name: 'Engineering open house', kind: 'Open house', place: 'San Francisco, California', in: -43, cost: 2400, going: 2, expect: 12, met: 8 },
      { name: 'Document processing hack night', kind: 'Hack night', place: 'San Francisco, California', in: 47, cost: 3000, going: 3, expect: 15 },
    ],
    'ICP engagement': [
      { name: 'Operations leaders dinner', kind: 'Dinner', place: 'Houston, Texas', in: -118, cost: 3200, going: 2, expect: 10, met: 9 },
      { name: 'Engineering leaders evening', kind: 'Networking', place: 'Los Angeles, California', in: -51, cost: 1500, going: 1, expect: 10, met: 12 },
      { name: 'Lectures at the bar', kind: 'Lecture', place: 'New York, New York', in: 21, cost: 1200, going: 2, expect: 10 },
      { name: 'Engineering leaders breakfast', kind: 'Networking', place: 'San Francisco, California', in: 19, cost: 1800, going: 2, expect: 12 },
      { name: 'Operations leaders dinner', kind: 'Dinner', place: 'New York, New York', in: 27, cost: 3600, going: 2, expect: 10 },
      { name: 'Startup founders evening', kind: 'Networking', place: 'New York, New York', in: 57, cost: 1600, going: 1, expect: 12 },
      { name: 'Lending operations roundtable', kind: 'Roundtable', place: 'Online', in: 62, cost: 600, going: 2, expect: 10 },
      { name: 'Operations leaders dinner', kind: 'Dinner', place: 'Chicago, Illinois', in: 76, cost: 3400, going: 2, expect: 10 },
    ],
  },
};
const HOSTS = { Conferences: 'Conferences', External: 'External Events', Internal: 'Internal Events' };
const GOALS = ['Customer', 'Recruiting', 'ICP engagement'];
// The choices of the Date filter: the first and last day it covers, counted from today.
const EVENT_DATES = { 'Next 30 days': [0, 30], 'Next 90 days': [0, 90], 'Next 6 months': [0, 182], 'Next 12 months': [0, 365], 'Past 90 days': [-90, -1], 'Past 6 months': [-182, -1] };

// The deals on Mission Control, with the day each one started and what earned it.
const dealsNow = () => allDeals(load()).filter((d) => d.status).map((d) => { const { source, days } = pathOf(d.status, LAST_DAY - d.days, d.a.name); return { account: d.a, value: d.value, source, day: days[0] }; });

// Jan 7, 2027, or Feb 9–11, 2027 for more than one day.
function datesOf(from, to) {
  if (from === to) return fmtDate(dateOf(from));
  const [a, b] = [dateOf(from), dateOf(to)];
  const short = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (a.getFullYear() !== b.getFullYear()) return `${fmtDate(a)} – ${fmtDate(b)}`;
  return a.getMonth() === b.getMonth() ? `${short(a)}–${b.getDate()}, ${b.getFullYear()}` : `${short(a)} – ${fmtDate(b)}`;
}
const OUTREACH = new Set(['dials', 'emails', 'linkedin']);
let events;
export function allEvents() {
  if (events) return events;
  const seen = new Map(history().map((h) => [h.account, h.events]));
  const all = Object.entries(EVENTS).flatMap(([host, by]) => Object.entries(by).flatMap(([goal, list]) => list.map((e) => (host === 'Conferences' ? { list: HUBSPOT, ...e, kind: 'Conference', cost: e.attend + e.fee, host, goal } : { ...e, host, goal }))));
  // A company whose deal was earned by an event was met at the last one before the deal started.
  const before = (day) => all.filter((e) => e.met && LAST_DAY + e.in <= day).sort((a, b) => b.in - a.in)[0];
  const earned = dealsNow().filter((d) => d.source === 'Events').map((d) => ({ account: d.account, at: before(d.day) }));
  events = all.map((e, i) => {
    const r = rng(`event-${e.name}-${e.place}`);
    const weekday = e.from ? 0 : dateOf(LAST_DAY + e.in).getDay();
    // What is coming up never lands on a weekend: it moves to the Monday after.
    const day = e.from ? dayNumber(e.from) : LAST_DAY + e.in + (e.in > 0 ? { 6: 2, 0: 1 }[weekday] || 0 : 0);
    const start = Math.floor(r() * ACCOUNT_OWNERS.length);
    const team = Array.from({ length: e.going }, (_, k) => ACCOUNT_OWNERS[(start + k) % ACCOUNT_OWNERS.length]);
    const companies = new Set(earned.filter((d) => d.at === e).map((d) => d.account));
    while (companies.size < (e.met || 0)) companies.add(ACCOUNTS[Math.floor(r() * ACCOUNTS.length)]);
    // Followed up means any call, email or LinkedIn sequence since, from history.js.
    const met = [...companies].map((account) => ({ account, followed: seen.get(account).some((x) => OUTREACH.has(x.what) && x.day > day) }));
    return { ...e, id: String(i), day, team, met, past: e.met !== undefined, dates: datesOf(day, e.to ? dayNumber(e.to) : day), title: `${e.name}, ${e.place.split(',')[0]}` };
  });
  return events;
}

// The follow-up of past events with the same goal, which is the estimate for the ones coming up.
const followedShare = (met) => pct(met.filter((m) => m.followed).length, met.length);
const usualShare = (goals) => followedShare(allEvents().filter((e) => goals.includes(e.goal)).flatMap((e) => e.met));
// How many companies we want to meet at an event that is coming up.
const wanted = (e) => e.target || e.expect;
const estimate = (value) => `${value} <span class="mk-est">estimate</span>`;

// The first-year value of the deals each event led to: the ones that started after we met the company. A deal counts once, for the
// last event we met the company at before it.
function valueByEvent() {
  const won = new Map();
  for (const d of dealsNow()) {
    const at = allEvents().filter((e) => e.past && e.day <= d.day && e.met.some((m) => m.account === d.account)).sort((a, b) => b.day - a.day)[0];
    if (at) won.set(at.id, (won.get(at.id) || 0) + d.value);
  }
  return won;
}

// The numbers on top of the page, or of one section, for the events the filters show. When none of them has happened yet, they are the plan and estimates.
function eventStats(list, host) {
  const past = list.filter((e) => e.past), next = list.filter((e) => !e.past);
  const met = past.flatMap((e) => e.met);
  const spent = total(past, (e) => e.cost), planned = total(next, (e) => e.cost);
  const companies = new Set(met.map((m) => m.account)).size;
  const by = valueByEvent();
  const value = total(past, (e) => by.get(e.id) || 0);
  const roi = spent ? Math.round(((value - spent) / spent) * 100) : 0;
  const hosts = Object.keys(HOSTS).map((h) => [h, list.filter((e) => e.host === h).length]).map(([h, n]) => (h === 'Conferences' ? plural(n, 'conference') : `${n} ${h.toLowerCase()}`));
  const others = next.filter((e) => e.host !== 'Conferences'); // nobody at a conference that is coming up has been followed up with yet
  const none = !past.length;
  return `<div class="mk-overall">${stats([
    [host === 'Conferences' ? 'Conferences' : 'Events', int(list.length), host ? `${next.length} coming up, ${past.length} already happened` : hosts.join(', ')],
    none ? ['Spend', money(planned), 'Planned, nothing spent yet'] : ['Spend', money(spent), next.length ? `${money(planned)} more planned` : `At ${plural(past.length, 'event')}`],
    none ? ['Cost per potential customer', next.length ? money(planned / total(next, wanted)) : 'N/A', 'Estimate, from the companies we want to meet'] : ['Cost per potential customer', money(spent / companies), `${plural(companies, 'company', 'companies')} met so far`],
    none ? ['ROI', 'N/A', 'Known once an event has happened'] : ['ROI', `${roi > 0 ? '+' : roi < 0 ? '−' : ''}${int(Math.abs(roi))}%`, `${money(value)} in deals from companies we met`],
    none ? others.length ? ['Followed up', usualShare(others.map((e) => e.goal)), 'Estimate, from past events with these goals'] : ['Followed up', next.length ? '0%' : 'N/A', 'None have happened yet'] : ['Followed up', followedShare(met), `${int(met.filter((m) => !m.followed).length)} still waiting to hear from us`],
  ])}</div>`;
}

// What is coming up, the soonest first, then what has happened, the latest first. The cost per potential customer of what is coming up comes from
// the companies we want to meet. Conferences also show our commitment, both costs, and a list to work from.
function eventTable(events, conferences = false) {
  const list = [...events].sort((a, b) => a.past - b.past || (a.past ? b.day - a.day : a.day - b.day));
  return table(conferences ? 'Conference' : 'Event', conferences ? list.map((e) => ({ ...e, label: e.name, name: `<a href="${e.site}" target="_blank" rel="noopener">${e.name}</a>` })) : list, [
    ...(conferences ? [['Our commitment', (e) => e.commitment, 'text']] : []),
    ['Goal', (e) => e.goal, 'text'],
    ['Status', (e) => (e.past ? '<span class="chip grey tiny">Already happened</span>' : '<span class="chip teal tiny">Coming up</span>'), 'text'],
    ...(conferences ? [] : [['Type', (e) => e.kind, 'text']]),
    ['Where', (e) => e.place, 'text'],
    ['Date', (e) => e.dates, 'text'],
    ['Who is going', (e) => e.team.join(', '), 'text'],
    ['Budget', (e) => money(e.cost)],
    ...(conferences ? [['Expected attendance cost', (e) => money(e.attend)], ['Booth cost', (e) => `${money(e.fee)} <span class="mk-est">${e.price}</span>`]] : []),
    ['Companies expected', (e) => (e.roughly ? estimate(int(e.expect)) : int(e.expect))],
    ['Companies met', (e) => (e.past ? int(e.met.length) : e.target ? estimate(int(e.target)) : '<span class="muted">Not yet</span>')],
    ['Cost per potential customer', (e) => (e.past ? money(e.cost / e.met.length) : estimate(money(e.cost / wanted(e))))],
    ['Followed up', (e) => (e.past ? followedShare(e.met) : conferences ? '0%' : estimate(usualShare([e.goal])))],
    ...(conferences ? [['Target conversations', (e) => `<a class="mk-list" href="${e.list}" target="_blank" rel="noopener" aria-label="Open the target conversation list for ${e.label}">View list ↗</a>`, 'text']] : []),
  ], `No ${conferences ? 'conferences' : 'events'} match these filters.`);
}

export function renderEvents(el, { toast }) {
  const range = EVENT_DATES[ui.when];
  const list = allEvents().filter((e) => (!range || (e.day >= LAST_DAY + range[0] && e.day <= LAST_DAY + range[1])) && (!ui.status || e.past === (ui.status === 'Already happened')) && (!ui.goal || e.goal === ui.goal));
  const past = list.filter((e) => e.past).sort((a, b) => b.day - a.day);
  if (!past.some((e) => e.id === ui.event)) ui.event = '';
  const met = past.flatMap((e) => e.met.map((m) => ({ ...m, event: e, name: companyLink(m.account.name) })));
  // Whoever is still waiting for us comes first, then the most points.
  const shown = met.filter((m) => !ui.event || m.event.id === ui.event).sort((a, b) => a.followed - b.followed || b.account.points - a.account.points);
  const filter = (key, label, all, names) => `<label class="q-filter"><span>${label}</span><select class="select small-sq" data-pick="${key}"><option value="">${all}</option>${names.map((n) => `<option ${n === ui[key] ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
  el.innerHTML = `
    <h1>Conferences &amp; Events</h1>
    ${whyHtml('marketing-events')}
    <div class="q-filters mk-event-filters">
      ${filter('when', 'Date', 'All dates', Object.keys(EVENT_DATES))}${filter('status', 'Status', 'All statuses', ['Coming up', 'Already happened'])}${filter('goal', 'Goal', 'All goals', GOALS)}
      <span class="muted" role="status">${int(list.length)} of ${plural(allEvents().length, 'event')}</span></div>
    ${eventStats(list)}
    ${Object.entries(HOSTS).map(([host, name], i) => { const mine = list.filter((e) => e.host === host); return `
    <h2 class="h2 q-h${i ? ' mk-second' : ''}">${name}</h2>
    ${eventStats(mine, host)}
    <div class="mk-events">${eventTable(mine, host === 'Conferences')}</div>${host === 'Conferences' ? '<p class="mx-foot">Dates, places and booth prices come from each conference’s website or sponsor brochure, for a small booth. The year next to a price is the year it was published for, and estimate means they do not publish one. The budget is the booth plus tickets and travel. Cost per potential customer is the budget divided by the 50 companies we want to meet.</p>' : ''}`; }).join('')}
    <div data-guests></div>
    <h2 class="h2 q-h mk-second">Companies We Met</h2>
    <p class="section-desc">The ones nobody has followed up with yet come first.</p>
    <div class="q-filters">
      <label class="q-filter"><span>Event</span>
        <select class="select small-sq" data-event><option value="">All events</option>${past.map((e) => `<option value="${e.id}" ${e.id === ui.event ? 'selected' : ''}>${e.title}</option>`).join('')}</select></label>
      <button class="btn" type="button" data-csv>Export CSV</button>
    </div>
    ${table('Company', shown.slice(0, PAGE), [
      ['Met at', (m) => m.event.title, 'text'],
      ['Interest', (m) => stageHtml(m.account), 'text'],
      ['Followed up', (m) => (m.followed ? 'Yes' : '<span class="chip bad tiny">Not yet</span>'), 'text'],
      ['Owner', (m) => ownerOf(m.account.name, m.account.owner), 'text'],
    ], 'No companies yet for these filters.')}
    ${shown.length > PAGE ? `<p class="mx-foot">Showing ${PAGE} of ${int(shown.length)}. Export the CSV for all of them.</p>` : ''}
    <p class="mx-foot">The conferences are real. Our commitment, who is going, the attendance costs, and all external and internal events are sample data. Followed up means we called, emailed, or messaged the company on LinkedIn after the event, from the same activity as GTM Team Activity on Team Bandwidth Management. The estimates for external and internal events coming up use the companies we expect, and how often we followed up after past events with the same goal. For recruiting events, the companies are the ones people work at. ROI compares what we spent with the first-year value of deals that started after we met the company, from Mission Control. Those deals may still be open.</p>`;
  el.querySelectorAll('[data-pick]').forEach((box) => box.addEventListener('change', () => { ui[box.dataset.pick] = box.value; renderEvents(el, { toast }); el.querySelector(`[data-pick="${box.dataset.pick}"]`).focus({ preventScroll: true }); }));
  renderGuests(el.querySelector('[data-guests]'), list, toast);
  el.querySelector('[data-event]').addEventListener('change', (e) => { ui.event = e.target.value; renderEvents(el, { toast }); el.querySelector('[data-event]').focus({ preventScroll: true }); });
  el.querySelector('[data-csv]').addEventListener('click', () => downloadCsv(`companies-met-${isoDate(TODAY)}.csv`, ['Company', 'Met at', 'Date', 'Interest', 'Followed up', 'Owner'],
    shown.map((m) => [m.account.name, m.event.title, isoDate(dateOf(m.event.day)), m.account.stage, m.followed ? 'Yes' : 'Not yet', ownerOf(m.account.name, m.account.owner)])));
}
