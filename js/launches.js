import { TODAY, isoDate } from './data.js';

// Every product and feature launch, for the marketing Calendar and Online Engagement.
// THESE LAUNCHES ARE REAL, with the dates on Extend's own blog, changelog and GitHub, read in December 2026. To add one, add a line:
// the date, its name, one of KINDS, what is new, and the announcement.
export const KINDS = ['New product', 'New version', 'New feature'];
const [PRODUCT, VERSION, FEATURE] = KINDS;
const SITE = 'https://www.extend.ai/resources/', CHANGELOG = 'https://docs.extend.ai/changelog';
const REAL = [
  ['2025-09-30', 'Composer', PRODUCT, 'An agent that improves extraction schemas by testing them on your own documents', `${SITE}product-launch-composer`],
  ['2025-12-17', 'Edit', PRODUCT, 'Fills in any form with one API', `${SITE}introducing-edit-a-single-api-to-fill-any-form-programmatically`],
  ['2026-01-07', 'Memory', FEATURE, 'Learns from documents that people already checked', `${SITE}introducing-memory-teaching-document-processing-systems-to-learn-from-visual-patterns`],
  ['2026-01-13', 'Review Agent', FEATURE, 'Checks each extracted field and says how sure it is', `${SITE}introducing-review-agent-re-gaining-confidence-in-confidence-scores`],
  ['2026-05-14', 'Extract 4.8', VERSION, 'Better models for extraction and for long lists', CHANGELOG],
  ['2026-05-26', 'Parse 2.0', VERSION, 'A new parsing engine, launched with the RealDoc-Bench benchmark', `${SITE}parse-2-and-realdocbench-launch`],
  ['2026-06-09', 'Extend UI Kit', PRODUCT, 'Open source components for building document apps', `${SITE}extend-ui-kit`],
  ['2026-06-24', 'Excel details in Parse', FEATURE, 'Keeps cell references, formulas, and formatting from Excel files', CHANGELOG],
  ['2026-07-27', 'Workflows v2', VERSION, 'Build workflows in plain English, or manage them as code', `${SITE}workflows-upgrade-build-in-natural-language-manage-as-code`],
  ['2026-08-05', 'Extend Templates', PRODUCT, 'Ready-made recipes for common documents', `${SITE}introducing-extend-templates-ready-made-document-processing-recipes-for-agents`],
  ['2026-08-27', 'Light Parse', PRODUCT, 'Lower-cost parsing for simple documents', `${SITE}introducing-light-parse`],
  ['2026-09-10', 'Edit upgrade', VERSION, 'Finds form fields better, even on poor scans', `${SITE}introducing-edit-upgrade`],
  ['2026-09-15', 'Auto-Router', FEATURE, 'Picks Light or Performance Parse for each page', `${SITE}introducing-auto-router-for-parsing`],
  ['2026-10-07', 'Operator-1', PRODUCT, 'An agent that extracts data from long and complex documents', `${SITE}introducing-operator-1`],
  ['2026-10-15', 'Parse 2.1', VERSION, 'Better tables and checkboxes, and faster parsing', CHANGELOG],
  ['2026-10-19', 'Extend Verify', PRODUCT, 'Detects signs of document fraud', `${SITE}introducing-extend-verify`],
  ['2026-11-23', 'Extend 2.5', VERSION, 'Faster, lower-cost parsing, Classify Instant, and better splitting', `${SITE}extend-2.5-cheaper-faster-better-document-processing`],
  ['2026-11-25', 'Confidence scores in Split', FEATURE, 'Shows how sure each split is, with other options to pick from', CHANGELOG],
  ['2026-12-22', 'Extend OfficeKit', PRODUCT, 'Open source tools to read, show, and edit Word, Excel, and PowerPoint files', 'https://github.com/extend-hq/office-kit'],
  ['2026-12-22', 'Batch Verify', FEATURE, 'Checks up to 1,000 files in one request', CHANGELOG],
];
// SAMPLE DATA: made-up examples of what could come next, in days from today. Replace them with the product team's plan.
const EXAMPLES = [
  [20, 'OfficeKit 2.0', VERSION, 'Example of a second version'],
  [41, 'Verify 2.0', VERSION, 'Example of a second version'],
  [55, 'Batch Edit', FEATURE, 'Example of a new feature'],
  [69, 'Parse 3.0', VERSION, 'Example of a third version'],
];
// A Tuesday, the one in the same week.
const inDays = (n) => { const d = new Date(TODAY); d.setDate(d.getDate() + n); d.setDate(d.getDate() + 2 - (d.getDay() || 7)); return isoDate(d); };
const make = (date, name, kind, about, url, example = false) => ({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), date, name, kind, about, url, example });
export const LAUNCHES = REAL.map((x) => make(...x));
export const PLANNED = EXAMPLES.map(([days, name, kind, about]) => make(inDays(days), name, kind, about, '', true));
