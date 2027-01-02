import { TODAY, fmtDate, isoDate } from './data.js';
import { dayNumber } from './period.js';
import { emailsStarted } from './history.js';
import { rng } from './rng.js';
import { blue } from './blues.js';
import { ACCOUNT_OWNERS, GTM_LEADS, TEAM as PEOPLE, aeOf } from './team.js';
import { load, save } from './store.js';
import { openRun, localIso, fromIso } from './queueDialogs.js';
import { goToDeals } from './mission.js';

// Sequencing: who is sending this week, how that has moved, and each rep's weekly run.
// Every figure is generated sample data until HubSpot and LinkedIn Sales Navigator are connected.

// The owners first, as in GTM Team Activity, each with everything sent for their accounts (from), then the SDR.
const TEAM = [
  ...ACCOUNT_OWNERS.map((name) => {
    const from = PEOPLE.filter((p) => aeOf(p.name) === name);
    return { name, from, on: from.some((p) => p.on), noLinkedin: from.every((p) => p.noLinkedin) };
  }),
  ...PEOPLE.filter((p) => !GTM_LEADS.includes(p.name)),
];
const UNASSIGNED = { name: 'Unassigned', email: 0.4, linkedin: 0, unassigned: true };
const EVERYONE = [...TEAM, UNASSIGNED];

const METRICS = {
  email: 'Email sequences started',
  sent: 'LinkedIn requests sent',
  accepted: 'LinkedIn requests accepted',
  replies: 'LinkedIn replies',
  would: 'Weekly run: would send',
  pulled: 'Weekly run: pulled by the rep',
};
// The most each rep's run sends in a working day, and the working days in a week.
const EMAIL_CAP = 15;
const LINKEDIN_CAP = 15;
const WORKDAYS = 5;
const listSize = (r) => EMAIL_CAP + (r.noLinkedin ? 0 : LINKEDIN_CAP);

/* ---------- Sample activity, one record per rep per working day ---------- */
const day = (y, m, d) => new Date(y, m, d, 12);
const addDays = (d, n) => day(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
const START = day(TODAY.getFullYear() - 1, 0, 1);
const RUN_LIVE = addDays(TODAY, -22);

const activityOf = (rep) => {
  const r = rng(`sequencing-${rep.name}`);
  const days = [];
  let busy = [1, 1];
  for (let d = START; d <= TODAY; d = addDays(d, 1)) {
    // Each week a rep is somewhere between idle and flat out, on each channel separately.
    if (d.getDay() === 1) busy = [0, 1].map(() => (r() < 0.25 ? 0 : 0.4 + r() * 1.2));
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    const email = Math.round(rep.email * busy[0] * r());
    const sent = Math.round(rep.linkedin * busy[1] * (0.5 + r()));
    const accepted = Math.round(sent * (0.12 + r() * 0.22));
    const replies = Math.round(accepted * r() * 0.5);
    const would = rep.on && d >= RUN_LIVE ? listSize(rep) : 0;
    const pulled = would ? Math.floor(r() * 6) : 0;
    days.push({ d, email, sent, accepted, replies, would, pulled });
  }
  return days;
};
const ACTIVITY = new Map(EVERYONE.map((rep) => [rep, rep.from ? rep.from.flatMap(activityOf) : activityOf(rep)]));

// Total of one measure for some reps, from one day up to but not including another. An owner's email
// sequences are the ones in GTM Team Activity, so both pages always show the same.
function total(reps, metric, from, to) {
  const [first, end] = [from, to].map((d) => dayNumber(isoDate(d)));
  return reps.reduce((n, rep) => {
    const started = metric === 'email' && rep.from?.flatMap((p) => emailsStarted().get(p.name));
    return n + (started ? started.filter((d) => d >= first && d < end).length
      : ACTIVITY.get(rep).reduce((m, x) => (x.d >= from && x.d < to ? m + x[metric] : m), 0));
  }, 0);
}

/* ---------- Weeks, months and quarters ---------- */
const short = (d) => d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
const UNITS = {
  week: {
    label: 'Week',
    periods: () => Array.from({ length: 12 }, (_, i) => addDays(monday(TODAY), (i - 11) * 7))
      .map((from) => ({ from, to: addDays(from, 7), label: short(from), full: `Week of ${short(from)}` })),
  },
  month: {
    label: 'Month',
    periods: () => Array.from({ length: 12 }, (_, i) => day(TODAY.getFullYear(), TODAY.getMonth() - 11 + i, 1))
      .map((from) => ({ from, to: day(from.getFullYear(), from.getMonth() + 1, 1), label: from.toLocaleDateString('en-US', { month: 'short' }), full: from.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) })),
  },
  quarter: {
    label: 'Quarter',
    periods: () => [3, 2, 1, 0].map((ago) => day(TODAY.getFullYear(), (Math.floor(TODAY.getMonth() / 3) - ago) * 3, 1)).map((from) => {
      const name = `Q${from.getMonth() / 3 + 1}`;
      return { from, to: day(from.getFullYear(), from.getMonth() + 3, 1), label: name, full: `${name} ${from.getFullYear()}` };
    }),
  },
};

