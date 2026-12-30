import { CREDITS_PER_WORKSPACE, CREDIT_PRICE, PLANS, PRICING, creditPriceOf } from '../revenue-ops/js/assumptions.js';
import { PLAN_NAMES } from '../revenue-ops/js/customer-list.js';

// What Extend charges for, what each feature means, and which plan it comes with. The prices and the plans are the ones
// on extend.ai/pricing, and the explanations follow its documentation. The Pricing Calculator, the One Pager and the
// Deck Builder all read from here. What a credit costs on each plan is in revenue-ops/js/assumptions.js.

/* ---------- Features that use credits ---------- */
// credits is how many each page uses: one number, or the lowest and the highest. doc is an extra fee in dollars for each document.
export const PAID = {
  parse: {
    name: 'Parse', first: 'performance', note: 'Runs automatically with Extract and Split',
    what: 'Turns a document into clean text and tables, including scans, handwriting, and charts.',
    modes: {
      light: ['Light', 0.2, 'The cheapest. Good for simple pages in high volume.'],
      performance: ['Performance', 1, 'The most accurate. Best for hard scans, handwriting, and complex tables.'],
      auto: ['Auto', [0.2, 1], 'Looks at each page and picks Light or Performance for it.'],
    },
  },
  extract: {
    name: 'Extract', first: 'performance', note: 'Parse billed separately', parses: true,
    what: 'Pulls the exact fields you ask for out of a document, such as the total and the due date on an invoice.',
    modes: {
      light: ['Light', 0.7, 'The cheapest. Good for simple documents.'],
      performance: ['Performance', 3, 'More accurate. Best when the documents vary or have complex tables.'],
      operator: ['Operator-1', 5, 'An agent plans the work and checks it. Best for long documents with many tables.'],
    },
  },
  split: {
    name: 'Split', first: 'performance', note: 'Parse billed separately', parses: true,
    what: 'Breaks one large file into the separate documents inside it, such as a loan package.',
    modes: {
      light: ['Light', 0.25, 'Faster and cheaper.'],
      performance: ['Performance', 2, 'The most accurate.'],
    },
  },
  classify: {
    name: 'Classify', first: 'standard', note: 'No parsing required',
    what: 'Works out what type of document each file is, so it goes to the right place.',
    modes: {
      standard: ['Standard', 0.5, 'The usual choice.'],
      instant: ['Instant', 0.1, 'The cheapest way to sort documents.'],
    },
  },
  edit: {
    name: 'Edit', first: 'filling', note: 'Filling without a schema also runs Form detection',
    what: 'Fills in PDF forms from your data and gives back the finished file.',
    modes: {
      filling: ['Filling', 1, 'Fills the form when you already know its fields (you have a schema).'],
      both: ['Filling and Form detection', 3, 'Finds the fields, then fills them. This is what runs when there is no schema: 1 credit for Filling and 2 for Form detection.'],
      detection: ['Form detection', 2, 'Only finds the fields on a form.'],
    },
  },
  verify: {
    name: 'Verify', first: 'standard', note: 'Parse included',
    what: 'Checks a document for signs of fraud, such as edited numbers, a changed file, or AI-generated pages.',
    modes: {
      standard: ['Standard', 3, 'The faster check, for high volume.'],
      agentic: ['Agentic', 4, 'An agent also reads the document for totals and dates that do not add up. Each document adds $0.35.', 0.35],
    },
  },
};
const DOC_PAGES = 10; // the size of document in Extend's own pricing examples

