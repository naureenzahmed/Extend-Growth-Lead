# Extend-Growth-Lead

A sales and growth operations prototype. Static site (no build step). Run locally with `python3 dev-server.py 8160` and open http://localhost:8160.

Everything in it is sample data: the customers, the team, the revenue, the workspaces, the usage and the prospects are all placeholders.

Where to change things:

- Prices for the three plans, and the credits an average workspace uses: `PRICING` in `revenue-ops/js/assumptions.js`.
- Customers, and the type and pricing plan of each one: `revenue-ops/js/customer-list.js`.
- The deals: the named ones in `js/missionData.js`. `js/openDeals.js` puts every open deal together for Mission Control and the Timing Engine, from the companies in `js/data.js`. The stages of a deal are in `js/accountStatus.js`.
- Marketing Performance: `js/marketingPerformance.js`. Its sample numbers follow today's date.
- The team: `js/team.js`, and `revenue-ops/js/team.js` for Team Bandwidth Management.
- The Extend look (fonts, colors, buttons, panels): `css/extend.css`.
- Logo: `img/extend-logo.png`, and `img/extend-mark.png` for the browser tab.
