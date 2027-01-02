// The charts on Deal Process and Logs of Tests and on Team Bandwidth Management. Each one is drawn in the element it is given.

// Draws a chart as wide as the space it has, and again when that changes, so its text is always the size of the text around it.
function fit(host, draw) {
  host.draw = () => { host.drawnAt = host.offsetWidth; draw(Math.max(240, host.drawnAt)); };
  if (!host.watcher) {
    host.watcher = new ResizeObserver(() => { if (host.offsetWidth && Math.abs(host.offsetWidth - host.drawnAt) > 1) host.draw(); });
    host.watcher.observe(host);
  }
  host.draw();
}
const BAR_HEIGHT = 320;
// A label under a bar. The year goes on its own line, so the bars can be close together.
const under = (label, x, y) => { const [, name, year] = label.match(/^(.*?),? (\d{4})$/) || [0, label, '']; return `<text x="${x}" y="${y}" text-anchor="middle" class="pf-axis">${name}${year ? `<tspan x="${x}" dy="16">${year}</tspan>` : ''}</text>`; };

// Stacked bars, one segment per rep in the color colorOf gives them, total on top; 2px surface gap between segments.
export function stackedBars(host, cols, reps, label, colorOf) {
  fit(host, (W) => stackedBarsAt(W, host, cols, reps, label, colorOf));
}
function stackedBarsAt(W, host, cols, reps, label, colorOf) {
  const H = BAR_HEIGHT, L = 40, R = 4, T = 26, B = 44;
  const totals = cols.map((c) => c.values.reduce((a, b) => a + b, 0));
  const max = Math.max(1, ...totals);
  const slot = (W - L - R) / cols.length;
  const bw = Math.min(46, slot * 0.6);
  const every = Math.ceil(52 / slot); // how many bars share a label, so they never touch
  const y = (v) => T + (1 - v / max) * (H - T - B);
  const ticks = [0, Math.ceil(max / 2), max].filter((v, i, a) => a.indexOf(v) === i);
  host.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
      ${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="pf-grid-line"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" class="pf-axis">${t}</text>`).join('')}
      ${cols.map((c, i) => {
        const cx = L + slot * i + slot / 2;
        let base = H - B;
        const segs = c.values.map((v, k) => {
          if (!v) return '';
          const h = (v / max) * (H - T - B);
          const top = base - h;
          const seg = `<rect x="${cx - bw / 2}" y="${top + 1}" width="${bw}" height="${Math.max(0, h - 2)}" rx="3" fill="${colorOf(reps[k])}"><title>${reps[k]}: ${v}</title></rect>`;
          base = top;
          return seg;
        }).join('');
        return `<g>${segs}
          ${totals[i] ? `<text x="${cx}" y="${y(totals[i]) - 8}" text-anchor="middle" class="pf-bar-val">${totals[i]}</text>` : ''}
          ${i % every ? '' : under(c.label, cx, H - 24)}</g>`;
      }).join('')}
    </svg>
    <div class="pf-legend">${reps.map((r) => `<span><i style="background:${colorOf(r)}"></i>${r}</span>`).join('')}</div>`;
}

// One series: a 2px line, min and max on the y axis, first and last day on the x axis,
// a dot on today's value, and a crosshair with the value on hover.
export function lineChart(host, values, labels, fmt, muted = false) {
  fit(host, (W) => lineChartAt(W, host, values, labels, fmt, muted));
}
function lineChartAt(W, host, values, labels, fmt, muted) {
  const H = 170, L = 46, R = 10, T = 10, B = 24;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const x = (i) => L + (values.length > 1 ? i / (values.length - 1) : 0.5) * (W - L - R);
  const y = (v) => T + (1 - (v - min) / span) * (H - T - B);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = values.length - 1;
  const stroke = muted ? 'var(--faint)' : 'var(--ink)';

  host.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="From ${fmt(values[0])} on ${labels[0]} to ${fmt(values[last])} on ${labels[last]}">
      <line x1="${L}" x2="${W - R}" y1="${y(max)}" y2="${y(max)}" class="pf-grid-line"/>
      <line x1="${L}" x2="${W - R}" y1="${y(min)}" y2="${y(min)}" class="pf-grid-line"/>
      <text x="${L - 8}" y="${y(max) + 4}" text-anchor="end" class="pf-axis">${fmt(max)}</text>
      <text x="${L - 8}" y="${y(min) + 4}" text-anchor="end" class="pf-axis">${fmt(min)}</text>
      <text x="${L}" y="${H - 4}" class="pf-axis">${labels[0]}</text>
      <text x="${W - R}" y="${H - 4}" text-anchor="end" class="pf-axis">${labels[last]}</text>
      <polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
      <circle cx="${x(last)}" cy="${y(values[last])}" r="4" fill="${stroke}" stroke="var(--card)" stroke-width="2"/>
      <g class="pf-hover" visibility="hidden">
        <line class="pf-cross" y1="${T}" y2="${H - B}"/>
        <circle r="4" fill="${stroke}" stroke="var(--card)" stroke-width="2"/>
      </g>
      <rect x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent" class="pf-hit"/>
    </svg>
    <div class="pf-tip" hidden></div>`;

  const svg = host.querySelector('svg');
  const g = host.querySelector('.pf-hover');
  const tip = host.querySelector('.pf-tip');
  const show = (clientX) => {
    const box = svg.getBoundingClientRect();
    const sx = ((clientX - box.left) / box.width) * W;
    const i = Math.max(0, Math.min(last, Math.round(((sx - L) / (W - L - R)) * last)));
    g.setAttribute('visibility', 'visible');
    g.querySelector('line').setAttribute('x1', x(i));
    g.querySelector('line').setAttribute('x2', x(i));
    g.querySelector('circle').setAttribute('cx', x(i));
    g.querySelector('circle').setAttribute('cy', y(values[i]));
    tip.hidden = false;
    tip.innerHTML = `<span>${labels[i]}</span> <b>${fmt(values[i])}</b>`;
    const px = (x(i) / W) * box.width;
    tip.style.left = `${Math.min(Math.max(px, 50), box.width - 50)}px`;
  };
  const hide = () => { g.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  const hit = host.querySelector('.pf-hit');
  hit.addEventListener('pointermove', (e) => show(e.clientX));
  hit.addEventListener('pointerleave', hide);
}

// Stacked monthly bars: one band per series, total on top, 2px surface gap between bands,
// legend below, and each band clickable.
export function bandChart(host, cols, series, label, onBand) {
  fit(host, (W) => bandChartAt(W, host, cols, series, label, onBand));
}
function bandChartAt(W, host, cols, series, label, onBand) {
  const H = BAR_HEIGHT, L = 20, R = 4, T = 26, B = 44;
  const totals = cols.map((c) => c.values.reduce((a, b) => a + b, 0));
  const max = Math.max(1, ...totals);
  const slot = (W - L - R) / cols.length;
  const bw = Math.min(54, slot * 0.62);
  // Every other label when two next to each other would touch.
  const wide = (label) => Math.max(...label.split(' ').map((w) => w.length)) * 7.4;
  const every = cols.some((c, k) => k && (wide(c.label) + wide(cols[k - 1].label)) / 2 > slot) ? 2 : 1;
  const y = (v) => T + (1 - v / max) * (H - T - B);
  host.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
      <line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="pf-grid-line"/>
      <text x="${L - 8}" y="${H - B + 4}" text-anchor="end" class="pf-axis">0</text>
      ${cols.map((c, i) => {
        const cx = L + slot * i + slot / 2;
        let base = H - B;
        const bands = c.values.map((v, k) => {
          if (!v) return '';
          const h = (v / max) * (H - T - B);
          const top = base - h;
          const rect = `<rect class="pf-band" data-band="${i}|${k}" x="${cx - bw / 2}" y="${top + 1}" width="${bw}" height="${Math.max(1, h - 2)}" fill="${series[k].color}" tabindex="0" role="button" aria-label="${c.label}, ${series[k].name}: ${v}. Download"><title>${c.label} · ${series[k].name}: ${v}</title></rect>`;
          base = top;
          return rect;
        }).join('');
        return `<g>${bands}
          <text x="${cx}" y="${y(totals[i]) - 8}" text-anchor="middle" class="pf-bar-val">${totals[i]}</text>
          ${i % every ? '' : under(c.label, cx, H - 24)}</g>`;
      }).join('')}
    </svg>
    <div class="pf-legend">${series.map((x) => `<span><i style="background:${x.color}"></i>${x.name}</span>`).join('')}</div>`;
  host.querySelectorAll('[data-band]').forEach((b) => {
    const go = () => { const [mi, si] = b.dataset.band.split('|').map(Number); onBand(mi, si); };
    b.addEventListener('click', go);
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
}
