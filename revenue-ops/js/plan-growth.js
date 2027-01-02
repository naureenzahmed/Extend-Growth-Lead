// How each pricing plan's revenue grows: the lines under the Revenue graph, and the pop-up behind the growth column in
// Forecast by pricing plan. A month's revenue is what the workspaces open by then cost, so the plans always add up to the graph.
import { PLANS } from './assumptions.js';
import { PLAN_NAMES } from './customer-list.js';
import { shareOut } from './customer-workspaces.js';
import { RECORDS } from './workspaces-data.js';
import { money, monthlyRevenue, niceMax, rangeText, revenueBetween } from './forecasting.js';
import { openPopup } from './popup.js';

// Told apart by colour-blind readers too, together with the names at the ends of the lines.
const COLORS = { payg: '#d9711e', growth: '#2f8f62', enterprise: '#7b3fa0' };
const full = (v) => '$' + v.toLocaleString('en-US');
const monthName = (m, style = 'short', year) => new Date(m.year, m.month, 1).toLocaleDateString('en-US', { month: style, year });
export const growthText = (g) => (g === null ? 'New' : `${g > 0 ? '+' : g < 0 ? '−' : ''}${Math.abs(g * 100).toFixed(1)}%`);

// What each plan brings in a month, for every month so far: [{ year, month, payg, growth, enterprise, all }].
const MONTHS = monthlyRevenue().map(({ year, month }) => {
  const end = new Date(year, month + 1, 1);
  const out = { year, month, all: 0, ...Object.fromEntries(PLANS.map((p) => [p, 0])) };
  for (const w of RECORDS) if (w.opened < end) { out[PLANS.find((p) => PLAN_NAMES[p] === w.plan)] += w.price; out.all += w.price; }
  return out;
});
const at = (year, month) => MONTHS.find((m) => m.year === year && m.month === month);

// The last 12 months of a plan, or of all of them, each with its growth from the month before.
const yearOf = (plan) => MONTHS.map((m, i) => {
  const before = MONTHS[i - 1]?.[plan];
  return { ...m, revenue: m[plan], growth: before ? m[plan] / before - 1 : null };
}).slice(-12);
export const latestGrowth = (plan) => yearOf(plan).at(-1).growth;
export const latestMonths = () => MONTHS.slice(-2).reverse().map((m) => monthName(m)).join(' from ');

/* ---------- Both charts ---------- */
const axisHtml = (ticks, y, text, padL, right) => ticks.map((t) => `<line class="grid" x1="${padL}" x2="${right}" y1="${y(t)}" y2="${y(t)}"/><text class="axis" x="${padL - 8}" y="${y(t) + 4}" text-anchor="end">${text(t)}</text>`).join('');

// Draws a chart at the width it is shown at, again whenever that changes, with a box of details for the column pointed at.
function live(wrap, svg, tipHtml) {
  wrap.innerHTML = '<div class="pg-svg"></div><div class="tip" hidden></div>';
  const box = wrap.firstElementChild, tip = wrap.lastElementChild;
  let width = 0;
  const hide = () => { tip.hidden = true; box.querySelectorAll('.col.on').forEach((c) => c.classList.remove('on')); };
  const draw = () => { const w = Math.floor(wrap.clientWidth); if (w && w !== width) { width = w; hide(); box.innerHTML = svg(w); } };
  const show = (g) => {
    hide();
    g.classList.add('on');
    tip.innerHTML = tipHtml(Number(g.dataset.i));
    tip.hidden = false;
    // Beside the column, on the side with more room. Rects are in zoomed pixels and styles are not, so undo the site zoom.
    const r = g.querySelector('.hit').getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    const scale = wr.width / wrap.offsetWidth || 1;
    const mid = (r.left - wr.left + r.width / 2) / scale;
    const left = mid > wrap.offsetWidth / 2 ? mid - tip.offsetWidth - 14 : mid + 14;
    tip.style.left = `${Math.max(0, Math.min(left, wrap.offsetWidth - tip.offsetWidth))}px`;
  };
  const point = (e) => { const g = e.target.closest('.col'); if (g) show(g); else hide(); };
  wrap.onmouseover = point;
  wrap.onclick = point;
  wrap.onmouseleave = hide;
  draw();
  const seen = new ResizeObserver(() => { if (wrap.isConnected) draw(); else seen.disconnect(); });
  seen.observe(wrap);
}

