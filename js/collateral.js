import { titleCase } from './titles.js';
import { ROLE_OF } from './team.js';
import { TODAY, fmtDate, isoDate } from './data.js';
import { SIGNUPS } from './plgData.js';
import { docsOf, everyAccount } from '../revenue-ops/js/timing-data.js';
import { CREDITS_PER_WORKSPACE, PRICING, PLANS, commitmentOf, creditPriceOf, creditText, firstWorkspaces } from '../revenue-ops/js/assumptions.js';
import { PLAN_NAMES } from '../revenue-ops/js/customer-list.js';
import { cap, esc } from './accountPage.js';
import { PAID, costOf, needsText, pagesText, pickedText, suggested } from './pricingFeatures.js';
import { load, save } from './store.js';
import { whyHtml } from './why.js';
import { bindPicker, pickerHtml, same } from './picker.js';
import { companyAdder, companyGroups } from './customerPickers.js';
import { bindSheet, forget, own } from './sheetEdit.js';

// Collateral Builder: a one pager and a short deck for any company, to send or show to a customer.
// Both start filled in from what we know about the company. They leave out everything internal: scores,
// signals, notes and deals. Every word can be changed in the form or right on the page (sheetEdit.js). Both name the owner as the customer's contact. Changes are kept in this browser, separately for each company.

// What each product does, in the order it is shown.
const PRODUCTS = {
  parse: ['Parse', (docs) => `Turns ${docs} into clean text and tables, including scans and complex layouts.`],
  extract: ['Extract', (docs) => `Pulls the fields you need out of ${docs}, in the format your systems expect.`],
  split: ['Split', () => 'Breaks one large file into the separate documents inside it.'],
  classify: ['Classify', () => 'Works out what each document is and sends it to the right place.'],
  edit: ['Edit', () => 'Fills in PDF forms from your data and gives back the finished file.'],
  verify: ['Verify', (docs) => `Checks ${docs} for signs of fraud, such as edited numbers or AI-generated pages.`],
};
const USUAL = ['parse', 'extract', 'classify']; // for companies that have not told us their use case
const FIRST = 'Lumen Ledger'; // the company shown when the page is first opened

let all;
function companies() {
  if (!all) {
    all = new Map(everyAccount().map((a) => [a.name, a]));
    for (const s of SIGNUPS) all.set(s.name, { ...all.get(s.name), ...s });
  }
  return all;
}
// A company typed on the Pricing Calculator may not be one of ours, so it only has a name.
const names = () => [...new Set([...companies().keys(), ...Object.keys(load().collateral?.pager || {})])].sort();
function factsOf(name) {
  const a = companies().get(name) || { size: 0 };
  const uses = (a.uses || []).filter((u) => PRODUCTS[u]);
  const workspaces = Math.min(1000, firstWorkspaces(a.size));
  return { name, docs: docsOf(a.industry), industry: a.industry, owner: a.owner, uses: uses.length ? uses : USUAL, workspaces, plan: suggested(workspaces) };
}
const money = (v) => `$${Math.round(v).toLocaleString('en-US')}`;
// What it costs on the plan picked. A price that comes from the Pricing Calculator also has the credits, features and needs.
function priceHtml(d, cls = '') {
  const credits = d.workspaces * (d.credits ?? CREDITS_PER_WORKSPACE);
  const picked = d.picked && Object.fromEntries(d.uses.map((k) => [k, d.picked[k] || PAID[k].first]));
  const lines = [
    `${PLAN_NAMES[d.plan]} plan, ${spaces(d.workspaces)} with ${d.credits === undefined ? 'average use' : `${d.credits.toLocaleString('en-US')} credits a month each`}, at ${creditText(d.plan)} per credit`,
    ...(picked && d.uses.length ? [d.pages && pagesText(picked, d.pages) ? `Pages a month: ${pagesText(picked, d.pages)}, with ${pickedText(picked)}` : `Covers about ${costOf(picked).pages(credits)} pages a month with ${pickedText(picked)}`] : []),
    ...(d.needs?.length ? [`You also asked for: ${needsText(d.needs, d.plan)}`] : []),
    ...(PRICING[d.plan].least ? [`Minimum commitment: ${commitmentOf(d.plan)}`] : []),
  ];
  return `<div class="cb-price ${cls}"><b>${own(d, 'price.total', `${money(credits * creditPriceOf(d.plan))} a month`)}</b><span>${lines.map((x, i) => own(d, `price.${i}`, x)).join('<br />')}</span></div>`;
}
const spaces = (n) => `${n} ${n === 1 ? 'workspace' : 'workspaces'}`;
const today = () => new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const logo = '<img src="img/extend-logo.png" alt="Extend" />';
const productsHtml = (d, docs) => Object.keys(PRODUCTS).filter((k) => d.uses.includes(k)).map((k) => `<div>${own(d, `product.${k}`, PRODUCTS[k][0], 'b')}${own(d, `product.${k}.text`, PRODUCTS[k][1](docs), 'p')}</div>`).join('');

