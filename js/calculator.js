import { titleCase } from './titles.js';
import { CREDITS_PER_WORKSPACE, PLANS, PRICING, commitmentOf, creditPriceOf, creditText, includedHtml } from '../revenue-ops/js/assumptions.js';
import { PLAN_NAMES } from '../revenue-ops/js/customer-list.js';
import { esc, head } from './accountPage.js';
import { bindCustomerFields, customerFields } from './customerPickers.js';
import { startPager } from './collateral.js';
import { BY_PLAN, EVERY_PLAN, NEEDS, PAID, costOf, firstPlan, lower, needsText, onPlan, pagesText, pickedText, planText, rateOf, reaches, requires, suggested, usageOf } from './pricingFeatures.js';
import { bindChat, chatHtml } from './pricingChat.js';
import { openDialog } from './queueDialogs.js';
import { whyHtml } from './why.js';

// Pricing Calculator: the quote first, then what goes into it. The price of a credit comes from the same place as the
// home page (PRICING in revenue-ops/js/assumptions.js), and the features from js/pricingFeatures.js.
const START = { company: '', person: '', title: '', workspaces: 4, credits: CREDITS_PER_WORKSPACE, plan: '' };
const ui = { ...START, picked: { extract: 'performance' }, needs: [], pages: {} };

const FIELDS = {
  workspaces: ['Number of workspaces', 'One workspace is one document workflow', 1, 1000, 1],
  credits: ['Credits per month, per workspace', `An average workspace uses ${CREDITS_PER_WORKSPACE.toLocaleString('en-US')}`, 0, 100000000, 10000],
};
const money = (v) => `$${Math.round(v).toLocaleString('en-US')}`;
const MOST_PAGES = 100000000;
const number = (n) => n.toLocaleString('en-US');
const inquiring = () => [ui.person, ui.title].map((x) => x.trim()).filter(Boolean).join(', ');
const count = (n, one) => `${number(n)} ${n === 1 ? one : `${one}s`}`;

const best = () => suggested(ui.workspaces, ui.needs, creditsNow());
const reached = (plan) => reaches(plan, ui.workspaces * creditsNow());
// The plan they picked, unless the usage has dropped under its minimum since.
const planNow = () => (ui.plan && reached(ui.plan) ? ui.plan : best());
// Once they give us the pages they expect, those set the credits instead of the number typed.
const hasPages = () => Object.keys(ui.pages).length > 0;
const creditsNow = () => (hasPages() ? Math.ceil(usageOf(ui.picked, ui.pages).credits / ui.workspaces) : ui.credits);
function quote(plan) {
  const credits = ui.workspaces * creditsNow();
  const month = credits * creditPriceOf(plan);
  return { credits, month, year: month * 12, saves: credits * creditPriceOf('payg') * 12 - month * 12 };
}
const anyPicked = () => Object.keys(ui.picked).length > 0;
const usageText = () => `${count(ui.workspaces, 'workspace')}, ${count(creditsNow(), 'credit')} a month each`;
// The pages they expect, or how many the credits pay for.
const pagesLine = () => (hasPages() ? ['Pages a month', pagesText(ui.picked, ui.pages)] : ['Covers', `About ${costOf(ui.picked).pages(ui.workspaces * ui.credits)} pages a month`]);

