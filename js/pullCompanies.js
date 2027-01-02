import { titleCase } from './titles.js';
import { ACCOUNTS, AREAS, NO_CONTACT, SIZES, companyDomain, companyName } from './data.js';
import { companyLink, PLACE_NAMES } from './companyPanel.js';
import { FUNDED, SETUPS, VOLUME_NAMES, companies, profileOf } from './salesPivot.js';
import { docsOf } from '../revenue-ops/js/timing-data.js';
import { anonName } from './names.js';
import { rng } from './rng.js';
import { downloadCsv } from './shared.js';
import { load, save } from './store.js';

// Pull companies, at the top of Enrichment: describe the companies you want, pick what to find out about each one, and get a list, the
// way Clay's company search works. The ones you add join the target list in this browser.
// SAMPLE DATA: nothing is sent to Clay or HubSpot. The companies are made up, and the same search always finds the same ones.

/* ---------- The companies to search ---------- */
const NEW_COMPANIES = 3000; // how many there are that we don't have yet
const FIRST_NEW = 4001; // their names start here, clear of the ones we have
const EMPLOYEES = [[2, 10], [11, 50], [51, 200], [201, 600]]; // for each size in data.js
const SIZE_SHARE = [0.3, 0.35, 0.22, 0.13];
const pickOne = (r, shares) => { let x = r() * shares.reduce((a, b) => a + b, 0); return Math.max(0, shares.findIndex((s) => (x -= s) < 0)); };

function describe(c, r) {
  return {
    ...c, about: `${c.area} company that works with ${docsOf(c.area)}`,
    hiring: r() < 0.22 ? 1 + Math.floor(r() * 5) : 0, raised: c.funding !== 'No outside funding' && c.funding !== 'Public company' && r() < 0.15,
    growth: Math.round(r() ** 1.6 * 70 - 8),
  };
}
let pool;
function everyone() {
  if (pool) return pool;
  const sizeAndMore = (a, r) => {
    const [low, high] = EMPLOYEES[SIZES.indexOf(a.size)];
    const employees = Math.round(low + r() * (high - low));
    return { ...a, employees, ...profileOf(a, employees), revenue: Math.round(employees * (150 + r() * 200)) * 1000 };
  };
  const fresh = Array.from({ length: NEW_COMPANIES }, (_, i) => {
    const name = companyName(FIRST_NEW + i);
    const r = rng(`pull-${name}`);
    return describe(sizeAndMore({ name, domain: companyDomain(FIRST_NEW + i), area: AREAS[pickOne(r, AREAS.map((a) => a.share))].name, size: SIZES[pickOne(r, SIZE_SHARE)], offering: 'brand' }, r), r);
  });
  // The ones we have already, with the details they have on the other pages.
  const known = new Map(companies().map((c) => [c.name, c]));
  const ours = [...ACCOUNTS, ...NO_CONTACT].map((a) => {
    const r = rng(`pull-${a.name}`);
    const c = known.get(a.name);
    const base = { name: a.name, domain: a.domain, area: a.area, size: a.size, offering: a.offering };
    return { ...describe(c ? { ...base, employees: c.employees, state: c.state, funding: c.funding, volume: c.volume, setup: c.setup, revenue: c.revenue } : sizeAndMore(base, r), r), ours: true };
  });
  pool = [...fresh, ...ours];
  return pool;
}

