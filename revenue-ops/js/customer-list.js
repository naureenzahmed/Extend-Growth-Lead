import { GTM_LEADS, aeOf } from '../../js/team.js';

// The customers. SAMPLE DATA: the names are placeholders, and everything about them, such as revenue,
// workspaces, users and dates, is made up. Nobody at them is named, only job titles.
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
  c('Customer 1', 'direct', 'enterprise', 'Finance', 'Enterprise', '', 'VP of Engineering', 'Chief Technology Officer', 'Executive sponsor', 64),
  c('Customer 2', 'direct', 'enterprise', 'SaaS', 'Enterprise', '', 'Head of AI', 'Chief Technology Officer', 'Power user', 58),
  c('Customer 3', 'direct', 'growth', 'SaaS', 'Mid-market', '', 'Director of Document Operations', 'Chief Operating Officer', 'Power user', 47),
  c('Customer 4', 'direct', 'growth', 'Finance', 'Mid-market', '', 'Engineering Manager', 'VP of Engineering', 'Power user', 55),
  c('Partner 2', 'partner', 'enterprise', 'Consulting', 'Startup', '', 'Director of Engineering', 'Founder', 'Technical champion', 61),
  c('Customer 5', 'direct', 'payg', 'SaaS', 'Mid-market', '', 'Head of Product', 'Chief Executive Officer', 'Power user', 44),
  c('Customer 6', 'direct', 'growth', 'SaaS', 'Mid-market', '', 'Staff Software Engineer', 'VP of Engineering', 'Technical champion', 39),
  c('Customer 7', 'direct', 'payg', 'SaaS', 'Mid-market', '', 'Machine Learning Lead', 'Head of AI', 'Executive sponsor', 52),
  c('Customer 8', 'direct', 'growth', 'SaaS', 'Mid-market', '', 'VP of Operations', 'Chief Operating Officer', 'Power user', 48),
  c('Customer 9', 'direct', 'enterprise', 'Finance', 'Enterprise', '', 'VP of Engineering', 'Chief Technology Officer', 'Economic buyer', 27),
  c('Customer 10', 'direct', 'enterprise', 'SaaS', 'Enterprise', '', 'Head of AI', 'Chief Technology Officer', 'Executive sponsor', 41),
  c('Customer 11', 'direct', 'enterprise', 'SaaS', 'Enterprise', '', 'Director of Document Operations', 'Chief Operating Officer', 'Technical champion', 49),
  c('Customer 12', 'direct', 'growth', 'Insurance', 'Mid-market', '', 'Engineering Manager', 'VP of Engineering', 'Power user', 36),
  c('Partner 3', 'partner', 'enterprise', 'Consulting', 'Startup', '', 'Head of Automation', 'Managing Partner', 'Executive sponsor', 57),
  c('Customer 13', 'direct', 'enterprise', 'SaaS', 'Enterprise', '', 'Head of Product', 'Chief Executive Officer', 'Power user', 46),
  c('Customer 14', 'direct', 'growth', 'SaaS', 'Mid-market', '', 'Staff Software Engineer', 'VP of Engineering', 'Power user', 62),
  c('Customer 15', 'direct', 'payg', 'Other', 'Mid-market', '', 'Machine Learning Lead', 'Head of AI', 'Economic buyer', 43),
  c('Customer 16', 'direct', 'enterprise', 'SaaS', 'Enterprise', '', 'VP of Operations', 'Chief Operating Officer', 'Executive sponsor', 31),
  c('Customer 17', 'direct', 'growth', 'SaaS', 'Mid-market', '', 'VP of Engineering', 'Chief Technology Officer', 'Power user', 51),
  c('Partner 4', 'partner', 'enterprise', 'Consulting', 'Startup', '', 'Head of Integrations', 'Managing Director', 'Technical champion', 66),
  c('Customer 18', 'direct', 'growth', 'SaaS', 'Mid-market', '', 'Head of AI', 'Chief Technology Officer', 'Economic buyer', 45),
  c('Customer 19', 'direct', 'growth', 'SaaS', 'Mid-market', '', 'Director of Document Operations', 'Chief Operating Officer', 'Executive sponsor', 38),
  c('Customer 20', 'direct', 'growth', 'Healthcare', 'Mid-market', '', 'Engineering Manager', 'VP of Engineering', 'Executive sponsor', 53),
  c('Customer 21', 'direct', 'enterprise', 'Logistics', 'Enterprise', '', 'Head of Product', 'Chief Executive Officer', 'Power user', 42),
  c('Customer 22', 'direct', 'growth', 'Healthcare', 'Mid-market', '', 'Staff Software Engineer', 'VP of Engineering', 'Power user', 59),
  c('Customer 23', 'direct', 'payg', 'SaaS', 'Mid-market', '', 'Machine Learning Lead', 'Head of AI', 'Economic buyer', 40),
  c('Customer 24', 'direct', 'enterprise', 'SaaS', 'Enterprise', '', 'VP of Operations', 'Chief Operating Officer', 'Executive sponsor', 24),
  c('Customer 25', 'direct', 'growth', 'Healthcare', 'Mid-market', '', 'VP of Engineering', 'Chief Technology Officer', 'Economic buyer', 67),
  c('Customer 26', 'direct', 'growth', 'Finance', 'Mid-market', '', 'Head of AI', 'Chief Technology Officer', 'Power user', 50),
  c('Customer 27', 'direct', 'payg', 'SaaS', 'Mid-market', '', 'Director of Document Operations', 'Chief Operating Officer', 'Executive sponsor', 34),
  c('Customer 28', 'direct', 'enterprise', 'Real estate', 'Enterprise', '', 'Engineering Manager', 'VP of Engineering', 'Economic buyer', 22),
  c('Customer 29', 'direct', 'growth', 'Finance', 'Mid-market', '', 'Head of Product', 'Chief Executive Officer', 'Power user', 56),
  c('Customer 30', 'direct', 'enterprise', 'Logistics', 'Enterprise', '', 'Staff Software Engineer', 'VP of Engineering', 'Executive sponsor', 33),
  c('Customer 31', 'direct', 'enterprise', 'SaaS', 'Enterprise', '', 'Machine Learning Lead', 'Head of AI', 'Technical champion', 37),
  c('Customer 32', 'direct', 'enterprise', 'Finance', 'Enterprise', '', 'VP of Operations', 'Chief Operating Officer', 'Economic buyer', 26),
  c('Customer 33', 'direct', 'payg', 'SaaS', 'Startup', '', 'VP of Engineering', 'Chief Technology Officer', 'Power user', 63),
  c('Customer 34', 'direct', 'payg', 'Other', 'Startup', '', 'Head of AI', 'Chief Technology Officer', 'Power user', 60),
];

export const PLAN_NAMES = { payg: 'Pay As You Go', growth: 'Growth', enterprise: 'Enterprise' };

// Who looks after each customer: the owner it has on Mission Control and the Timing Engine, and the GTM associate they work with. SAMPLE DATA.
CUSTOMERS.forEach((x, i) => { x.associate = GTM_LEADS[i % GTM_LEADS.length]; x.owner = aeOf(x.associate); });
