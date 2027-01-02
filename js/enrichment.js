import { ACCOUNTS, ACCOUNT_BY_ID, UNLINKED, NO_CONTACT, SIZES, committee } from './data.js';
import { load } from './store.js';
import { renderSequencing } from './sequencing.js';
import { whyHtml } from './why.js';
import { renderPull } from './pullCompanies.js';
import { aeOf } from './team.js';
import { renderDataFixes } from './dataFixes.js';
import { renderDataQuality } from './dataQuality.js';

const ui = { open: { enrichment: true, sequencing: true } };

const STAGE_PTS = { Hot: 40, Engaged: 30, Aware: 20, Unaware: 0 };
const priority = (a) => STAGE_PTS[a.stage] + SIZES.indexOf(a.size) * 5 + (a.activity ? 20 : 0);
const ownerOf = (a) => aeOf(a.owner) || a.owner; // the same owner as on Mission Control

// The numbers at the top of Enrichment: what is still missing about who to talk to at each company.
function numbersHtml() {
  const { linked = {}, pulled = {} } = load();
  const numbers = {
    'Already in HubSpot': UNLINKED.filter((u) => !linked[u.id] && ACCOUNT_BY_ID.has(u.accountId)).length,
    'Missing one role': ACCOUNTS.filter((a) => committee(a).filter((r) => r.state === 'gap').length === 1).length,
    'No contacts at all': NO_CONTACT.length + Object.values(pulled).filter((p) => !p.person).length, // with the ones pulled on this page, unless a person came with them
  };
  return Object.entries(numbers).map(([name, n]) => `<div class="stat"><span>${name}</span><b>${n.toLocaleString('en-US')}</b></div>`).join('');
}

// Two collapsible sections. Each draws itself, and stays open or closed while you move around.
export function renderEnrichment(el, { search, toast }) {
  const section = (key, title) => `
    <details class="sec" data-sec="${key}" ${ui.open[key] || (key !== 'sequencing' && search) ? 'open' : ''}>
      <summary><span class="caret" aria-hidden="true">▶</span><h2>${title}</h2></summary>
      <div class="sec-body"></div>
    </details>`;
  el.innerHTML = `
    <h1>Enrichment and Sequencing</h1>
    ${whyHtml('enrichment')}
    ${section('enrichment', 'Enrichment')}
    ${section('sequencing', 'Sequencing')}`;
  const body = (key) => el.querySelector(`[data-sec="${key}"] .sec-body`);
  body('enrichment').innerHTML = `<div class="stat-row three">${numbersHtml()}</div><h3 class="h2 sq-h" data-toc="Company Data to Fix">Company Data to Fix</h3><div data-part="fixes"></div>
    <h3 class="h2 q-h" data-toc="Data Quality">Data Quality</h3><p class="section-desc">Emails that bounced, duplicates to merge, and records with something missing or wrong, by month or by industry.</p><div data-part="quality"></div><div data-part="pull"></div>`;
  const numbers = body('enrichment').firstElementChild;
  const [fixes, quality, pull] = ['fixes', 'quality', 'pull'].map((part) => body('enrichment').querySelector(`[data-part="${part}"]`));
  renderDataFixes(fixes, { search, toast, priority, ownerOf, fixed: () => renderDataQuality(quality) }); // one fixed no longer counts in Data Quality
  renderDataQuality(quality);
  renderPull(pull, { toast, onAdd: () => { numbers.innerHTML = numbersHtml(); } });
  renderSequencing(body('sequencing'), { toast });
  // Remember only what was clicked; a search opens Enrichment just for as long as it lasts.
  el.querySelectorAll('[data-sec] > summary').forEach((s) => s.addEventListener('click', () => {
    ui.open[s.parentElement.dataset.sec] = !s.parentElement.open;
  }));
}