// The company picked on either page, so moving between the two keeps it.
const ui = { company: FIRST, slide: 0 };

/* ---------- Saved work ---------- */
const saved = (kind) => load().collateral?.[kind]?.[ui.company];
function keep(kind, doc) {
  const mem = load();
  const mine = { ...mem.collateral?.[kind] };
  if (doc) mine[ui.company] = doc; else delete mine[ui.company];
  mem.collateral = { ...mem.collateral, [kind]: mine };
  save(mem);
}

// From the Pricing Calculator: opens the one pager for that company with its price filled in. Words changed there before stay.
export function startPager({ company, person, workspaces, credits, plan, picked, pages, needs }) {
  const typed = company.toLowerCase();
  Object.assign(ui, { company: names().find((n) => n.toLowerCase() === typed) || company, slide: 0 });
  const uses = Object.keys(picked);
  const doc = { ...newPager(factsOf(ui.company)), ...saved('pager'), price: true, person, plan, workspaces, credits, picked, pages, needs };
  forget(doc, 'price.');
  keep('pager', { ...doc, uses: uses.length ? uses : doc.uses, picked: uses.length ? picked : undefined });
  location.hash = '#collateral-pager';
}

/* ---------- Save as PDF: prints only the pages, each filling its own sheet ---------- */
export function printPages(html, size, title) {
  const box = document.createElement('div');
  box.id = 'cb-print';
  box.innerHTML = html;
  const page = document.createElement('style');
  page.textContent = `@page { size: ${size}; margin: 0; }`;
  const was = document.title;
  const done = () => { box.remove(); page.remove(); document.title = was; };
  document.head.append(page);
  document.body.append(box);
  document.title = title; // the name the browser suggests for the file
  window.addEventListener('afterprint', done, { once: true });
  Promise.all([...box.querySelectorAll('img')].map((i) => i.decode().catch(() => {}))).then(() => window.print());
}

/* ---------- Parts both pages share ---------- */
const companyField = () => pickerHtml({ name: 'company', label: 'Company', list: 'Companies', hint: 'Search or pick a company' });
const groupsOf = () => {
  const groups = companyGroups(), listed = new Set(groups.flatMap(([, list]) => list.map((c) => c.name)));
  const rest = names().filter((n) => !listed.has(n)).map((name) => ({ name, note: '' }));
  return rest.length ? [...groups, ['Other companies', rest]] : groups;
};
const text = (name, label, value, max, rows = 0) => `
  <label class="q-field">${label}${rows ? `<textarea class="q-input" name="${name}" rows="${rows}" maxlength="${max}">${esc(value)}</textarea>` : `<input class="q-input" name="${name}" maxlength="${max}" autocomplete="off" value="${esc(value)}" />`}</label>`;
const usesField = (uses) => `
  <fieldset class="cb-checks"><legend>What We Show</legend>${Object.entries(PRODUCTS).map(([k, [name]]) => `<label><input type="checkbox" name="use" value="${k}" ${uses.includes(k) ? 'checked' : ''} />${name}</label>`).join('')}</fieldset>`;
