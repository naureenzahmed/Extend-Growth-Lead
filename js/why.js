// The black "Why this is built" section under every page's title. Edit the wording here.
// The table of contents beside it is filled in by js/toc.js.

// Written to be read at a glance. goal is the one thing the page is for. Each point is what the page
// gives us, then the outcome it leads to, which is shown in bold after an arrow. Keep both to a few words.
const WHY = {
  // Home
  home: {
    label: 'Built on top of:',
    goal: '<a href="https://x.com/bolau_/status/2120917378540138707" target="_blank" rel="noopener">Uatu Version 2, based on what’s publicly available on X</a>',
    note: 'Every page has a “Why this is built” section, explaining the thought process behind the page.',
  },

  // Sales Operations
  mission: {
    goal: 'Know where every deal stands, and keep it moving.',
    points: [
      ['New business, expansions, and renewals', 'No deal is forgotten'],
      ['A view of the pipeline and what to expect this quarter', 'We know if we are on track'],
      ['Deals that are at risk, stale, or past their close date', 'The right deals get a follow-up'],
      ['Each company’s lead profile, with email and LinkedIn sequences', 'We reach out without leaving the deal'],
      ['Filters by pipeline status, owner, stage, contract type, and more', 'Each person sees what is theirs'],
      ['Every company, from no outreach to closed or lost', 'We know who to call next'],
      ['The open deals most ready to buy, ranked', 'We work on the right deals first'],
      ['A weekly review, with a slide for the Monday meeting', 'The team decides what to do next'],
    ],
  },
  plg: {
    goal: 'Turn the right signups into customers while they are still testing.',
    points: [
      ['New signup tracking and onboarding', 'Every signup gets off to a good start'],
      ['Every new signup, scored', 'We know who to help first'],
      ['What they told us and what they have tested', 'More relevant outreach'],
      ['Signups nobody has reached yet', 'No good fit is missed'],
      ['Strong signups that went quiet', 'We win them back'],
    ],
  },
  timing: {
    goal: 'What we’re working on right now to close as soon as possible, and monitoring account activity.',
    points: [
      ['A Slack ping to the account owner and the team as soon as a lead interacts with us', 'We reach out while interest is still strong'],
      ['Spikes and drops in usage', 'We reach out while it still matters'],
      ['Several people at a company using Extend, or a team creating an evaluation set', 'We spot serious interest early'],
      ['Companies creating an API key', 'We reach the most ready buyers first'],
      ['Companies hiring for document AI roles', 'We know who has the need and the budget'],
      ['Accounts coming back after weeks of inactivity', 'We get a second chance at the deal'],
      ['Buying signals, including what engineers do before they buy', 'We contact the companies closest to buying first'],
      ['SLAs: a time limit for each signal, and what happens if we miss it', 'No lead waits for a reply'],
      ['Filters by signal, by owner and by how recent the interaction was', 'A short list for each rep'],
    ],
  },
  company: {
    goal: 'Know everything about a company before we talk to them.',
    points: [
      ['Deals, people, and signals in one place', 'No searching through other tools'],
      ['Usage and billing next to the calls', 'We know when to reach out, and why'],
    ],
  },
  calculator: {
    goal: 'Give a customer a price while we are still on the call.',
    points: [
      ['The features they want, with what each one means', 'We can answer questions on the call'],
      ['The price on all three plans, side by side', 'We suggest the plan that fits'],
      ['A quote, a one pager, and an email', 'The follow-up goes out the same day'],
    ],
  },
  process: {
    goal: 'Run every deal the same way, and know exactly where it gets stuck.',
    points: [
      ['How long deals wait at each stage, compared to a target', 'We see where deals stall and what to do about it'],
      ['Clear policies, with who is accountable for each one', 'Every rep knows the rules and is held to them'],
      ['Every step from a quote to booking onboarding', 'No deal waits because nobody knew what came next'],
      ['The extra steps for enterprise deals: security, privacy, and procurement', 'We start the slow ones early'],
    ],
  },
  matrix: {
    goal: 'Know which companies to go after next.',
    points: [
      ['The size of each industry, and how much of it we have reached', 'We see where to reach more'],
      ['Engagement by industry, and what type it is', 'We use what works in each industry'],
      ['Pull analytics, filters, and correlations', 'Higher hit rates'],
      ['Filters by use case, engineering team size, funding round, and current setup', 'We find companies like our best ones'],
      ['Buying signals, by priority or one at a time', 'We contact companies while they are deciding'],
      ['Deals by stage, and qualification by rep and industry', 'We fill the gaps in our coverage'],
    ],
  },
  enrichment: {
    goal: 'Reach more people with less manual work.',
    points: [
      ['Companies pulled by industry, size, stage, and hiring', 'New leads without leaving the page'],
      ['All our contact information in one place', 'Less time spent searching'],
      ['Mass enrollment by email and LinkedIn', 'More outreach, faster'],
      ['The capacity of each sending account', 'The largest outreach we can run'],
      ['Each rep’s outreach over time, one at a time', 'We see who needs support'],
      ['Company data that needs fixing, line by line', 'Data we can trust'],
    ],
  },
  performance: {
    goal: 'Know if our strategy is working.',
    points: [
      ['Every stage from MQL to expected revenue', 'We see where deals stall'],
      ['Marketing signals and buying signals', 'We know what brings in leads and who is ready to buy'],
      ['The percentage of deals that move from each stage to the next', 'We fix the biggest drop first'],
      ['A log of tests and results', 'We keep what works and stop what does not'],
      ['GTM activity and who we are meeting', 'We do more of what works'],
      ['Data quality, duplicates and bounced emails, by month and industry', 'Data we can trust'],
      ['What earned a qualified discovery meeting, and what revenue we were able to add to the forecast with the lead', 'Grow the top of funnel with what works with qualified leads'],
    ],
  },
  admin: {
    goal: 'Keep our tools connected.',
    points: [
      ['Which accounts are linked to what', 'Every tool stays in sync'],
      ['Setup issues flagged', 'We fix outbound problems at the source'],
    ],
  },

  // Marketing
  'marketing-calendar': {
    goal: 'See everything marketing has planned in one place.',
    points: [
      ['Posts, emails, webinars, launches, and events', 'Nothing lands on the same day by accident'],
      ['Extend socials, Kushal’s posts, employee content, and our blog side by side', 'Our accounts and our team back each other up'],
      ['An owner and a status on every item', 'We know who is doing what'],
      ['The months ahead', 'Sales knows what is coming'],
      ['Launches of new products, versions, and features', 'Everyone is ready on launch day'],
    ],
  },
  'marketing-performance': {
    goal: 'Know if marketing is bringing in enough customers and pipeline.',
    points: [
      ['Goals and the funnel, month over month', 'We see early if we are behind'],
      ['Visitors to signups, and signups to customers', 'We know where people drop off'],
      ['The same accounts and deals as Sales Operations', 'Marketing and sales look at one set of numbers'],
      ['How people heard about us', 'We put money where it works'],
    ],
  },
  'marketing-online': {
    goal: 'Know which posts and pages bring companies to us, and turn them into meetings.',
    points: [
      ['Growth on X and LinkedIn', 'We see early if our posts are gaining or losing attention'],
      ['Interactions each week, by platform and type of post', 'We make more of what works'],
      ['How companies react to each product and feature launch', 'We know which launches to keep talking about'],
      ['How well each company fits our ICP', 'Sales starts with the best ones'],
      ['Visits to each section and page, and who stays over 10 seconds', 'We fix the pages people leave'],
      ['Sessions to watch in PostHog', 'We see where people get stuck'],
      ['The most engaged companies and high-intent views', 'Sales reaches the most interested first'],
      ['Marketing websites, which are Bo’s projects', 'They may be for her personal interest in creating, not a marketing play, so this section can be removed or adjusted'],
    ],
  },
  'marketing-ads': {
    goal: 'Spend on the ads that book meetings.',
    points: [
      ['Spend, clicks, and meetings for each campaign', 'We see what each meeting costs'],
      ['The platform and time period of each campaign', 'We know what is running on Google, LinkedIn, Meta, and X, and when'],
      ['Campaigns side by side', 'Budget moves to the best ones'],
      ['The industries and HubSpot list behind each campaign', 'We know exactly who each ad is for'],
      ['The companies that booked from an ad', 'We know who our ads attract'],
      ['Collaterals, with their messaging, location, and Figma link', 'Everyone finds the right design in one place'],
    ],
  },
  'marketing-events': {
    goal: 'Make every event worth the trip.',
    points: [
      ['Conferences', 'With our ICP and customer base, where we plan on attending, will be attending, or are exploring it'],
      ['External events', 'Held by others, where we are a host through a partnership or as a co-host'],
      ['Internal events', 'Hosted by us for our ideal customers, for recruiting, or for our users'],
      ['Spend, cost per potential customer, and ROI', 'We return to the events worth it'],
      ['Who each event is for, and a ranking of everyone who signed up', 'The right people get the seats'],
    ],
  },

  // Collateral Builder
  'collateral-pager': {
    goal: 'Send every customer a page that is about them.',
    points: [
      ['Filled in from their industry and use case', 'It takes minutes, not an afternoon'],
      ['A dated timeline for the demo, pilot, and go live', 'The customer knows what happens and when'],
      ['Who to contact and how we support them', 'They always know where to ask'],
      ['Nothing internal on the page', 'It is safe to send'],
    ],
  },
  'collateral-deck': {
    goal: 'Walk into every call with a deck made for that customer.',
    points: [
      ['Slides for their documents and use case', 'The call is about their problem'],
      ['The same prices as the calculator', 'The deck and the quote agree'],
      ['The same timeline and contact as the One Pager', 'The customer sees one set of dates and one person to ask'],
    ],
  },

  // Product Feedback
  'feedback-request': {
    goal: 'Know what a customer has asked for before we call.',
    points: [
      ['Requests on each customer’s account page', 'We walk into the call prepared'],
      ['How many companies want the same thing', 'We build what matters most'],
    ],
  },
  'feedback-defect': {
    goal: 'Never be surprised by a bug the customer already told us about.',
    points: [
      ['Bug reports on each customer’s account page', 'We can say what is being done'],
      ['How many companies hit the same bug', 'We fix the worst ones first'],
    ],
  },

  // Growth Operations
  'revenue-forecasting': {
    goal: 'Know where our revenue comes from and how to get more.',
    points: [
      ['Revenue over any period', 'A full picture of our growth'],
      ['The customers behind it', 'We know which accounts have space to grow and how fast they have grown, and we flag the accounts with slow growth for further investigation'],
      ['Analytics on what drives revenue', 'We go after more of it'],
    ],
  },
  'revenue-activity': {
    goal: 'Know which workspace goals bring in revenue, so we can target the right customers and partners, cover the gaps, and understand where our clients see the most value from our product.',
    points: [
      ['Correlations across every workspace', 'We target the companies with the right needs'],
      ['What our customers use us for, compared to prospects', 'We close gaps in our coverage'],
      ['Every workspace, one by one', 'We understand all the factors that allow us to bring the most value to each workspace'],
      ['Time and resources from setup to results', 'We reach scale faster, with leaner operations and better resource allocation to drive impact on our revenue'],
    ],
  },
  'revenue-users': {
    goal: 'Understand our users better, increase adoption within our clients, and improve our services for each user type.',
    points: [
      ['Users onboarded at each company', 'We spot account expansions and slow accounts to address the gaps'],
      ['Who uses our product the most', 'We know who finds the most value, allowing us to better drive adoption within our client base'],
      ['Analytics for each type of user', 'Better services'],
    ],
  },
  'revenue-bandwidth': {
    goal: 'Help everyone do their best work, adjusted to their role and responsibilities.',
    points: [
      ['Obstacles flagged in someone’s process', 'We remove what slows them down'],
      ['Bandwidth adjusted to each person and role', 'Fair, personalized workloads'],
      ['Inefficiencies across the team', 'Everyone gets the support they need'],
      ['Routing and territories', 'Every lead has one owner, split fairly'],
      ['Quotas and pay', 'Everyone knows their target and what they earn for it'],
      ['A hiring plan based on the customers we want', 'We hire in time, before we need them'],
    ],
  },
};

// base is the page's address, for pages that are not in the menu.
export function whyHtml(page, base = '') {
  const { goal, points = [], note, label = 'Why this is built:' } = WHY[page];
  return `
    <section class="why" aria-labelledby="why-title">
      <div class="why-text">
        <h2 id="why-title">${label}</h2>
        <p class="why-goal">${goal}</p>
        ${points.length ? `<ul class="why-points">${points.map(([what, outcome]) => `<li><span>${what}</span> <b>${outcome}</b></li>`).join('')}</ul>` : ''}
        ${note ? `<p class="why-note">${note}</p>` : ''}
      </div>
      <nav class="toc" ${base ? `data-base="${base}"` : ''} aria-labelledby="toc-title" hidden><h2 id="toc-title">Table of contents</h2><ul></ul></nav>
    </section>`;
}
