import { CREDITS_PER_WORKSPACE, PLANS, PRICING, commitmentOf, creditPriceOf, creditText, priceOf } from '../revenue-ops/js/assumptions.js';
import { PLAN_NAMES } from '../revenue-ops/js/customer-list.js';
import { esc } from './accountPage.js';
import { BY_PLAN, EVERY_PLAN, PAID, QUESTIONS, dollars, onPlan, pickedText, planText, rateOf, usageOf } from './pricingFeatures.js';

// Common Pricing Questions on the Pricing Calculator: type a question and get the answer from the pricing information
// on that page. It finds the best match by the words used. It is not an AI model, nothing leaves the browser, and when
// nothing matches it says so instead of guessing.

/* ---------- What it can answer ---------- */
const plansOf = (key) => PLANS.map((p) => `${PLAN_NAMES[p]}: ${onPlan(key, p) === false ? 'not available' : planText(key, p)}`).join('. ');
const MORE_WORDS = { // other words people use for the same thing
  retention: 'zdr delete store keep', residency: 'europe european gdpr region', baa: 'hipaa health healthcare', discounts: 'cheaper discount', terms: 'contract legal agreement',
  byoc: 'cloud aws hosted premise onprem', access: 'login permission role security', engineering: 'engineer', support: 'help contact', limits: 'limit', documents: 'concurrency throughput once parallel same time', pages: 'concurrency throughput',
  verify: 'fraud fake tamper', edit: 'form fill', extract: 'extraction operator', split: 'splitting', classify: 'classification', parse: 'parsing ocr',
};
// title and more are what it is about; weight lifts the entries that are more exact than a plan name.
const ENTRIES = [
  ...QUESTIONS.map(([title, text], i) => ({ title, text, weight: 3, more: ['calculate calculated work', 'difference mode vs versus', 'minimum contract', 'volume lower'][i] })),
  ...Object.entries(PAID).map(([k, f]) => ({
    title: f.name, more: MORE_WORDS[k], weight: 3,
    text: `${f.what} ${f.note}. The public prices per 1,000 pages: ${Object.keys(f.modes).map((m) => `${rateOf(k, m).name} ${rateOf(k, m).thousand}`).join(', ')}.`,
  })),
  ...Object.entries(BY_PLAN).map(([k, f]) => ({ title: f.name, more: MORE_WORDS[k], weight: 3, text: `${f.what} ${plansOf(k)}.` })),
  ...Object.values(EVERY_PLAN).flat().map(([title, what]) => ({ title, weight: 3, text: `${what} It is available on every plan.` })),
  ...PLANS.map((p) => ({
    title: PLAN_NAMES[p], more: p, weight: 2,
    text: `${PRICING[p].who} ${PRICING[p].most ? `Extend lists this price as custom. At our maximum discount of ${PRICING[p].most}%, a credit costs ${creditText(p)}, or $${priceOf(p).toLocaleString('en-US')} a month for an average workspace. The minimum commitment is ${commitmentOf(p)}.` : `A credit costs ${creditText(p)}, or $${priceOf(p).toLocaleString('en-US')} a month for an average workspace, with no minimum commitment.`} ${PRICING[p].lead}: ${PRICING[p].includes.join('; ')}.`,
  })),
  { title: 'Credits', more: 'credit', weight: 3.2, text: `Credits are how Extend charges. Each feature uses a set number of credits per page. One credit costs ${PLANS.map((p) => `${creditText(p)} on ${PLAN_NAMES[p]}`).join(', ')}. The last two are at our maximum discounts.` },
  { title: 'Free credits', more: 'trial try start', weight: 3, text: 'Everyone starts with 10,000 free credits, worth $100. No contract or sales call is needed on Pay As You Go.' },
  { title: 'Minimum commitment', more: 'commit', weight: 3.2, text: `${PLANS.map((p) => `${PLAN_NAMES[p]}: ${commitmentOf(p) === 'None' ? 'none' : commitmentOf(p)}`).join('. ')}.` },
  { title: 'Maximum discount', more: 'percent off', weight: 3.2, text: `Up to ${PRICING.growth.most}% on Growth and ${PRICING.enterprise.most}% on Enterprise. Pay As You Go has no volume discount.` },
  { title: 'Workspaces', more: 'workspace', weight: 2.5, text: `One workspace is one document workflow. We assume an average one uses ${CREDITS_PER_WORKSPACE.toLocaleString('en-US')} credits a month.` },
  { title: 'Compare plans', more: 'difference between three which options tier', weight: 2.6, text: `${PLANS.map((p) => `${PLAN_NAMES[p]}: ${PRICING[p].who} ${creditText(p)} per credit`).join('. ')}. Growth and Enterprise are at our maximum discounts. The full table is right below.` },
];

