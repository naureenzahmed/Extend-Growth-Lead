import { whyHtml } from './why.js';
import { COMPANY_DIMENSIONS, companies, salesPivot, shownCompanies } from './salesPivot.js';
import { bindCompanyFilters, companyFiltersView } from './companyFilters.js';
import { addBuying } from './buying.js';
import { openDeals } from './openDeals.js';
import { load } from './store.js';
import { stageHeat } from './stageHeat.js';
import { marketHtml } from './market.js';
import { companyAnalyticsView, bindCompanyAnalytics } from './companyAnalytics.js';

// The companies pivot table, with the page's filters among its fields, the correlation map, and Pull analytics, then Market Analysis, which the filters leave alone, with the deals by stage below it.
export function renderMatrix(el, { search }) {
  openDeals(load()); // gives the person we talk to at each open deal the title they have on Mission Control
  addBuying(companies());
  el.innerHTML = `
    <h1>Activity Mapping</h1>
    ${whyHtml('matrix')}
    ${salesPivot.view()}
    ${companyAnalyticsView()}
    ${marketHtml()}
    ${stageHeat(search)}`;
  bindCompanyFilters(() => companyFiltersView(COMPANY_DIMENSIONS, shownCompanies().length, companies().length), (focus) => { renderMatrix(el, { search }); el.querySelector(focus)?.focus({ preventScroll: true }); });
  bindCompanyAnalytics(el);
  salesPivot.bind(el);
}
