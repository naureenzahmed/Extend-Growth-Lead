// Forecasting & Client Management: this year's revenue for each pricing plan. Adds up the same customers as the
// Customers table, so it always matches the graph above it.

import { CUSTOMERS } from './customers.js';
import { PLAN_NAMES } from './customer-list.js';
import { CREDITS_PER_WORKSPACE, PLANS, PRICING, creditText, priceOf } from './assumptions.js';

const money = (v) => '$' + (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : `${Math.round(v / 1000)}k`);
const full = (v) => '$' + v.toLocaleString('en-US');
const num = (v) => v.toLocaleString('en-US');
const sum = (list, key) => list.reduce((s, c) => s + c[key], 0);

function tableHtml() {
  const all = sum(CUSTOMERS, 'expected');
  const cells = (list) => `
        <td class="num">${num(list.length)}</td>
        <td class="num">${num(sum(list, 'open'))}</td>
        <td class="num">${money(sum(list, 'current'))}</td>
        <td class="num">${money(sum(list, 'expected'))}</td>
        <td class="num">${Math.round((sum(list, 'expected') / all) * 100)}%</td>`;
  return `
    <table class="cust-table pf-table">
      <thead><tr><th class="text">Plan</th><th class="num">Price per credit</th><th class="num">Average workspace, per month</th><th class="num">Customers</th><th class="num">Workspaces</th><th class="num">Current revenue</th><th class="num">Expected revenue</th><th class="num">Share of expected</th></tr></thead>
      <tbody class="cust-totals"><tr><td class="text" colspan="3">Total</td>${cells(CUSTOMERS)}</tr></tbody>
      <tbody>${PLANS.map((plan) => {
        const list = CUSTOMERS.filter((c) => c.plan === plan);
        return `<tr><td class="text"><b>${PLAN_NAMES[plan]}</b><span class="sub-val">${PRICING[plan].rate}</span></td><td class="num">${creditText(plan)}</td><td class="num">${full(priceOf(plan))}</td>${cells(list)}</tr>`;
      }).join('')}</tbody>
    </table>`;
}

export const planForecastView = () => `
    <section class="card pf-card">
      <h2>Forecast by pricing plan</h2>
      <p class="sub">What each plan brings in this year, so far and by the end of December</p>
      <div class="table-scroll">${tableHtml()}</div>
      <p class="note">Sample data. We assume an average workspace uses ${num(CREDITS_PER_WORKSPACE)} credits a month. Prices are the ones in the Pricing Calculator.</p>
    </section>`;

// Called each time the graph is drawn again, once the customers have been matched to it.
export function updatePlanForecast(root) {
  const box = root.querySelector('.pf-card .table-scroll');
  if (box) box.innerHTML = tableHtml();
}