/* ---------- Revenue: one line per plan ---------- */
export const planLinesHtml = `
      <div class="pg-lines">
        <h3>Revenue Growth by Pricing Plan</h3>
        <p class="sub">The actual revenue above, split between the three plans, for the same period</p>
        <div class="chart-wrap pg-wrap"></div>
        <div class="legend">${PLANS.map((p) => `<span><i class="pg-key" style="background:${COLORS[p]}"></i>${PLAN_NAMES[p]}</span>`).join('')}</div>
      </div>`;

// The actual revenue of one column of the graph, split by what each plan had open in those months.
function split(col, now) {
  const parts = Object.fromEntries(PLANS.map((p) => [p, 0]));
  let [from] = col.range;
  const to = col.range[1];
  while (from <= to) {
    const [y, m] = from.split('-').map(Number);
    const last = `${from.slice(0, 8)}${new Date(y, m, 0).getDate()}`;
    const month = at(y, m - 1);
    const { actual } = revenueBetween([from, last < to ? last : to], now);
    if (month?.all) for (const p of PLANS) parts[p] += (actual * month[p]) / month.all;
    from = `${m === 12 ? y + 1 : y}-${String((m % 12) + 1).padStart(2, '0')}-01`;
  }
  const whole = col.actual ? shareOut(col.actual, PLANS.map((p) => parts[p])) : PLANS.map(() => 0);
  return Object.fromEntries(PLANS.map((p, i) => [p, whole[i]]));
}

export function drawPlanLines(root, { per, cols, now }) {
  const wrap = root.querySelector('.pg-lines .pg-wrap');
  if (!wrap) return;
  const data = cols.map((c) => split(c, now));
  const n = data.length;
  const svg = (W) => {
    const H = W < 480 ? 220 : 260, padL = 50, padT = 12, padB = 28;
    const max = niceMax(Math.max(1, ...data.flatMap((d) => PLANS.map((p) => d[p]))));
    const y = (v) => padT + (H - padT - padB) * (1 - v / max);
    const ends = PLANS.map((p) => y(data[n - 1][p])).sort((a, b) => a - b);
    const named = W >= 700 && ends.every((v, i) => !i || v - ends[i - 1] >= 16); // otherwise only in the legend
    const right = W - (named ? 110 : 4);
    const slot = (right - padL) / n;
    const x = (i) => padL + slot * (i + 0.5);
    const every = Math.ceil((per === 'Month' ? 30 : 46) / slot);
    const label = (c) => (per === 'Month' && slot < 60 ? c.label.slice(0, 3) : c.label);
    return `
    <svg class="rev-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Revenue by ${per.toLowerCase()} for each pricing plan">
      ${axisHtml([0, 0.25, 0.5, 0.75, 1].map((t) => t * max), y, money, padL, right)}
      ${PLANS.map((p) => `<path class="pg-line" stroke="${COLORS[p]}" d="${data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d[p])}`).join(' ')}"/>${named || n === 1 ? `<circle cx="${x(n - 1)}" cy="${y(data[n - 1][p])}" r="4" fill="${COLORS[p]}"/>` : ''}${named ? `<text class="pg-name" x="${x(n - 1) + 12}" y="${y(data[n - 1][p]) + 4}">${PLAN_NAMES[p]}</text>` : ''}`).join('')}
      ${cols.map((c, i) => `<g class="col" data-i="${i}">
        <rect class="hit" x="${x(i) - slot / 2}" y="${padT}" width="${slot}" height="${H - padT - padB}"/>
        <line class="pg-at" x1="${x(i)}" x2="${x(i)}" y1="${padT}" y2="${H - padB}"/>
        ${PLANS.map((p) => `<circle class="pg-dot" cx="${x(i)}" cy="${y(data[i][p])}" r="4.5" fill="${COLORS[p]}"/>`).join('')}
        <text class="axis" x="${x(i)}" y="${H - 8}" text-anchor="middle">${i % every ? '' : label(c)}</text></g>`).join('')}
    </svg>`;
  };
  live(wrap, svg, (i) => `
      <strong>${per === 'Year' ? cols[i].label : rangeText(cols[i].range)}${cols[i].current ? ' · so far' : ''}</strong>
      ${[...PLANS].reverse().map((p) => `<div><i class="pg-key" style="background:${COLORS[p]}"></i>${PLAN_NAMES[p]} <b>${full(data[i][p])}</b></div>`).join('')}
      <div class="muted">Total <b>${full(cols[i].actual)}</b></div>`);
}