const ui = { unit: 'week', metric: 'email' };
const num = (n) => n.toLocaleString('en-US');
const asOf = TODAY.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export function renderSequencing(el, { toast }) {
  el.innerHTML = `
    <div class="sq-top">
      <p class="lede">Who’s sending sequences this week, and what each rep’s weekly run will send next</p>
      <p class="sq-sample"><span class="chip dashed">Sample data</span> These numbers are made up and are not anyone’s real activity.</p>
    </div>
    <h3 class="h2 sq-h">This Week</h3>
    <div class="sq-two">${emailCard()}${linkedinCard()}</div>
    <div data-over-time></div>
    <div class="sq-head"><h3 class="h2">Weekly Run</h3></div>
    <div class="sq-runs"></div>`;
  drawOverTime(el.querySelector('[data-over-time]'));
  const runs = el.querySelector('.sq-runs');
  const drawRuns = () => { const mem = load(); runs.innerHTML = TEAM.map((r, i) => runRow(r, i, isOn(r, mem))).join(''); };
  runs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-run]');
    if (b) openRepRun(TEAM[b.dataset.run], { toast, drawRuns });
  });
  drawRuns();
}

/* ---------- This week ---------- */
const tomorrow = addDays(TODAY, 1);
const thisWeek = monday(TODAY);
const lastWeek = addDays(thisWeek, -7);
const email7 = (reps) => total(reps, 'email', addDays(tomorrow, -7), tomorrow);
const linkedinLast = (reps, metric = 'sent') => total(reps, metric, lastWeek, thisWeek);

// A darker blue is a higher number, and 0 has no color.
const shade = (v, max) => { const { bg, text } = blue(v / max); return v ? ` style="background:${bg};color:${text}"` : ''; };

