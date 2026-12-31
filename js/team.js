// The team. SAMPLE DATA: the names are placeholders and the numbers are made up. This is the one list of who is on it, and every page uses it:
// five account executives, who own the accounts and deals, two people in GTM enablement who work with them, and two GTM managers.
// Team Bandwidth Management adds everyone's hours (revenue-ops/js/team.js).
export const ACCOUNT_EXECUTIVES = ['Maya', 'Jordan', 'Priya', 'Ken', 'Rohan'];
export const ENABLEMENT = ['Theo', 'Sam'];
export const MANAGERS = ['Eli', 'Darren'];
export const GROWTH = { Maya: 'Theo', Jordan: 'Sam', Priya: 'Sam', Ken: 'Theo', Rohan: 'Theo' }; // who in enablement works with each account executive
export const MANAGER_OF = { Maya: 'Darren', Jordan: 'Eli', Priya: 'Eli', Ken: 'Darren', Rohan: 'Darren', Theo: 'Darren', Sam: 'Eli' };

// How busy the sample data makes each book of accounts and each person in enablement on Enrichment and Sequencing. on is whether their
// weekly run starts out on, until someone switches it on the page.
export const TEAM = [
  { name: 'GTM Associate 1', email: 3, linkedin: 9, on: true },
  { name: 'GTM Associate 2', email: 7, linkedin: 12 },
  { name: 'GTM Associate 4', email: 2, linkedin: 14 },
  { name: 'GTM Associate 6', email: 4, linkedin: 0, noLinkedin: true },
  { name: 'GTM Associate 3', email: 4, linkedin: 11 },
  { name: 'GTM Associate 5', email: 3, linkedin: 12 },
  { name: 'GTM Associate 7', email: 5, linkedin: 9 },
  { name: 'Theo', email: 5, linkedin: 16 },
  { name: 'Sam', email: 6, linkedin: 11, on: true },
];

// The books of accounts that the sample data is made from. These names are only used in the code and are never shown: aeOf gives the
// account executive each one belongs to. The first five have one each, and the last two are Jordan's and Priya's.
export const GTM_LEADS = ['GTM Associate 1', 'GTM Associate 2', 'GTM Associate 3', 'GTM Associate 4', 'GTM Associate 5', 'GTM Associate 6', 'GTM Associate 7'];
const WORKS_WITH = ['Maya', 'Jordan', 'Priya', 'Ken', 'Rohan', 'Jordan', 'Priya'];
export const aeOf = (associate) => WORKS_WITH[GTM_LEADS.indexOf(associate)];
export const associateOf = (ae) => GTM_LEADS[WORKS_WITH.indexOf(ae)];
