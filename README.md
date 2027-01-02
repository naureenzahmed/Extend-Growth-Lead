# Extend-Growth-Lead

A sales and growth operations prototype. Static site (no build step). Run locally with `python3 dev-server.py 8160` and open http://localhost:8160.

Everything in it is sample data. Some of the named customers are real companies, from the customer logos on Extend.ai, and some are not. Everything about them is made up: the revenue, the workspaces, the usage and the deals. The names and roles of the team are real, and their numbers are made up. The other customers and the prospects are placeholders.

Where to change things:

- Prices for the three plans, and the credits an average workspace uses: `PRICING` in `revenue-ops/js/assumptions.js`.
- Customers, and the type and pricing plan of each one: `revenue-ops/js/customer-list.js`.
- The deals: the named ones in `js/missionData.js`. `js/openDeals.js` puts every open deal together for Mission Control and the Timing Engine, from the companies in `js/data.js`. The stages of a deal are in `js/accountStatus.js`.
- Marketing Performance: `js/marketingPerformance.js`. Its sample numbers follow today's date.
- The team: `js/team.js`. Everyone's hours for Team Bandwidth Management are in `revenue-ops/js/team.js`.
- The goal for new customers each quarter, and what one person can do: `js/gtmPlan.js`. Territories and routing rules: `js/routes.js`. Pay and the rest of the hiring plan: `revenue-ops/js/team-plan.js`.
- Buying signals: the order and the points are in `js/buyingSignals.js`.
- Launches: add each product, version, or feature launch in `js/launches.js`, and replace the made-up examples there with the real plan.
- Deals to Check: what makes a deal need attention is at the top of `js/dealChecks.js`.
- SLAs: the time limits are at the top of `js/sla.js`.
- Guest ranking: who each event is for, the seats, and the score weights are at the top of `js/eventGuests.js`. An event needs a line there to be ranked.
- Deal Process and Logs of Tests: the targets, policies, and steps are at the top of `js/process.js`. The sample tests are in `js/testLog.js`.
- The Extend look (fonts, colors, buttons, panels): `css/extend.css`.
- Logo: `img/extend-logo.png`, and `img/extend-mark.png` for the browser tab.