export function dollars(v) {
  const n = Math.round(v * 1e4) / 1e4; // 0.007 * 1000 is a hair over 7 in JavaScript
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 4 })}`;
}
const span = ([low, high], show) => (low === high ? show(low) : `${show(low)}–${show(high)}`);
const range = (credits) => (Array.isArray(credits) ? credits : [credits, credits]);

// What one feature costs at the public price. $0.03 a page, and $30 for 1,000 pages
export function rateOf(key, mode) {
  const [name, credits, what, doc = 0] = PAID[key].modes[mode];
  const r = range(credits);
  return {
    key, mode, name, what, doc, range: r,
    page: span(r, (c) => dollars(c * CREDIT_PRICE)) + (doc ? ` + ${dollars(doc)} per document` : ''),
    thousand: span(r, (c) => dollars(c * CREDIT_PRICE * 1000)) + (doc ? ` + ${dollars(doc)} per document` : ''),
  };
}

// The features picked, as { extract: 'performance' }, with the Parse that Extract and Split need. Every page is parsed
// once. When Parse is not picked, it matches the others: Light if they are all Light, and Performance otherwise.
export function costOf(picked) {
  const keys = Object.keys(PAID).filter((k) => picked[k]);
  const lines = keys.map((k) => rateOf(k, picked[k]));
  const needs = keys.filter((k) => PAID[k].parses);
  if (needs.length && !picked.parse) lines.unshift({ ...rateOf('parse', needs.every((k) => picked[k] === 'light') ? 'light' : 'performance'), added: true });
  const fee = lines.reduce((n, l) => n + l.doc, 0);
  const sum = [0, 1].map((i) => lines.reduce((n, l) => n + l.range[i], 0));
  const perDoc = sum.map((c) => c * CREDIT_PRICE * DOC_PAGES + fee);
  return {
    lines,
    thousand: span(sum, (c) => dollars(c * CREDIT_PRICE * 1000)) + (fee ? ` + ${dollars(fee)} per document` : ''),
    document: span(perDoc, dollars),
    // How many pages this many credits pay for, when every page goes through everything picked.
    pages: (credits) => {
      const [most, least] = perDoc.map((d) => Math.floor((credits * CREDIT_PRICE * DOC_PAGES) / d + 1e-6));
      return span([least, most], (n) => Number(n.toPrecision(3)).toLocaleString('en-US'));
    },
  };
}
// The credits needed for the pages they expect in a month, as { extract: 50000 }. A page that goes through Extract and
// Split is parsed once, so Parse covers the larger of the two, or its own number if that is higher. ASSUMPTIONS: Auto
// counts every page as Performance, and a document has 10 pages, which sets the fee for each document on Agentic Verify.
export function usageOf(picked, pages) {
  const parsed = Math.max(0, ...Object.keys(PAID).filter((k) => PAID[k].parses && picked[k]).map((k) => pages[k] || 0));
  const lines = costOf(picked).lines.map((l) => {
    const n = l.key === 'parse' ? Math.max(pages.parse || 0, parsed) : pages[l.key] || 0;
    return { ...l, pages: n, credits: Math.ceil(n * l.range[1] + (Math.ceil(n / DOC_PAGES) * l.doc) / CREDIT_PRICE - 1e-6) };
  });
  return { lines, credits: lines.reduce((n, l) => n + l.credits, 0) };
}
export const pagesText = (picked, pages) => usageOf(picked, pages).lines.filter((l) => l.pages).map((l) => `${PAID[l.key].name} ${l.pages.toLocaleString('en-US')}`).join(', ');
export const pickedText = (picked) => costOf(picked).lines.map((l) => `${PAID[l.key].name} (${l.name}${l.added ? ', runs automatically' : ''})`).join(', ');

/* ---------- Features that depend on the plan ---------- */
// plans is what each plan gets: true is included and false is not available. pick puts it in the list a customer can ask for.
export const BY_PLAN = {
  documents: { name: 'Concurrent documents', plans: ['60', '180+', 'Custom'], what: 'How many documents can be processed at the same moment. Whichever limit is hit first, documents or pages, is the one that counts.' },
  pages: { name: 'Concurrent pages', plans: ['500', '3,500+', 'Custom'], what: 'How many pages can be processed at the same moment, across all documents.' },
  retention: { name: 'Custom and zero-data retention policies', pick: true, plans: ['Available on request', true, true], what: 'You choose how long Extend keeps your documents, or that it keeps nothing after processing.' },
  residency: { name: 'EU Data Residency', pick: true, plans: [true, true, true], what: 'Your documents are stored and processed in the European Union.' },
  baa: { name: 'Business Associate Agreement', pick: true, plans: ['Add-on', true, true], what: 'The contract that US healthcare companies need under HIPAA before they can share patient information.' },
  discounts: { name: 'Volume discounts', pick: true, plans: [false, true, true], what: 'A lower price for each credit, so the cost per page drops as you process more.' },
  terms: { name: 'Custom MSA, DPA, SLA, and BAA', pick: true, plans: [false, true, true], what: 'Changes to the contracts: the main agreement (MSA), data processing (DPA), the service we promise (SLA), and healthcare (BAA).' },
  byoc: { name: 'BYOC (private VPC) and Hybrid deployments', pick: true, plans: [false, false, true], what: 'Extend runs inside your own cloud, or partly in yours and partly in ours. BYOC means bring your own cloud.' },
  engineering: { name: 'Deployed engineering', pick: true, plans: [false, false, true], what: 'Extend engineers work directly with your team.' },
  limits: { name: 'Rate limits', plans: ['Limited', 'High', 'Custom'], what: 'How many requests you can send to Extend in a short time.' },
  support: { name: 'Support', plans: ['Chat', 'Slack', 'Dedicated'], what: 'How you reach us: a chat, a private Slack channel, or a dedicated person.' },
  access: { name: 'Advanced RBAC, SSO, and SAML', pick: true, plans: [false, false, true], what: 'People sign in with their work account (SSO and SAML), and you decide what each role can see and do (RBAC).' },
};
export const NEEDS = Object.keys(BY_PLAN).filter((k) => BY_PLAN[k].pick);
export const firstPlan = (key) => BY_PLAN[key].plans.findIndex(Boolean);
export const onPlan = (key, plan) => BY_PLAN[key].plans[PLANS.indexOf(plan)];
// Included, Add-on, Starts at Growth
export function planText(key, plan) {
  const has = onPlan(key, plan);
  return has === true ? 'Included' : has || `Starts at ${PLAN_NAMES[PLANS[firstPlan(key)]]}`;
}
export const lower = (s) => s[0].toLowerCase() + s.slice(1);
export const needsText = (needs, plan) => needs.map((k) => `${BY_PLAN[k].name}${onPlan(k, plan) === true ? '' : ` (${lower(planText(k, plan))})`}`).join('; ');

// Whether these credits a month add up to the plan's minimum commitment within 12 months, at that plan's price.
export const reaches = (plan, credits) => credits * creditPriceOf(plan) * 12 >= PRICING[plan].least - 1e-6;
export const requires = (plan) => `Requires $${PRICING[plan].least.toLocaleString('en-US')} in credit spend`;

// ASSUMPTION: the plan we suggest, by how many workspaces they need. A feature that starts at a higher plan moves it up.
// A plan is never suggested when they would not reach its minimum, so it then moves down to the highest one they reach.
// credits is for each workspace, a month.
export function suggested(workspaces, needs = [], credits = CREDITS_PER_WORKSPACE) {
  const bySize = workspaces <= 1 ? 0 : workspaces < 10 ? 1 : 2;
  const top = Math.max(bySize, ...needs.map(firstPlan));
  return PLANS.slice(0, top + 1).findLast((p) => reaches(p, workspaces * credits));
}

/* ---------- Features on every plan ---------- */
export const EVERY_PLAN = {
  Parsing: [
    ['Parse tables, checkboxes, images, charts, and handwriting', 'Reads everything on the page, not only the typed text.'],
    ['Support 35+ file types', 'Works with more than 35 kinds of files, so you do not need to convert them first.'],
    ['Multilingual OCR', 'Reads scanned text in many languages.'],
    ['Agentic OCR', 'A vision model checks and corrects text that was hard to read, such as handwriting or a faded scan. It is off until you turn it on, and adds 1 credit for each page it corrects.'],
    ['Advanced table parsing', 'Keeps rows and columns in the right place, even in tables with merged cells.'],
    ['Signature detection', 'Finds where a document is signed.'],
    ['Bounding boxes', 'Shows the exact place on the page where each piece of text was found.'],
    ['Advanced chart parsing', 'Turns charts into data you can use.'],
  ],
  Extraction: [
    ['Schema generation', 'Suggests the list of fields to extract, so you do not start from an empty page.'],
    ['Citations', 'Links each value to the place in the document it came from.'],
    ['Advanced array extraction strategies', 'Ways to extract very long lists, such as hundreds of transactions. The most thorough one reads the document several times and doubles the Extract credits.'],
    ['Fast mode', 'Returns results sooner, for when speed matters most.'],
    ['2,000+ page support', 'Handles documents of more than 2,000 pages.'],
  ],
  Classification: [['Memory', 'Remembers documents your team already checked and uses them to classify similar ones.']],
  Splitting: [
    ['Large document splitting', 'Splits very long files.'],
    ['Instance detection', 'Tells apart documents of the same type in one file, such as three invoices in a row.'],
  ],
  Edit: [
    ['Agent form filling', 'Describe what to fill in plain language, and an agent puts it in the right fields.'],
    ['Template-based filling', 'Find the fields on a form once, then fill the same form again and again.'],
  ],
  Agents: [
    ['Composer', 'An agent that improves your setup by testing changes against documents you already checked.'],
    ['Review Agent', 'Looks over the extracted results, scores how sure it is, and flags what a person should check. Turning it on adds 1 credit for each page.'],
  ],
  Tooling: [
    ['Unlimited Studio seats', 'Everyone on the team can use Extend Studio, the web app, at no extra cost.'],
    ['Evaluation suites', 'Measure accuracy against documents where you already know the right answer.'],
    ['Workflows', 'Connect the steps, such as classify, split, and extract, so they run one after another.'],
  ],
};

/* ---------- Common questions ---------- */
export const QUESTIONS = [
  ['How is pricing calculated?', 'By credits, and one credit is $0.01 on Pay As You Go. Performance Extract costs $30 per 1,000 pages, and the Performance Parse that runs with it costs $10. So a 10-page document costs $0.40: $0.30 for Extract and $0.10 for Parse.'],
  ['How much does Light cost compared to Performance?', 'Light Parse costs $2 per 1,000 pages and Performance Parse $10. Light Extract costs $7 and Performance Extract $30. A 10-page extraction, with Parse, costs $0.09 in Light or $0.40 in Performance.'],
  ['Is there a monthly minimum, a contract, or a sales call?', 'Not on Pay As You Go. It starts with 10,000 free credits, and you pay only for what you process. Growth is an optional plan for higher volume, with custom prices. Enterprise is for teams that need BYOC or Hybrid deployment and custom agreements.'],
  ['Do credits get cheaper at higher volumes?', 'Yes. Growth and Enterprise have a lower price per credit, so the cost per page drops as you scale.'],
];
