// SAMPLE DATA for Mission Control: the open deals in each of its three tabs. Replace with HubSpot data once connected.
// The company pages in the Timing Engine show the same deals.
const deal = (company, kind, owner, acv, forecast, close, stage, persona, use, testing, stale, color) => (
  { company, kind, owner, acv, forecast, close: new Date(`${close}T12:00`), stage, persona, use, testing, stale, color, slug: company.toLowerCase().replace(/[^a-z0-9]+/g, '-') });

// acv is what the deal pays in a year. stale is the days since anything happened on it.
export const DEALS = {
  sales: [
    deal('Brightwell Freight', 'New Business', 'Jordan', 950000, '', '2027-01-30', 'Pre-POC', '', '', 0, 2, '#6a6de0'),
    deal('Northgate Lending', 'New Business', 'Jordan', 820000, 'Best Case', '2027-06-30', 'Pre-POC', 'Reformer', 'Back Office', 1, 17, '#dd7430'),
    deal('Ardent Health', 'New Business', 'Priya', 780000, '', '2026-12-31', 'Pre-POC', '', '', 0, 6, '#2a9a90'),
    deal('Corvid Title', 'New Business', 'Maya', 650000, 'Commit', '2026-12-15', 'POC', 'Guru', 'Extract', 21, 4, '#9670cb'),
    deal('Pallas Payroll', 'New Business', 'Maya', 600000, '', '2027-02-15', 'Pre-POC', '', '', 0, 26, '#d96c8c'),
    deal('Larkspur Tax', 'New Business', 'Maya', 560000, 'Best Case', '2026-12-19', 'Post-POC', 'Reformer', 'Extract', 12, 8, '#bd7436'),
    deal('Stonebrook Legal', 'New Business', 'Ken', 480000, 'Commit', '2026-11-30', 'POC', '', 'Back Office', 5, 1, '#2f7bea'),
    deal('Halden Bank', 'New Business', 'Priya', 450000, '', '2027-03-01', 'Pre-POC', '', '', 0, 13, '#3d6fc4'),
    deal('Osprey Claims', 'New Business', 'Ken', 380000, '', '2027-04-01', 'Pre-POC', 'Guru', '', 2, 31, '#7d8c2f'),
  ],
  expansion: [
    deal('Juniper Claims', 'Expansion', 'Maya', 100000, 'Commit', '2026-12-31', 'POC', '', 'Extract', 9, 3, '#2c8073'),
    deal('Copperline Insurance', 'Annual Upgrade', 'Jordan', 55000, 'Best Case', '2026-12-30', 'POC', 'Reformer', 'Back Office', 4, 5, '#bd7436'),
    deal('Fennel Labs', 'Expansion', 'Ken', 54000, '', '2027-02-28', 'Post-POC', '', '', 2, 9, '#9670cb'),
    deal('Lumen Ledger', 'Annual Upgrade', 'Jordan', 30000, '', '2026-12-31', 'POC', '', 'Extract', 6, 2, '#6a6de0'),
    deal('Saltbox Studio', 'Expansion', 'Maya', 17000, '', '2027-03-31', 'Initial', '', '', 0, 14, '#a8a29c'),
  ],
  renewals: [
    deal('Tidewater Logistics', 'Renewal', 'Priya', 600000, '', '2027-09-01', 'Onboarding', '', '', 0, 4, '#2f7bea'),
    deal('Kepler Logistics', 'Renewal', 'Jordan', 500000, '', '2027-04-02', 'Pre-renewal', '', '', 0, 7, '#dd7430'),
    deal('Fairmont Mutual', 'Renewal', 'Priya', 430000, 'Commit', '2026-12-01', 'Active', '', '', 0, 3, '#2a9a90'),
    deal('Vantage Mortgage', 'Renewal', 'Ken', 350000, '', '2027-07-14', 'Active', '', '', 0, 12, '#6a6de0'),
    deal('Redfern Health', 'Renewal', 'Maya', 320000, '', '2027-06-15', 'Active', '', '', 0, 6, '#d96c8c'),
    deal('Meridale Insurance', 'Renewal', 'Maya', 120000, '', '2027-03-01', 'Active', '', '', 0, 2, '#2c8073'),
  ],
};
export const dealsAt = (company) => Object.values(DEALS).flat().filter((d) => d.company === company);

// How much of a deal's value counts toward Weighted, by its forecast. Edit these to change it.
// A renewal with no forecast still counts, since most customers stay.
export const FORECAST_ODDS = { Commit: 0.8, 'Best Case': 0.16, '': 0 };
export const RENEWAL_ODDS = { ...FORECAST_ODDS, '': 0.55 };

// "Ardent Health | New Business", or "Kepler | Renewal 4/27" with the month it renews.
const TWO_WORDS = ['Ardent Health', 'Corvid Title', 'Pallas Payroll', 'Larkspur Tax', 'Stonebrook Legal', 'Halden Bank', 'Osprey Claims', 'Juniper Claims', 'Fennel Labs', 'Lumen Ledger', 'Saltbox Studio'];
export const dealTitle = (d) => `${TWO_WORDS.includes(d.company) ? d.company : d.company.split(' ')[0]} | ${d.kind}${d.kind === 'Renewal' ? ` ${d.close.getMonth() + 1}/${String(d.close.getFullYear()).slice(2)}` : ''}`;

// The company opened from Mission Control, so Back on its page returns here.
export const opened = { slug: '' };
