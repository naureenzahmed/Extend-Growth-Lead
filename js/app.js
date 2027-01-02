import { ME } from './data.js';
import { aeOf } from './team.js';
import { renderMission } from './mission.js';
import { renderProcess } from './process.js';
import { renderCalculator } from './calculator.js';
import { renderDeck, renderPager } from './collateral.js';
import { renderDefect, renderRequest } from './feedback.js';
import { renderPlg } from './plg.js';
import { renderMatrix } from './matrix.js';
import { renderEnrichment } from './enrichment.js';
import { renderAdmin } from './admin.js';
import { renderOnline, renderAds, renderEvents } from './marketing.js';
import { renderCalendar } from './calendar.js';
import { renderMarketingPerformance } from './marketingPerformance.js';
import { markIcon, siteLogo, sideMenu, wireMenu } from './sideMenu.js';
import { whyHtml } from './why.js';
import { bindToc, bindToTop, openSection } from './toc.js';
import { assumptionsView } from '../revenue-ops/js/assumptions.js';
import { PAGES as REVENUE_PAGES, renderRevenue } from '../revenue-ops/js/app.js';
import { renderTiming } from '../revenue-ops/js/timing.js';
import { setCompanyLookup } from './companyPanel.js';
import { searchBox, wireSearch } from './siteSearch.js';
import { companyFacts, openDatabase, setOwner } from './companies.js';
import { wireStack } from './softwareDialog.js';

// Every company, on any page, comes from the company database. When someone changes a detail other pages show, or finds
// more people, the page is drawn again where it was.
openDatabase();
function redrawPage(focus) {
  const at = window.scrollY;
  render();
  window.scrollTo(0, at);
  if (focus) document.querySelector(focus)?.focus({ preventScroll: true });
}
setCompanyLookup((name) => companyFacts(name, (n) => { toast(`${n} more people found with Clay (sample data)`); redrawPage(); }), (name, patch) => {
  const moved = patch.lead && setOwner(name, patch.lead);
  if (moved || patch.place) redrawPage(document.activeElement?.closest('.ci-inline') && document.activeElement.name ? `.ci-inline [name="${document.activeElement.name}"]` : '');
});

// The Sales Operations pages, in menu order. Icon colour comes from --icon in css/site.css.
const VIEWS = {
  mission: {
    label: 'Mission Control', render: renderMission,
    icon: '<circle cx="11" cy="11" r="7"/><circle cx="11" cy="11" r="2.2"/><path d="M11 1.8V6M11 16v4.2M1.8 11H6M16 11h4.2"/>',
  },
  timing: {
    label: 'Timing Engine', render: renderTiming,
    icon: '<circle cx="11" cy="12.5" r="7"/><path d="M11 8.5v4l2.5 1.5M8.5 2.5h5M11 2.5v3"/>',
  },
  plg: {
    label: 'PLG Inbox', render: renderPlg,
    icon: '<path d="m11 2.5 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9-4.3-4.1 5.9-.8Z"/>',
  },
  matrix: {
    label: 'Activity Mapping', render: renderMatrix,
    icon: '<path d="M4 18.5 5.2 15A7.5 7.5 0 1 1 8 17.7Z"/>',
  },
  enrichment: {
    label: 'Enrichment and Sequencing', render: renderEnrichment,
    icon: '<circle cx="8" cy="8" r="3"/><path d="M3 18c.5-3 2.5-5 5-5s4.5 2 5 5"/><circle cx="15" cy="9" r="2.3"/><path d="M14 13.5c2.3 0 4 1.7 4.5 4.5"/>',
  },
  calculator: {
    label: 'Pricing Calculator', render: renderCalculator,
    icon: '<rect x="4" y="2.5" width="14" height="17" rx="2"/><path d="M7.5 6.5h7M7.5 11h.1M11 11h.1M14.5 11h.1M7.5 15h.1M11 15h.1M14.5 15h.1"/>',
  },
  process: {
    label: 'Deal Process and Logs of Tests', render: renderProcess,
    icon: '<circle cx="4.5" cy="5" r="2"/><circle cx="4.5" cy="17" r="2"/><path d="M9.5 5h9M9.5 17h9M4.5 7v8"/><path d="m10 11 2 2 4-4"/>',
  },
  admin: {
    label: 'Admin', render: renderAdmin,
    icon: '<circle cx="11" cy="11" r="3"/><path d="M11 2.5v2.2M11 17.3v2.2M2.5 11h2.2M17.3 11h2.2M5 5l1.6 1.6M15.4 15.4 17 17M5 17l1.6-1.6M15.4 6.6 17 5"/>',
  },
};