/* ---------- What to pull ---------- */
const money = (v) => (v >= 999500 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1000)}K`);
const TITLES = ['Chief Technology Officer', 'VP of Engineering', 'Head of Engineering', 'VP of Product'];
const personAt = (c) => ({ name: anonName(`pull-${c.name}`), title: TITLES[Math.floor(rng(`pull-title-${c.name}`)() * TITLES.length)] });
// credits is the cost for each company, odds how often it is found, and person marks what needs the decision maker first.
const DATA = {
  funding: { name: 'Funding round', desc: 'Seed, Series A, and so on', credits: 2, odds: 0.85, of: (c) => c.funding, group: 'Company' },
  revenue: { name: 'Estimated revenue', desc: 'For a year, from public sources', credits: 2, odds: 0.7, of: (c) => money(c.revenue), group: 'Company' },
  growth: { name: 'Headcount growth', desc: 'Over the last 12 months', credits: 2, odds: 0.75, of: (c) => `${c.growth > 0 ? '+' : c.growth < 0 ? '−' : ''}${Math.abs(c.growth)}%`, group: 'Company' },
  setup: { name: 'How they process documents', desc: 'By hand, OCR software, or their own tool', credits: 2, odds: 0.8, of: (c) => c.setup, on: true, group: 'Company' },
  volume: { name: 'Pages a month', desc: 'About how many they process', credits: 1, odds: 0.9, of: (c) => c.volume, on: true, group: 'Company' },
  hiring: { name: 'Open document or AI jobs', desc: 'A sign they are building this now', credits: 2, odds: 1, of: (c) => (c.hiring ? `${c.hiring} open` : 'None'), group: 'Company' },
  person: { name: 'Decision maker', desc: 'Name and job title', credits: 3, odds: 0.75, of: (c) => { const p = personAt(c); return `${p.name}, ${p.title}`; }, on: true, group: 'People' },
  email: { name: 'Work email', desc: 'For the decision maker', credits: 2, odds: 0.85, of: (c) => `${personAt(c).name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/\.$/, '')}@${c.domain}`, person: true, on: true, group: 'People' },
  linkedin: { name: 'LinkedIn profile', desc: 'For the decision maker', credits: 1, odds: 0.8, of: () => 'Profile found', person: true, group: 'People' },
  question: { name: 'Your question', desc: 'An AI agent reads their website and answers it', credits: 3, odds: 0.8, of: (c, q) => (rng(`pull-${q.toLowerCase().trim()}-${c.name}`)() < 0.55 ? 'Yes' : 'No'), group: 'AI research' },
};
const KEYS = Object.keys(DATA);

/* ---------- The section ---------- */
const NOBODY = { area: [], size: [], state: '', funding: '', setup: '', volume: '', words: '', hiring: false, raised: false };
const PAGE = 25;
const ui = {
  ...structuredClone(NOBODY), fresh: true, most: 50, pull: KEYS.filter((k) => DATA[k].on), question: 'Do customers upload documents on their website?',
  results: null, picked: new Set(), limit: PAGE, running: 0,
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (n) => n.toLocaleString('en-US');
const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;
const co = (n) => plural(n, 'company', 'companies');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const added = () => new Set(load().addedCompanies || []);
function search() {
  const words = ui.words.toLowerCase().split(',').map((w) => w.trim()).filter(Boolean);
  const mine = added();
  const all = everyone().filter((c) => (!ui.area.length || ui.area.includes(c.area)) && (!ui.size.length || ui.size.includes(c.size))
    && (!ui.state || c.state === ui.state) && (!ui.funding || c.funding === ui.funding) && (!ui.setup || c.setup === ui.setup) && (!ui.volume || c.volume === ui.volume)
    && (!ui.hiring || c.hiring > 0) && (!ui.raised || c.raised) && (!words.length || words.some((w) => c.about.toLowerCase().includes(w))));
  const known = (c) => c.ours || mine.has(c.name);
  const have = all.filter(known).length;
  return { all: ui.fresh ? all.filter((c) => !known(c)) : all, have };
}
const creditsEach = () => ui.pull.reduce((n, k) => n + DATA[k].credits, 0);

function countHtml() {
  const { all, have } = search();
  const n = Math.min(all.length, ui.most);
  const skipped = have && ui.fresh ? `, not counting ${num(have)} we already have` : '';
  return `<div><b>${all.length ? `${co(all.length)} match${all.length === 1 ? 'es' : ''}` : 'No companies match'}${skipped}</b>
      <small>${n ? `Pulls ${n < all.length ? `the first ${num(n)}` : n === 1 ? 'it' : `all ${num(n)}`}, for up to ${plural(n * creditsEach(), 'credit', 'credits')}. You only pay for what is found.` : 'Try fewer filters.'}</small></div>
    <button type="button" class="btn dark" data-pull ${n && !ui.running ? '' : 'disabled'}>${ui.running ? 'Pulling…' : 'Pull companies'}</button>`;
}

function formHtml() {
  const chips = (key, list, show = (x) => x) => `<div class="pl-chips">${list.map((x) => `<label class="pl-chip"><input type="checkbox" name="${key}" value="${x}" ${ui[key].includes(x) ? 'checked' : ''} />${show(x)}</label>`).join('')}</div>`;
  const select = (key, label, any, list) => `<label class="pl-field"><span>${label}</span><select class="select" name="${key}"><option value="">${any}</option>${list.map((x) => `<option ${ui[key] === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
  const check = (key, label) => `<label class="en-check"><input type="checkbox" name="${key}" ${ui[key] ? 'checked' : ''} /> ${label}</label>`;
  return `
      <div class="en-step">
        <h3><span>1</span>Which Companies</h3>
        <fieldset class="pl-set"><legend>Industry</legend>${chips('area', AREAS.map((a) => a.name))}</fieldset>
        <fieldset class="pl-set"><legend>Headcount</legend>${chips('size', SIZES)}</fieldset>
        <div class="pl-fields">
          ${select('state', 'Location', 'Any state', PLACE_NAMES)}
          ${select('funding', 'Funding round', 'Any round', FUNDED)}
          ${select('setup', 'How they process documents today', 'Any way', SETUPS)}
          ${select('volume', 'Pages a month', 'Any number', VOLUME_NAMES)}
          <label class="pl-field"><span>Words in their description</span><input class="q-input" type="text" name="words" value="${esc(ui.words)}" placeholder="invoices, claims forms" /></label>
          <label class="pl-field"><span>Most to pull</span><select class="select" name="most">${[25, 50, 100, 250].map((n) => `<option value="${n}" ${ui.most === n ? 'selected' : ''}>${n} companies</option>`).join('')}</select></label>
        </div>
        <div class="pl-checks">
          ${check('hiring', 'Hiring for document or AI jobs')}
          ${check('raised', 'Raised money in the last 6 months')}
          ${check('fresh', 'Leave out companies we already have')}
        </div>
      </div>
      <div class="en-step">
        <h3><span>2</span>What to Pull</h3>
        <p class="pl-note">Name, website, description, industry, headcount, and location always come with it.</p>
        <div class="en-groups">${[...new Set(KEYS.map((k) => DATA[k].group))].map((g) => `
          <fieldset class="en-group"><legend>${titleCase(g)}</legend><span class="pl-gap"></span>
            ${KEYS.filter((k) => DATA[k].group === g).map((k) => `<label class="en-item"><input type="checkbox" name="pull" value="${k}" ${ui.pull.includes(k) ? 'checked' : ''} /><span><b>${k === 'question' ? 'Ask a question about each company' : DATA[k].name}</b><small>${DATA[k].desc}</small></span><em>${plural(DATA[k].credits, 'credit', 'credits')}</em></label>`).join('')}
            ${g === 'AI research' ? `<input class="q-input en-ask" type="text" name="question" value="${esc(ui.question)}" aria-label="The question to ask about each company" ${ui.pull.includes('question') ? '' : 'hidden'} />` : ''}
          </fieldset>`).join('')}</div>
      </div>
      <div class="en-summary" role="status">${countHtml()}</div>
      <div class="en-bar" hidden><span></span></div>`;
}

const missing = '<span class="dash">Not found</span>';
function resultsHtml() {
  const { rows, pull, question, found, credits } = ui.results;
  const mine = added();
  const open = rows.filter((r) => !r.c.ours && !mine.has(r.c.name));
  const n = open.filter((r) => ui.picked.has(r.c.name)).length;
  const label = (k) => (k === 'question' ? esc(question) : DATA[k].name);
  return `
      <div class="pl-head">
        <div><h3 class="h2">${titleCase(`${co(rows.length)} pulled`)}</h3><p>${plural(found, 'detail', 'details')} found, using ${plural(credits, 'credit', 'credits')} (sample data)</p></div>
        <div class="pl-do"><button type="button" class="link-btn" data-clear>Clear results</button><button type="button" class="btn" data-csv>Export CSV</button>
          <button type="button" class="btn dark" data-add ${n ? '' : 'disabled'}>Add ${n ? co(n) : ''} to target list</button></div>
      </div>
      <div class="table-wrap pl-table"><table class="data">
        <thead><tr><th><input type="checkbox" data-all aria-label="Select every company" ${open.length && n === open.length ? 'checked' : ''} ${open.length ? '' : 'disabled'} /></th><th>Company</th><th>Description</th><th>Headcount</th><th>Location</th>${pull.map((k) => `<th>${label(k)}</th>`).join('')}<th>Target list</th></tr></thead>
        <tbody>${rows.slice(0, ui.limit).map(({ c, got }) => {
          const have = c.ours || mine.has(c.name);
          return `<tr><td>${have ? '' : `<input type="checkbox" data-pick="${c.name}" aria-label="Select ${c.name}" ${ui.picked.has(c.name) ? 'checked' : ''} />`}</td>
            <td><span class="co"><b>${have ? companyLink(c.name) : c.name}</b><span>${c.domain}</span></span></td><td class="pl-about">${c.about}</td><td>${num(c.employees)}</td><td>${c.state}</td>
            ${pull.map((k) => `<td>${got[k] === undefined ? missing : esc(got[k])}</td>`).join('')}
            <td>${have ? `<span class="chip grey tiny">${c.ours ? 'Already on it' : 'Added'}</span>` : '<span class="dash">Not yet</span>'}</td></tr>`;
        }).join('')}</tbody>
      </table>${rows.length > ui.limit ? `<div class="table-foot"><button class="btn" type="button" data-more>Show ${Math.min(PAGE, rows.length - ui.limit)} more</button></div>` : ''}</div>`;
}

// onAdd is called when companies join the target list, so the numbers at the top of Enrichment count them too.
export function renderPull(el, { toast, onAdd }) {
  el.innerHTML = `
    <section class="pl" aria-label="Pull companies">
      <h3 class="h2" data-toc="Pull Companies">Pull Companies</h3>
      <p class="section-desc">Describe the companies you want and what to find out about each one. We look them up the way Clay does, and you choose which ones to keep.</p>
      <form class="pl-card">${formHtml()}</form>
      <div class="pl-results"></div>
    </section>`;
  const form = el.querySelector('form');
  const results = el.querySelector('.pl-results');
  const count = () => { form.querySelector('.en-summary').innerHTML = countHtml(); };
  const draw = (focus) => {
    const left = results.querySelector('.pl-table')?.scrollLeft || 0;
    results.innerHTML = ui.results ? resultsHtml() : '';
    if (ui.results) results.querySelector('.pl-table').scrollLeft = left;
    if (focus) results.querySelector(focus)?.focus({ preventScroll: true });
  };
  draw();

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', (e) => {
    const { name, value, checked } = e.target;
    const box = (n) => form.querySelector(`[name=pull][value=${n}]`);
    if (name === 'pull') {
      // An email or a profile needs the person first.
      if (checked && DATA[value].person) box('person').checked = true;
      if (!checked && value === 'person') KEYS.filter((k) => DATA[k].person).forEach((k) => { box(k).checked = false; });
      form.querySelector('.en-ask').hidden = !box('question').checked;
    }
    if (['area', 'size', 'pull'].includes(name)) ui[name] = [...form.querySelectorAll(`[name=${name}]:checked`)].map((x) => x.value);
    else if (e.target.type === 'checkbox') ui[name] = checked;
    else ui[name] = name === 'most' ? Number(value) : value;
    if (name !== 'question') count();
  });
  form.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-pull]') || ui.running) return;
    const list = search().all.slice(0, ui.most);
    const pull = KEYS.filter((k) => ui.pull.includes(k) && (k !== 'question' || ui.question.trim()));
    const question = ui.question.trim();
    ui.running = 1;
    count();
    const bar = form.querySelector('.en-bar');
    bar.hidden = false;
    for (let i = 1; i <= 20; i++) { bar.firstElementChild.style.width = `${i * 5}%`; await wait(60); }
    let found = 0, credits = 0;
    const rows = list.map((c) => {
      const got = {};
      for (const k of pull) {
        if (DATA[k].person && got.person === undefined) continue;
        if (rng(`pull-${c.name}-${k}`)() < DATA[k].odds) { got[k] = DATA[k].of(c, question); found += 1; credits += DATA[k].credits; }
      }
      return { c, got };
    });
    Object.assign(ui, { running: 0, results: { rows, pull, question, found, credits }, picked: new Set(rows.map((r) => r.c.name)), limit: PAGE });
    bar.hidden = true;
    if (!el.isConnected) return; // they went to another page, and the results are here when they come back
    count();
    draw();
    results.scrollIntoView({ block: 'nearest' });
  });

  results.addEventListener('change', (e) => {
    const { pick } = e.target.dataset;
    if (pick) { if (e.target.checked) ui.picked.add(pick); else ui.picked.delete(pick); draw(`[data-pick="${pick}"]`); }
    else if (e.target.matches('[data-all]')) { ui.picked = new Set(e.target.checked ? ui.results.rows.map((r) => r.c.name) : []); draw('[data-all]'); }
  });
  results.addEventListener('click', (e) => {
    const on = (what) => e.target.closest(`[data-${what}]`);
    if (on('more')) { ui.limit += PAGE; draw(); }
    if (on('clear')) { ui.results = null; draw(); form.querySelector('[data-pull]').focus(); }
    if (on('csv')) {
      const { rows, pull, question } = ui.results;
      downloadCsv('pulled-companies.csv', ['Company', 'Domain', 'Description', 'Industry', 'Headcount', 'Location', ...pull.map((k) => (k === 'question' ? question : DATA[k].name))],
        rows.map(({ c, got }) => [c.name, c.domain, c.about, c.area, c.employees, c.state, ...pull.map((k) => got[k] ?? '')]));
    }
    if (on('add')) {
      const mem = load();
      const mine = new Set(mem.addedCompanies || []);
      const rows = ui.results.rows.filter(({ c }) => ui.picked.has(c.name) && !c.ours && !mine.has(c.name));
      mem.addedCompanies = [...mine, ...rows.map((r) => r.c.name)];
      mem.pulled = { ...mem.pulled };
      rows.forEach(({ c, got }) => { mem.pulled[c.name] = { domain: c.domain, area: c.area, size: c.size, employees: c.employees, ...(got.person && { person: personAt(c) }) }; });
      save(mem);
      toast(`${co(rows.length)} added to the target list (sample data, not sent to HubSpot)`);
      count();
      draw('[data-csv]');
      onAdd();
    }
  });
}
