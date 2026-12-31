import { renderByIndustry, renderQualification } from './qualification.js';
import { whyHtml } from './why.js';
import { COMPANY_DIMENSIONS, companies, salesPivot, shownCompanies } from './salesPivot.js';
import { bindCompanyFilters, companyFiltersView } from './companyFilters.js';
import { addBuying, buyingMatches } from './buying.js';
import { openDeals } from './openDeals.js';
import { load } from './store.js';
import { stageHeat } from './stageHeat.js';
import { companyAnalyticsView, bindCompanyAnalytics } from './companyAnalytics.js';

// The filters for the whole page, Pull analytics, then the companies pivot table and correlation map, with By Industry, the deals by stage and Qualification below them.
export function renderMatrix(el, { search }) {
  openDeals(load()); // gives the person we talk to at each open deal the title they have on Mission Control
  addBuying(companies());
  el.innerHTML = `
    <h1>Activity Mapping</h1>
    ${whyHtml('matrix')}
    ${companyFiltersView(COMPANY_DIMENSIONS, shownCompanies().length, companies().length)}
    <section class="plg by-map">${buyingMatches(shownCompanies())}</section>
    ${companyAnalyticsView()}
    ${salesPivot.view()}
    <section class="sh" data-industry></section>
    ${stageHeat(search)}
    <section class="mx-qual" aria-label="Qualification"></section>`;
  bindCompanyFilters(el, (focus) => { renderMatrix(el, { search }); el.querySelector(focus)?.focus({ preventScroll: true }); });
  bindCompanyAnalytics(el);
  salesPivot.bind(el);
  renderByIndustry(el.querySelector('[data-industry]'), { search });
  renderQualification(el.querySelector('.mx-qual'), { search });
}