const MARKETING = {
  calendar: {
    label: 'Calendar', render: renderCalendar,
    icon: '<rect x="3" y="4.5" width="16" height="14.5" rx="2"/><path d="M3 9h16M7.5 2.5v4M14.5 2.5v4M7 12.5h.1M11 12.5h.1M15 12.5h.1M7 15.8h.1M11 15.8h.1"/>',
  },
  performance: {
    label: 'Marketing Performance', render: renderMarketingPerformance,
    icon: '<path d="M3 19h16"/><path d="M5 19v-5h3v5M10 19V9h3v10M15 19V4h3v15"/>',
  },
  online: {
    label: 'Online Engagement', render: renderOnline,
    icon: '<path d="M4 4h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 18 15h-7l-4.5 4v-4H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 4Z"/><path d="M7 9.5h8"/>',
  },
  ads: {
    label: 'Ad Campaigns (For Future Use)', render: renderAds,
    icon: '<path d="M3 8.5v5h3.5L16 18V4L6.5 8.5Z"/><path d="M7 13.5 8.5 19M19 9v4"/>',
  },
  events: {
    label: 'Conferences & Events', render: renderEvents,
    icon: '<path d="M11 19.5c-4-4-6-7-6-10a6 6 0 0 1 12 0c0 3-2 6-6 10Z"/><circle cx="11" cy="9.5" r="2.2"/>',
  },
};
const COLLATERAL = {
  pager: {
    label: 'One Pager', render: renderPager,
    icon: '<path d="M5 2.5h8l4.500 4.500v12.500H5Z"/><path d="M13 2.500V7h4.500M8 11h6.500M8 14.500h6.500"/>',
  },
  deck: {
    label: 'Deck Builder', render: renderDeck,
    icon: '<rect x="2.500" y="4" width="17" height="11" rx="1.500"/><path d="M11 15v4M7.500 19h7M6.500 8h6M6.500 11h9"/>',
  },
};
const FEEDBACK = {
  request: { label: 'Request Feature', render: renderRequest, icon: '<circle cx="11" cy="11" r="8"/><path d="M11 7.5v7M7.5 11h7"/>' },
  defect: { label: 'Report Defect', render: renderDefect, icon: '<path d="M11 3 20 18.5H2Z"/><path d="M11 9v4.5M11 16v.1"/>' },
};

// The side menu, in order.
const SECTIONS = [
  { key: 'sales', label: 'Sales Operations', pages: VIEWS },
  { key: 'revenue', label: 'Growth Operations', pages: REVENUE_PAGES },
  { key: 'marketing', label: 'Marketing', pages: MARKETING },
  { key: 'collateral', label: 'Collateral Builder', pages: COLLATERAL },
  { key: 'feedback', label: 'Product Feedback', pages: FEEDBACK },
];

const GONE = {
  'marketing-signals': '#marketing-performance-marketing-signals',
  'buying-signals': '#sales-mission-buying-signals-that-lead-to-meetings',
  'how-deals-move-from-stage-to-stage': '#sales-mission-how-deals-move-from-stage-to-stage',
  'log-of-tests-and-results': '#sales-process-log-of-tests-and-results',
  'accounts-by-stage': '#sales-process-accounts-by-stage',
  'gtm-team-activity': '#revenue-bandwidth-gtm-team-activity',
  'who-we-are-meeting-by-influence': '#sales-process-who-we-are-meeting-by-influence',
  'who-we-are-meeting-by-role-title': '#sales-process-who-we-are-meeting-by-role-title',
  'meetings-booked-and-what-earned-them': '#sales-process-meetings-booked-and-what-earned-them',
  'data-quality': '#sales-enrichment-data-quality',
};

const state = { search: '' };