/* ---------- The quote ---------- */
function quoteHtml() {
  const plan = planNow();
  const q = quote(plan);
  const { least } = PRICING[plan];
  const missing = ui.needs.filter((k) => !onPlan(k, plan));
  const blank = hasPages() ? Object.keys(ui.picked).filter((k) => !usageOf(ui.picked, ui.pages).lines.find((l) => l.key === k).pages) : [];
  const notes = [
    ...(blank.length ? [`No pages entered for ${blank.map((k) => PAID[k].name).join(', ')}, so the price leaves ${blank.length === 1 ? 'it' : 'them'} out.`] : []),
    ...missing.map((k) => `${BY_PLAN[k].name}: ${lower(planText(k, plan))}, so it is not part of this quote.${reached(PLANS[firstPlan(k)]) ? '' : ` ${PLAN_NAMES[PLANS[firstPlan(k)]]}: ${lower(requires(PLANS[firstPlan(k)]))}.`}`),
  ];
  return `
    <div class="pc-main">
      <div class="pc-total">
        <span>${ui.company.trim() ? `For ${esc(ui.company.trim())}` : 'Monthly price'}</span>
        <b>${money(q.month)}</b><span>a month, or ${money(q.year)} a year</span>
      </div>
      <dl>
        ${inquiring() ? `<div><dt>Inquiring</dt><dd>${esc(inquiring())}</dd></div>` : ''}
        <div><dt>Plan</dt><dd>${PLAN_NAMES[plan]}, at ${creditText(plan)} per credit</dd></div>
        <div><dt>Usage</dt><dd>${usageText()}</dd></div>
        <div><dt>Features</dt><dd>${anyPicked() ? pickedText(ui.picked) : 'None picked yet'}</dd></div>
        ${anyPicked() ? `<div><dt>${pagesLine()[0]}</dt><dd>${pagesLine()[1]}</dd></div>` : ''}
        ${ui.needs.length ? `<div><dt>Also needs</dt><dd>${needsText(ui.needs, plan)}</dd></div>` : ''}
        <div><dt>Commitment</dt><dd>${least ? `At least ${commitmentOf(plan)}` : 'None'}</dd></div>
      </dl>
    </div>
    ${notes.map((n) => `<p class="pc-note">${n}</p>`).join('')}`;
}
const quoteLines = () => {
  const plan = planNow();
  const q = quote(plan);
  return [
    `Plan: ${PLAN_NAMES[plan]}`,
    `Usage: ${usageText()}`,
    `Price: ${money(q.month)} a month, or ${money(q.year)} a year, at ${creditText(plan)} per credit`,
    ...(anyPicked() ? [`Features: ${pickedText(ui.picked)}`, `${pagesLine()[0]}: ${pagesLine()[1].replace('About', 'about')}`] : []),
    ...(ui.needs.length ? [`Also needs: ${needsText(ui.needs, plan)}`] : []),
    `Minimum commitment: ${commitmentOf(plan)}`,
  ];
};
const quoteText = () => {
  const { lead, includes } = PRICING[planNow()];
  return [`Extend quote${ui.company.trim() ? ` for ${ui.company.trim()}` : ''}`, ...(inquiring() ? [`Inquiring: ${inquiring()}`] : []), ...quoteLines(), `Included: ${lead}: ${includes.join('; ')}`].join('\n');
};

/* ---------- The pricing email: written here, and sent by you ---------- */
function openEmail(toast) {
  const company = ui.company.trim();
  const { most } = PRICING[planNow()];
  const subject = `Extend pricing${company ? ` for ${company}` : ''}`;
  const first = ui.person.trim().split(/\s+/)[0];
  const text = `Hi ${first || '[first name]'},

Here is the pricing for ${company || 'your team'}, based on what you told us.

${quoteLines().map((l) => `- ${l.replace('Also needs', 'You also asked for')}`).join('\n')}

You start with 10,000 free credits, so you can try it on your own documents first.

Does this match what you need? If anything is different, tell me and I will update it.

Best,
[Your name]`;
  const mail = { subject, text };
  const { dlg, ready } = openDialog({
    title: 'Pricing email', who: company ? esc(company) : 'Add a company name to fill it in', go: 'Copy email', wide: true,
    body: `
      <label class="q-field pc-mail">Subject<input class="q-input" name="subject" value="${esc(subject)}" /></label>
      <label class="q-field pc-mail">Email<textarea class="q-input q-text" name="text" rows="17">${esc(text)}</textarea></label>
      <p class="q-hint">Nothing is sent from here.${most ? ` This price uses the maximum discount of ${most}%, so check it before you send.` : ''} <a data-mail href="#">Open in your email app</a></p>`,
    onContinue: () => navigator.clipboard.writeText(`Subject: ${mail.subject}\n\n${mail.text}`)
      .then(() => toast('Email copied'), () => toast('The browser did not allow copying')),
  });
  const link = () => { dlg.querySelector('[data-mail]').href = `mailto:?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.text)}`; };
  dlg.addEventListener('input', ({ target }) => { mail[target.name] = target.value; link(); });
  link();
  ready(true);
}

/* ---------- What goes into it ---------- */
const means = (body, name) => `<details class="pc-means"><summary aria-label="What ${esc(name)} means">What this means</summary><div>${body}</div></details>`;

const paidHtml = () => Object.entries(PAID).map(([k, f]) => `
  <div class="pc-feat">
    <label><input type="checkbox" name="paid" value="${k}" ${ui.picked[k] ? 'checked' : ''} /><b>${f.name}</b></label>
    <select class="select small-sq" name="mode" data-key="${k}" aria-label="${f.name} mode">${Object.keys(f.modes).map((m) => `<option value="${m}" ${m === (ui.picked[k] || f.first) ? 'selected' : ''}>${f.modes[m][0]}</option>`).join('')}</select>
    <span class="pc-rate" data-rate="${k}"></span>
    ${means(`<p>${f.what} ${f.note}.</p>
      <ul>${Object.keys(f.modes).map((m) => { const r = rateOf(k, m); return `<li><b>${r.name}</b><span>${r.doc ? r.page.replace(' +', ' per page +') : `${r.page} per page`}</span>${r.what}</li>`; }).join('')}</ul>`, f.name)}
  </div>`).join('');