const priceFields = (d) => `
  <div class="cb-two">
    ${pickerHtml({ name: 'plan', label: 'Plan', list: 'Plans', hint: 'Type or pick a plan' })}
    <label class="q-field">Workspaces<input class="q-input" type="number" name="workspaces" min="1" max="1000" value="${d.workspaces}" /></label>
  </div>
  <label class="q-field">Credits per month, per workspace<input class="q-input" type="number" name="credits" min="0" max="100000000" step="10000" value="${d.credits ?? CREDITS_PER_WORKSPACE}" /></label>`;
const HINT = 'Click any words on the page to change them. In a list, press Enter to add a line.';
const buttons = '<div class="cb-buttons"><button type="button" class="btn dark" data-pdf>Save as PDF</button><button type="button" class="link-btn" data-reset>Start over</button></div>';

function wire(el, kind, doc, { toast, draw, again, pdf }) {
  const form = el.querySelector('form'), { company, plan } = form.elements;
  const go = (name) => {
    if (name === ui.company) { company.value = name; return; }
    Object.assign(ui, { company: name, slide: 0 });
    again('[name=company]');
  };
  bindPicker(form, { name: 'company', addLabel: 'Add company', none: 'No companies match.', groups: groupsOf, onPick: (c) => go(c.name), onAdd: companyAdder(company, toast, (name) => { all = null; go(name); }) });
  bindPicker(form, {
    name: 'plan', none: 'No plans match.', groups: () => [['Plans', PLANS.map((key) => ({ key, name: PLAN_NAMES[key], note: `${creditText(key)} per credit` }))]],
    onPick: ({ key }) => { doc.plan = key; forget(doc, 'price.'); change(); },
  });
  // Leaving either box puts back what was there, unless a whole company name was typed.
  company.value = ui.company;
  plan.value = PLAN_NAMES[doc.plan];
  for (const box of [company, plan]) box.addEventListener('focus', () => box.select());
  company.addEventListener('blur', () => { const found = names().find((n) => same(n, company.value)); company.value = ui.company; if (found) go(found); });
  plan.addEventListener('blur', () => { plan.value = PLAN_NAMES[doc.plan]; });
  const change = () => { keep(kind, doc); draw(); };
  el.querySelector('form').addEventListener('submit', (e) => e.preventDefault());
  el.querySelector('form').addEventListener('input', ({ target }) => {
    if (target.name === 'use') doc.uses = [...el.querySelectorAll('[name=use]:checked')].map((x) => x.value);
    else if (target.name === 'workspaces') doc.workspaces = Math.min(1000, Math.max(1, Math.round(Number(target.value)) || 1));
    else if (target.name === 'credits') doc.credits = Math.min(100000000, Math.max(0, Math.round(Number(target.value)) || 0));
    else if (target.name === 'price') doc.price = target.checked;
    else return;
    if (target.name !== 'price') forget(doc, 'price.');
    change();
  });
  el.querySelector('form').addEventListener('change', ({ target }) => { if (['workspaces', 'credits'].includes(target.name)) target.value = doc[target.name]; });
  el.querySelector('[data-pdf]').addEventListener('click', pdf);
  el.querySelector('[data-reset]').addEventListener('click', () => { keep(kind, null); ui.slide = 0; again('[data-reset]'); toast('Back to the first version'); });
  return change;
}

/* ---------- One Pager ---------- */
// The steps of How we start, each with a date to pick: its key, name, what happens, and how many days from today it starts out as.
const STEPS = [
  ['demoDate', 'Demo', 'We run your own documents.', 7],
  ['pilotDate', 'Pilot', 'We agree on the accuracy that counts as a success.', 14],
  ['liveDate', 'Go live', 'We set up your first workspaces with you.', 42],
];
// That many days from today, or the Monday after if it falls on a weekend.
function inDays(n) {
  const d = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + n, 12);
  d.setDate(d.getDate() + ({ 6: 2, 0: 1 }[d.getDay()] || 0));
  return isoDate(d);
}
const dayText = (iso) => (iso ? fmtDate(new Date(`${iso}T12:00:00`)) : 'Date to be agreed');
// Lines such as "Fewer mistakes: what that means", with the words before the colon in bold.
const pointsOf = (words) => words.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => { const i = x.indexOf(':'); return i < 0 ? ['', x] : [x.slice(0, i), x.slice(i + 1).trim()]; });
const pointsHtml = (points, list, first = '') => `<ul class="cb-points" data-list="${list}">${first}${points.map(([name, words]) => `<li data-item>${name ? `<b data-l>${esc(name)}</b>` : ''}<span data-l>${esc(words)}</span></li>`).join('')}</ul>`;