/* ---------- Finding the answer ---------- */
const SKIP = new Set('a an and are as at be by can cost costs do does each expensive for from get has have how i if in is it its many me more much my need of on one or our per please plan plans price prices pricing pay that the their them there they this to us use used uses want we what when where who will with would you your included include includes available feature features extend page pages document documents month monthly about tell mean means'.split(' '));
const words = (s) => (s.toLowerCase().replace(/-/g, ' ').match(/[a-z]+|\d[\d,]*\+?/g) || []).map((w) => (w.length > 3 ? w.replace(/(?<!s)s$/, '') : w));
const useful = (s) => new Set(words(s).filter((w) => !SKIP.has(w) && !SKIP.has(`${w}s`)));
const INDEX = ENTRIES.map((e) => ({ ...e, about: useful(`${e.title} ${e.more || ''}`), name: useful(e.title) }));
const rarity = (w) => 1 + Math.log(INDEX.length / Math.max(1, INDEX.filter((e) => e.about.has(w)).length));

// "How much is 5,000 pages of Light Extract?" is worked out instead of looked up.
function sumFor(question) {
  const n = question.match(/(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|m|million)?[\s-]*pages?\b/i);
  if (!n) return null;
  const pages = Math.round(Number(n[1].replace(/,/g, '')) * ({ k: 1e3, thousand: 1e3, m: 1e6, million: 1e6 }[n[2]?.toLowerCase()] || 1));
  const asked = new Set(words(question));
  const picked = {};
  for (const [k, f] of Object.entries(PAID)) {
    if (![k, ...MORE_WORDS[k].split(' ')].some((w) => asked.has(w))) continue;
    picked[k] = Object.keys(f.modes).find((m) => m !== 'both' && asked.has(m)) || f.first;
  }
  if (!Object.keys(picked).length || !pages || pages > 1e9) return null;
  const { credits } = usageOf(picked, Object.fromEntries(Object.keys(picked).map((k) => [k, pages])));
  const plan = PLANS.find((p) => asked.has(p)) || 'payg';
  return {
    title: `${pages.toLocaleString('en-US')} pages`,
    text: `${dollars(credits * creditPriceOf(plan))} on ${PLAN_NAMES[plan]}${PRICING[plan].most ? `, at our maximum discount of ${PRICING[plan].most}%` : ''}. That is ${credits.toLocaleString('en-US')} credits for ${pickedText(picked)}.${picked.parse === 'auto' ? ' Auto is counted at its highest price.' : ''}${picked.verify === 'agentic' ? ' This counts 10 pages to a document.' : ''}`,
  };
}

export function answerTo(question) {
  const exact = QUESTIONS.find(([q]) => q.toLowerCase() === question.trim().toLowerCase());
  if (exact) return { title: exact[0], text: exact[1] };
  const sum = sumFor(question);
  if (sum) return sum;
  const asked = [...useful(question)];
  const [best] = INDEX.map((e) => ({
    e, score: e.weight * asked.reduce((n, w) => n + (e.about.has(w) ? rarity(w) * (e.name.has(w) ? 1.2 : 1) : 0), 0) - e.name.size * 0.1,
  })).sort((x, y) => y.score - x.score);
  return best.score > 1 ? { title: best.e.title, text: best.e.text } : null;
}

/* ---------- The chat box ---------- */
const NONE = 'I could not find that in the pricing information on this page. Try the name of a feature or a plan, or ask what a number of pages would cost.';
let said = []; // the questions asked so far, kept while the site is open

export function bindChat(el) {
  const log = el.querySelector('[role=log]');
  const draw = () => {
    log.innerHTML = `<p class="ch-us">Ask me anything about Extend’s pricing.</p>${said.map(({ q, a }) => `<p class="ch-you">${esc(q)}</p><p class="ch-us">${a ? `<b>${esc(a.title)}</b>${esc(a.text)}` : NONE}</p>`).join('')}`;
    log.scrollTop = log.scrollHeight;
  };
  const ask = (q) => { said = [...said.slice(-19), { q, a: answerTo(q) }]; draw(); };
  const form = el.querySelector('form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = form.question.value.trim();
    if (!q) return;
    form.reset();
    ask(q);
  });
  el.querySelectorAll('[data-ask]').forEach((b) => b.addEventListener('click', () => ask(b.textContent)));
  draw();
}

export const chatHtml = () => `
  <div class="plg-detail pc-chat">
    <div class="ch-log" role="log" aria-label="Answers" tabindex="0"></div>
    <div class="ch-ideas">${[...QUESTIONS.map(([q]) => q), 'What would 5,000 pages of Extract cost?'].map((q) => `<button type="button" data-ask>${q}</button>`).join('')}</div>
    <form><input class="q-input" name="question" maxlength="200" autocomplete="off" placeholder="Put in a question" aria-label="Your pricing question" /><button class="btn dark" type="submit">Ask</button></form>
    <small>Answers come from the pricing information on this page.</small>
  </div>`;