// Each box shows its title and opens when you click it. The checkbox adds it to the quote.
const needHtml = () => NEEDS.map((k) => `
  <div class="pc-box">
    <input type="checkbox" name="need" value="${k}" aria-label="They need ${esc(BY_PLAN[k].name)}" ${ui.needs.includes(k) ? 'checked' : ''} />
    <details><summary><b>${BY_PLAN[k].name}</b><span data-need="${k}"></span></summary>
      <p>${BY_PLAN[k].what}</p><ul>${PLANS.map((p) => `<li><b>${PLAN_NAMES[p]}</b>${onPlan(k, p) === false ? 'Not available' : planText(k, p)}</li>`).join('')}</ul></details>
  </div>`).join('');

const pagesHtml = () => Object.entries(PAID).map(([k, f]) => `
  <label class="q-field">${f.name}<input class="q-input" type="number" inputmode="numeric" name="pages" data-page="${k}" min="0" max="${MOST_PAGES}" step="1000" placeholder="0" value="${ui.pages[k] || ''}" /><small data-credits="${k}"></small></label>`).join('');

// The credits for the pages above, under the features. Without pages it is 0, and the quote uses the credits typed.
function estimateHtml() {
  const total = hasPages() ? usageOf(ui.picked, ui.pages).credits : 0;
  return `<span>Total credit estimate</span><b>${count(total, 'credit')} a month</b>
    <span>${total ? `${count(creditsNow(), 'credit')} for each workspace, ${count(total * 12, 'credit')} a year` : 'Enter the pages they expect to see an estimate'}</span>`;
}

function costHtml() {
  if (!anyPicked()) return '<p>Pick a feature to see what it costs.</p>';
  const c = costOf(ui.picked);
  const use = hasPages() && usageOf(ui.picked, ui.pages);
  return `${use ? `
    <h3>What They Expect Each Month</h3>
    <dl>${use.lines.filter((l) => l.pages).map((l) => `<div><dt>${PAID[l.key].name}, ${count(l.pages, 'page')}</dt><dd>${count(l.credits, 'credit')}</dd></div>`).join('')}
      <div class="pc-sum"><dt>Total</dt><dd>${count(use.credits, 'credit')}</dd></div></dl>
    <p>A page that goes through both Extract and Split is parsed once.${ui.picked.parse === 'auto' ? ' Auto is counted at its highest price.' : ''}${ui.picked.verify === 'agentic' ? ' For Agentic Verify, we count 10 pages to a document.' : ''}</p>` : ''}
    <h3>What a Page Costs</h3>
    <dl>${c.lines.map((l) => `<div><dt>${PAID[l.key].name}, ${l.name}${l.added ? ' (runs automatically)' : ''}</dt><dd>${l.thousand}</dd></div>`).join('')}
      <div class="pc-sum"><dt>Per 1,000 pages</dt><dd>${c.thousand}</dd></div>
      <div><dt>For a 10-page document</dt><dd>${c.document}</dd></div>
    </dl>
    <p>This is the public price on Pay As You Go. It shows how fast credits are used, so it is not added to the quote. Growth and Enterprise prices are custom.</p>`;
}

function plansHtml() {
  const top = best();
  const plan = planNow();
  return `
    <div class="pc-plans" role="group" aria-label="Plan">${PLANS.map((p) => {
      const x = quote(p);
      const off = !reached(p);
      return `<button type="button" class="pc-plan ${p === plan ? 'on' : ''} ${off ? 'off' : ''}" data-plan="${p}" aria-pressed="${p === plan}" ${off ? 'aria-disabled="true"' : ''}>${off ? `
        <span class="pc-pop">${requires(p)}</span>` : ''}
        <span class="pc-name">${PLAN_NAMES[p]}${p === top ? '<span class="plg-chip done">Suggested</span>' : ''}</span>
        <span class="pc-who">${PRICING[p].who}</span>
        <b>${money(x.month)}</b><span>a month</span>
        <span class="pc-year">${money(x.year)} a year</span>
        <span>${creditText(p)} per credit${PRICING[p].most ? `, ${PRICING[p].rate}` : ''}</span>
        <span>${PRICING[p].least ? `Minimum of ${commitmentOf(p)}` : 'No minimum commitment'}</span>
        <span class="pc-saves">${off ? '' : x.saves > 0.5 ? `Saves ${money(x.saves)} a year` : p === 'payg' ? PRICING.payg.rate : 'Same price'}</span></button>`;
    }).join('')}</div>
    <div class="plg-detail"><h3>Included with ${PLAN_NAMES[plan]}</h3><div class="as-includes">${includedHtml(plan)}</div></div>`;
}

