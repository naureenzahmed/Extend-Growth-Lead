import { STATUSES } from './accountStatus.js';

// The pipeline status of a company, for the filter on Mission Control. Every company has exactly one.
const LATE_FROM = STATUSES.indexOf('Pricing negotiations'); // from here on an open deal is late stage
export const PIPELINE = {
  untouched: 'No outreach done',
  call: 'Need to call outbound',
  early: 'In pipeline',
  late: 'Late stage pipeline',
  won: 'Closed won deal',
  lost: 'Lost pipeline',
};
export const isLateStage = (status) => STATUSES.indexOf(status) >= LATE_FROM;

// Whether anybody there was emailed or messaged, including from this site.
const contacted = (a, mem) => Boolean(a.activity) || a.people.some((p) => p.lastEmail || p.lastLinkedin || mem.enrolled?.[p.id]);

// deal is the one from allDeals(), if there is one. It has no status when somebody took the status away.
export function pipelineOf(a, deal, mem) {
  if (deal?.status) return deal.open ? (isLateStage(deal.status) ? 'late' : 'early') : 'won';
  if (deal || a.history) return 'lost';
  return contacted(a, mem) ? 'call' : 'untouched';
}
