import { companyLink } from './companyPanel.js';

// PLACEHOLDER: opens HubSpot itself until it is connected and the addresses of our own lists are known.
export const HUBSPOT = 'https://app.hubspot.com/';

// PLACEHOLDER: opens the recordings in PostHog, until it is connected and each one has its own address.
export const POSTHOG = 'https://app.posthog.com/replay';

export const STAGE_RANK = { Hot: 0, Engaged: 1, Aware: 2, Unaware: 3 };

export function stageHtml(a) {
  return `<span class="stage-cell"><span class="badge ${a.stage}">${a.stage}</span><span class="pts">${a.points}</span></span>`;
}

export const sinceText = (d) => (d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`);

// Why now: an API key says more than an email, so it comes first.
export function activityText(a) {
  if (a.apiKey) return `Created an API key ${sinceText(a.apiKey)}`;
  if (!a.activity) return null;
  const d = a.activity.daysAgo;
  return `${a.activity.what} ${sinceText(d)}`;
}

// Short label for why a past evaluation stopped.
export function historyShort(h) {
  if (h.lost.includes('Ghosted')) return 'Ghosted';
  if (h.lost.includes('Nurture')) return 'Nurture';
  return 'Lost, SDR';
}

export function historyHtml(a) {
  if (!a.history) return '<span class="dash">None</span>';
  return `<span class="history"><span class="chip grey tiny">${historyShort(a.history)}</span><span class="sub">${a.history.furthest[0].toUpperCase()}${a.history.furthest.slice(1)}</span></span>`;
}

export function companyCell(a) {
  return `<span class="co"><b>${companyLink(a.name)}</b><span>${a.domain}</span></span>`;
}

export function matchesSearch(a, search) {
  if (!search) return true;
  return a.name.toLowerCase().includes(search) || a.domain.includes(search) || a.people.some((p) => p.name.toLowerCase().includes(search));
}

export async function downloadCsv(filename, header, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  // The first character tells Excel the file is UTF-8, so dashes and dots show correctly.
  const text = '\ufeff' + [header.map(esc).join(',')].concat(rows.map((r) => r.map(esc).join(','))).join('\n');
  // The published page saves files through Claude, which may ask first.
  if (window.claude?.use) {
    const downloads = await window.claude.use('downloads');
    await downloads?.save({ filename, data: new Blob([text], { type: 'text/csv' }) }).catch(() => {});
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  URL.revokeObjectURL(url);
}

// The web address someone typed, such as a test's SOP or where a customer reached out. Empty when it is not one we can open.
export function linkOf(text) {
  const typed = String(text || '').trim();
  if (!typed) return '';
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`);
    return ['https:', 'http:'].includes(url.protocol) && url.hostname.includes('.') ? url.href : '';
  } catch { return ''; }
}
