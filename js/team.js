// The team. The names and roles are the real ones. SAMPLE DATA: everything else about them on this site is made up, such as who owns which
// company, their hours and their numbers. This is the one list of who is on it, and every page uses it. Team Bandwidth Management adds
// everyone's hours (revenue-ops/js/team.js).
export const ROLE_OF = {
  Veerpartap: 'Account Executive',
  'Mike B.': 'GTM', Scott: 'GTM', Jack: 'GTM', Sasha: 'GTM', Aiden: 'GTM', Charles: 'GTM', Daniel: 'GTM', Sophia: 'GTM',
  Rohan: 'SDR',
  Zeke: 'Account Manager',
  Sydney: 'Forward Deployed Engineer', Matthew: 'Forward Deployed Engineer', Addison: 'Forward Deployed Engineer',
  Shruthi: 'Solutions Engineer',
  Devion: 'Presales',
  Harvey: 'Head of Customer Success',
  Chaner: 'Support Lead',
  'Mike D.': 'Head of Sales',
  Victor: 'Growth Engineer',
  Bo: 'Marketing',
};
const inRole = (...roles) => Object.keys(ROLE_OF).filter((name) => roles.includes(ROLE_OF[name]));
// ASSUMPTIONS: the account executive and everyone in GTM own accounts and deals, and each works with one forward deployed engineer.
export const ACCOUNT_OWNERS = inRole('Account Executive', 'GTM');
export const ENGINEERS = inRole('Forward Deployed Engineer');
export const [SDR] = inRole('SDR');
export const [SUPPORT] = inRole('Support Lead');
export const [SALES_HEAD] = inRole('Head of Sales');
const [SUCCESS_HEAD] = inRole('Head of Customer Success');
export const ENGINEER_OF = Object.fromEntries(ACCOUNT_OWNERS.map((name, i) => [name, ENGINEERS[i % ENGINEERS.length]]));
// ASSUMPTIONS: who each of the two heads leads.
export const MANAGER_OF = Object.fromEntries([
  ...[...ACCOUNT_OWNERS, SDR, ...inRole('Solutions Engineer', 'Presales')].map((name) => [name, SALES_HEAD]),
  ...[...inRole('Account Manager'), ...ENGINEERS, SUPPORT].map((name) => [name, SUCCESS_HEAD]),
]);

// How busy the sample data makes each book of accounts, and the SDR, on Enrichment and Sequencing. on is whether their
// weekly run starts out on, until someone switches it on the page.
export const TEAM = [
  { name: 'GTM Associate 1', email: 3, linkedin: 9, on: true },
  { name: 'GTM Associate 2', email: 7, linkedin: 12 },
  { name: 'GTM Associate 3', email: 4, linkedin: 11 },
  { name: 'GTM Associate 4', email: 2, linkedin: 14 },
  { name: 'GTM Associate 5', email: 3, linkedin: 12 },
  { name: 'GTM Associate 6', email: 4, linkedin: 0, noLinkedin: true },
  { name: 'GTM Associate 7', email: 5, linkedin: 9 },
  { name: 'GTM Associate 8', email: 4, linkedin: 10 },
  { name: 'GTM Associate 9', email: 3, linkedin: 13 },
  { name: SDR, email: 9, linkedin: 18, on: true },
];

// The books of accounts that the sample data is made from, one for each account owner. These names are only used in the code and are never
// shown: aeOf gives the owner each one belongs to.
export const GTM_LEADS = ACCOUNT_OWNERS.map((_, i) => `GTM Associate ${i + 1}`);
export const aeOf = (associate) => ACCOUNT_OWNERS[GTM_LEADS.indexOf(associate)];
export const associateOf = (owner) => GTM_LEADS[ACCOUNT_OWNERS.indexOf(owner)];
