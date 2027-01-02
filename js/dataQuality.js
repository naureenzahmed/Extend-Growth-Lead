import { ACCOUNTS, AREAS, CONTACTS, NO_CONTACT, TODAY, isoDate } from './data.js';
import { blue } from './blues.js';
import { history } from './history.js';
import { dayNumber } from './period.js';
import { rng } from './rng.js';
import { downloadCsv } from './shared.js';
import { load, save } from './store.js';

// Data Quality, on Enrichment and Sequencing: the records with something wrong and the emails that bounced, by month or by industry.
// SAMPLE DATA: which records have an issue, since when, and which emails bounced. The emails are the ones in GTM Team Activity.

const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - 11 + i, 1, 12);
  const full = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  return { full, label: !i || !d.getMonth() ? full : full.slice(0, 3), first: dayNumber(isoDate(d)) };
});
const NOW = MONTHS.length - 1;
const UNKNOWN = 'Not known';
const INDUSTRIES = [...AREAS.map((a) => a.name), UNKNOWN];
const BOUNCED = 'Bounced emails';
const BOUNCES = 0.04; // the share of emails that bounce

// The issues that are about a company, apart from the ones without contacts, which Enrichment already lists.
export const COMPANY_ISSUES = {
  duplicate: 'Duplicate companies to merge',
  employees: 'No usable employee count, so it is counted as 1–10',
  owner: 'No HubSpot owner',
  industry: 'No usable industry in any of the sources',
  domain: 'No domain',
  personal: 'Domain is a personal email provider, so it cannot be matched to a company',
};

const ui = { by: 'month', industry: '', month: NOW };

const area = new Map([...ACCOUNTS, ...NO_CONTACT].map((a) => [a.name, a.area]));
const company = (a) => ({ id: a.id, name: a.name, detail: a.domain, industry: a.area });
const contact = (c) => ({ name: c.name, detail: c.company, industry: area.get(c.company) || UNKNOWN });

// The records with an issue now are every nth one. Some of the others had it before and were fixed.
// from is the month it started, and to the month it was fixed in, both counted along MONTHS.
function issueOf(issue, list, every, make, fixed = list.filter((_, i) => i % every)) {
  const r = rng(`quality-months-${issue}`);
  const added = 0.03 + r() * 0.1, solved = 0.03 + r() * 0.1; // the share that is new, and that is fixed, each month
  const since = (month) => month - Math.floor(Math.log(1 - r()) / Math.log(1 - added));
  const now = list.filter((_, i) => i % every === 0).map((x) => ({ ...make(x), from: since(NOW) }));
  const past = Array.from({ length: Math.min(fixed.length, Math.round(now.length * solved * NOW)) }, (_, i) => {
    const to = 1 + Math.floor(r() * NOW);
    return { ...make(fixed[Math.floor((i * fixed.length) / Math.max(1, Math.round(now.length * solved * NOW)))] || fixed[i]), from: since(to - 1), to };
  });
  const all = [...now, ...past];
  const at = (month) => all.filter((x) => x.from <= month && (x.to === undefined || month < x.to));
  const key = Object.keys(COMPANY_ISSUES).find((k) => COMPANY_ISSUES[k] === issue);
  // One fixed under Company Data to Fix, above it, no longer counts this month.
  return { issue, key, now, at: (month) => { const done = key && month === NOW ? fixedOnes() : {}; return at(month).filter((x) => !done[`${key}|${x.id}`]); } };
}

/* ---------- Company data to fix (dataFixes.js) ---------- */
const fixedOnes = () => load().fixedData || {};
export function markFixed(key, id, on) {
  const mem = load(), done = { ...mem.fixedData };
  if (on) done[`${key}|${id}`] = true; else delete done[`${key}|${id}`];
  save({ ...mem, fixedData: done });
}
// Every company with an issue now, and whether it was fixed there.
export function toFix() {
  const done = fixedOnes();
  return issues().filter((x) => x.key).flatMap((x) => x.now.map(({ id }) => ({ key: x.key, id, fixed: Boolean(done[`${x.key}|${id}`]) })));
}

function bounced() {
  const months = MONTHS.map(() => []);
  for (const { account: a, events } of history()) {
    const r = rng(`bounced-${a.name}`);
    for (const e of events) {
      if (e.what !== 'emails' || r() >= BOUNCES) continue;
      const m = MONTHS.findLastIndex((x) => e.day >= x.first);
      const p = a.people[Math.floor(r() * a.people.length)];
      if (m >= 0) months[m].push({ name: p.name, detail: a.name, industry: a.area });
    }
  }
  return { issue: BOUNCED, note: 'Sent in that month', at: (month) => months[month] };
}

let made;
const issues = () => (made ||= [
  bounced(),
  issueOf('Duplicate contacts to merge', CONTACTS, 37, contact),
  issueOf(COMPANY_ISSUES.duplicate, ACCOUNTS, 31, company),
  issueOf('Contact has no job title', CONTACTS, 9, contact),
  issueOf('No contacts associated', NO_CONTACT, 1, company, ACCOUNTS),
  issueOf(COMPANY_ISSUES.employees, ACCOUNTS, 13, company),
  issueOf('Contact’s job title is a placeholder, such as “null” or “other”', CONTACTS, 41, contact),
  issueOf(COMPANY_ISSUES.owner, ACCOUNTS, 47, company),
  issueOf(COMPANY_ISSUES.industry, ACCOUNTS, 89, (a) => ({ ...company(a), industry: UNKNOWN })),
  issueOf(COMPANY_ISSUES.domain, ACCOUNTS, 500, (a) => ({ ...company(a), detail: '' })),
  issueOf(COMPANY_ISSUES.personal, ACCOUNTS, 700, company),
]);