/* ---------- The pop-up: growth from month to month over the year ---------- */
export function openPlanGrowth(plan) {
  const list = yearOf(plan);
  const color = COLORS[plan] || 'var(--actual)';
  const known = list.filter((m) => m.growth !== null);
  const top = known.reduce((a, b) => (b.growth > a.growth ? b : a), known[0]);
  const name = PLAN_NAMES[plan] || 'All plans';
  const lastGrowth = list.at(-1);
  openPopup({
    title: "Growth month over month",
    sub: `${name}: ${growthText(lastGrowth.growth)} in ${monthName(lastGrowth, 'long')}, from ${full(MONTHS.at(-2)[plan])} to ${full(lastGrowth.revenue)} a month`,
    body: `
      <div class="chart-wrap pg-wrap" data-growth></div>
      <table class="us-table">
        <thead><tr><th scope="col">Month</th><th scope="col" class="num">Revenue that month</th><th scope="col" class="num">Growth from the month before</th></tr></thead>
        <tbody>${[...list].reverse().map((m) => `<tr><td>${monthName(m, 'long', 'numeric')}</td><td class="num">${full(m.revenue)}</td><td class="num">${growthText(m.growth)}</td></tr>`).join('')}</tbody>
      </table>`,
    note: 'Sample data. The last 12 months, with the current month counting the workspaces opened so far.',
  });
  const max = niceMax(Math.max(0.01, ...known.map((m) => m.growth)));
  const svg = (W) => {
    const H = 240, padL = 50, padT = 24, padB = 28, right = W - 4;
    const y = (v) => padT + (H - padT - padB) * (1 - v / max);
    const slot = (right - padL) / list.length, w = Math.min(24, slot * 0.6);
    return `
    <svg class="rev-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${name}, growth from the month before, over the last 12 months">
      ${axisHtml([0, 0.25, 0.5, 0.75, 1].map((t) => t * max), y, (t) => `${Number((t * 100).toFixed(1))}%`, padL, right)}
      ${list.map((m, i) => {
        const cx = padL + slot * (i + 0.5), h = y(0) - y(Math.max(0, m.growth || 0)), r = Math.min(4, h / 2);
        return `<g class="col" data-i="${i}"><rect class="hit" x="${cx - slot / 2}" y="${padT}" width="${slot}" height="${H - padT - padB}"/>
        ${h > 0 ? `<path fill="${color}" d="M${cx - w / 2},${y(0)} v${r - h} q0,${-r} ${r},${-r} h${w - 2 * r} q${r},0 ${r},${r} v${h - r} Z"/>` : ''}
        ${m === top || i === list.length - 1 ? `<text class="pg-name" x="${cx}" y="${y(0) - h - 7}" text-anchor="middle">${growthText(m.growth)}</text>` : ''}
        <text class="axis" x="${cx}" y="${H - 8}" text-anchor="middle">${monthName(m).slice(0, slot < 30 ? 1 : 3)}</text></g>`;
      }).join('')}
    </svg>`;
  };
  live([...document.querySelectorAll('[data-growth]')].at(-1), svg, (i) => `<strong>${monthName(list[i], 'long', 'numeric')}</strong><div>Growth <b>${growthText(list[i].growth)}</b></div><div>Revenue <b>${full(list[i].revenue)}</b></div>`);
}