// The dates and the contact are the same on the one pager and in the deck. They are saved with the one pager.
const SHARED = [...STEPS.map(([key]) => key), 'contactName', 'contactTitle', 'contactEmail', 'contactPhone', 'slack'];
// d has the dates and the contact, and doc is the page they are on, with what was typed over its other words.
const stepsHtml = (d, doc) => `<ol class="cb-steps">${STEPS.map(([key, name, what]) => `<li><time data-d="${key}">${dayText(d[key])}</time>${own(doc, `step.${key}`, name, 'b')}${own(doc, `step.${key}.text`, what)}</li>`).join('')}</ol>`;
function contactHtml(d, doc) {
  const lines = [['Name', 'contactName'], ['Title', 'contactTitle'], ['Email', 'contactEmail'], ['Phone number', 'contactPhone'], ['Slack channel', 'slack']].filter(([, key]) => d[key].trim());
  return lines.length ? `<dl class="cb-contact">${lines.map(([name, key]) => `<div>${own(doc, `contact.${key}`, name, 'dt')}<dd data-f="${key}">${esc(d[key].trim())}</dd></div>`).join('')}</dl>` : '';
}
const dateFields = (d) => `
          <fieldset class="cb-group"><legend>How We Start</legend>
            <div class="cb-dates">${STEPS.map(([key, name]) => `<label class="q-field">${name}<input class="q-input" type="date" name="${key}" value="${esc(d[key])}" /></label>`).join('')}</div>
            <small class="cb-wrong" data-order role="alert" hidden>These dates are out of order.</small></fieldset>`;
const contactFields = (d) => `
          <fieldset class="cb-group"><legend>Contact Information</legend>
            <div class="cb-two">${text('contactName', 'Name', d.contactName, 60)}${text('contactTitle', 'Title', d.contactTitle, 60)}</div>
            <div class="cb-two">${text('contactEmail', 'Email', d.contactEmail, 80)}${text('contactPhone', 'Phone number', d.contactPhone, 30)}</div>
            ${text('slack', 'Slack channel', d.slack, 80)}
            <small class="cb-wrong" data-slack role="status" hidden>Pay As You Go comes with chat support. A private Slack channel starts on the Growth plan.</small></fieldset>`;
// Says when the dates are out of order, and when the plan does not come with a Slack channel.
function checkShared(el, d, plan) {
  const dates = STEPS.map(([key]) => d[key]).filter(Boolean);
  el.querySelector('[data-order]').hidden = dates.every((x, i) => !i || x >= dates[i - 1]);
  el.querySelector('[data-slack]').hidden = !d.slack.trim() || PRICING[plan].includes.some((x) => /slack|dedicated support/i.test(x));
}

