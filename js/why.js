// The black "Why this is built" section under every page's title. Edit the wording here.
// The table of contents beside it is filled in by js/toc.js.

// Written to be read at a glance. goal is the one thing the page is for. Each point is what the page
// gives us, then the outcome it leads to, which is shown in bold after an arrow. Keep both to a few words.
const WHY = {
  // Home
  home: {
    label: 'Built on top of:',
    goal: '<a href="https://x.com/bolau_/status/2120917378540138707" target="_blank" rel="noopener">Uatu Version 2, publicly available on X</a>',
  },

  // Sales Operations
  mission: {
    goal: 'Know where every deal stands, and keep it moving.',
    points: [
      ['New business, expansions, and renewals', 'No deal is forgotten'],
      ['The pipeline and what should close this quarter', 'We know if we are on track'],
      ['Deals that are stale or past their close date', 'The right deals get a follow-up'],
      ['Each company’s lead profile, with email and LinkedIn sequences', 'We reach out without leaving the deal'],
      ['Filters by owner, stage, contract type, ACV size, persona, and use case', 'Each person sees what is theirs'],
    ],
  },
  queue: {
    goal: 'Reach the hottest leads first, every day.',
    points: [
      ['Leads ranked by API keys created, and email, marketing, and landing page engagement', 'We know who to contact first'],
      ['The context behind each account', 'More relevant outreach'],
      ['Everyone who has not been contacted yet', 'No lead is missed'],
      ['Build personalized outreach', 'Build faster trust with leads'],
    ],
  },
  plg: {
    goal: 'Turn the right signups into customers while they are still testing.',
    points: [
      ['Every new signup, scored', 'We know who to help first'],
      ['What they told us and what they have tested', 'More relevant outreach'],
      ['Signups nobody has reached yet', 'No good fit is missed'],
      ['Strong signups that went quiet', 'We win them back'],
    ],
  },
  pipeline: {
    goal: 'One weekly view of our deals that everyone can trust.',
    points: [
      ['Open deals and their value by stage', 'We know what revenue to expect'],
      ['What moved this week', 'We see progress as it happens'],
      ['What is at risk, and why', 'We step in before a deal is lost'],
      ['What counts as an MQL and an SQL', 'Everyone counts leads the same way'],
    ],
  },
  timing: {
    goal: 'Know who to contact today, and why.',
    points: [
      ['Spikes and drops in usage', 'We reach out while it still matters'],
      ['Several people at a company using Extend, or a team creating an evaluation set', 'We spot serious interest early'],
      ['Companies creating an API key', 'We reach the most ready buyers first'],
      ['Companies hiring for document AI roles', 'We know who has the need and the budget'],
      ['Accounts coming back after weeks of inactivity', 'We get a second chance at the deal'],
      ['Filters by signal and by owner', 'A short list for each rep'],
    ],
  },
  calculator: {
    goal: 'Give a customer a price while we are still on the call.',
    points: [
      ['The price on all three plans, side by side', 'We suggest the plan that fits'],
      ['The same prices as everywhere else on the site', 'Every quote is right'],
      ['A quote ready to copy', 'The follow-up goes out the same day'],
    ],
  },
  accounts: {
    goal: 'See the whole company, not just one lead.',
    points: [
      ['Leads grouped by company', 'A clearer view of the sales cycle'],
      ['Factors that may influence the need for a product like ours', 'We know who needs us most'],
      ['Activity compared across companies', 'Earlier sight of market trends'],
      ['Engagement within our ICP', 'Better targeting'],
      ['Missing contacts and details found with Clay', 'Complete buying committees'],
    ],
  },
  matrix: {
    goal: 'Know which companies to go after next.',
    points: [
      ['Heat map of our territories', 'We find new leads faster'],
      ['Pull analytics, filters, correlations, and qualification', 'Higher hit rates'],
      ['Results by GTM associate and by state', 'We fill the gaps in our coverage'],
    ],
  },
  enrichment: {
    goal: 'Reach more people with less manual work.',
    points: [
      ['All our contact information in one place', 'Less time spent searching'],
      ['Mass enrollment by email and LinkedIn', 'More outreach, faster'],
      ['The capacity of each sending account', 'The largest outreach we can run'],
      ['Each rep’s outreach over time, one at a time', 'We see who needs support'],
    ],
  },
  performance: {
    goal: 'Know if our strategy is working.',
    points: [
      ['Every stage from MQL to expected revenue', 'We see where deals stall'],
      ['The percentage of deals that move from each stage to the next', 'We fix the biggest drop first'],
      ['A log of tests and results', 'We keep what works and stop what does not'],
      ['GTM activity and who we are meeting', 'We do more of what works'],
      ['What earned a qualified discovery meeting, and what revenue we were able to add to the forecast with the lead', 'Grow the top of funnel with what works with qualified leads'],
    ],
  },
  admin: {
    goal: 'Keep our tools connected and our data clean.',
    points: [
      ['Which accounts are linked to what', 'Every tool stays in sync'],
      ['Data quality and what needs enriching', 'Data we can trust'],
      ['Setup issues flagged', 'We fix outbound problems at the source'],
    ],
  },

  // Marketing
  'marketing-calendar': {
    goal: 'See everything marketing has planned in one place.',
    points: [
      ['Posts, emails, webinars, launches, and events', 'Nothing lands on the same day by accident'],
      ['Extend socials next to employee-generated content', 'Our accounts and our team back each other up'],
      ['An owner and a status on every item', 'We know who is doing what'],
      ['The months ahead', 'Sales knows what is coming'],
    ],
  },
  'marketing-performance': {
    goal: 'Know if marketing is bringing in enough customers and pipeline.',
    points: [
      ['Goals next to how much of the quarter is gone', 'We see early if we are behind'],
      ['Visitors, signups, and demo requests', 'We know where people drop off'],
      ['How people heard about us', 'We put money where it works'],
    ],
  },
  'marketing-socials': {
    goal: 'Know which posts bring companies to us.',
    points: [
      ['Interactions by platform', 'We post where companies pay attention'],
      ['Interactions by type of post', 'We make more of what works'],
      ['The most engaged companies', 'Sales reaches out at the right time'],
    ],
  },
  'marketing-ads': {
    goal: 'Spend on the ads that book meetings.',
    points: [
      ['Spend, clicks, and meetings for each campaign', 'We see what each meeting costs'],
      ['Campaigns side by side', 'Budget moves to the best ones'],
      ['The companies that booked from an ad', 'We know who our ads attract'],
    ],
  },
  'marketing-landing': {
    goal: 'Turn more website visits into meetings.',
    points: [
      ['Visits to each page', 'We know what companies look for'],
      ['Who stays over 10 seconds', 'We fix the pages people leave'],
      ['High-intent views', 'Sales reaches the most interested first'],
    ],
  },
  'marketing-events': {
    goal: 'Make every event worth the trip.',
    points: [
      ['What is coming up and who is going', 'The team arrives prepared'],
      ['The companies we met at each event', 'Nobody is forgotten afterwards'],
      ['What each event cost', 'We return to the ones worth it'],
    ],
  },

  // Collateral Builder
  'collateral-pager': {
    goal: 'Send every customer a page that is about them.',
    points: [
      ['Filled in from their industry and use case', 'It takes minutes, not an afternoon'],
      ['Nothing internal on the page', 'It is safe to send'],
    ],
  },
  'collateral-deck': {
    goal: 'Walk into every call with a deck made for that customer.',
    points: [
      ['Slides for their documents and use case', 'The call is about their problem'],
      ['The same prices as the calculator', 'The deck and the quote agree'],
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
  'revenue-referrals': {
    goal: 'Know what happens to every client a partner refers to us.',
    points: [
      ['Clients sent, accepted, and signed', 'We see where referrals are lost'],
      ['Results by partner and by industry', 'We know which partnerships to grow'],
      ['What went live, and who runs it', 'Partners know what to expect'],
    ],
  },
  'revenue-bandwidth': {
    goal: 'Help everyone do their best work, adjusted to their role and responsibilities.',
    points: [
      ['Obstacles flagged in someone’s process', 'We remove what slows them down'],
      ['Bandwidth adjusted to each person and role', 'Fair, personalized workloads'],
      ['Inefficiencies across the team', 'Everyone gets the support they need'],
    ],
  },
};

export function whyHtml(page) {
  const { goal, points = [], label = 'Why this is built:' } = WHY[page];
  return `
    <section class="why" aria-labelledby="why-title">
      <div class="why-text">
        <h2 id="why-title">${label}</h2>
        <p class="why-goal">${goal}</p>
        ${points.length ? `<ul class="why-points">${points.map(([what, outcome]) => `<li><span>${what}</span> <b>${outcome}</b></li>`).join('')}</ul>` : ''}
      </div>
      ${page === 'home' ? '' : '<nav class="toc" aria-labelledby="toc-title" hidden><h2 id="toc-title">Table of contents</h2><ul></ul></nav>'}
    </section>`;
}
