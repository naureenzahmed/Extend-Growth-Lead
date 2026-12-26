import { forecastingView, bindForecasting } from './forecasting.js';
import { customersView, bindCustomers, updateCustomers, CUSTOMERS } from './customers.js';
import { planForecastView, updatePlanForecast } from './plan-forecast.js';
import { goalsOf, workspacesOf } from './customer-workspaces.js';
import { titlesOf } from './company-users.js';
import { referralsView, bindReferrals } from './referrals.js';
import { customerAnalyticsView, bindCustomerAnalytics } from './customer-analytics.js';
import { activityView, bindActivity } from './activity.js';
import { usersView, bindUsers } from './users.js';
import { renderTiming } from './timing.js';
import { whyHtml } from '../../js/why.js';
import { teamView, bindTeam } from './team.js';
import { siteLogo, wireMenu } from '../../js/sideMenu.js';
import { REPS } from '../../js/data.js';

// What the company panel shows for a customer. The panel never makes up a person, phone
// number, or email address for them.
export function lookupCustomer(name) {
  const at = CUSTOMERS.findIndex((x) => x.company === name);
  const c = CUSTOMERS[at];
  return c && { real: true, owner: REPS[at % REPS.length], titles: titlesOf(c), workspaces: () => ({ plan: c.planName, expected: c.expected, list: workspacesOf(c), goals: goalsOf(c) }) };
}

// The pages in the side menu, in order. Icon colour comes from --icon in css/site.css.
export const PAGES = {
  forecasting: {
    label: 'Forecasting & Client Management',
    icon: '<path d="M3 15 8 10l3 3 7-7"/><path d="M14 6h4v4"/>',
  },
  timing: {
    label: 'Timing Engine',
    icon: '<circle cx="11" cy="12.5" r="7"/><path d="M11 8.5v4l2.5 1.5M8.5 2.5h5M11 2.5v3"/>',
  },
  activity: {
    label: 'Activity Mapping by Workspaces',
    icon: '<path d="M2.5 4h17M4 4v9.5h14V4M11 13.5V16M7.5 19l3.5-3 3.5 3"/><path d="M8 10.5V9M11 10.5V7M14 10.5V8"/>',
  },
  users: {
    label: 'Incoming Users',
    icon: '<circle cx="8" cy="8" r="3"/><path d="M3 18c.5-3 2.5-5 5-5s4.5 2 5 5"/><path d="M17 7v6M14 10h6"/>',
  },
  referrals: {
    label: 'Referral Tracking',
    icon: '<path d="M3 7h13M12.5 3.5 16 7l-3.5 3.5"/><path d="M19 15H6M9.5 11.5 6 15l3.5 3.5"/>',
  },
  bandwidth: {
    label: 'Team Bandwidth Management',
    icon: '<path d="M3 16a8 8 0 0 1 16 0"/><path d="M11 16l4-5"/><circle cx="11" cy="16" r="1.2"/>',
  },
};

// Drawn by js/app.js, which also handles the address and passes in the side menu.
export function renderRevenue(root, page, { toast, menu }) {
  document.title = `${PAGES[page].label} · Revenue Operations`;

  root.innerHTML = `
    <div class="shell">
      <aside class="side">
        ${siteLogo()}
        <button class="btn menu-btn" type="button" aria-expanded="false">Menu</button>
        ${menu}
      </aside>
      <main class="main">
        ${page === 'timing' ? '' : `
        <div class="page-head">
          <h1>${PAGES[page].label}</h1>
        </div>
        ${whyHtml(`revenue-${page}`)}
        ${page === 'forecasting' ? forecastingView() + planForecastView() + customerAnalyticsView() + customersView()
          : page === 'activity' ? activityView()
          : page === 'users' ? usersView()
          : page === 'referrals' ? referralsView()
          : teamView()}`}
      </main>
    </div>`;

  if (page === 'timing') renderTiming(root.querySelector('.main'), { toast });
  if (page === 'forecasting') { bindForecasting(root, (now) => { updateCustomers(now); updatePlanForecast(root); }); bindCustomerAnalytics(root); bindCustomers(root); }
  if (page === 'activity') bindActivity(root);
  if (page === 'users') bindUsers(root);
  if (page === 'referrals') bindReferrals(root);
  if (page === 'bandwidth') bindTeam(root);

  wireMenu(root);
}