const cell = (v) => (v === true ? '<td>Included</td>' : v === false ? '<td class="pc-no">Not available</td>' : `<td>${v}</td>`);
const fold = ([name, what]) => `<details class="pc-fold"><summary>${name}</summary><p>${what}</p></details>`;

export function renderCalculator(el, { toast }) {
  el.innerHTML = `
    <div class="plg pc">
      <h1>Pricing Calculator</h1>
      <p class="lede">Enter what a customer needs, and the quote updates as you go.</p>
      ${whyHtml('calculator')}
      <section class="plg-detail pc-quote">
        <h2 class="h2">Quote</h2>
        <div data-quote aria-live="polite"></div>
        <div class="pc-buttons">
          <button type="button" class="btn dark" data-copy>Copy Quote</button>
          <button type="button" class="btn" data-pager>Generate One-Pager</button>
          <button type="button" class="btn" data-email>Generate Pricing Email</button>
        </div>
      </section>
      <form novalidate>
        ${head('Customer details', '', '<button type="button" class="link-btn" data-reset>Start over</button>')}
        <div class="plg-detail fb-form pc-fields">
          ${customerFields()}
          ${Object.entries(FIELDS).map(([k, [label, hint, min, max, step]]) => `
          <label class="q-field">${label}<input class="q-input" type="number" inputmode="numeric" name="${k}" min="${min}" max="${max}" step="${step}" value="${ui[k]}" /><small data-hint="${k}">${hint}</small></label>`).join('')}
          <fieldset class="pc-pages"><legend>Credit Estimator</legend>
            <div>${pagesHtml()}</div>
            <small>Enter the pages they expect each month, across all workspaces. We work out the credits from these. Leave them empty to type the credits yourself.</small>
            <div class="pc-est" data-estimate aria-live="polite"></div></fieldset>
        </div>
        ${head('Features')}
        <p class="pc-intro">Pick the ones they are interested in. Prices are per 1,000 pages, at the public price.</p>
        <div class="pc-split">
          <div class="plg-list">${paidHtml()}
            <details class="pc-adv" data-toc="Advanced Features" open><summary>Advanced Features</summary>
              <p>These depend on the plan. Click a box to see what it means, and check it if they need it. If it starts at a higher plan, we suggest that plan once they reach its minimum spend.</p>
              <div class="pc-boxes">${needHtml()}</div></details>
          </div>
          <div class="pc-side">
            <div class="plg-detail pc-cost"><div data-cost aria-live="polite"></div></div>
            ${head('Price on each plan')}
            <div data-plans></div>
          </div>
        </div>
      </form>
      <div class="pc-ask">${head('Common Pricing Questions')}</div>
      ${chatHtml()}
      ${head('Compare the plans')}
      <div class="plg-detail pc-scroll"><table class="pc-table">
        <thead><tr><th scope="col">Feature</th>${PLANS.map((p) => `<th scope="col">${PLAN_NAMES[p]}</th>`).join('')}</tr></thead>
        <tbody>${Object.values(BY_PLAN).map((f) => `<tr><th scope="row">${fold([f.name, f.what])}</th>${f.plans.map(cell).join('')}</tr>`).join('')}</tbody>
      </table></div>
      ${head('Included on every plan')}
      <div class="plg-detail pc-every">${Object.entries(EVERY_PLAN).map(([group, items]) => `<section><h3>${titleCase(group)}</h3>${items.map(fold).join('')}</section>`).join('')}</div>
      <p class="mx-foot">Pay As You Go prices and features are the ones on Extend.ai. Growth and Enterprise prices are custom there, so we show them at our maximum discounts, ${PRICING.growth.most}% and ${PRICING.enterprise.most}%. The 10,000 free credits to get started are left out of the totals.</p>
    </div>`;
  bindChat(el.querySelector('.pc-chat'));
  const form = el.querySelector('.pc > form');
  const at = (s) => el.querySelector(s);
  form.company.value = ui.company;
  form.person.value = ui.person;
  form.elements.title.value = ui.title;
  bindCustomerFields(form, toast);

  const draw = () => {
    // The credits box follows the pages, and goes back to what was typed when they are cleared.
    if (hasPages()) form.credits.value = creditsNow(); else if (form.credits.readOnly) form.credits.value = ui.credits;
    form.credits.readOnly = hasPages();
    at('[data-hint=credits]').textContent = hasPages() ? 'Worked out from the pages below' : FIELDS.credits[1];
    at('[data-quote]').innerHTML = quoteHtml();
    at('[data-cost]').innerHTML = costHtml();
    at('[data-estimate]').innerHTML = estimateHtml();
    const lines = hasPages() ? usageOf(ui.picked, ui.pages).lines : [];
    for (const k of Object.keys(PAID)) {
      const l = lines.find((x) => x.key === k && x.pages);
      at(`[data-credits="${k}"]`).textContent = l ? `${count(l.credits, 'credit')}${l.added ? ', runs automatically' : ''}` : '';
    }
    at('[data-plans]').innerHTML = plansHtml();
    for (const k of Object.keys(PAID)) at(`[data-rate="${k}"]`).textContent = rateOf(k, at(`[data-key="${k}"]`).value).thousand;
    for (const k of NEEDS) at(`[data-need="${k}"]`).textContent = planText(k, planNow());
  };
  at('[data-plans]').addEventListener('click', ({ target }) => {
    const b = target.closest('[data-plan]');
    if (!b) return;
    // Under its minimum, a plan cannot be picked. A tap shows why, as hovering does.
    if (b.classList.contains('off')) { b.classList.add('show'); setTimeout(() => b.classList.remove('show'), 2600); return; }
    ui.plan = b.dataset.plan;
    draw();
    at(`[data-plan="${ui.plan}"]`).focus({ preventScroll: true });
  });
  at('[data-copy]').addEventListener('click', () => navigator.clipboard.writeText(quoteText())
    .then(() => toast('Quote copied'), () => toast('The browser did not allow copying')));
  at('[data-email]').addEventListener('click', () => openEmail(toast));
  at('[data-pager]').addEventListener('click', () => {
    if (!ui.company.trim()) {
      at('[data-wrong]').textContent = 'Add the company name first. It goes on the one pager.';
      form.company.focus();
      return;
    }
    startPager({ company: ui.company.trim(), person: inquiring(), workspaces: ui.workspaces, credits: creditsNow(), plan: planNow(), picked: { ...ui.picked }, pages: { ...ui.pages }, needs: [...ui.needs] });
  });
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', ({ target }) => {
    const { name, value } = target;
    if (name === 'company') { ui.company = value; at('[data-wrong]').textContent = ''; }
    else if (name === 'person' || name === 'title') ui[name] = value;
    else if (name === 'paid') { if (target.checked) ui.picked[value] = at(`[data-key="${value}"]`).value; else { delete ui.picked[value]; delete ui.pages[value]; at(`[data-page="${value}"]`).value = ''; } }
    else if (name === 'pages') {
      const k = target.dataset.page;
      const n = Math.min(MOST_PAGES, Math.max(0, Math.round(Number(value)) || 0));
      if (n) { ui.pages[k] = n; ui.picked[k] ??= at(`[data-key="${k}"]`).value; at(`[name=paid][value="${k}"]`).checked = true; } else delete ui.pages[k];
    }
    else if (name === 'mode') { ui.picked[target.dataset.key] = value; at(`[name=paid][value="${target.dataset.key}"]`).checked = true; }
    // A plan picked before goes back to the suggested one, so a new need is never left out without anyone noticing.
    else if (name === 'need') { ui.needs = [...form.querySelectorAll('[name=need]:checked')].map((x) => x.value); if (target.checked && !onPlan(value, planNow())) ui.plan = ''; }
    else { const [, , min, max] = FIELDS[name]; ui[name] = Math.min(max, Math.max(min, Math.round(Number(value)) || 0)); }
    draw();
  });
  // A number outside the limits is put back inside them when you leave the box.
  form.addEventListener('change', ({ target }) => {
    if (target.name === 'pages') target.value = ui.pages[target.dataset.page] || '';
    else if (FIELDS[target.name]) target.value = target.name === 'credits' ? creditsNow() : ui[target.name];
  });
  at('[data-reset]').addEventListener('click', () => { Object.assign(ui, START, { picked: { extract: 'performance' }, needs: [], pages: {} }); renderCalculator(el, { toast }); });
  draw();
}