// These are problems, so going down is green and going up is red.
function changeHtml(now, before) {
  if (!before) return now ? '<span class="wp-down">New</span>' : '<span class="dash">0%</span>';
  const pct = Math.round((now / before - 1) * 100);
  return pct ? `<span class="${pct > 0 ? 'wp-down' : 'wp-up'}">${pct > 0 ? '+' : '−'}${Math.abs(pct)}%</span>` : '<span class="dash">0%</span>';
}
const changeText = (now, before) => (before ? `${Math.round((now / before - 1) * 100)}%` : now ? 'New' : '0%');
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);

export function renderDataQuality(el) {
  const monthly = ui.by === 'month';
  const columns = monthly ? MONTHS.map((m, i) => ({ label: m.label, name: m.full, month: i, industry: ui.industry }))
    : [...INDUSTRIES.map((x) => ({ label: x, name: x, month: ui.month, industry: x })), { label: 'Total', name: 'all industries', month: ui.month, industry: '', total: true }];
  const inCell = (x, c) => x.at(c.month).filter((rec) => !c.industry || rec.industry === c.industry);
  const rows = issues().map((x) => ({ ...x, counts: columns.map((c) => inCell(x, c).length) }));
  const options = (list, now) => list.map(([v, name]) => `<option value="${v}" ${String(now) === String(v) ? 'selected' : ''}>${name}</option>`).join('');
  const shade = (n, counts, c) => {
    if (monthly || c.total || !n) return '';
    const { bg, text } = blue(n / Math.max(...counts.slice(0, -1)));
    return ` style="background:${bg};color:${text}"`;
  };

  el.innerHTML = `
    <div class="q-top">
      <div><span id="dq-by">Split by</span>
        <div class="seg small" role="group" aria-labelledby="dq-by">${[['month', 'Month'], ['industry', 'Industry']].map(([k, name]) => `<button type="button" data-by="${k}" aria-pressed="${ui.by === k}" class="${ui.by === k ? 'on' : ''}">${name}</button>`).join('')}</div></div>
      ${monthly ? `<label><span>Industry</span><select class="select small-sq" data-dq="industry">${options([['', 'All industries'], ...INDUSTRIES.map((x) => [x, x])], ui.industry)}</select></label>`
    : `<label><span>Month</span><select class="select small-sq" data-dq="month">${options(MONTHS.map((m, i) => [i, m.full]).reverse(), ui.month)}</select></label>`}
      <button class="btn" type="button" data-dq-csv>Export CSV</button>
    </div>
    <div class="table-wrap">
      <table class="data dq-table ad-quality">
        <thead><tr><th>Issue</th>${columns.map((c) => `<th class="r">${c.label}</th>`).join('')}${monthly ? '<th class="r">Change from past month</th>' : ''}</tr></thead>
        <tbody>${rows.map((x, i) => `<tr><td>${x.issue}${x.note ? ` <span class="muted small">${x.note}</span>` : ''}</td>${x.counts.map((n, k) => `<td class="r"${shade(n, x.counts, columns[k])}>${n ? `<button class="record-btn" type="button" data-cell="${i}|${k}" aria-label="${x.issue}, ${columns[k].name}: ${n}. Download them">${n.toLocaleString('en-US')}</button>` : '<span class="dash">0</span>'}</td>`).join('')}${monthly ? `<td class="r">${changeHtml(x.counts[NOW], x.counts[NOW - 1])}</td>` : ''}</tr>`).join('')}</tbody>
      </table>
    </div>
    <p class="mx-foot">Sample data. Click a number to download the records in it. Bounced emails are the ones that bounced in that month, out of the email sequences in GTM Team Activity on Team Bandwidth Management. Every other row is how many records had the issue at the end of the month, so one that is not fixed counts in every month. A duplicate is a contact or company saved more than once in HubSpot, and each one counts until it is merged. ${MONTHS[NOW].full} is up to today. ${monthly ? 'Green means fewer than the month before, and red means more.' : 'A darker blue is a higher number in its row.'} “${UNKNOWN}” is for companies without a usable industry.</p>`;

  const redraw = (focus) => { renderDataQuality(el); el.querySelector(focus)?.focus({ preventScroll: true }); };
  el.querySelectorAll('[data-by]').forEach((b) => b.addEventListener('click', () => { ui.by = b.dataset.by; redraw(`[data-by="${ui.by}"]`); }));
  el.querySelectorAll('[data-dq]').forEach((s) => s.addEventListener('change', () => { const k = s.dataset.dq; ui[k] = k === 'month' ? Number(s.value) : s.value; redraw(`[data-dq="${k}"]`); }));
  el.querySelectorAll('[data-cell]').forEach((b) => b.addEventListener('click', () => {
    const [i, k] = b.dataset.cell.split('|').map(Number);
    const c = columns[k];
    downloadCsv(`${slug(rows[i].issue)}-${slug(MONTHS[c.month].full)}${c.industry ? `-${slug(c.industry)}` : ''}.csv`, ['Record', 'Detail', 'Industry', 'Month'], inCell(rows[i], c).map((x) => [x.name, x.detail, x.industry, MONTHS[c.month].full]));
  }));
  el.querySelector('[data-dq-csv]').addEventListener('click', () => downloadCsv(`data-quality-by-${ui.by}-${slug(monthly ? ui.industry || 'all industries' : MONTHS[ui.month].full)}.csv`,
    ['Issue', ...columns.map((c) => (monthly ? c.name : c.label)), ...(monthly ? ['Change from past month'] : [])], rows.map((x) => [x.issue, ...x.counts, ...(monthly ? [changeText(x.counts[NOW], x.counts[NOW - 1])] : [])])));
}
