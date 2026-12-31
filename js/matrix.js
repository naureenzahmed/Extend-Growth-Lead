import { renderQualification } from './qualification.js';
import { whyHtml } from './why.js';
import { COMPANY_DIMENSIONS, companies, salesPivot, shownCompanies } from './salesPivot.js';
import { bindCompanyFilters, companyFiltersView } from './companyFilters.js';
import { stageHeat } from './stageHeat.js';
import { companyAnalyticsView, bindCompanyAnalytics } from './companyAnalytics.js';

// The filters for the whole page, Pull analytics, then the companies pivot table and correlation map, with the deals by stage and Qualification below them.
export function renderMatrix(el, { search }) {
  el.innerHTML = `
    <h1>Activity Mapping</h1>
    ${whyHtml('matrix')}
    ${companyFiltersView(COMPANY_DIMENSIONS, shownCompanies().length, companies().length)}
    ${companyAnalyticsView()}
    ${salesPivot.view()}
    ${stageHeat(search)}
    <section class="mx-qual" aria-label="Qualification"></section>`;
  bindCompanyFilters(el, (focus) => { renderMatrix(el, { search }); el.querySelector(focus)?.focus({ preventScroll: true }); });
  bindCompanyAnalytics(el);
  salesPivot.bind(el);
  renderQualification(el.querySelector('.mx-qual'), { search });
}