// Each rep by day, the busiest rep first. A weekend day shows only when something happened on it.
function dayHeat(metric, from, label) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i)).filter((d) => d.getDay() % 6 || total(TEAM, metric, d, addDays(d, 1)));
  const rows = TEAM.map((r) => ({ name: r.name, values: days.map((d) => total([r], metric, d, addDays(d, 1))), all: total([r], metric, from, addDays(from, 7)) }))
    .sort((a, b) => b.all - a.all || a.name.localeCompare(b.name));
  const max = Math.max(1, ...rows.flatMap((r) => r.values));
  const dayName = (d) => `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${d.getDate()}`;
  return `
    <div class="sq-scroll" tabindex="0" role="region" aria-label="${label}">
      <table class="sq-reps sq-days">
        <thead><tr><th>Rep</th>${days.map((d) => `<th class="r">${dayName(d)}</th>`).join('')}<th class="r">Total</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><th scope="row">${r.name}</th>${r.values.map((v) => `<td class="r ${v ? '' : 'zero'}"${shade(v, max)}>${num(v)}</td>`).join('')}<td class="r sq-all">${num(r.all)}</td></tr>`).join('')}</tbody>
      </table>
    </div>`;
}

function emailCard() {
  const n = email7(TEAM);
  const usual = Math.round(total(TEAM, 'email', addDays(tomorrow, -35), addDays(tomorrow, -7)) / 4);
  const diff = n - usual;
  const compare = diff === 0
    ? `The same as an average week in the four before (${usual})`
    : `<b class="${diff > 0 ? 'up' : 'down'}">${num(Math.abs(diff))} ${diff > 0 ? 'more' : 'fewer'}</b> than an average week in the four before (${usual})`;
  // Sample assumption: a sequence runs for six weeks.
  const running = total(TEAM, 'email', addDays(tomorrow, -42), tomorrow);
  return `
    <section class="sq-card">
      <h4>Email <span>HubSpot sequences</span></h4>
      <p class="sq-big"><b>${num(n)}</b> sequences started in the last 7 days</p>
      <p class="sq-line">${compare} <span>· ${num(running)} contacts in a sequence now</span></p>
      ${dayHeat('email', addDays(tomorrow, -7), 'Email sequences started by rep and day')}
      <p class="sq-foot">Contacts each rep owns, whoever started the sequence. A darker blue is a higher number. As of ${asOf}.</p>
    </section>`;
}

function linkedinCard() {
  const sent = linkedinLast(TEAM);
  const pct = sent ? Math.round((linkedinLast(TEAM, 'accepted') / sent) * 100) : 0;
  return `
    <section class="sq-card">
      <h4>LinkedIn <span>Sales Navigator, by sender account</span></h4>
      <p class="sq-big"><b>${num(sent)}</b> connection requests last week</p>
      <p class="sq-line">${pct}% accepted · ${num(linkedinLast(TEAM, 'replies'))} replies <span>· ${num(total(TEAM, 'sent', thisWeek, tomorrow))} so far this week</span></p>
      ${dayHeat('sent', lastWeek, 'LinkedIn requests sent by rep and day')}
      <p class="sq-foot">Each rep’s LinkedIn account across all their sequences, refreshed nightly. A darker blue is a higher number. As of ${asOf}.</p>
    </section>`;
}

/* ---------- Over time ---------- */
function drawOverTime(el) {
  const periods = UNITS[ui.unit].periods();
  el.innerHTML = `
    <div class="sq-head">
      <h3 class="h2">Over Time</h3>
      <div class="seg small" role="group" aria-label="Group by">
        ${Object.entries(UNITS).map(([k, u]) => `<button type="button" data-unit="${k}" class="${k === ui.unit ? 'on' : ''}" aria-pressed="${k === ui.unit}">${u.label}</button>`).join('')}
      </div>
    </div>
    <section class="sq-card sq-table">
      <label class="sq-show">Show
        <select class="select small-sq" data-metric>${Object.entries(METRICS).map(([k, l]) => `<option value="${k}" ${k === ui.metric ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <span>by rep, ${ui.unit} by ${ui.unit}</span></label>
      ${repTable(periods)}
      <p class="sq-foot">* Still in progress, so this will grow. A darker blue is a higher number.</p>
    </section>`;

  el.querySelectorAll('[data-unit]').forEach((b) => b.addEventListener('click', () => {
    ui.unit = b.dataset.unit;
    drawOverTime(el);
    el.querySelector(`[data-unit="${ui.unit}"]`).focus();
  }));
  el.querySelector('[data-metric]').addEventListener('change', (e) => {
    ui.metric = e.target.value;
    drawOverTime(el);
    el.querySelector('[data-metric]').focus();
  });
}

function repTable(periods) {
  const rows = EVERYONE.map((r) => ({ r, values: periods.map((p) => total([r], ui.metric, p.from, p.to)) }));
  const open = (p) => p.to > TODAY;
  const max = Math.max(1, ...rows.flatMap((r) => r.values));
  return `
    <div class="sq-scroll" tabindex="0" role="region" aria-label="${METRICS[ui.metric]} by rep">
      <table class="sq-reps">
        <thead><tr><th>Rep</th>${periods.map((p) => `<th class="r">${p.full}${open(p) ? '*' : ''}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(({ r, values }) => `<tr><th scope="row">${r.name}</th>
            ${values.map((v) => `<td class="r ${v ? '' : 'zero'}"${shade(v, max)}>${num(v)}</td>`).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">Team</th>${periods.map((p, i) => `<td class="r">${num(rows.reduce((n, x) => n + x.values[i], 0))}</td>`).join('')}</tr></tfoot>
      </table>
    </div>`;
}

/* ---------- Weekly run ---------- */
const initials = (name) => name.replace(/\(.*?\)/g, '').trim().split(/\s+/).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('');

// What this browser kept for a rep, or for a GTM associate they work with from before the owners were shown here.
const saved = (kept, r) => [r, ...(r.from || [])].map((p) => kept?.[p.name]).find((x) => x !== undefined);
// Whether a rep's weekly run is on. A switch made on the page is kept in this browser.
const isOn = (r, mem) => saved(mem.runOn, r) ?? Boolean(r.on);

function runRow(r, i, on) {
  return `
    <div class="sq-run ${on ? 'on' : ''}">
      <span class="sq-avatar" aria-hidden="true">${initials(r.name)}</span>
      <div class="sq-who"><button type="button" data-run="${i}" aria-haspopup="dialog">${r.name}</button><span><em>${on ? 'On' : 'Off'}</em>${r.noLinkedin ? ' Email only: no LinkedIn sender' : ''}</span></div>
      <div class="sq-fact"><span>Email, 7 days</span><b>${num(email7([r]))}</b></div>
      <div class="sq-fact"><span>LinkedIn, last week</span><b>${num(linkedinLast([r]))}</b></div>
      <div class="sq-fact"><span>Next week’s list</span><b>${on ? `${listSize(r) * WORKDAYS} people` : 'Off'}</b></div>
      <span class="sq-cap">${EMAIL_CAP * WORKDAYS} email${r.noLinkedin ? '' : ` · ${LINKEDIN_CAP * WORKDAYS} LinkedIn`} a week</span>
    </div>`;
}

// The pop-up behind each row. What was enrolled is kept in this browser, like on Mission Control.
// Enrolling people or going on to their accounts turns the weekly run on.
function openRepRun(r, { toast, drawRuns }) {
  const mem = load();
  const turn = (on) => {
    mem.runOn = { ...mem.runOn, [r.name]: on };
    save(mem);
    drawRuns();
  };
  const channel = (key, sent, cap) => {
    const on = saved(mem.runs, r)?.[key];
    return { sent: num(sent), cap: cap * WORKDAYS, last: on ? `last enrolled ${fmtDate(fromIso(on))}` : '' };
  };
  openRun({
    name: r.name,
    on: isOn(r, mem),
    list: listSize(r) * WORKDAYS,
    email: channel('email', email7([r]), EMAIL_CAP),
    linkedin: r.noLinkedin ? null : channel('linkedin', linkedinLast([r]), LINKEDIN_CAP),
  }, {
    onDeals: () => { turn(true); goToDeals(); },
    onSwitch: (on) => { turn(on); openRepRun(r, { toast, drawRuns }); },
    onEnroll: (key, campaign) => {
      mem.runs = { ...mem.runs, [r.name]: { ...saved(mem.runs, r), [key]: localIso(new Date()) } };
      turn(true);
      toast(`People enrolled in ${campaign}${key === 'email' ? ` for ${r.name}` : ''} (sample data, not sent to HubSpot)`);
    },
  });
}