function newPager(f) {
  const owner = f.owner && f.owner !== 'None yet' ? f.owner.split(' + ')[0] : ''; // the first, for a company with two owners
  return {
    help: `Less typing: Your team checks ${f.docs} instead of retyping them.\nFewer mistakes: You can see where each value came from.\nReady for your systems: The data arrives in the format you already use.`,
    ...Object.fromEntries(STEPS.map(([key, , , days]) => [key, inDays(days)])),
    support: 'Onboarding: We set up your first workspaces with you.\nCheck-ins: We go over accuracy and next steps together.',
    // SAMPLE DATA: the email and phone number are placeholders.
    contactName: owner, contactTitle: ROLE_OF[owner] || '', contactEmail: owner ? `${owner.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/ /g, '.')}@example.com` : '', contactPhone: owner ? '(415) 555-0100' : '',
    slack: `#extend-${f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
    title: titleCase(`${cap(f.docs)}, ready to use in minutes`),
    intro: `${f.name} works with ${f.docs} every day. Extend turns them into data your systems can use, so your team spends less time typing and checking.`,
    uses: f.uses, price: true, plan: f.plan, workspaces: f.workspaces,
    next: `Send us a few of your hardest ${f.docs}. We will run them with you on a call, so you can see the accuracy for yourself.`,
  };
}
function pagerHtml(d, f) {
  const help = pointsOf(d.help);
  const support = pointsOf(d.support), slack = d.slack.trim() ? `<li>${own(d, 'slack.name', 'Slack channel', 'b')}${own(d, 'slack.text', `Message our team directly in ${d.slack.trim()}.`)}</li>` : '';
  const contact = contactHtml(d, d);
  const heading = (key, words) => own(d, `heading.${key}`, words, 'h3');
  return `
  <article class="cb-sheet cb-pager"><div class="cb-in">
    <header>${logo}<span>${own(d, 'for', 'Prepared for')} ${d.person ? `<span data-f="person">${esc(d.person)}</span><br />` : ''}${own(d, 'company', ui.company)}<br />${own(d, 'month', today())}</span></header>
    <h2 data-f="title">${esc(d.title)}</h2>
    <p class="cb-intro" data-f="intro">${esc(d.intro)}</p>
    ${help.length ? `${heading('help', 'How Extend Can Help')}${pointsHtml(help, 'help')}` : ''}
    ${d.uses.length ? `${heading('uses', 'What Extend Does for You')}<div class="cb-products">${productsHtml(d, f.docs)}</div>` : ''}
    ${heading('start', 'How We Start')}
    ${stepsHtml(d, d)}
    ${d.price ? `${heading('cost', 'What It Costs')}${priceHtml(d)}` : ''}
    ${support.length || slack ? `${heading('support', 'How We Will Support You')}${pointsHtml(support, 'support', slack)}` : ''}
    ${contact ? `${heading('contact', 'Contact Information')}${contact}` : ''}
    <footer>${own(d, 'heading.next', 'Next Step', 'b')}<p data-f="next">${esc(d.next)}</p>${own(d, 'site', 'Extend.ai')}</footer>
  </div></article>`;
}
const LIMITS = { person: 80, title: 60, intro: 240, help: 400, support: 320, next: 180 };
// Keeps everything on one page: lays the sheet out larger and scales it down, only as much as it needs.
function fitPage(view) {
  const box = view.querySelector('.cb-in');
  for (let k = 1; k >= 0.5; k -= 0.02) {
    box.style.cssText = k === 1 ? '' : `width:${100 / k}%;height:${100 / k}%;transform:scale(${k})`;
    const end = box.lastElementChild;
    if (end.offsetTop + end.offsetHeight <= box.clientHeight - parseFloat(getComputedStyle(box).paddingBottom) + 1) return;
  }
}

export function renderPager(el, { toast }) {
  const f = factsOf(ui.company);
  const d = { ...newPager(f), ...saved('pager') };
  el.innerHTML = `
    <div class="plg cb">
      <h1>One Pager</h1>
      <p class="lede">Pick a company to get a one-page summary you can send them. Change any of the words in the details or right on the page, then save it as a PDF.</p>
      ${whyHtml('collateral-pager')}
      <div class="cb-cols">
        <form class="plg-detail fb-form" novalidate>
          <h2 class="h2">Details</h2>
          ${companyField()}
          ${text('person', 'Prepared for (optional)', d.person || '', 80)}
          ${text('title', 'Headline', d.title, 60)}
          ${text('intro', 'Introduction', d.intro, 240, 4)}
          ${text('help', 'How Extend can help, one on each line', d.help, 400, 5)}
          ${usesField(d.uses)}
          ${dateFields(d)}
          <label class="cb-check"><input type="checkbox" name="price" ${d.price ? 'checked' : ''} />Show the price</label>
          ${priceFields(d)}
          ${text('support', 'How we will support you, one on each line', d.support, 320, 4)}
          ${contactFields(d)}
          ${text('next', 'Next step', d.next, 180, 3)}
          ${buttons}
        </form>
        <div><h2 class="h2 cb-h">Preview</h2><p class="section-desc cb-hint">${HINT}</p><div class="cb-view" role="region" aria-label="Preview"></div></div>
      </div>
      <p class="mx-foot">Sample companies. Scores, signals, notes, and deals are never shown here. The email and phone number are placeholders, and Growth and Enterprise prices are our own assumptions, so check them before you send.</p>
    </div>`;
  const view = el.querySelector('.cb-view');
  const draw = () => {
    view.innerHTML = pagerHtml(d, f);
    ready();
    fitPage(view);
    checkShared(el, d, d.plan);
  };
  const again = (focus) => { renderPager(el, { toast }); el.querySelector(focus)?.focus({ preventScroll: true }); };
  const change = wire(el, 'pager', d, { toast, draw, again, pdf: () => printPages(view.innerHTML, '8.5in 11in', `Extend for ${ui.company} - One pager`) });
  el.querySelectorAll(['person', 'title', 'intro', 'help', 'support', 'next', ...SHARED].map((n) => `[name=${n}]`).join(', ')).forEach((x) => x.addEventListener('input', () => { d[x.name] = x.value; if (x.name === 'slack') forget(d, 'slack.'); change(); }));
  const ready = bindSheet(view, {
    doc: d, draw, toast, limits: LIMITS, fit: () => { fitPage(view); checkShared(el, d, d.plan); }, edited: () => keep('pager', d),
    set: (name, value) => { d[name] = value; if (name === 'slack') forget(d, 'slack.'); el.querySelector(`form [name=${name}]`).value = value; keep('pager', d); },
  });
  draw();
  document.fonts.ready.then(() => { if (view.isConnected) fitPage(view); });
}

/* ---------- Deck Builder ---------- */
// Each slide has a title and lines you can change. The products, timeline, pricing and contact slides also draw what is picked.
function newDeck(f) {
  const slide = (id, name, title, lines, on = true) => ({ id, name, title, text: lines.join('\n'), on });
  return {
    uses: f.uses, plan: f.plan, workspaces: f.workspaces,
    slides: [
      slide('cover', 'Cover', titleCase(`Extend for ${f.name}`), [`${cap(f.docs)}, ready to use in minutes`]),
      slide('problem', 'The Problem', titleCase(`Working with ${f.docs} by hand is slow`), ['People retype the same information into more than one system', 'Scans, tables, and unusual layouts break simple tools', 'Mistakes are found late, when they are harder to fix']),
      slide('products', 'What We Do', 'What Extend Does for You', []),
      slide('demo', 'Your Documents', 'See It on Your Own Documents', [`Send us a few of your hardest ${f.docs}`, 'We run them together on a call', 'You see the accuracy on every field']),
      slide('pilot', 'Pilot', 'A Short Pilot, with a Clear Goal', ['Choose the document types to start with', 'Agree on the accuracy that counts as a success', 'Compare the results with how you work today']),
      slide('timeline', 'Timeline', 'How We Start', []),
      slide('pricing', 'Pricing', 'What It Costs', []),
      slide('security', 'Security', 'Built for Sensitive Documents', ['EU data residency, on every plan', 'Zero data retention and a BAA for HIPAA, included on Growth and Enterprise', 'SSO, SAML, RBAC, and BYOC or hybrid deployments, on Enterprise'], ['Healthcare', 'Insurance', 'Fintech', 'Lending'].includes(f.industry)),
      slide('next', 'Next Steps', 'Next Steps', ['Pick the documents for the demo', 'Choose who from your team should join', 'Set a date for the call']),
      slide('contact', 'Contact Information', 'Contact Information', []),
    ],
  };
}
function slideHtml(s, d, f, n, shared) {
  const lines = s.text.split('\n').map((x) => x.trim()).filter(Boolean);
  const body = s.id === 'cover' ? `<p class="cb-sub" data-list="text">${lines.map((x) => `<span data-item><span data-l>${esc(x)}</span></span>`).join('')}</p>`
    : (lines.length ? `<ul data-list="text">${lines.map((x) => `<li data-item><span data-l>${esc(x)}</span></li>`).join('')}</ul>` : '')
      + (s.id === 'products' ? `<div class="cb-products">${productsHtml(d, f.docs)}</div>` : '')
      + (s.id === 'timeline' ? stepsHtml(shared, d) : '')
      + (s.id === 'contact' ? contactHtml(shared, d) : '')
      + (s.id === 'pricing' ? `${priceHtml(d)}<p class="cb-lead">${own(d, 'price.lead', `${PRICING[d.plan].lead}:`)}</p><ul class="cb-covers">${PRICING[d.plan].includes.map((x, i) => own(d, `price.covers.${i}`, x, 'li')).join('')}</ul>` : '');
  return `
  <article class="cb-sheet cb-slide ${s.id === 'cover' ? 'cover' : ''}"><div class="cb-in">
    ${s.id === 'cover' ? `<header>${logo}</header>` : ''}
    <h2 data-f="title">${esc(s.title)}</h2>${body}
    <footer>${s.id === 'cover' ? own(d, 'month', today()) : `${logo}<span>${n}</span>`}</footer>
  </div></article>`;
}

export function renderDeck(el, { toast }) {
  const f = factsOf(ui.company);
  const d = structuredClone(saved('deck') || newDeck(f));
  // A deck saved before there was a slide for the timeline or the contact gets it now.
  for (const [id, after] of [['timeline', 'pilot'], ['contact', 'next']]) {
    if (!d.slides.some((s) => s.id === id)) d.slides.splice(d.slides.findIndex((s) => s.id === after) + 1, 0, newDeck(f).slides.find((s) => s.id === id));
  }
  const shared = { ...newPager(f), ...saved('pager') };
  ui.slide = Math.min(ui.slide, d.slides.length - 1);
  const pageNumber = (s) => d.slides.filter((x) => x.on).indexOf(s) + 1;
  el.innerHTML = `
    <div class="plg cb">
      <h1>Deck Builder</h1>
      <p class="lede">Pick a company to get a short deck for the call. Choose the slides, change any of the words in the boxes or right on the slide, then save it as a PDF.</p>
      ${whyHtml('collateral-deck')}
      <div class="cb-cols">
        <form class="plg-detail fb-form" novalidate>
          <h2 class="h2">Details</h2>
          ${companyField()}
          <fieldset class="cb-slides"><legend>Slides</legend><ol></ol></fieldset>
          ${usesField(d.uses)}
          ${priceFields(d)}
          ${dateFields(shared)}
          ${contactFields(shared)}
          <small class="muted">The dates and contact are the same on the One Pager for this company, so a change here changes both.</small>
          ${buttons}
        </form>
        <div>
          <h2 class="h2 cb-h">Preview</h2>
          <p class="section-desc cb-hint">${HINT}</p>
          <div class="cb-view" role="region" aria-label="Preview"></div>
          <div class="cb-nav"><button type="button" class="btn" data-go="-1">← Previous</button><span role="status"></span><button type="button" class="btn" data-go="1">Next →</button></div>
          <div class="plg-detail fb-form cb-edit"></div>
        </div>
      </div>
      <p class="mx-foot">Sample companies. Scores, signals, notes, and deals are never shown here. The email and phone number are placeholders, and Growth and Enterprise prices are our own assumptions, so check them before you present.</p>
    </div>`;

  const drawSlide = () => {
    const s = d.slides[ui.slide];
    const count = d.slides.filter((x) => x.on).length;
    el.querySelector('.cb-view').innerHTML = slideHtml(s, d, f, pageNumber(s) || '', shared);
    ready();
    el.querySelector('.cb-view').classList.toggle('off', !s.on);
    el.querySelector('.cb-nav span').textContent = s.on ? `Slide ${pageNumber(s)} of ${count}` : 'Left out of the deck';
    el.querySelector('[data-go="-1"]').disabled = ui.slide === 0;
    el.querySelector('[data-go="1"]').disabled = ui.slide === d.slides.length - 1;
    el.querySelector('[data-pdf]').disabled = !count;
    checkShared(el, shared, d.plan);
  };
  const drawList = (focus) => {
    el.querySelector('.cb-slides ol').innerHTML = d.slides.map((s, i) => `
      <li class="${i === ui.slide ? 'on' : ''}">
        <input type="checkbox" data-on="${i}" ${s.on ? 'checked' : ''} aria-label="Include ${s.name}" />
        <button type="button" class="cb-pick" data-pick="${i}" ${i === ui.slide ? 'aria-current="true"' : ''}>${s.name}</button>
        <button type="button" class="cb-move" data-move="${i}" data-by="-1" aria-label="Move ${s.name} up" ${i ? '' : 'disabled'}>↑</button>
        <button type="button" class="cb-move" data-move="${i}" data-by="1" aria-label="Move ${s.name} down" ${i < d.slides.length - 1 ? '' : 'disabled'}>↓</button>
      </li>`).join('');
    if (focus) (el.querySelector(`${focus}:not(:disabled)`) || el.querySelector(`[data-pick="${ui.slide}"]`)).focus({ preventScroll: true });
  };
  const drawEdit = () => {
    const s = d.slides[ui.slide];
    el.querySelector('.cb-edit').innerHTML = `<h2 class="h2">Edit This Slide</h2>${text('title', 'Title', s.title, 70)}${text('text', s.id === 'cover' ? 'Line under the title' : 'Points, one on each line', s.text, 360, 4)}`;
  };
  const again = (focus) => { renderDeck(el, { toast }); el.querySelector(focus)?.focus({ preventScroll: true }); };
  const change = wire(el, 'deck', d, { toast, draw: drawSlide, again,
    pdf: () => printPages(d.slides.filter((s) => s.on).map((s) => slideHtml(s, d, f, pageNumber(s), shared)).join(''), '13.333in 7.5in', `Extend for ${ui.company} - Deck`) });
  el.querySelectorAll(SHARED.map((n) => `[name=${n}]`).join(', ')).forEach((x) => x.addEventListener('input', () => { shared[x.name] = x.value; if (x.name === 'slack') forget(shared, 'slack.'); keep('pager', shared); drawSlide(); }));
  const ready = bindSheet(el.querySelector('.cb-view'), {
    doc: d, draw: drawSlide, toast, limits: { title: 70, text: 360 }, edited: () => keep('deck', d),
    set: (name, value) => {
      if (SHARED.includes(name)) { shared[name] = value; if (name === 'slack') forget(shared, 'slack.'); keep('pager', shared); }
      else { d.slides[ui.slide][name] = value; keep('deck', d); }
      el.querySelector(`.cb [name=${name}]`).value = value;
    },
  });
  const pick = (i, focus) => { ui.slide = i; drawList(focus); drawSlide(); drawEdit(); };

  el.querySelector('.cb-slides').addEventListener('click', ({ target }) => {
    const b = target.closest('[data-pick], [data-move]');
    if (!b) return;
    if (b.dataset.pick) { pick(Number(b.dataset.pick), `[data-pick="${b.dataset.pick}"]`); return; }
    const from = Number(b.dataset.move), to = from + Number(b.dataset.by);
    d.slides.splice(to, 0, ...d.slides.splice(from, 1));
    keep('deck', d);
    pick(to, `[data-move="${to}"][data-by="${b.dataset.by}"]`);
  });
  el.querySelector('.cb-slides').addEventListener('change', ({ target }) => {
    const i = Number(target.dataset.on);
    d.slides[i].on = target.checked;
    keep('deck', d);
    pick(i, `[data-on="${i}"]`);
  });
  el.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => pick(ui.slide + Number(b.dataset.go))));
  el.querySelector('.cb-edit').addEventListener('input', ({ target }) => { d.slides[ui.slide][target.name] = target.value; change(); });
  pick(ui.slide);
}
