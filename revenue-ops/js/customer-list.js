import { GTM_LEADS, aeOf } from '../../js/team.js';

// The customers. The named ones are real companies, from the customer logos on extend.ai, and the rest are placeholders.
// SAMPLE DATA: everything about all of them, such as revenue, plans, workspaces, users, deals and dates, is made up.
// Nobody at them is named, only job titles.
//
// type: 'direct' for a customer of our own or 'partner' for one that runs workspaces for its clients. Partners
// must include the first customer in the list.
// plan: 'payg', 'growth' or 'enterprise', which sets the price (see PRICING in assumptions.js). To move a customer
// to another plan, change it here and every page follows. SAMPLE DATA: large companies and partners are on
// Enterprise, mid-market ones mostly on Growth, and the smallest on Pay As You Go.
// industry, size and site: SAMPLE DATA. Leave site empty to show no link.
// champion: the job title of the person who backs us there, and championType how they do. SAMPLE DATA.
// share: how many of the document workflows they could run with us already have a workspace, in percent. SAMPLE DATA.
// The order is the order they joined in. SAMPLE DATA.
const c = (company, type, plan, industry, size, site, champion, reportsTo, championType, share) => ({ company, type, plan, industry, size, site, champion, reportsTo, championType, share });

export const CUSTOMERS = [
  c('Partner 1', 'partner', 'enterprise', 'Consulting', 'Mid-market', '', 'Solutions Director', 'Chief Executive Officer', 'Executive sponsor', 72),
  c('Mercury', 'direct', 'enterprise', 'Finance', 'Enterprise', '', 'VP of Engineering', 'Chief Technology Officer', 'Executive sponsor', 64),
  c('Customer 2', 'direct', 'enterprise', 'SaaS', 'Enterprise', '', 'Head of AI', 'Chief Technology Officer', 'Power user', 58),
  c('Axle', 'direct', 'growth', 'SaaS', 'Mid-market', '', 'Director of Document Operations', 'Chief Operating Officer', 'Power user', 47),
  c('Valon', 'direct', 'growth', 'Real estate', 'Mid-market', '', 'Engineering Manager', 'VP of Engineering', 'Power user', 55),
  c('Partner 2', 'partner', 'enterprise', 'Consulting', 'Startup', '', 'Director of Engineering', 'Founder', 'Technical champion', 61),
  c('Nudge', 'direct', 'payg', 'SaaS', 'Mid-market', '', 'Head of Product', 'Chief Executive Officer', 'Power user', 44),
  c('Nuvo Cargo', 'direct', 'growth', 'Logistics', 'Mid-market', '', 'Staff Software Engineer', 'VP of Engineering', 'Technical champion', 39),
  c('Collective', 'direct', 'payg', 'Finance', 'Mid-market', '', 'Machine Learning Lead', 'Head of AI', 'Executive sponsor', 52),
  c('Pallet', 'direct', 'growth', 'Logistics', 'Mid-market', '', 'VP of Operations', 'Chief Operating Officer', 'Power user', 48),
  c('Brex', 'direct', 'enterprise', 'Finance', 'Enterprise', '', 'VP of Engineering', 'Chief Technology Officer', 'Economic buyer', 27),
  c('FactSet', 'direct', 'enterprise', 'Finance', 'Enterprise', '', 'Head of AI', 'Chief Technology Officer', 'Executive sponsor', 41),
  c('Upstart', 'direct', 'enterprise', 'Finance', 'Enterprise', '', 'Director of Document Operations', 'Chief Operating Officer', 'Technical champion', 49),
  c('Customer 12', 'direct', 'growth', 'Insurance', 'Mid-market', '', 'Engineering Manager', 'VP of Engineering', 'Power user', 36),
  c('Partner 3', 'partner', 'enterprise', 'Consulting', 'Startup', '', 'Head of Automation', 'Managing Partner', 'Executive sponsor', 57),
  c('Square', 'direct', 'enterprise', 'Finance', 'Enterprise', '', 'Head of Product', 'Chief Executive Officer', 'Power user', 46),
  c('Vendr', 'direct', 'growth', 'SaaS', 'Mid-market', '', 'Staff Software Engineer', 'VP of Engineering', 'Power user', 62),
  c('Customer 15', 'direct', 'payg', 'Other', 'Mid-market', '', 'Machine Learning Lead', 'Head of AI', 'Economic buyer', 43),
  c('Amgen', 'direct', 'enterprise', 'Healthcare', 'Enterprise', '', 'VP of Operations', 'Chief Operating Officer', 'Executive sponsor', 31),
  c('Comulate', 'direct', 'growth', 'Insurance', 'Mid-market', '', 'VP of Engineering', 'Chief Technology Officer', 'Power user', 51),
  c('Partner 4', 'partner', 'enterprise', 'Consulting', 'Startup', '', 'Head of Integrations', 'Managing Director', 'Technical champion', 66),
  c('HomeLight', 'direct', 'growth', 'Real estate', 'Mid-market', '', 'Head of AI', 'Chief Technology Officer', 'Economic buyer', 45),
  c('OVRSEA', 'direct', 'growth', 'Logistics', 'Mid-market', '', 'Director of Document Operations', 'Chief Operating Officer', 'Executive sponsor', 38),
  c('DayDream', 'direct', 'growth', 'Healthcare', 'Mid-market', '', 'Engineering Manager', 'VP of Engineering', 'Executive sponsor', 53),
  c('Flatiron', 'direct', 'enterprise', 'Healthcare', 'Enterprise', '', 'Head of Product', 'Chief Executive Officer', 'Power user', 42),
  c('SamaCare', 'direct', 'growth', 'Healthcare', 'Mid-market', '', 'Staff Software Engineer', 'VP of Engineering', 'Power user', 59),
  c('Mandel AI', 'direct', 'payg', 'Logistics', 'Mid-market', '', 'Machine Learning Lead', 'Head of AI', 'Economic buyer', 40),
  c('Ironclad', 'direct', 'enterprise', 'SaaS', 'Enterprise', '', 'VP of Operations', 'Chief Operating Officer', 'Executive sponsor', 24),
  c('Zaya', 'direct', 'growth', 'Healthcare', 'Mid-market', '', 'VP of Engineering', 'Chief Technology Officer', 'Economic buyer', 67),
  c('Savvy', 'direct', 'growth', 'Finance', 'Mid-market', '', 'Head of AI', 'Chief Technology Officer', 'Power user', 50),
  c('Concentro', 'direct', 'payg', 'Finance', 'Mid-market', '', 'Director of Document Operations', 'Chief Operating Officer', 'Executive sponsor', 34),
  c('Opendoor', 'direct', 'enterprise', 'Real estate', 'Enterprise', '', 'Engineering Manager', 'VP of Engineering', 'Economic buyer', 22),
  c('Tesorio', 'direct', 'growth', 'Finance', 'Mid-market', '', 'Head of Product', 'Chief Executive Officer', 'Power user', 56),
  c('C.H. Robinson', 'direct', 'enterprise', 'Logistics', 'Enterprise', '', 'Staff Software Engineer', 'VP of Engineering', 'Executive sponsor', 33),
  c('Checkr', 'direct', 'enterprise', 'SaaS', 'Enterprise', '', 'Machine Learning Lead', 'Head of AI', 'Technical champion', 37),
  c('First American', 'direct', 'enterprise', 'Insurance', 'Enterprise', '', 'VP of Operations', 'Chief Operating Officer', 'Economic buyer', 26),
  c('AbstractOps', 'direct', 'payg', 'SaaS', 'Startup', '', 'VP of Engineering', 'Chief Technology Officer', 'Power user', 63),
  c('Customer 34', 'direct', 'payg', 'Other', 'Startup', '', 'Head of AI', 'Chief Technology Officer', 'Power user', 60),
];

export const PLAN_NAMES = { payg: 'Pay As You Go', growth: 'Growth', enterprise: 'Enterprise' };

// Who looks after each customer: the owner it has on Mission Control and the Timing Engine, and the GTM associate they work with. SAMPLE DATA.
CUSTOMERS.forEach((x, i) => { x.associate = GTM_LEADS[i % GTM_LEADS.length]; x.owner = aeOf(x.associate); });