function route() {
  // The Timing Engine moved here from Growth Operations, so its old addresses lead to the new ones.
  if (/^#\/?revenue[/-]timing/.test(location.hash)) history.replaceState(null, '', location.hash.replace(/^#\/?revenue[/-]timing/, '#sales-timing'));
  // Socials Engagement and Landing Page Interactions are now one page. A section keeps its name, and the pages themselves open at their part.
  const joined = location.hash.match(/^#\/?marketing[/-](socials|landing)(?:[/-](.+))?$/);
  if (joined) history.replaceState(null, '', `#marketing-online-${joined[2] || { socials: 'socials', landing: 'landing-pages' }[joined[1]]}`);
  // SQL and MQL Performance is gone, and its sections are on other pages. An old link opens the page its section moved to.
  const gone = location.hash.match(/^#\/?(?:sales|gtm)[/-]performance(?:[/-](.+))?$/);
  if (gone) history.replaceState(null, '', GONE[gone[1]] || '#sales-process');
  // Page names are plain, like #sales-mission, so links to them work on the published page too.
  // Older links looked like #/sales/mission, and before that #/gtm/mission. An address that is gone opens Mission Control.
  const [page, sub] = location.hash.replace(/^#\/?/, '').replace(/^gtm/, 'sales').split(/[/-]/);
  // Growth Operations opens on its first page, Forecasting & Client Management.
  // Qualification is gone, and its old links open Activity Mapping. The Accounts page is gone, and its links open Mission Control.
  const moved = { qualification: 'matrix' };
  if (page === 'sales') return { page, view: moved[sub] || (VIEWS[sub] ? sub : 'mission') };
  if (page === 'revenue') return { page, view: REVENUE_PAGES[sub] ? sub : 'forecasting' };
  const other = { marketing: MARKETING, collateral: COLLATERAL, feedback: FEEDBACK }[page];
  if (other) return { page, view: other[sub] ? sub : Object.keys(other)[0] };
  return { page: 'home' };
}

function render() {
  const r = route();
  const root = document.getElementById('root');
  if (r.page !== 'sales') state.search = ''; // a search stays on between Sales Operations pages, and ends on leaving them
  // The two halves of the site have their own styles; only one set is on at a time.
  const revenueLook = r.page === 'revenue';
  document.getElementById('css-sales').media = revenueLook ? 'not all' : 'all';
  document.getElementById('css-revenue').media = revenueLook ? 'all' : 'not all';
  if (r.page === 'revenue') { renderRevenue(root, r.view, { toast, menu: searchBox() + sideMenu(SECTIONS, r.page, r.view) }); wireSearch(root, SECTIONS); return; }
  renderShell(root, r.page, r.view);
}

// Drawn beside the side menu, like every other page. .home in css/site.css makes it bigger than the rest.
function renderHome(main) {
  main.classList.add('home');
  main.innerHTML = `
        <div class="home-head">
          ${markIcon('home')}
          <h1 class="home-title"><span class="hl">Uatu</span> Version 2</h1>
        </div>
        ${whyHtml('home')}
        ${assumptionsView()}`;
  wireStack(main, toast);
}

function renderShell(root, page, view) {
  const section = SECTIONS.find((x) => x.key === page);
  const v = section ? section.pages[view] : { render: renderHome };
  document.title = section ? `${v.label} · ${section.label}` : 'Uatu Version 2';
  root.innerHTML = `
    <div class="shell">
      <aside class="side">
        ${siteLogo()}
        <button class="btn menu-btn" type="button" aria-expanded="false">Menu</button>
        ${searchBox(page === 'sales' ? state.search : '')}
        ${sideMenu(SECTIONS, page, view)}
        <div class="side-foot"><div>${aeOf(ME)}</div><div>Sample data · HubSpot not connected</div></div>
      </aside>
      <main class="main" id="view"></main>
    </div>`;

  wireMenu(root);

  const main = root.querySelector('#view');
  const draw = () => {
    v.render(main, { search: state.search.trim().toLowerCase(), toast });
  };
  draw();

  // In Sales Operations, searching also filters the open view, so the list you are looking at narrows as you type.
  wireSearch(root, SECTIONS, {
    onInput: (value) => { if (page === 'sales') { state.search = value; draw(); } },
    onPick: () => { if (state.search) { state.search = ''; if (page === 'sales') draw(); } },
  });
}

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

window.addEventListener('hashchange', () => { render(); if (!openSection()) window.scrollTo(0, 0); });
bindToc(document.getElementById('root'));
bindToTop();
render();
openSection();
