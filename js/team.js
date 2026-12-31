// The team. SAMPLE DATA: the names are placeholders and the numbers are made up. Change them here, and they change everywhere: the sequences on
// Enrichment and Sequencing in Sales Operations, and the workspace leads on Activity Mapping in Growth Operations.
// Team Bandwidth Management has its own list, with roles, in revenue-ops/js/team.js.
// email and linkedin set how busy the sample data makes each person; on is whether their weekly run
// starts out on, until someone switches it on the page.
// The workspace leads are everyone who isn't one of the GTM_LEADS below.
export const TEAM = [
  { name: 'Team Member 1', email: 5, linkedin: 16 },
  { name: 'GTM Associate 1', email: 3, linkedin: 9, on: true },
  { name: 'GTM Associate 2', email: 7, linkedin: 12 },
  { name: 'GTM Associate 4', email: 2, linkedin: 14 },
  { name: 'Team Member 2', email: 6, linkedin: 11, on: true },
  { name: 'Team Member 3', email: 2, linkedin: 5 },
  { name: 'GTM Associate 6', email: 4, linkedin: 0, noLinkedin: true },
  { name: 'Team Member 4', email: 3, linkedin: 8 },
  { name: 'Team Member 5', email: 5, linkedin: 10 },
  { name: 'Team Member 6', email: 3, linkedin: 13 },
  { name: 'Team Member 7', email: 4, linkedin: 6 },
  { name: 'GTM Associate 3', email: 4, linkedin: 11 },
  { name: 'Team Member 8', email: 6, linkedin: 9 },
  { name: 'GTM Associate 5', email: 3, linkedin: 12 },
  { name: 'GTM Associate 7', email: 5, linkedin: 9 },
];

// The GTM associates, who share out the accounts and deals on every Sales Operations page.
// Each name must be spelled the same as in the list above.
export const GTM_LEADS = ['GTM Associate 1', 'GTM Associate 2', 'GTM Associate 3', 'GTM Associate 4', 'GTM Associate 5', 'GTM Associate 6', 'GTM Associate 7'];

// The account executive each GTM associate works with. Mission Control, the Timing Engine and Performance show the account
// executive who owns a deal, and other pages the GTM associate, so filtering by either finds the same deals. The first five
// associates have one each, and the last two work with Jordan and Priya.
export const ACCOUNT_EXECUTIVES = ['Maya', 'Jordan', 'Priya', 'Ken', 'Rohan'];
const WORKS_WITH = ['Maya', 'Jordan', 'Priya', 'Ken', 'Rohan', 'Jordan', 'Priya'];
export const aeOf = (associate) => WORKS_WITH[GTM_LEADS.indexOf(associate)];
export const associateOf = (ae) => GTM_LEADS[WORKS_WITH.indexOf(ae)];
